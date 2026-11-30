"use client";

import { useQuery } from "@tanstack/react-query";
import { endpoints } from "@/lib/api/client";
import { usePersistedState } from "@/lib/persistance/usePersistedState";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

type YtCourse = {
  video_id: string;
  title: string;
  channel: string;
  thumbnail: string;
};

export default function CoursesPage() {
  const [searchInput, setSearchInput] = usePersistedState("cm_courses_input", "");
  const [profession, setProfession] = usePersistedState("cm_courses_prof", "");
  const [activeVideo, setActiveVideo] = usePersistedState<YtCourse | null>("cm_courses_vid", null);

  const { data, isLoading } = useQuery({
    queryKey: ["courses", "recommend", profession],
    queryFn: () => endpoints.problems.recommendCourses(profession || undefined),
  });

  const resolvedProf: string = data?.data?.profession ?? "Recommended";
  const videos: YtCourse[] = data?.data?.youtube ?? [];
  const current = activeVideo ?? videos[0] ?? null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveVideo(null);
    setProfession(searchInput.trim());
  };

  return (
    <div className="min-h-screen bg-[#0B1020] px-4 py-8 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
            Learning Hub
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Courses for {resolvedProf}
          </h1>
        </header>

        <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search any profession (e.g. Data Scientist, SDE-1, DevOps)..."
            className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-[#111827] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          />
          <Button type="submit">Search</Button>
          {profession && (
            <Button
              type="button"
              onClick={() => {
                setSearchInput("");
                setProfession("");
                setActiveVideo(null);
              }}
            >
              For You
            </Button>
          )}
        </form>

        {current && (
          <Card title={current.title} className="!border !border-slate-800 !bg-[#111827]">
            <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${current.video_id}`}
                title={current.title}
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
            <p className="mt-2 text-xs text-slate-400">Channel: {current.channel}</p>
          </Card>
        )}

        {isLoading ? (
          <p className="text-sm text-slate-400">Loading courses…</p>
        ) : videos.length === 0 ? (
          <p className="text-sm text-slate-400">
            No courses found. Make sure YOUTUBE_API_KEY is set in .env.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {videos.map((v) => (
              <button
                key={v.video_id}
                type="button"
                onClick={() => setActiveVideo(v)}
                className={`flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                  current?.video_id === v.video_id
                    ? "border-violet-500 bg-violet-600/10"
                    : "border-slate-800 bg-[#111827] hover:border-slate-700"
                }`}
              >
                {v.thumbnail && (
                  <img src={v.thumbnail} alt={v.title} className="aspect-video w-full object-cover" />
                )}
                <div className="p-3">
                  <p className="line-clamp-2 text-xs font-semibold text-white">{v.title}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{v.channel}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}