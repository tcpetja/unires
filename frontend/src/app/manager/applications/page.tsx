"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileWarning,
  X,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useManagerSite } from "@/components/ManagerSiteContext";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { DOC_TYPE_LABELS, formatDate, labelize } from "@/lib/format";
import type { Application, Room } from "@/lib/types";

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "submitted", label: "Submitted" },
  { id: "under_review", label: "Under Review" },
  { id: "docs_requested", label: "Docs Requested" },
  { id: "waitlisted", label: "Waitlisted" },
  { id: "approved", label: "Approved" },
  { id: "offer_accepted", label: "Offer Accepted" },
  { id: "rejected", label: "Rejected" },
];

export default function ManagerApplicationsPage() {
  const { selectedResidenceId } = useManagerSite();
  const { notify } = useToast();

  const [statusTab, setStatusTab] = useState("all");
  const [fundingFilter, setFundingFilter] = useState("all");
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  // Review drawer state
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
  const [allocatedRoomId, setAllocatedRoomId] = useState("");
  const [managerNote, setManagerNote] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [docComment, setDocComment] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function loadApps() {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedResidenceId) params.set("residence_id", selectedResidenceId);
    if (statusTab !== "all") params.set("status_filter", statusTab);
    if (fundingFilter !== "all") params.set("funding_type", fundingFilter);
    try {
      const res = await apiFetch<{ applications: Application[] }>(
        `/api/manager/applications?${params.toString()}`
      );
      const list = res.applications || [];
      setApplications(list);
      if (selectedApp) {
        const refreshed = list.find((a) => a.id === selectedApp.id);
        if (refreshed) setSelectedApp(refreshed);
      }
    } catch {
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadApps();
  }, [selectedResidenceId, statusTab, fundingFilter]);

  async function openDrawer(app: Application) {
    setSelectedApp(app);
    setAllocatedRoomId(app.allocated_room_id || "");
    setManagerNote(app.manager_notes || "");
    setRejectionReason(app.rejection_reason || "");
    try {
      const rmRes = await apiFetch<{ rooms: Room[] }>(
        `/api/manager/residences/${app.residence_id}/rooms`
      );
      setAvailableRooms(
        (rmRes.rooms || []).filter(
          (r) => r.status === "available" && r.occupied_beds < r.bed_capacity
        )
      );
    } catch {
      setAvailableRooms([]);
    }
  }

  async function previewDoc(appId: string, docId: string) {
    try {
      const res = await apiFetch<{ signed_url: string }>(
        `/api/manager/applications/${appId}/documents/${docId}/signed-url`
      );
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not open document", "error");
    }
  }

  async function reviewDoc(
    appId: string,
    docId: string,
    verification_status: "approved" | "rejected"
  ) {
    setBusy(true);
    try {
      await apiFetch(`/api/manager/applications/${appId}/documents/${docId}`, {
        method: "PATCH",
        body: JSON.stringify({
          verification_status,
          review_comment: docComment[docId] || null,
        }),
      });
      notify(`Document marked ${verification_status}`, "success");
      await loadApps();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not review document", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleTransition(
    targetStatus:
      | "under_review"
      | "docs_requested"
      | "waitlisted"
      | "approved"
      | "rejected"
  ) {
    if (!selectedApp) return;
    if (targetStatus === "rejected" && !rejectionReason.trim()) {
      notify("Please enter a structured rejection reason first.", "error");
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/manager/applications/${selectedApp.id}/transition`, {
        method: "POST",
        body: JSON.stringify({
          status: targetStatus,
          note: managerNote || null,
          rejection_reason: targetStatus === "rejected" ? rejectionReason : null,
          allocated_room_id: targetStatus === "approved" && allocatedRoomId ? allocatedRoomId : null,
        }),
      });
      notify(`Application updated to ${labelize(targetStatus)}`, "success");
      await loadApps();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Status update failed", "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleExportCsv() {
    try {
      const q = selectedResidenceId ? `?residence_id=${encodeURIComponent(selectedResidenceId)}` : "";
      const csvText = await apiFetch<string>(`/api/manager/residents/export.csv${q}`);
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "unires-residents.csv";
      a.click();
      URL.revokeObjectURL(url);
      notify("Exported approved & occupied resident list to CSV", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "CSV export failed", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
            Application Review &amp; Bed Allocation
          </h2>
          <p className="text-sm text-stone-600 mt-0.5">
            Verify funding documents via signed URLs, request missing paperwork, and allocate physical rooms.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={fundingFilter}
            onChange={(e) => setFundingFilter(e.target.value)}
            className="input-field py-2 text-xs w-36"
          >
            <option value="all">All Funding</option>
            <option value="nsfas">NSFAS</option>
            <option value="private">Private</option>
            <option value="bursary">Bursary</option>
          </select>
          <button type="button" onClick={handleExportCsv} className="btn-secondary whitespace-nowrap">
            <Download className="h-4 w-4" /> Export Residents CSV
          </button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusTab(tab.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              statusTab === tab.id
                ? "bg-[#0f4c3a] text-white"
                : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Applications Table */}
      <div className="card-surface overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-stone-500">Loading applications...</div>
        ) : applications.length === 0 ? (
          <div className="p-12 text-center text-sm text-stone-500">
            No applications match this status filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#faf9f6] border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Residence &amp; Room Type</th>
                  <th className="py-3 px-4">Funding</th>
                  <th className="py-3 px-4">Docs</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-stone-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-stone-900">
                        {app.student?.full_name || "Student"}
                      </div>
                      <div className="text-xs text-stone-500">{app.student?.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-stone-900">{app.residence?.name}</div>
                      <div className="text-xs text-stone-500">{app.room_type?.name}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-semibold uppercase text-stone-700">
                        {app.funding_type_snapshot}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-stone-600 tabular-nums">
                      {app.documents?.length || 0} file(s)
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-stone-500">
                      {formatDate(app.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openDrawer(app)}
                        className="btn-secondary py-1.5 px-3 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" /> Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Application Review Slide-Over Drawer */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-stone-900/40"
            onClick={() => setSelectedApp(null)}
          />
          <aside className="relative z-50 w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl border-l border-stone-200 p-6 space-y-6">
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-stone-900">
                    {selectedApp.student?.full_name}
                  </h3>
                  <StatusBadge status={selectedApp.status} />
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  {selectedApp.residence?.name} · {selectedApp.room_type?.name} ·{" "}
                  {selectedApp.academic_year}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="p-1.5 text-stone-500 hover:text-stone-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Student Funding Profile */}
            <div className="rounded-xl border border-stone-200 bg-[#faf9f6] p-4 space-y-2 text-xs">
              <div className="font-semibold text-stone-900 uppercase tracking-wider text-[11px]">
                Student &amp; Funding Profile
              </div>
              <div className="grid grid-cols-2 gap-2 text-stone-700">
                <div>
                  <span className="text-stone-500">Email:</span> {selectedApp.student?.email}
                </div>
                <div>
                  <span className="text-stone-500">Phone:</span> {selectedApp.student?.phone || "—"}
                </div>
                <div>
                  <span className="text-stone-500">Student #:</span>{" "}
                  {selectedApp.student_profile?.student_number || "—"}
                </div>
                <div>
                  <span className="text-stone-500">Funding:</span>{" "}
                  <strong className="uppercase">{selectedApp.funding_type_snapshot}</strong>
                </div>
                {selectedApp.funding_type_snapshot === "nsfas" && (
                  <>
                    <div>
                      <span className="text-stone-500">NSFAS Status:</span>{" "}
                      {labelize(selectedApp.student_profile?.nsfas_status)}
                    </div>
                    <div>
                      <span className="text-stone-500">NSFAS Ref:</span>{" "}
                      {selectedApp.student_profile?.nsfas_reference_number || "—"}
                    </div>
                  </>
                )}
                {selectedApp.funding_type_snapshot === "private" && (
                  <>
                    <div>
                      <span className="text-stone-500">Sponsor:</span>{" "}
                      {selectedApp.student_profile?.sponsor_name || "—"}
                    </div>
                    <div>
                      <span className="text-stone-500">Sponsor Phone:</span>{" "}
                      {selectedApp.student_profile?.sponsor_phone || "—"}
                    </div>
                  </>
                )}
                {selectedApp.funding_type_snapshot === "bursary" && (
                  <div className="col-span-2">
                    <span className="text-stone-500">Bursary Provider:</span>{" "}
                    {selectedApp.student_profile?.bursary_provider || "—"}
                  </div>
                )}
              </div>
            </div>

            {/* Documents with Signed URL Preview & Individual Approve/Reject */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Submitted Documents ({selectedApp.documents?.length || 0})
              </h4>
              {!selectedApp.documents || selectedApp.documents.length === 0 ? (
                <p className="text-xs text-stone-500">No documents attached yet.</p>
              ) : (
                selectedApp.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-xl border border-stone-200 p-3.5 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-stone-900">
                          {DOC_TYPE_LABELS[doc.doc_type] || doc.doc_type}
                        </div>
                        <div className="text-[11px] text-stone-500">{doc.file_name}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={doc.verification_status} />
                        <button
                          type="button"
                          onClick={() => previewDoc(selectedApp.id, doc.id)}
                          className="btn-secondary py-1 px-2 text-[11px]"
                        >
                          Preview <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Optional comment for student..."
                        value={docComment[doc.id] ?? doc.review_comment ?? ""}
                        onChange={(e) =>
                          setDocComment((prev) => ({ ...prev, [doc.id]: e.target.value }))
                        }
                        className="input-field py-1 text-xs flex-1"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => reviewDoc(selectedApp.id, doc.id, "approved")}
                        className="btn-secondary py-1 px-2.5 text-xs text-emerald-800 border-emerald-200 hover:bg-emerald-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => reviewDoc(selectedApp.id, doc.id, "rejected")}
                        className="btn-secondary py-1 px-2.5 text-xs text-red-700 border-red-200 hover:bg-red-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Room Allocation & Decision Controls */}
            <div className="space-y-4 border-t border-stone-200 pt-5">
              <div>
                <label className="label-field">Allocate Specific Room / Bed (on approval)</label>
                <select
                  value={allocatedRoomId}
                  onChange={(e) => setAllocatedRoomId(e.target.value)}
                  className="input-field"
                >
                  <option value="">Auto-assign available room on offer acceptance</option>
                  {availableRooms.map((rm) => (
                    <option key={rm.id} value={rm.id}>
                      {rm.block_or_floor} — Room {rm.room_number} ({rm.room_type?.name},{" "}
                      {rm.bed_capacity - rm.occupied_beds} bed free)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-field">Manager Note / Missing Documents Request</label>
                <textarea
                  rows={2}
                  value={managerNote}
                  onChange={(e) => setManagerNote(e.target.value)}
                  placeholder="e.g. Please upload your 2026 NSFAS confirmation letter..."
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition("approved")}
                  className="btn-primary"
                >
                  <CheckCircle2 className="h-4 w-4" /> Approve &amp; Offer Bed
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition("docs_requested")}
                  className="btn-secondary text-orange-800 border-orange-200 hover:bg-orange-50"
                >
                  <FileWarning className="h-4 w-4" /> Request Docs
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition("under_review")}
                  className="btn-secondary"
                >
                  Mark Under Review
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition("waitlisted")}
                  className="btn-secondary"
                >
                  Move to Waitlist
                </button>
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50/60 p-3.5 space-y-2.5">
                <label className="label-field text-red-900">
                  Reject Application (structured reason required)
                </label>
                <input
                  type="text"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Residence capacity reached for 2026 / Unverified funding"
                  className="input-field"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition("rejected")}
                  className="btn-secondary w-full text-red-700 border-red-300 hover:bg-red-100"
                >
                  <XCircle className="h-4 w-4" /> Reject Application
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
