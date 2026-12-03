"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";
import { getActiveModuleIndex, NAV_MODULES } from "./navConfig";

export default function SubTabNav() {
  const pathname = usePathname();
  const activeMod = NAV_MODULES[getActiveModuleIndex(pathname)];
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {/* Laptop/Desktop: Left vertical sub-tab sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-800 bg-[#0B1020] lg:flex">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 border-b border-slate-800 px-4 py-4 text-base font-bold tracking-wide text-white"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-black text-white">
            CM
          </span>
          <span>CAREERMIND</span>
        </Link>

        <div className="px-4 pt-4 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
          {activeMod.label}
        </div>

        <nav className="flex-1 space-y-1 px-2">
          {activeMod.tabs.map((tab) => {
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`relative flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "bg-indigo-600/15 font-semibold text-white"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-indigo-500" />
                )}
                <span>{tab.label}</span>
                {active && <span className="text-indigo-400">›</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <LogoutButton className="w-full" />
        </div>
      </aside>

      {/* Phone: Compact top header + horizontal scrollable sub-tabs */}
      <div className="shrink-0 border-b border-slate-800 bg-[#0B1020] lg:hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <Link href="/dashboard" className="flex items-center gap-2 text-sm font-bold text-white">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-[10px] font-black">
              CM
            </span>
            <span>CAREERMIND</span>
          </Link>
          <LogoutButton />
        </div>

        <nav className="flex gap-2 overflow-x-auto px-4 pb-2.5">
          {activeMod.tabs.map((tab) => {
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}