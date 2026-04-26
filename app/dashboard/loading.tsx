export default function DashboardLoading() {
  return (
    <main className="space-y-4">
      <div className="h-28 animate-pulse rounded-3xl border bg-white" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="h-28 animate-pulse rounded-2xl border bg-white" />
        <div className="h-28 animate-pulse rounded-2xl border bg-white" />
        <div className="h-28 animate-pulse rounded-2xl border bg-white" />
      </div>
      <div className="h-80 animate-pulse rounded-3xl border bg-white" />
    </main>
  );
}
