import Link from "next/link";

export default function Home() {
  return (
    <main className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
      <section className="rounded-3xl border border-[#f3bfdc] bg-gradient-to-br from-[#ffe8f4] to-white p-7 shadow-sm sm:p-10">
        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-[#E6007E]">
          Task Management Platform
        </p>
        <h1 className="mb-3 text-3xl font-semibold text-slate-900 sm:text-4xl">
          Welcome to your internal dashboard
        </h1>
        <p className="max-w-2xl text-slate-600">
          Track team assignments, monitor deadlines, and review progress in a clean workspace designed
          for daily operations.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href="/dashboard"
            className="rounded-full bg-[#E6007E] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#cc006f]"
          >
            Open Dashboard
          </Link>
          <Link
            href="/tasks"
            className="rounded-full border border-[#E6007E] bg-white px-5 py-2.5 text-sm font-medium text-[#E6007E] transition hover:bg-[#fff1f8]"
          >
            Manage Tasks
          </Link>
        </div>
      </section>

      <section className="rounded-3xl border bg-white p-7 shadow-sm sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Quick Overview</h2>
        <div className="mt-4 space-y-3 text-sm text-slate-600">
          <p className="rounded-2xl bg-[#fff3f9] p-3">
            Professional corporate style with Thai-friendly typography.
          </p>
          <p className="rounded-2xl bg-[#f8f9fc] p-3">
            Responsive pages for desktop and mobile workflows.
          </p>
          <p className="rounded-2xl bg-[#f8f9fc] p-3">
            Connected directly to Supabase tasks data in real time.
          </p>
        </div>
      </section>
    </main>
  );
}
