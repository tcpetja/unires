"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { formatDateTime, labelize } from "@/lib/format";
import type { SupportTicket } from "@/lib/types";

export default function AdminDisputesPage() {
  const { notify } = useToast();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function loadTickets() {
    const q = statusFilter !== "all" ? `?status_filter=${statusFilter}` : "";
    const res = await apiFetch<{ tickets: SupportTicket[] }>(`/api/admin/tickets${q}`);
    setTickets(res.tickets || []);
  }

  useEffect(() => {
    loadTickets().catch(() => {});
  }, [statusFilter]);

  async function updateTicket(ticketId: string, status: "in_progress" | "resolved" | "closed") {
    try {
      await apiFetch(`/api/admin/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify({ status, resolution_notes: notes[ticketId] || null }),
      });
      notify(`Ticket marked ${labelize(status)}`, "success");
      await loadTickets();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update ticket", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
            Disputes &amp; Support Center
          </h2>
          <p className="text-sm text-stone-600 mt-0.5">
            Review student complaints, NSFAS queries, and residence manager escalations.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field sm:w-44"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {tickets.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-stone-500">
          No support tickets in this view.
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => (
            <div key={t.id} className="card-surface p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-stone-900">{t.subject}</h3>
                    <StatusBadge status={t.status} />
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700">
                      {labelize(t.category)}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Raised by {t.creator?.full_name} ({t.creator?.email} · {labelize(t.creator?.role)}
                    ) · {formatDateTime(t.created_at)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => updateTicket(t.id, "in_progress")}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    In Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTicket(t.id, "resolved")}
                    className="btn-primary py-1.5 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                  </button>
                </div>
              </div>
              <p className="text-sm text-stone-700">{t.description}</p>
              <input
                type="text"
                placeholder="Resolution notes sent to the ticket author..."
                value={notes[t.id] ?? t.resolution_notes ?? ""}
                onChange={(e) => setNotes((prev) => ({ ...prev, [t.id]: e.target.value }))}
                className="input-field py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
