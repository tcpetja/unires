"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCheck, Send } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { formatDateTime } from "@/lib/format";
import type { NotificationItem, SupportTicket } from "@/lib/types";

export default function StudentSupportPage() {
  const { notify } = useToast();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("application_dispute");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadAll() {
    const [nRes, tRes] = await Promise.all([
      apiFetch<{ notifications: NotificationItem[] }>("/api/me/notifications"),
      apiFetch<{ tickets: SupportTicket[] }>("/api/student/tickets"),
    ]);
    setNotifications(nRes.notifications || []);
    setTickets(tRes.tickets || []);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  async function markAllRead() {
    await apiFetch("/api/me/notifications/read-all", { method: "POST" });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    notify("All notifications marked as read", "info");
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/api/student/tickets", {
        method: "POST",
        body: JSON.stringify({ subject, category, description, priority: "normal" }),
      });
      setSubject("");
      setDescription("");
      notify("Support ticket submitted to UniRes platform team.", "success");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not submit ticket", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="lg:col-span-6 card-surface p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900 flex items-center gap-2">
            <Bell className="h-4 w-4 text-emerald-700" /> Notifications
          </h2>
          <button type="button" onClick={markAllRead} className="btn-secondary btn-compact text-xs">
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </button>
        </div>

        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No notifications yet.</p>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  n.is_read
                    ? "border-slate-200 bg-white text-slate-600"
                    : "border-emerald-200 bg-emerald-50/50 text-slate-900"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{n.title}</span>
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                    {formatDateTime(n.created_at)}
                  </span>
                </div>
                <p className="mt-1">{n.body}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="lg:col-span-6 space-y-6">
        <form onSubmit={handleCreateTicket} className="card-surface p-5 sm:p-6 space-y-4">
          <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900">
            Raise a Dispute or Support Ticket
          </h2>
          <div>
            <label className="label-field" htmlFor="ticket-subject">
              Subject
            </label>
            <input
              id="ticket-subject"
              required
              minLength={3}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. NSFAS top-up fee clarification"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field" htmlFor="ticket-category">
              Category
            </label>
            <select
              id="ticket-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
            >
              <option value="application_dispute">Application Dispute</option>
              <option value="nsfas_issue">NSFAS Funding / Accreditation Issue</option>
              <option value="billing">Deposit / Billing Question</option>
              <option value="maintenance">Residence Condition / Maintenance</option>
              <option value="general">General Support</option>
            </select>
          </div>
          <div>
            <label className="label-field" htmlFor="ticket-desc">
              Details
            </label>
            <textarea
              id="ticket-desc"
              required
              minLength={5}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what happened and include any relevant residence or reference info..."
              className="input-field"
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="h-4 w-4" />
            {submitting ? "Sending..." : "Submit Ticket"}
          </button>
        </form>

        <div className="card-surface p-5 sm:p-6 space-y-3">
          <h3 className="font-semibold text-sm text-slate-900">My Support Tickets</h3>
          {tickets.length === 0 ? (
            <p className="text-xs text-slate-500">No tickets raised yet.</p>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{t.subject}</span>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="text-slate-600">{t.description}</p>
                  {t.resolution_notes && (
                    <div className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-emerald-900">
                      <strong>Resolution:</strong> {t.resolution_notes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
