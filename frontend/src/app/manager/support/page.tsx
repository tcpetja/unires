"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useManagerSite } from "@/components/ManagerSiteContext";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import type { SupportTicket } from "@/lib/types";

export default function ManagerSupportPage() {
  const { organizations, residences } = useManagerSite();
  const { notify } = useToast();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState("");
  const [residenceId, setResidenceId] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadTickets() {
    const res = await apiFetch<{ tickets: SupportTicket[] }>("/api/manager/tickets");
    setTickets(res.tickets || []);
  }

  useEffect(() => {
    loadTickets().catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/api/manager/tickets", {
        method: "POST",
        body: JSON.stringify({
          subject,
          residence_id: residenceId || null,
          description,
          category: "manager_escalation",
          priority: "high",
        }),
      });
      setSubject("");
      setDescription("");
      notify("Escalation submitted to Platform Admin.", "success");
      await loadTickets();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not submit ticket", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="lg:col-span-5 card-surface p-5 sm:p-6 space-y-4">
        <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900">
          Organization Verification Status
        </h2>
        {organizations.map((org) => (
          <div key={org.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-slate-900">{org.business_name}</span>
              <StatusBadge status={org.verification_status} />
            </div>
            <div className="text-slate-600">Registration #: {org.registration_number || "Not provided"}</div>
            <div className="text-slate-600">Contact: {org.contact_email || "—"}</div>
            {org.verification_notes && (
              <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-slate-700">
                <strong>Admin note:</strong> {org.verification_notes}
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="lg:col-span-7 space-y-5">
        <form onSubmit={handleSubmit} className="card-surface p-5 sm:p-6 space-y-4">
          <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900">
            Escalate an Issue to Platform Admin
          </h2>
          <div>
            <label className="label-field">Subject</label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Urgent NSFAS certificate re-verification"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Related Residence (optional)</label>
            <select
              value={residenceId}
              onChange={(e) => setResidenceId(e.target.value)}
              className="input-field"
            >
              <option value="">None / General</option>
              {residences.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field">Description</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field"
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="h-4 w-4" /> Submit Escalation
          </button>
        </form>

        <div className="card-surface p-5 sm:p-6 space-y-3">
          <h3 className="font-semibold text-sm text-slate-900">My Escalations</h3>
          {tickets.length === 0 ? (
            <p className="text-xs text-slate-500">No escalations logged.</p>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{t.subject}</span>
                  <StatusBadge status={t.status} />
                </div>
                <p className="text-slate-600">{t.description}</p>
                {t.resolution_notes && (
                  <p className="text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 mt-1">
                    <strong>Resolution:</strong> {t.resolution_notes}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
