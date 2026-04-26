"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode } from "react";

type AppShellProps = {
  children: ReactNode;
};

const navItems = [
  { href: "/", label: "Home", icon: "⌂" },
  { href: "/dashboard", label: "Dashboard", icon: "◫" },
  { href: "/tasks", label: "Tasks", icon: "✓" },
];

function getPageTitle(pathname: string) {
  if (pathname.startsWith("/tasks")) return "Task Workspace";
  if (pathname.startsWith("/dashboard")) return "Insights Dashboard";
  return "Welcome";
}

function getPageDescription(pathname: string) {
  if (pathname.startsWith("/tasks")) return "Manage tasks, owners, priorities, and delivery status.";
  if (pathname.startsWith("/dashboard")) return "Track operational metrics, workload, and completion trends.";
  return "A polished internal experience for modern task operations.";
}

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#ffe7f4_0%,#ffffff_48%,#f8f9fc_100%)] lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-white/60 bg-white/55 p-4 backdrop-blur-2xl lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r lg:p-6">
        <div className="rounded-2xl border border-white/70 bg-white/65 p-4 shadow-[0_8px_24px_rgba(230,0,126,0.08)]">
          <p className="text-lg font-semibold text-slate-900">IT-ITM Tasksync</p>
        </div>

        <nav className="mt-4 grid grid-cols-3 gap-2 lg:grid-cols-1">
          {navItems.map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-200 lg:justify-start ${
                  active
                    ? "border-[#E6007E]/25 bg-[#E6007E] text-white shadow-[0_8px_22px_rgba(230,0,126,0.28)]"
                    : "border-white/70 bg-white/60 text-slate-700 hover:-translate-y-0.5 hover:border-[#E6007E]/25 hover:bg-white hover:text-[#E6007E]"
                }`}
              >
                <span className="text-xs">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="px-4 py-5 sm:px-6 lg:px-8">
        <header className="sticky top-3 z-30 mb-5 rounded-2xl border border-white/70 bg-white/72 px-5 py-4 backdrop-blur-2xl shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">{getPageTitle(pathname)}</h1>
              <p className="mt-1 text-sm text-slate-500">{getPageDescription(pathname)}</p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/tasks"
                className="rounded-xl border border-[#E6007E]/20 bg-white px-3 py-2 text-sm font-medium text-[#E6007E] transition hover:-translate-y-0.5 hover:bg-[#fff3f9]"
              >
                New Task
              </Link>
              <Link
                href="/dashboard"
                className="rounded-xl bg-[#E6007E] px-3 py-2 text-sm font-medium text-white transition hover:-translate-y-0.5 hover:bg-[#cd006f]"
              >
                View Dashboard
              </Link>
            </div>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
