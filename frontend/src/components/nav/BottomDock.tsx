"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getActiveModuleIndex, NAV_MODULES } from "./navConfig";

export default function BottomDock() {
  const pathname = usePathname();
  const activeIdx = getActiveModuleIndex(pathname);

  return (
    <footer className="shrink-0 bg-[#0B1020] px-4 pb-3 pt-1">
      <div className="flex w-full items-center justify-between rounded-full border border-slate-800 bg-[#111827] p-2 shadow-xl">
        {/* Left spacer to keep the 4 module tabs centered */}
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

        {/* AI Assistant Button inside the bar */}
        <Link
          href="/chat"
          title="Open AI Guidance Chat"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-base text-white shadow-lg shadow-indigo-600/40 transition-transform hover:scale-105 hover:bg-indigo-500"
        >
          ✦
        </Link>
      </div>
    </footer>
  );
}
