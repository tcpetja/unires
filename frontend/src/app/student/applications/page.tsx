"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BedDouble,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  FileWarning,
  Upload,
  XCircle,
} from "lucide-react";
import { apiFetch, uploadDirectToSignedUrl, validateUploadFile } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { DOC_TYPE_LABELS, formatDateTime, formatZar, labelize } from "@/lib/format";
import type { Application } from "@/lib/types";

export default function StudentApplicationsPage() {
  const { notify } = useToast();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [reuploadDocType, setReuploadDocType] = useState<Record<string, string>>({});

  async function loadApplications() {
    try {
      const res = await apiFetch<{ applications: Application[] }>("/api/student/applications");
      setApplications(res.applications || []);
    } catch {
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadApplications();
  }, []);

  async function handleAcceptOffer(appId: string) {
    setBusyAppId(appId);
    try {
      await apiFetch(`/api/student/applications/${appId}/accept-offer`, { method: "POST" });
      notify("Offer accepted! Your bed has been atomically reserved.", "success");
      await loadApplications();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not accept offer", "error");
    } finally {
      setBusyAppId(null);
    }
  }

  async function handleDeclineOffer(appId: string) {
    setBusyAppId(appId);
    try {
      await apiFetch(`/api/student/applications/${appId}/decline-offer`, { method: "POST" });
      notify("Application withdrawn.", "info");
      await loadApplications();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not decline offer", "error");
    } finally {
      setBusyAppId(null);
    }
  }

  async function handlePreviewDoc(docId: string) {
    try {
      const res = await apiFetch<{ signed_url: string }>(
        `/api/student/documents/${docId}/signed-url`
      );
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not open document", "error");
    }
  }

  async function handleReupload(appId: string, file: File, explicitDocType?: string) {
    const validationErr = validateUploadFile(file, "student-docs");
    if (validationErr) {
      notify(validationErr, "error");
      return;
    }
    const docType = explicitDocType || reuploadDocType[appId] || "nsfas_approval_letter";
    setBusyAppId(appId);
    setUploadProgress(0);
    try {
      const signed = await apiFetch<{ signed_url: string; file_path: string }>(
        "/api/student/documents/upload-url",
        {
          method: "POST",
          body: JSON.stringify({ filename: file.name, content_type: file.type }),
        }
      );
      await uploadDirectToSignedUrl(signed.signed_url, file, setUploadProgress);
      await apiFetch("/api/student/documents", {
        method: "POST",
        body: JSON.stringify({
          application_id: appId,
          doc_type: docType,
          file_name: file.name,
          file_path: signed.file_path,
        }),
      });
      notify("Document uploaded and application returned to review.", "success");
      await loadApplications();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setBusyAppId(null);
      setUploadProgress(0);
    }
  }

  if (loading) {
    return <TableSkeleton rows={4} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
            My Applications
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Track status timelines, re-upload rejected or missing documents inline, and accept room offers.
          </p>
        </div>
        <Link href="/residences" className="btn-primary self-start sm:self-auto">
          Apply to Another Residence
        </Link>
      </div>

      {applications.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No applications yet"
          description="Browse verified residences near your university campus to submit your first application."
          actionLabel="Browse verified residences"
          actionHref="/residences"
        />
      ) : (
        <div className="space-y-5">
          {applications.map((app) => {
            const canAccept = ["approved", "conditionally_approved"].includes(app.status);
            const canWithdraw = !["offer_accepted", "rejected", "withdrawn"].includes(app.status);
            const isBusy = busyAppId === app.id;

            return (
              <article key={app.id} className="card-surface p-5 sm:p-6 space-y-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900">
                        {app.residence?.name || "Residence"}
                      </h3>
                      <StatusBadge status={app.status} />
                      <span className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-xs font-semibold uppercase text-slate-700">
                        {app.funding_type_snapshot}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mt-1 tabular-nums">
                      {app.room_type?.name} ·{" "}
                      <strong className="text-slate-900">
                        {formatZar(app.room_type?.monthly_rate_zar)}/mo
                      </strong>{" "}
                      · Academic Year {app.academic_year}
                    </p>
                    {app.allocated_room && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
                        <BedDouble className="h-3.5 w-3.5" />
                        Allocated Unit: {app.allocated_room.block_or_floor} — Room{" "}
                        {app.allocated_room.room_number}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {canAccept && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAcceptOffer(app.id)}
                        className="btn-primary"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {isBusy ? "Confirming..." : "Accept Offer & Reserve Bed"}
                      </button>
                    )}
                    {canWithdraw && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeclineOffer(app.id)}
                        className="btn-secondary text-rose-700 border-rose-200 hover:bg-rose-50"
                      >
                        <XCircle className="h-4 w-4" />
                        {canAccept ? "Decline Offer" : "Withdraw"}
                      </button>
                    )}
                  </div>
                </div>

                {app.rejection_reason && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
                    <strong>Rejection reason:</strong> {app.rejection_reason}
                  </div>
                )}

                {app.status === "docs_requested" && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                    <div className="flex items-start gap-2 text-xs text-amber-950">
                      <FileWarning className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <strong>Action required — Manager requested documents:</strong>{" "}
                        {app.manager_notes || "Please upload the requested supporting documents below."}
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <select
                        value={reuploadDocType[app.id] || "nsfas_approval_letter"}
                        onChange={(e) =>
                          setReuploadDocType((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        className="input-field sm:max-w-xs"
                      >
                        {Object.entries(DOC_TYPE_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                      <label className="btn-primary cursor-pointer">
                        <Upload className="h-4 w-4" />
                        {isBusy && uploadProgress > 0
                          ? `Uploading ${uploadProgress}%`
                          : "Upload Requested File"}
                        <input
                          type="file"
                          accept=".pdf,image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={isBusy}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleReupload(app.id, f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}

                <div className="grid gap-6 lg:grid-cols-2 pt-4 border-t border-slate-100">
                  {/* Document Checklist with Inline Re-upload Beside Rejected Items */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                      Submitted Documents ({app.documents?.length || 0})
                    </h4>
                    {!app.documents || app.documents.length === 0 ? (
                      <p className="text-xs text-slate-500">No documents linked yet.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {app.documents.map((doc) => {
                          const isRejected = doc.verification_status === "rejected";
                          return (
                            <div
                              key={doc.id}
                              className={`rounded-xl border px-3.5 py-3 text-xs space-y-2 ${
                                isRejected
                                  ? "border-rose-200 bg-rose-50/50"
                                  : "border-slate-200 bg-slate-50/60"
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate">
                                    {DOC_TYPE_LABELS[doc.doc_type] || doc.doc_type}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {doc.file_name}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <StatusBadge status={doc.verification_status} />
                                  <button
                                    type="button"
                                    onClick={() => handlePreviewDoc(doc.id)}
                                    className="text-emerald-700 hover:underline inline-flex items-center gap-0.5 font-semibold"
                                  >
                                    View <ExternalLink className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>

                              {doc.review_comment && (
                                <p className="text-[11px] text-rose-800 font-medium">
                                  Manager comment: {doc.review_comment}
                                </p>
                              )}

                              {isRejected && (
                                <label className="btn-primary btn-compact text-xs cursor-pointer inline-flex">
                                  <Upload className="h-3.5 w-3.5" />
                                  {isBusy ? `Uploading ${uploadProgress}%` : "Re-upload Replacement"}
                                  <input
                                    type="file"
                                    accept=".pdf,image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    disabled={isBusy}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleReupload(app.id, f, doc.doc_type);
                                      e.target.value = "";
                                    }}
                                  />
                                </label>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Live Status Timeline */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                      Status Timeline
                    </h4>
                    <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
                      {(app.status_history || []).map((entry, idx) => (
                        <li key={idx} className="relative text-xs">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-emerald-700 ring-4 ring-white" />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {labelize(entry.status)}
                            </span>
                            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" />
                              {formatDateTime(entry.timestamp)}
                            </span>
                          </div>
                          {entry.note && <p className="text-slate-600 mt-0.5">{entry.note}</p>}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
