import { supabase } from "@/lib/supabase";

type TaskRow = {
  id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  assigned_to: string | null;
  deadline: string | null;
  created_at: string;
  completed_at: string | null;
};

function normalizeStatus(raw: string) {
  const s = raw.trim().toLowerCase();
  return s === "in_progress" ? "doing" : s;
}

function badgeStatus(status: string) {
  const s = normalizeStatus(status);
  if (s === "done") return "bg-emerald-100/70 text-emerald-700 border-emerald-200/80";
  if (s === "doing") return "bg-sky-100/70 text-sky-700 border-sky-200/80";
  if (s === "waiting") return "bg-amber-100/70 text-amber-700 border-amber-200/80";
  return "bg-fuchsia-100/70 text-fuchsia-700 border-fuchsia-200/80";
}

function badgePriority(priority: string | null) {
  const p = (priority ?? "").toLowerCase();
  if (p === "high") return "bg-rose-100/70 text-rose-700 border-rose-200/80";
  if (p === "medium") return "bg-violet-100/70 text-violet-700 border-violet-200/80";
  return "bg-slate-100/70 text-slate-700 border-slate-200/80";
}

function formatHours(hours: number) {
  if (!Number.isFinite(hours) || hours <= 0) return "0h";
  if (hours < 24) return `${Math.round(hours)}h`;
  const days = Math.floor(hours / 24);
  const remain = Math.round(hours % 24);
  return remain ? `${days}d ${remain}h` : `${days}d`;
}

function ChartBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const width = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const response = await supabase
    .from("tasks")
    .select("id, title, description, status, priority, assigned_to, deadline, created_at, completed_at")
    .order("created_at", { ascending: false });

  console.log("dashboard fetch response:", response);

  if (response.error) {
    console.error("dashboard fetch error:", response.error);
    return (
      <main className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-rose-700">
        Failed to load dashboard: {response.error.message}
      </main>
    );
  }

  const tasks = (response.data ?? []) as TaskRow[];
  const now = Date.now();
  const counts = { total: tasks.length, todo: 0, doing: 0, waiting: 0, done: 0, overdue: 0 };
  const byPerson = new Map<string, number>();
  let completionHours = 0;
  let completedCount = 0;

  tasks.forEach((task) => {
    const status = normalizeStatus(task.status);
    if (status === "todo") counts.todo += 1;
    if (status === "doing") counts.doing += 1;
    if (status === "waiting") counts.waiting += 1;
    if (status === "done") counts.done += 1;
    if (task.deadline && new Date(task.deadline).getTime() < now && status !== "done" && !task.completed_at) counts.overdue += 1;

    const key = task.assigned_to?.trim() || "unassigned";
    byPerson.set(key, (byPerson.get(key) ?? 0) + 1);

    if (task.completed_at) {
      const start = new Date(task.created_at).getTime();
      const end = new Date(task.completed_at).getTime();
      if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
        completionHours += (end - start) / (1000 * 60 * 60);
        completedCount += 1;
      }
    }
  });

  const avgCompletion = completedCount ? completionHours / completedCount : 0;
  const byPersonRows = Array.from(byPerson.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const statusRows = [
    { label: "Todo", value: counts.todo, color: "bg-fuchsia-400" },
    { label: "Doing", value: counts.doing, color: "bg-sky-400" },
    { label: "Waiting", value: counts.waiting, color: "bg-amber-400" },
    { label: "Done", value: counts.done, color: "bg-emerald-400" },
  ];
  const maxStatus = Math.max(...statusRows.map((x) => x.value), 1);
  const maxPeople = Math.max(...byPersonRows.map((x) => x.value), 1);

  const cards = [
    { label: "Total Tasks", value: counts.total, tone: "text-slate-900" },
    { label: "Overdue", value: counts.overdue, tone: "text-rose-700" },
    { label: "Completed", value: counts.done, tone: "text-emerald-700" },
    { label: "Workload", value: byPersonRows.length, tone: "text-[#E6007E]" },
  ];

  return (
    <main className="space-y-6 pb-8">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <article key={c.label} className="rounded-3xl border border-white/70 bg-white/70 p-5 shadow-[0_14px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl transition hover:-translate-y-0.5">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className={`mt-2 text-3xl font-semibold ${c.tone}`}>{c.value}</p>
          </article>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article className="rounded-3xl border border-white/70 bg-white/70 p-5 shadow-[0_14px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl">
          <h3 className="text-base font-semibold text-slate-900">Tasks by status</h3>
          <div className="mt-4 space-y-3">
            {statusRows.map((row) => (
              <ChartBar key={row.label} label={row.label} value={row.value} max={maxStatus} color={row.color} />
            ))}
          </div>
        </article>
        <article className="rounded-3xl border border-white/70 bg-white/70 p-5 shadow-[0_14px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl">
          <h3 className="text-base font-semibold text-slate-900">Tasks by person</h3>
          <div className="mt-4 space-y-3">
            {byPersonRows.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">No workload data yet.</p>
            ) : (
              byPersonRows.map((row) => <ChartBar key={row.name} label={row.name} value={row.value} max={maxPeople} color="bg-[#E6007E]" />)
            )}
          </div>
        </article>
      </section>

      <section className="rounded-3xl border border-white/70 bg-white/70 p-5 shadow-[0_14px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Recent tasks</h3>
          <p className="text-sm text-slate-500">Average completion: <span className="font-semibold text-[#E6007E]">{formatHours(avgCompletion)}</span></p>
        </div>

        {tasks.length === 0 ? (
          <div className="rounded-2xl bg-white/80 p-10 text-center">
            <p className="text-4xl">📊</p>
            <p className="mt-2 text-lg font-semibold text-slate-800">No tasks yet</p>
            <p className="mt-1 text-sm text-slate-500">Create tasks to unlock dashboard insights.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.slice(0, 12).map((task) => (
              <article key={task.id} className="rounded-2xl border border-white/70 bg-white/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{task.title}</p>
                    {task.description ? <p className="mt-1 text-sm text-slate-500">{task.description}</p> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${badgeStatus(task.status)}`}>{normalizeStatus(task.status)}</span>
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${badgePriority(task.priority)}`}>{task.priority ?? "low"}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{task.assigned_to ?? "unassigned"}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
