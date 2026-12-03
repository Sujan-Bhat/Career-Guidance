export type SubTab = {
  href: string;
  label: string;
};

export type NavModule = {
  id: string;
  label: string;
  short: string;
  tabs: SubTab[];
};

export const NAV_MODULES: NavModule[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    short: "D",
    tabs: [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/metrics", label: "Metrics" },
      { href: "/recommendations", label: "Recommendations" },
      { href: "/profile", label: "Profile" },
    ],
  },
  {
    id: "learning",
    label: "Learning",
    short: "L",
    tabs: [
      { href: "/courses", label: "Courses" },
      { href: "/practice", label: "Practice" },
      { href: "/quiz", label: "Quizzes" },
    ],
  },
  {
    id: "career",
    label: "Career",
    short: "C",
    tabs: [
      { href: "/prediction", label: "Career Prediction" },
      { href: "/resume", label: "Resume ATS" },
      { href: "/resume-match", label: "Role & Company" },
    ],
  },
  {
    id: "ai-prep",
    label: "AI Prep",
    short: "AI",
    tabs: [
      { href: "/interview", label: "Mock Interview" },
      { href: "/chat", label: "Guidance Chat" },
    ],
  },
];

export function getActiveModuleIndex(pathname: string): number {
  const idx = NAV_MODULES.findIndex((mod) =>
    mod.tabs.some((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))
  );
  return idx === -1 ? 0 : idx;
}