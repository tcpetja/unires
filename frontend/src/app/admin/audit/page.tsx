"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Megaphone, ScrollText, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { formatDateTime } from "@/lib/format";
import type { Announcement, AuditLog } from "@/lib/types";

const PAGE_SIZE = 15;

export default function AdminAuditPage() {
  const { notify } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [entityType, setEntityType] = useState("all");
  const [page, setPage] = useState(1);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<"all" | "student" | "res_manager">("all");
  const [severity, setSeverity] = useState<"info" | "warning" | "success">("info");

  async function loadData() {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (entityType !== "all") params.set("entity_type", entityType);
    try {
      const [lRes, aRes] = await Promise.all([
        apiFetch<{ audit_logs: AuditLog[] }>(`/api/admin/audit-logs?${params.toString()}`),
        apiFetch<{ announcements: Announcement[] }>("/api/admin/announcements"),
      ]);
      setLogs(lRes.audit_logs || []);
      setAnnouncements(aRes.announcements || []);
      setPage(1);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [q, entityType]);

  async function handlePublishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/announcements", {
        method: "POST",
        body: JSON.stringify({ title, message, audience, severity, is_active: true }),
      });
      notify("Platform banner announcement published!", "success");
      setTitle("");
      setMessage("");
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not publish announcement", "error");
    }
  }

  async function toggleAnnouncement(ann: Announcement) {
    await apiFetch(`/api/admin/announcements/${ann.id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_active: !ann.is_active }),
    });
    await loadData();
  }

  async function deleteAnnouncement(id: string) {
    await apiFetch(`/api/admin/announcements/${id}`, { method: "DELETE" });
    await loadData();
  }

  const totalPages = Math.max(1, Math.ceil(logs.length / PAGE_SIZE));
  const pagedLogs = useMemo(
    () => logs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [logs, page]
  );

  return (
    <div className="space-y-8">
      {/* Banner Announcements */}
      <section className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handlePublishAnnouncement}
          className="lg:col-span-5 card-surface p-5 space-y-3.5"
        >
          <h2 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-emerald-700" /> Publish Banner Announcement
          </h2>
          <div>
            <label className="label-field">Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. NSFAS Cutoff Reminder"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Message</label>
            <textarea
              required
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Clear message shown at the top of targeted portals..."
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-field">Audience</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as "all" | "student" | "res_manager")}
                className="input-field"
              >
                <option value="all">All Users</option>
                <option value="student">Students Only</option>
                <option value="res_manager">Managers Only</option>
              </select>
            </div>
            <div>
              <label className="label-field">Tone</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as "info" | "warning" | "success")}
                className="input-field"
              >
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="success">Success</option>
              </select>
            </div>
          </div>
          <button type="submit" className="btn-primary w-full">
            Publish Announcement
          </button>
        </form>

        <div className="lg:col-span-7 card-surface p-5 space-y-3">
          <h3 className="font-semibold text-sm text-slate-900">
            Active &amp; Past Announcements ({announcements.length})
          </h3>
          <div className="space-y-2.5">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{a.title}</span>
                    <StatusBadge
                      status={a.is_active ? "active" : "closed"}
                      label={a.is_active ? "Active" : "Hidden"}
                    />
                    <span className="text-[11px] text-slate-500">Audience: {a.audience}</span>
                  </div>
                  <p className="text-slate-600">{a.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleAnnouncement(a)}
                    className="btn-secondary btn-compact text-xs px-2.5"
                  >
                    {a.is_active ? "Hide" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAnnouncement(a.id)}
                    className="p-2 text-slate-400 hover:text-rose-600 rounded-lg"
                    aria-label="Delete announcement"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Immutable Audit Logs */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900">
              Immutable Audit Log
            </h2>
            <p className="text-xs text-slate-500">
              Searchable record of admin verifications, manager transitions, and student offer acceptances.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 sm:flex-initial sm:w-56">
              <Search className="h-4 w-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search action or actor..."
                className="input-field"
                style={{ paddingLeft: "2.25rem" }}
              />
            </div>
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="input-field w-40"
              aria-label="Filter by entity"
            >
              <option value="all">All Entities</option>
              <option value="application">Application</option>
              <option value="residence">Residence</option>
              <option value="organization">Organization</option>
              <option value="profile">User Profile</option>
              <option value="support_ticket">Support Ticket</option>
              <option value="announcement">Announcement</option>
            </select>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : pagedLogs.length === 0 ? (
          <EmptyState
            icon={<ScrollText className="h-6 w-6" />}
            title="No audit events found"
            description="Platform moderation actions, offer acceptances, and admin decisions appear here automatically."
          />
        ) : (
          <>
            {/* Mobile stacked cards */}
            <div className="md:hidden space-y-3">
              {pagedLogs.map((log) => (
                <div key={log.id} className="card-surface p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900">{log.action}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                      {log.entity_type}
                    </span>
                  </div>
                  <div className="text-slate-600 truncate">
                    {log.actor?.email || log.actor_id || "System"} ({log.actor_role || "system"})
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    {formatDateTime(log.created_at)}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop sticky table */}
            <div className="hidden md:block card-surface overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Timestamp</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Entity</th>
                      <th className="py-3 px-4">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap tabular-nums">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {log.actor?.email || log.actor_id || "System"}
                          </div>
                          <div className="text-[11px] text-slate-500">{log.actor_role}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-800">{log.action}</td>
                        <td className="py-3 px-4 text-slate-600">{log.entity_type}</td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">
                          {JSON.stringify(log.details)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="tabular-nums">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, logs.length)} of{" "}
                {logs.length} events
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary btn-compact px-2.5 text-xs"
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <span className="tabular-nums font-medium">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary btn-compact px-2.5 text-xs"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
