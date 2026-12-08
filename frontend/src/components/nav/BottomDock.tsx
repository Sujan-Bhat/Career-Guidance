"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { endpoints } from "@/lib/api/client";
import { getActiveModuleIndex, NAV_MODULES } from "./navConfig";

export default function BottomDock() {
  const pathname = usePathname();
  const activeIdx = getActiveModuleIndex(pathname);

  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await endpoints.llm.chat(
        "Give me a concise summary of my productivity (FES), LeetCode progress, resume skills, recent mock interviews, watched courses, and top career recommendations."
      );
      setSummary(data.reply);
    } catch {
      setError("Could not load AI summary right now.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !summary && !loading) {
      fetchSummary();
    }
  };

  return (
    <>
      {open && (
        <div className="fixed bottom-20 right-4 z-50 flex w-80 flex-col rounded-2xl border border-slate-800 bg-[#111827] p-4 text-slate-100 shadow-2xl shadow-black/50 sm:w-96">
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs text-white">
                ✦
              </span>
              <span className="text-sm font-bold text-white">AI Activity Summary</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md px-1.5 py-0.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              ✕
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto text-xs leading-relaxed text-slate-300">
            {loading ? (
              <p className="py-4 text-center text-slate-400">Analyzing your activity…</p>
            ) : error ? (
              <p className="text-rose-400">{error}</p>
            ) : (
              <p className="whitespace-pre-wrap">{summary}</p>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2 text-[11px]">
            <button
              type="button"
              onClick={fetchSummary}
              disabled={loading}
              className="font-semibold text-indigo-400 hover:text-indigo-300 disabled:opacity-50"
            >
              ↻ Refresh
            </button>
            <Link
              href="/chat"
              onClick={() => setOpen(false)}
              className="font-semibold text-slate-300 hover:text-white"
            >
              Open Full Chat →
            </Link>
          </div>
        </div>
      )}

      <footer className="shrink-0 bg-[#0B1020] px-4 pb-3 pt-1">
        <div className="flex w-full items-center justify-between rounded-full border border-slate-800 bg-[#111827] p-2 shadow-xl">
          <div className="hidden w-10 sm:block" />

          <div className="flex flex-1 items-center justify-center gap-2 sm:gap-6">
            {NAV_MODULES.map((mod, idx) => {
              const active = idx === activeIdx;
              return (
                <Link
                  key={mod.id}
                  href={mod.tabs[0].href}
                  className={`rounded-full px-4 py-2.5 text-xs font-semibold transition-all sm:px-6 ${
                    active
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/40"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {mod.label}
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleToggle}
            title="AI Activity Summary"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-base text-white shadow-lg shadow-indigo-600/40 transition-transform hover:scale-105 hover:bg-indigo-500"
          >
            ✦
          </button>
        </div>
      </footer>
    </>
  );
}
