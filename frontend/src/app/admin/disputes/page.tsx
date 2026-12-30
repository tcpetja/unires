"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, LifeBuoy } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { formatDateTime, labelize } from "@/lib/format";
import type { SupportTicket } from "@/lib/types";

const STATUS_PILLS = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "in_progress", label: "In Progress" },
  { id: "resolved", label: "Resolved" },
  { id: "closed", label: "Closed" },
];

function AdminDisputesContent() {
  const searchParams = useSearchParams();
  const { notify } = useToast();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "all");
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function loadTickets() {
    setLoading(true);
    const q = statusFilter !== "all" ? `?status_filter=${statusFilter}` : "";
    try {
      const res = await apiFetch<{ tickets: SupportTicket[] }>(`/api/admin/tickets${q}`);
      setTickets(res.tickets || []);
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTickets();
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
    <div className="space-y-5">
      <div>
        <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
          Disputes &amp; Support Center
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Review student complaints, NSFAS queries, and residence manager escalations.
        </p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {STATUS_PILLS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setStatusFilter(p.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap min-h-[38px] transition-colors ${
              statusFilter === p.id
                ? "bg-emerald-700 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={<LifeBuoy className="h-6 w-6" />}
          title="No support tickets in this queue"
          description="Student disputes and manager escalations will appear here as soon as they are raised."
          actionLabel={statusFilter !== "all" ? "View All Tickets" : undefined}
          onAction={statusFilter !== "all" ? () => setStatusFilter("all") : undefined}
        />
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => (
            <div key={t.id} className="card-surface p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900">{t.subject}</h3>
                    <StatusBadge status={t.status} />
                    <span className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {labelize(t.category)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    Raised by {t.creator?.full_name} ({t.creator?.email} · {labelize(t.creator?.role)}) ·{" "}
                    {formatDateTime(t.created_at)}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateTicket(t.id, "in_progress")}
                    className="btn-secondary btn-compact text-xs"
                  >
                    In Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTicket(t.id, "resolved")}
                    className="btn-primary btn-compact text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                  </button>
                </div>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{t.description}</p>
              <input
                type="text"
                placeholder="Resolution notes sent to the ticket author..."
                value={notes[t.id] ?? t.resolution_notes ?? ""}
                onChange={(e) => setNotes((prev) => ({ ...prev, [t.id]: e.target.value }))}
                className="input-field"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminDisputesPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={4} />}>
      <AdminDisputesContent />
    </Suspense>
  );
}
