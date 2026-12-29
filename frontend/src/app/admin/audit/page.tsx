"use client";

import { useEffect, useState } from "react";
import { Megaphone, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { formatDateTime } from "@/lib/format";
import type { Announcement, AuditLog } from "@/lib/types";

export default function AdminAuditPage() {
  const { notify } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [q, setQ] = useState("");
  const [entityType, setEntityType] = useState("all");

  // New announcement
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<"all" | "student" | "res_manager">("all");
  const [severity, setSeverity] = useState<"info" | "warning" | "success">("info");

  async function loadData() {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (entityType !== "all") params.set("entity_type", entityType);
    const [lRes, aRes] = await Promise.all([
      apiFetch<{ audit_logs: AuditLog[] }>(`/api/admin/audit-logs?${params.toString()}`),
      apiFetch<{ announcements: Announcement[] }>("/api/admin/announcements"),
    ]);
    setLogs(lRes.audit_logs || []);
    setAnnouncements(aRes.announcements || []);
  }

  useEffect(() => {
    loadData().catch(() => {});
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

  return (
    <div className="space-y-8">
      {/* Banner Announcements */}
      <section className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handlePublishAnnouncement}
          className="lg:col-span-5 card-surface p-5 space-y-3.5"
        >
          <h2 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-stone-900 flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#0f4c3a]" /> Publish Banner Announcement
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
          <h3 className="font-semibold text-sm text-stone-900">
            Active &amp; Past Announcements ({announcements.length})
          </h3>
          <div className="space-y-2.5">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-stone-200 bg-[#faf9f6] p-3.5 text-xs flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-stone-900">{a.title}</span>
                    <StatusBadge status={a.is_active ? "active" : "closed"} label={a.is_active ? "Active" : "Hidden"} />
                    <span className="text-[11px] text-stone-500">Audience: {a.audience}</span>
                  </div>
                  <p className="text-stone-600">{a.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleAnnouncement(a)}
                    className="btn-secondary py-1 px-2 text-[11px]"
                  >
                    {a.is_active ? "Hide" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAnnouncement(a.id)}
                    className="text-stone-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Immutable Audit Logs */}
      <section className="card-surface p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-stone-900">
              Immutable Audit Log
            </h2>
            <p className="text-xs text-stone-500">
              Searchable record of admin verifications, manager transitions, and student offer acceptances.
            </p>
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search action or actor..."
                className="input-field py-1.5 text-xs"
                style={{ paddingLeft: "2rem" }}
              />
            </div>
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="input-field py-1.5 text-xs w-40"
            >
              <option value="all">All Entities</option>
              <option value="application">Application</option>
              <option value="residence">Residence</option>
              <option value="organization">Organization</option>
              <option value="support_ticket">Support Ticket</option>
              <option value="announcement">Announcement</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="py-2.5 pr-4">Timestamp</th>
                <th className="py-2.5 pr-4">Actor</th>
                <th className="py-2.5 pr-4">Action</th>
                <th className="py-2.5 pr-4">Entity</th>
                <th className="py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4 text-stone-500 whitespace-nowrap">
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="py-2.5 pr-4">
                    <div className="font-medium text-stone-900">
                      {log.actor?.email || log.actor_id || "System"}
                    </div>
                    <div className="text-[11px] text-stone-500">{log.actor_role}</div>
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-stone-800">{log.action}</td>
                  <td className="py-2.5 pr-4 text-stone-600">{log.entity_type}</td>
                  <td className="py-2.5 text-stone-500 max-w-xs truncate">
                    {JSON.stringify(log.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
