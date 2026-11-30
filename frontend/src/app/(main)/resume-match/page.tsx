"use client";

import { useState } from "react";
import { usePersistedState } from "@/lib/persistance/usePersistedState";
import { runBackgroundJob } from "@/lib/persistance/resumeJobs";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

interface MatchResult {
  key_strengths: string[];
  best_roles: { role: string; match_percent: number; reason: string }[];
  best_companies: { company: string; tier: string; reason: string }[];
}

type SavedPdf = { name: string; dataUrl: string } | null;

export default function ResumeMatchPage() {
  const [file, setFile] = useState<File | null>(null);
  const [savedPdf, setSavedPdf] = usePersistedState<SavedPdf>("cm_match_pdf", null);
  const [result, setResult] = usePersistedState<MatchResult | null>("cm_match_result", null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    let pdfToSend = file;
    if (!pdfToSend && savedPdf) {
      const blob = await (await fetch(savedPdf.dataUrl)).blob();
      pdfToSend = new File([blob], savedPdf.name, { type: "application/pdf" });
    }
    if (!pdfToSend) {
      setError("Please select a PDF resume file first.");
      return;
    }

    setLoading(true);
    setError(null);
    const formData = new FormData();
    formData.append("resume", pdfToSend);

    try {
      const data = await runBackgroundJob<MatchResult>(
        "/api/v1/careers/resume-match",
        formData,
        "cm_match_result"
      );
      setResult(data);
    } catch {
      setError("Failed to suggest roles and companies.");
    } finally {
      setLoading(false);
    }
  };

  const cardStyle = "!border !border-slate-800 !bg-[#111827] !text-slate-100";

  return (
    <div className="min-h-screen bg-[#0B1020] px-4 py-8 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
            AI Career Matcher
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Role & Company Suggestions
          </h1>
        </header>

        <Card title="Upload Resume (PDF)" className={cardStyle}>
          <form onSubmit={handleMatch} className="space-y-4">
            <div className="flex justify-center rounded-xl border border-dashed border-slate-700 bg-[#0B1020] px-6 py-6">
              <input
                id="match-upload"
                type="file"
                accept=".pdf"
                className="sr-only"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (!picked) return;
                  setFile(picked);
                  const reader = new FileReader();
                  reader.onload = () => setSavedPdf({ name: picked.name, dataUrl: String(reader.result) });
                  reader.readAsDataURL(picked);
                }}
              />
              <label htmlFor="match-upload" className="cursor-pointer font-medium text-violet-400 hover:text-violet-300">
                {(file?.name ?? savedPdf?.name) || "Click to select a .pdf file"}
              </label>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <Button type="submit" disabled={loading}>
              {loading ? "Matching..." : "Suggest Roles & Companies"}
            </Button>
          </form>
        </Card>

        {result && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Card title="Best Suited Roles" className={cardStyle}>
              <ul className="space-y-3 text-sm">
                {result.best_roles.map((r, i) => (
                  <li key={i} className="border-b border-slate-800 pb-3 last:border-0">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{r.role}</span>
                      <span className="rounded bg-violet-600/20 px-2 py-0.5 text-xs font-bold text-violet-300">
                        {r.match_percent}% Match
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{r.reason}</p>
                  </li>
                ))}
              </ul>
            </Card>

            <Card title="Suited Companies" className={cardStyle}>
              <ul className="space-y-3 text-sm">
                {result.best_companies.map((c, i) => (
                  <li key={i} className="border-b border-slate-800 pb-3 last:border-0">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{c.company}</span>
                      <span className="text-xs text-emerald-400">{c.tier}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{c.reason}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}