"""Recommendation API (Phase 4, FR05/FR11): 3-stage cascade + accept/reject."""
from datetime import datetime

from mongoengine import connection
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Recommendation

_cascade = None


def _get_cascade():
    """Lazy singleton: KG + FES-weighted CF + trained FM artifact.
    Rebuilt on process restart (documented refresh story for the prototype)."""
    global _cascade
    if _cascade is None:
        from django.conf import settings

        from careermind_ml.recommender.cascade import CascadeRecommender

        _cascade = CascadeRecommender.from_mongo(settings.MONGO_URI, settings.MONGO_DB_NAME)
    return _cascade


def _student_context(profile) -> tuple[dict, dict | None]:
    """(feature agg, skill levels) for the requesting student (JWT profile)."""
    from apps.fes.models import FESScore
    from careermind_ml.fes.trend import compute_fes_trend

    series = [(s.computed_at, s.fes) for s in FESScore.objects(student=profile.student_id).order_by("computed_at")]
    fes_current = series[-1][1] if series else None
    fes_trend = compute_fes_trend(series)

    grades = {r.subject: r.grade for r in profile.academic_records}
    preferences = {p.category: p.weight for p in profile.career_preferences}

    skills = {
        s.skill: max(1, min(5, int(s.score // 20) + 1))
        for s in profile.skill_assessments
    }

    agg = {
        "student": profile.student_id,
        "grades": grades,
        "fes_current": fes_current,
        "fes_trend": fes_trend,
        "preferences": preferences,
        "year_of_study": profile.year_of_study or 3,
    }
    return agg, (skills or None)


def _serialize(doc: Recommendation, result: dict) -> dict:
    return {
        "recommendation_id": str(doc.pk),
        "item_type": "pathway",
        "id": result["id"],
        "name": result["name"],
        "category": result["category"],
        "stage1_eligibility": result["stage1_eligibility"],
        "stage1_eligible": result["stage1_eligible"],
        "prerequisites_met": result["prerequisites_met"],
        "prerequisites_fraction": result["prerequisites_fraction"],
        "stage2_cf_score": result["stage2_cf_score"],
        "stage3_fm_score": result["stage3_fm_score"],
        "contributing_features": result["contributing_features"],
        "decision": doc.decision,
    }


class RecommendationListView(APIView):
    """GET /recommendations/ (JWT): run the cascade for the requesting
    student, persist pending Recommendation docs with per-stage provenance."""

    def get(self, request):
        agg, skills = _student_context(request.user)
        student_items = []  # Peer comparison (CF) disabled: personalize purely on this student's own data

        try:
            result = _get_cascade().recommend(agg, skills, student_items, top_k=50)
        except FileNotFoundError:
            return Response(
                {"detail": "FM artifact missing — run `make train-fm` first"}, status=503
            )

        # Personalize ranking with student's programme, interviews, courses & LeetCode topics
        from apps.courses.models import CodeSubmission, CodingProblem

        solved_slugs = list(
            CodeSubmission.objects(student=request.user.student_id, passed=True).distinct("problem_slug")
        )
        lc_tags = set()
        if solved_slugs:
            for p in CodingProblem.objects(slug__in=solved_slugs[:50]).only("topic_tags"):
                lc_tags.update(t.lower() for t in (p.topic_tags or []))

        signals = " ".join([
            request.user.programme or "",
            *(getattr(request.user, "watched_professions", None) or []),
            *(f"{i.get('role', '')} {i.get('company', '')}" for i in (getattr(request.user, "recent_interviews", None) or [])),
            *lc_tags,
        ]).lower()

        resume_text = " ".join(getattr(request.user, "resume_keywords", None) or []).lower()

        for ranked in result["results"]:
            words = [w for w in f"{ranked['name']} {ranked['category']}".lower().split() if len(w) > 2]
            resume_hits = sum(1 for w in words if w in resume_text)
            act_hits = sum(1 for w in words if w in signals)
            resume_boost = round(min(30.0, resume_hits * 10.0), 3)
            act_boost = round(min(0.25, act_hits * 0.05), 3)
            total_boost = round(resume_boost + act_boost, 3)
            if total_boost:
                ranked["stage3_fm_score"] = round(ranked["stage3_fm_score"] + total_boost, 4)
                ranked["contributing_features"] = {
                    **(ranked.get("contributing_features") or {}),
                    "resume_boost": resume_boost,
                    "activity_boost": act_boost,
                }
        result["results"].sort(key=lambda r: r["stage3_fm_score"], reverse=True)
        result["results"] = result["results"][:10]

        payload = []
        for ranked in result["results"]:
            doc = Recommendation.objects(
                student=request.user.student_id, item_id=ranked["id"]
            ).order_by("-created_at").first()
            if doc is None:
                doc = Recommendation(
                    student=request.user.student_id,
                    item_type="pathway",
                    item_id=ranked["id"],
                    decision="pending",
                )
            elif doc.decision == "rejected":
                # the student already declined this pathway; re-surfacing it as
                # a fresh pending row would make the decision look undone
                continue
            # refresh provenance in place: every row carries the LATEST cascade
            # output (the old code inserted a new pending row per GET, so one
            # student+item accumulated 11 documents and accept/reject decisions
            # were visually shadowed by the duplicates on the next visit)
            doc.stage1_eligible = ranked["stage1_eligible"]
            doc.stage2_cf_score = ranked["stage2_cf_score"]
            doc.stage3_fm_score = ranked["stage3_fm_score"]
            doc.contributing_features = ranked["contributing_features"]
            doc.created_at = doc.created_at or datetime.utcnow()
            doc.save()
            payload.append(_serialize(doc, ranked))

        return Response(
            {
                "count": len(payload),
                "cold_start": result["cold_start"],
                "recommendations": payload,
            }
        )


class _DecisionView(APIView):
    """Shared accept/reject logic: logs the decision (feeds the RL state's
    acceptance ratio and future CF retraining data)."""

    decision = None

    def post(self, request, recommendation_id):
        doc = Recommendation.objects(pk=recommendation_id).first()
        if doc is None or doc.student != request.user.student_id:
            return Response({"detail": "Recommendation not found"}, status=404)
        if doc.decision != "pending":
            return Response({"detail": f"Already {doc.decision}"}, status=409)
        doc.decision = self.decision
        doc.save()
        if self.decision == "accepted":
            _record_interaction(request.user.student_id, doc.item_id)
        return Response({"recommendation_id": str(doc.pk), "decision": doc.decision})


def _record_interaction(student_id: str, item_id: str) -> None:
    """Mirror an accepted recommendation into the `interactions` collection.

    `interactions` is the implicit-feedback table the cascade's stage-2 CF and
    the career ensemble's exp_* features read. It is seeded by
    data/seeds/seed_mongo.py for simulated students, so live users previously
    contributed nothing: stage-2 CF saw an empty history and exp_interactions /
    exp_distinct_items were permanently 0. Writing on accept closes that gap
    and means the next `make train-fm` / `make train-ensemble` includes real
    behaviour. Rejections are deliberately not written (not positive feedback).
    """
    db = connection.get_db("default")
    now = datetime.utcnow()
    db.interactions.update_one(
        {"student": student_id, "item_id": item_id},
        {
            "$set": {"student": student_id, "item_id": item_id, "decision": "accepted",
                     "updated_at": now},
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )


class AcceptView(_DecisionView):
    decision = "accepted"


class RejectView(_DecisionView):
    decision = "rejected"


class ExplainView(APIView):
    """Plain-language explanation of WHY this item was recommended (NFR07).
    Cached on the Recommendation document after the first LLM call."""

    def get(self, request, recommendation_id):
        import os

        doc = Recommendation.objects(pk=recommendation_id).first()
        if doc is None or doc.student != request.user.student_id:
            return Response({"detail": "Recommendation not found"}, status=404)
        if doc.explanation:
            return Response({"explanation": doc.explanation, "cached": True})
        if not os.getenv("LLM_API_KEY"):
            return Response(
                {"detail": "LLM API key not configured — set LLM_API_KEY"}, status=503
            )

        from careermind_llm.explain import generate_explanation

        from apps.careers.models import CareerPathway

        pathway = CareerPathway.objects(external_id=doc.item_id).only("external_id", "name", "category").first()
        recommendation = {
            "item_id": doc.item_id,
            "name": pathway.name if pathway else doc.item_id,
            "category": pathway.category if pathway else None,
            "stage1_eligible": doc.stage1_eligible,
            "stage2_cf_score": doc.stage2_cf_score,
            "stage3_fm_score": doc.stage3_fm_score,
        }
        contributing = [
            {"feature": feature, "value": value}
            for feature, value in (doc.contributing_features or {}).items()
        ]
        agg, _ = _student_context(request.user)
        contributing.append({"feature": "programme", "value": request.user.programme or "Unspecified"})
        if agg.get("fes_current") is not None:
            contributing.append({"feature": "productivity_fes_score", "value": agg["fes_current"]})
            contributing.append({"feature": "productivity_fes_trend", "value": agg.get("fes_trend")})
        if getattr(request.user, "resume_keywords", None):
            contributing.append({"feature": "resume_keywords", "value": request.user.resume_keywords[:12]})
        if getattr(request.user, "recent_interviews", None):
            contributing.append({"feature": "recent_interviews", "value": request.user.recent_interviews[-5:]})
        if getattr(request.user, "watched_professions", None):
            contributing.append({"feature": "watched_courses", "value": request.user.watched_professions[-5:]})
        if getattr(request.user, "leetcode_stats", None):
            contributing.append({"feature": "leetcode_stats", "value": request.user.leetcode_stats})
        try:
            explanation = generate_explanation(recommendation, contributing)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=502)
        except Exception:
            return Response({"detail": "LLM provider request failed"}, status=502)

        doc.explanation = explanation
        doc.save()
        return Response({"explanation": explanation, "cached": False})
