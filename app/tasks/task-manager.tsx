"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Task = {
  id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  assigned_to: string | null;
  pending_on: string | null;
  deadline: string | null;
  created_at: string;
  updated_at: string | null;
  completed_at: string | null;
};

type TeamMember = {
  id: number;
  name: string;
};

type EditableTask = {
  id: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  assigned_to: string;
  pending_on: string;
  deadline: string;
};

type Toast = { id: number; type: "success" | "error"; message: string };

const statusOptions = ["todo", "doing", "waiting", "done"] as const;
const priorityOptions = ["low", "medium", "high"] as const;

const normalizeStatus = (s: string) =>
  s.trim().toLowerCase() === "in_progress" ? "doing" : s.trim().toLowerCase();
const isMissingUpdatedAtColumn = (m: string) => m.toLowerCase().includes("updated_at");

function toDatetimeLocalValue(dateString: string | null) {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function toIsoOrNull(value: string) {
  if (!value.trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function formatTimeSpent(createdAt: string, completedAt: string | null) {
  if (!completedAt) return "-";
  const start = new Date(createdAt).getTime();
  const end = new Date(completedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return "-";
  const hours = Math.floor((end - start) / (1000 * 60 * 60));
  if (hours < 24) return `${hours}h`;
  const d = Math.floor(hours / 24);
  const h = hours % 24;
  return h ? `${d}d ${h}h` : `${d}d`;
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

function initials(name: string | null) {
  const value = (name ?? "").trim();
  if (!value) return "NA";
  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase() ?? "")
    .join("");
}

export default function TaskManager() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [newMemberName, setNewMemberName] = useState("");
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [teamDataError, setTeamDataError] = useState<string | null>(null);
  const [missingColumns, setMissingColumns] = useState<string[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [editingTask, setEditingTask] = useState<EditableTask | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [filterAssignedTo, setFilterAssignedTo] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [overdueOnly, setOverdueOnly] = useState(false);

  function toast(type: Toast["type"], message: string) {
    const id = Date.now() + Math.floor(Math.random() * 999);
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2600);
  }

  async function fetchTeamMembers() {
    const response = await supabase.from("team_members").select("id, name").order("name", { ascending: true });
    console.log("fetchTeamMembers response:", response);

    if (response.error) {
      console.error("fetchTeamMembers failed:", response.error);
      setTeamDataError(response.error.message);
      setTeamMembers([]);
      return;
    }

    setTeamMembers((response.data ?? []) as TeamMember[]);
    setTeamDataError(null);
  }

  async function fetchTasks() {
    setIsLoading(true);
    setError(null);
    const full = await supabase
      .from("tasks")
      .select(
        "id, title, description, status, priority, assigned_to, pending_on, deadline, created_at, updated_at, completed_at",
      )
      .order("created_at", { ascending: false });
    console.log("fetchTasks full response:", full);
    if (!full.error) {
      setTasks((full.data ?? []) as Task[]);
      setMissingColumns([]);
      setIsLoading(false);
      return;
    }
    const fallback = await supabase
      .from("tasks")
      .select("id, title, status, assigned_to, created_at")
      .order("created_at", { ascending: false });
    console.log("fetchTasks fallback response:", fallback);
    if (fallback.error) {
      console.error("fetchTasks failed:", fallback.error);
      setError(fallback.error.message);
      setTasks([]);
      setIsLoading(false);
      return;
    }
    const rows = (fallback.data ?? []) as Array<{
      id: number;
      title: string;
      status: string;
      assigned_to: string | null;
      created_at: string;
    }>;
    setTasks(
      rows.map((r) => ({
        ...r,
        description: null,
        priority: null,
        pending_on: null,
        deadline: null,
        updated_at: null,
        completed_at: null,
      })),
    );
    setMissingColumns([
      "description",
      "priority",
      "pending_on",
      "deadline",
      "updated_at",
      "completed_at",
    ]);
    setIsLoading(false);
  }

  useEffect(() => {
    void Promise.all([fetchTasks(), fetchTeamMembers()]);
  }, []);

  const fallbackAssigneesFromTasks = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      const name = t.assigned_to?.trim();
      if (name) set.add(name);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const assignableMembers = useMemo(() => {
    if (teamMembers.length > 0) return teamMembers.map((m) => m.name);
    return fallbackAssigneesFromTasks;
  }, [teamMembers, fallbackAssigneesFromTasks]);

  const hasTeamMembers = assignableMembers.length > 0;

  const assigneeFilterOptions = useMemo(() => {
    return ["all", ...assignableMembers];
  }, [assignableMembers]);

  const filteredTasks = useMemo(() => {
    const now = Date.now();
    return tasks.filter((t) => {
      const assignee = t.assigned_to?.trim() || "unassigned";
      const status = normalizeStatus(t.status);
      const priority = (t.priority ?? "low").toLowerCase();
      const overdue =
        !!t.deadline &&
        new Date(t.deadline).getTime() < now &&
        status !== "done" &&
        !t.completed_at;
      if (filterAssignedTo !== "all" && assignee !== filterAssignedTo) return false;
      if (filterStatus !== "all" && status !== filterStatus) return false;
      if (filterPriority !== "all" && priority !== filterPriority) return false;
      if (overdueOnly && !overdue) return false;
      return true;
    });
  }, [tasks, filterAssignedTo, filterStatus, filterPriority, overdueOnly]);

  async function handleAddTeamMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newMemberName.trim();
    if (!name) return;

    setIsSubmitting(true);
    const response = await supabase.from("team_members").insert({ name }).select();
    console.log("addTeamMember response:", response);

    if (response.error) {
      console.error("addTeamMember failed:", response.error);
      setError(`Failed to add team member: ${response.error.message}`);
      toast("error", "Failed to add team member");
      setIsSubmitting(false);
      return;
    }

    setNewMemberName("");
    toast("success", "Team member added");
    await fetchTeamMembers();
    setIsSubmitting(false);
  }

  async function handleSaveTeamMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingMember) return;

    const nextName = editingMember.name.trim();
    if (!nextName) return;

    const original = teamMembers.find((m) => m.id === editingMember.id);
    const originalName = original?.name ?? "";
    setIsSubmitting(true);

    const memberResponse = await supabase
      .from("team_members")
      .update({ name: nextName })
      .eq("id", editingMember.id)
      .select();
    console.log("updateTeamMember response:", memberResponse);

    if (memberResponse.error) {
      console.error("updateTeamMember failed:", memberResponse.error);
      setError(`Failed to update team member: ${memberResponse.error.message}`);
      toast("error", "Failed to update team member");
      setIsSubmitting(false);
      return;
    }

    if (originalName && originalName !== nextName) {
      const taskResponse = await supabase
        .from("tasks")
        .update({ assigned_to: nextName })
        .eq("assigned_to", originalName)
        .select();
      console.log("syncTasksAssignee response:", taskResponse);

      if (taskResponse.error) {
        console.error("syncTasksAssignee failed:", taskResponse.error);
        setError(`Team member updated, but task sync failed: ${taskResponse.error.message}`);
        toast("error", "Updated member name but failed to sync tasks");
        setIsSubmitting(false);
        await fetchTeamMembers();
        await fetchTasks();
        setEditingMember(null);
        return;
      }
    }

    toast("success", "Team member updated");
    setEditingMember(null);
    await fetchTeamMembers();
    await fetchTasks();
    setIsSubmitting(false);
  }

  async function handleDeleteTeamMember(member: TeamMember) {
    setIsSubmitting(true);

    const taskCheck = await supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("assigned_to", member.name);
    console.log("deleteTeamMember taskCheck response:", taskCheck);

    if (taskCheck.error) {
      console.error("deleteTeamMember taskCheck failed:", taskCheck.error);
      setError(`Failed to validate member usage: ${taskCheck.error.message}`);
      toast("error", "Failed to validate member usage");
      setIsSubmitting(false);
      return;
    }

    if ((taskCheck.count ?? 0) > 0) {
      toast("error", `Cannot delete ${member.name}: still assigned to ${(taskCheck.count ?? 0).toString()} task(s)`);
      setIsSubmitting(false);
      return;
    }

    const deleteResponse = await supabase.from("team_members").delete().eq("id", member.id).select();
    console.log("deleteTeamMember response:", deleteResponse);

    if (deleteResponse.error) {
      console.error("deleteTeamMember failed:", deleteResponse.error);
      setError(`Failed to delete team member: ${deleteResponse.error.message}`);
      toast("error", "Failed to delete team member");
      setIsSubmitting(false);
      return;
    }

    toast("success", "Team member deleted");
    await fetchTeamMembers();
    setIsSubmitting(false);
  }

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    const title = String(fd.get("title") ?? "").trim();
    const description = String(fd.get("description") ?? "").trim();
    const assignedTo = String(fd.get("assigned_to") ?? "").trim();
    const pendingOn = String(fd.get("pending_on") ?? "").trim();
    const status = normalizeStatus(String(fd.get("status") ?? "todo"));
    const priority = String(fd.get("priority") ?? "medium").trim().toLowerCase();
    const deadline = toIsoOrNull(String(fd.get("deadline") ?? ""));
    const now = new Date().toISOString();

    if (!hasTeamMembers) {
      toast("error", "Please add team member first");
      return;
    }

    if (!title || !assignedTo) {
      toast("error", "Please select assignee from team list");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    let response = await supabase
      .from("tasks")
      .insert({
        title,
        description: description || null,
        status,
        priority,
        assigned_to: assignedTo,
        pending_on: pendingOn || null,
        deadline,
        updated_at: now,
        completed_at: status === "done" ? now : null,
      })
      .select();
    if (response.error && isMissingUpdatedAtColumn(response.error.message)) {
      response = await supabase
        .from("tasks")
        .insert({
          title,
          description: description || null,
          status,
          priority,
          assigned_to: assignedTo,
          pending_on: pendingOn || null,
          deadline,
          completed_at: status === "done" ? now : null,
        })
        .select();
    }
    console.log("createTask response:", response);
    if (response.error) {
      console.error("createTask failed:", response.error);
      setError(`Failed to create task: ${response.error.message}`);
      toast("error", "Failed to create task");
      setIsSubmitting(false);
      return;
    }
    (event.currentTarget as HTMLFormElement).reset();
    toast("success", "Task created");
    await fetchTasks();
    setIsSubmitting(false);
  }

  async function handleQuickStatus(task: Task, status: "doing" | "waiting" | "done") {
    setIsSubmitting(true);
    setError(null);
    const now = new Date().toISOString();
    let response = await supabase
      .from("tasks")
      .update({ status, completed_at: status === "done" ? now : null, updated_at: now })
      .eq("id", task.id)
      .select();
    if (response.error && isMissingUpdatedAtColumn(response.error.message)) {
      response = await supabase
        .from("tasks")
        .update({ status, completed_at: status === "done" ? now : null })
        .eq("id", task.id)
        .select();
    }
    console.log("quick status response:", response);
    if (response.error) {
      console.error("quick status failed:", response.error);
      setError(`Failed to update status: ${response.error.message}`);
      toast("error", "Status update failed");
      setIsSubmitting(false);
      return;
    }
    toast("success", `Marked as ${status}`);
    await fetchTasks();
    setIsSubmitting(false);
  }

  function openEditModal(task: Task) {
    setEditingTask({
      id: task.id,
      title: task.title,
      description: task.description ?? "",
      status: normalizeStatus(task.status),
      priority: (task.priority ?? "medium").toLowerCase(),
      assigned_to: task.assigned_to ?? "",
      pending_on: task.pending_on ?? "",
      deadline: toDatetimeLocalValue(task.deadline),
    });
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTask) return;
    const title = editingTask.title.trim();
    const assignedTo = editingTask.assigned_to.trim();
    if (!title || !assignedTo) {
      toast("error", "Please select assignee from team list");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    const now = new Date().toISOString();
    let response = await supabase
      .from("tasks")
      .update({
        title,
        description: editingTask.description.trim() || null,
        status: normalizeStatus(editingTask.status),
        priority: editingTask.priority,
        assigned_to: assignedTo,
        pending_on: editingTask.pending_on.trim() || null,
        deadline: toIsoOrNull(editingTask.deadline),
        completed_at: normalizeStatus(editingTask.status) === "done" ? now : null,
        updated_at: now,
      })
      .eq("id", editingTask.id)
      .select();
    if (response.error && isMissingUpdatedAtColumn(response.error.message)) {
      response = await supabase
        .from("tasks")
        .update({
          title,
          description: editingTask.description.trim() || null,
          status: normalizeStatus(editingTask.status),
          priority: editingTask.priority,
          assigned_to: assignedTo,
          pending_on: editingTask.pending_on.trim() || null,
          deadline: toIsoOrNull(editingTask.deadline),
          completed_at: normalizeStatus(editingTask.status) === "done" ? now : null,
        })
        .eq("id", editingTask.id)
        .select();
    }
    console.log("updateTask response:", response);
    if (response.error) {
      console.error("updateTask failed:", response.error);
      setError(`Failed to update task: ${response.error.message}`);
      toast("error", "Failed to update task");
      setIsSubmitting(false);
      return;
    }
    toast("success", "Task updated");
    setEditingTask(null);
    await fetchTasks();
    setIsSubmitting(false);
  }

  async function handleDeleteConfirmed() {
    if (!deletingTask) return;
    setIsSubmitting(true);
    setError(null);
    const response = await supabase.from("tasks").delete().eq("id", deletingTask.id).select();
    console.log("deleteTask response:", response);
    if (response.error) {
      console.error("deleteTask failed:", response.error);
      setError(`Failed to delete task: ${response.error.message}`);
      toast("error", "Delete failed");
      setIsSubmitting(false);
      return;
    }
    toast("success", "Task deleted");
    setDeletingTask(null);
    await fetchTasks();
    setIsSubmitting(false);
  }

  return (
    <main className="space-y-6 pb-8">
      <section className="rounded-3xl border border-white/70 bg-white/65 p-6 shadow-[0_15px_35px_rgba(230,0,126,0.08)] backdrop-blur-xl">
        <h2 className="text-2xl font-semibold text-slate-900">Task Command Center</h2>
        <p className="mt-1 text-sm text-slate-500">
          Team-based assignment with master data. No more free-text assignee.
        </p>
      </section>

      {missingColumns.length > 0 ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Missing columns: {missingColumns.join(", ")}.
        </p>
      ) : null}
      {error ? (
        <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}
      {teamDataError ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Team master data table not ready: {teamDataError}
        </p>
      ) : null}

      <section className="rounded-3xl border border-white/70 bg-white/65 p-5 shadow-[0_12px_28px_rgba(15,23,42,0.07)] backdrop-blur-xl sm:p-6">
        <h3 className="mb-4 text-lg font-semibold text-slate-900">Team Master Data</h3>
        <form onSubmit={handleAddTeamMember} className="flex flex-col gap-3 sm:flex-row">
          <input
            value={newMemberName}
            onChange={(e) => setNewMemberName(e.target.value)}
            placeholder="Add team member name"
            className="flex-1 rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-[#E6007E] px-4 py-2.5 text-sm font-medium text-white shadow-[0_10px_24px_rgba(230,0,126,0.28)] disabled:opacity-60"
          >
            Add member
          </button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2">
          {teamMembers.map((member) => (
            <div
              key={member.id}
              className="inline-flex items-center gap-2 rounded-full border border-fuchsia-100 bg-fuchsia-50 px-3 py-1 text-xs font-medium text-fuchsia-700"
            >
              <span>{member.name}</span>
              <button
                type="button"
                onClick={() => setEditingMember(member)}
                className="rounded px-1 text-[10px] font-semibold hover:bg-fuchsia-100"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteTeamMember(member)}
                className="rounded px-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-100"
              >
                Delete
              </button>
            </div>
          ))}
          {assignableMembers.length === 0 ? (
            <span className="text-sm text-slate-500">No team member yet.</span>
          ) : null}
        </div>
      </section>

      <section className="rounded-3xl border border-white/70 bg-white/65 p-5 shadow-[0_12px_28px_rgba(15,23,42,0.07)] backdrop-blur-xl sm:p-6">
        <h3 className="mb-4 text-lg font-semibold text-slate-900">Create Task</h3>
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <input
              name="title"
              required
              placeholder="Title"
              className="rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
            />
            <select
              name="assigned_to"
              required
              defaultValue=""
              className="rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
            >
              <option value="" disabled>
                Select assignee
              </option>
              {assignableMembers.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            name="description"
            placeholder="Description"
            className="min-h-24 w-full rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select name="status" defaultValue="todo" className="rounded-xl border bg-white/85 px-3 py-2.5 text-sm">
              {statusOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <select
              name="priority"
              defaultValue="medium"
              className="rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
            >
              {priorityOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <input
              name="pending_on"
              placeholder="Pending on"
              className="rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
            />
            <input
              name="deadline"
              type="datetime-local"
              className="rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={isSubmitting || !hasTeamMembers}
              className="rounded-xl bg-[#E6007E] px-4 py-2.5 text-sm font-medium text-white shadow-[0_10px_24px_rgba(230,0,126,0.28)] hover:-translate-y-0.5 disabled:opacity-60"
            >
              {!hasTeamMembers ? "Add team member first" : isSubmitting ? "Saving..." : "Create task"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-3xl border border-white/70 bg-white/65 p-5 shadow-[0_12px_28px_rgba(15,23,42,0.07)] backdrop-blur-xl sm:p-6">
        <h3 className="mb-4 text-lg font-semibold text-slate-900">Filters</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={filterAssignedTo}
            onChange={(e) => setFilterAssignedTo(e.target.value)}
            className="rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
          >
            {assigneeFilterOptions.map((o) => (
              <option key={o} value={o}>
                {o === "all" ? "All assignees" : o}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
          >
            <option value="all">All status</option>
            {statusOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="rounded-xl border bg-white/85 px-3 py-2.5 text-sm"
          >
            <option value="all">All priority</option>
            {priorityOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 rounded-xl border bg-white/85 px-3 py-2.5 text-sm">
            <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
            Overdue only
          </label>
        </div>
      </section>

      <section className="space-y-3">
        {isLoading ? (
          <>
            <div className="h-32 animate-pulse rounded-3xl border border-white/70 bg-white/60" />
            <div className="h-32 animate-pulse rounded-3xl border border-white/70 bg-white/60" />
          </>
        ) : filteredTasks.length === 0 ? (
          <div className="rounded-3xl border border-white/70 bg-white/70 p-12 text-center">
            <p className="text-4xl">🗂</p>
            <p className="mt-2 text-lg font-semibold text-slate-800">No tasks found</p>
            <p className="mt-1 text-sm text-slate-500">Try another filter or create a new task.</p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const overdue =
              !!task.deadline &&
              new Date(task.deadline).getTime() < Date.now() &&
              normalizeStatus(task.status) !== "done" &&
              !task.completed_at;
            return (
              <article
                key={task.id}
                className="rounded-3xl border border-white/70 bg-white/72 p-5 shadow-[0_14px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl transition hover:-translate-y-0.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#ffe8f4] text-xs font-semibold text-[#E6007E]">
                        {initials(task.assigned_to)}
                      </span>
                      <h4 className="text-base font-semibold text-slate-900">{task.title}</h4>
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${badgeStatus(task.status)}`}>
                        {normalizeStatus(task.status)}
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${badgePriority(task.priority)}`}
                      >
                        {task.priority ?? "low"}
                      </span>
                    </div>
                    {task.description ? <p className="mt-2 text-sm text-slate-600">{task.description}</p> : null}
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <p>{task.deadline ? new Date(task.deadline).toLocaleString() : "No deadline"}</p>
                    <p className={overdue ? "mt-1 font-semibold text-rose-600" : "mt-1"}>
                      {overdue ? "Overdue" : "On track"}
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-slate-500 sm:grid-cols-4">
                  <p>
                    Assigned: <span className="text-slate-700">{task.assigned_to ?? "unassigned"}</span>
                  </p>
                  <p>
                    Pending on: <span className="text-slate-700">{task.pending_on ?? "-"}</span>
                  </p>
                  <p>
                    Time spent: <span className="text-slate-700">{formatTimeSpent(task.created_at, task.completed_at)}</span>
                  </p>
                  <p>
                    Updated:{" "}
                    <span className="text-slate-700">
                      {task.updated_at ? new Date(task.updated_at).toLocaleString() : "-"}
                    </span>
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(task)}
                    className="rounded-xl border bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:-translate-y-0.5"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleQuickStatus(task, "doing")}
                    className="rounded-xl border bg-[#fff4fa] px-3 py-2 text-xs font-medium text-[#E6007E] hover:-translate-y-0.5"
                  >
                    Mark as Doing
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleQuickStatus(task, "waiting")}
                    className="rounded-xl border bg-[#fff4fa] px-3 py-2 text-xs font-medium text-[#E6007E] hover:-translate-y-0.5"
                  >
                    Mark as Waiting
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleQuickStatus(task, "done")}
                    className="rounded-xl border bg-[#fff4fa] px-3 py-2 text-xs font-medium text-[#E6007E] hover:-translate-y-0.5"
                  >
                    Mark as Done
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingTask(task)}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:-translate-y-0.5"
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {editingTask ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border border-white/70 bg-white/88 p-5 shadow-[0_24px_56px_rgba(15,23,42,0.18)]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Edit Task</h3>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <input
                value={editingTask.title}
                onChange={(e) => setEditingTask((p) => (p ? { ...p, title: e.target.value } : p))}
                required
                className="w-full rounded-xl border bg-white px-3 py-2.5 text-sm"
              />
              <textarea
                value={editingTask.description}
                onChange={(e) => setEditingTask((p) => (p ? { ...p, description: e.target.value } : p))}
                className="min-h-24 w-full rounded-xl border bg-white px-3 py-2.5 text-sm"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={editingTask.assigned_to}
                  onChange={(e) => setEditingTask((p) => (p ? { ...p, assigned_to: e.target.value } : p))}
                  required
                  className="rounded-xl border bg-white px-3 py-2.5 text-sm"
                >
                  <option value="" disabled>
                    Select assignee
                  </option>
                  {assignableMembers.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <input
                  value={editingTask.pending_on}
                  onChange={(e) => setEditingTask((p) => (p ? { ...p, pending_on: e.target.value } : p))}
                  className="rounded-xl border bg-white px-3 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={editingTask.status}
                  onChange={(e) => setEditingTask((p) => (p ? { ...p, status: e.target.value } : p))}
                  className="rounded-xl border bg-white px-3 py-2.5 text-sm"
                >
                  {statusOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <select
                  value={editingTask.priority}
                  onChange={(e) => setEditingTask((p) => (p ? { ...p, priority: e.target.value } : p))}
                  className="rounded-xl border bg-white px-3 py-2.5 text-sm"
                >
                  {priorityOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <input
                  type="datetime-local"
                  value={editingTask.deadline}
                  onChange={(e) => setEditingTask((p) => (p ? { ...p, deadline: e.target.value } : p))}
                  className="rounded-xl border bg-white px-3 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="rounded-xl border px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-[#E6007E] px-4 py-2 text-sm font-medium text-white"
                >
                  {isSubmitting ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {editingMember ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/70 bg-white/88 p-5 shadow-[0_24px_56px_rgba(15,23,42,0.18)]">
            <h3 className="text-lg font-semibold text-slate-900">Edit team member</h3>
            <form onSubmit={handleSaveTeamMember} className="mt-3 space-y-3">
              <input
                value={editingMember.name}
                onChange={(e) =>
                  setEditingMember((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                }
                required
                className="w-full rounded-xl border bg-white px-3 py-2.5 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="rounded-xl border px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-[#E6007E] px-4 py-2 text-sm font-medium text-white"
                >
                  {isSubmitting ? "Saving..." : "Save member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {deletingTask ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/70 bg-white/88 p-5 shadow-[0_24px_56px_rgba(15,23,42,0.18)]">
            <h3 className="text-lg font-semibold text-slate-900">Delete task?</h3>
            <p className="mt-1 text-sm text-slate-500">This will permanently remove "{deletingTask.title}".</p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingTask(null)}
                className="rounded-xl border px-4 py-2 text-sm text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteConfirmed()}
                disabled={isSubmitting}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white"
              >
                {isSubmitting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="fixed bottom-4 right-4 z-[60] flex w-full max-w-xs flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-xl border px-4 py-3 text-sm shadow-lg backdrop-blur ${
              t.type === "success"
                ? "border-emerald-200 bg-emerald-50/95 text-emerald-700"
                : "border-rose-200 bg-rose-50/95 text-rose-700"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </main>
  );
}
