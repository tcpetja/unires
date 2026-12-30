"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FileCheck2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SlideOver } from "@/components/ui/SlideOver";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ToastProvider";
import type { Organization, Residence } from "@/lib/types";

function AdminVerificationsContent() {
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const initialTab =
    searchParams.get("tab") === "nsfas"
      ? "nsfas"
      : searchParams.get("tab") === "listings"
      ? "listings"
      : "orgs";

  const [tab, setTab] = useState<"orgs" | "nsfas" | "listings">(initialTab);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [nsfasQueue, setNsfasQueue] = useState<Residence[]>([]);
  const [listings, setListings] = useState<Residence[]>([]);
  const [loading, setLoading] = useState(true);

  // Drawer review state
  const [reviewOrg, setReviewOrg] = useState<Organization | null>(null);
  const [reviewNsfas, setReviewNsfas] = useState<Residence | null>(null);
  const [reviewListing, setReviewListing] = useState<Residence | null>(null);
  const [certSignedUrl, setCertSignedUrl] = useState<string | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [oRes, nRes, lRes] = await Promise.all([
        apiFetch<{ organizations: Organization[] }>("/api/admin/verifications/organizations"),
        apiFetch<{ residences: Residence[] }>("/api/admin/verifications/nsfas"),
        apiFetch<{ residences: Residence[] }>("/api/admin/verifications/residences"),
      ]);
      setOrgs(oRes.organizations || []);
      setNsfasQueue(nRes.residences || []);
      setListings(lRes.residences || []);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function openNsfasDrawer(res: Residence) {
    setReviewNsfas(res);
    setDecisionNote("");
    setCertSignedUrl(null);
    if (res.nsfas_certificate_path) {
      try {
        const urlRes = await apiFetch<{ signed_url: string }>(
          `/api/admin/verifications/nsfas/${res.id}/certificate-url`
        );
        setCertSignedUrl(urlRes.signed_url);
      } catch {
        setCertSignedUrl(null);
      }
    }
  }

  async function decideOrg(decision: "verified" | "rejected" | "suspended") {
    if (!reviewOrg) return;
    if (decision !== "verified" && !decisionNote.trim()) {
      notify("A written reason is required when rejecting or suspending an organization.", "error");
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/admin/verifications/organizations/${reviewOrg.id}`, {
        method: "POST",
        body: JSON.stringify({ decision, notes: decisionNote.trim() || null }),
      });
      notify(`Organization marked ${decision} (logged to audit trail).`, "success");
      setReviewOrg(null);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setBusy(false);
    }
  }

  async function decideNsfas(decision: "verified" | "rejected") {
    if (!reviewNsfas) return;
    if (decision === "rejected" && !decisionNote.trim()) {
      notify("Please enter a mandatory rejection reason for the audit log.", "error");
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/admin/verifications/nsfas/${reviewNsfas.id}`, {
        method: "POST",
        body: JSON.stringify({ decision, notes: decisionNote.trim() || null }),
      });
      notify(
        decision === "verified"
          ? "Official NSFAS Verified badge granted!"
          : "NSFAS accreditation rejected and logged.",
        "success"
      );
      setReviewNsfas(null);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setBusy(false);
    }
  }

  async function moderateListing(listing_status: "published" | "draft" | "suspended") {
    if (!reviewListing) return;
    if (listing_status !== "published" && !decisionNote.trim()) {
      notify("Please include feedback notes when returning to draft or suspending.", "error");
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/admin/verifications/residences/${reviewListing.id}`, {
        method: "POST",
        body: JSON.stringify({ listing_status, notes: decisionNote.trim() || null }),
      });
      notify(`Listing status updated to ${listing_status}.`, "success");
      setReviewListing(null);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Moderation failed", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
          Verification &amp; Moderation Queues
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Inspect operator details, audit uploaded NSFAS certificates via signed URLs, and moderate published listings.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: "orgs", label: `Organizations (${orgs.length})` },
            { id: "nsfas", label: `NSFAS Certificates (${nsfasQueue.length})` },
            { id: "listings", label: `Residence Listings (${listings.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap min-h-[40px] transition-colors ${
              tab === t.id
                ? "bg-emerald-700 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : (
        <>
          {tab === "orgs" && (
            orgs.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="h-6 w-6" />}
                title="No operator organizations yet"
                description="Newly registered residence manager organizations will queue here for verification."
              />
            ) : (
              <div className="space-y-3">
                {orgs.map((org) => (
                  <div
                    key={org.id}
                    className="card-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900">{org.business_name}</h3>
                        <StatusBadge status={org.verification_status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Owner: {org.owner?.full_name} ({org.owner?.email}) · CIPC:{" "}
                        {org.registration_number || "Not provided"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewOrg(org);
                        setDecisionNote(org.verification_notes || "");
                      }}
                      className="btn-secondary shrink-0"
                    >
                      <Eye className="h-4 w-4" /> Review
                    </button>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === "nsfas" && (
            nsfasQueue.length === 0 ? (
              <EmptyState
                icon={<FileCheck2 className="h-6 w-6" />}
                title="No NSFAS certificates waiting"
                description="When residence managers upload NSFAS accreditation PDFs, they appear here for verification."
              />
            ) : (
              <div className="space-y-3">
                {nsfasQueue.map((res) => (
                  <div
                    key={res.id}
                    className="card-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900">{res.name}</h3>
                        <StatusBadge status={res.nsfas_verification_status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {res.organization?.business_name} · {res.campus?.university?.short_code}{" "}
                        {res.campus?.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openNsfasDrawer(res)}
                      className="btn-primary shrink-0"
                    >
                      <ShieldCheck className="h-4 w-4" /> Inspect Certificate
                    </button>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === "listings" && (
            listings.length === 0 ? (
              <EmptyState
                icon={<FileCheck2 className="h-6 w-6" />}
                title="No residence listings to moderate"
                description="Submitted residence properties will appear here before going live in the public directory."
              />
            ) : (
              <div className="space-y-3">
                {listings.map((res) => (
                  <div
                    key={res.id}
                    className="card-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900">{res.name}</h3>
                        <StatusBadge status={res.listing_status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {res.organization?.business_name} · {res.address}, {res.city}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewListing(res);
                        setDecisionNote("");
                      }}
                      className="btn-secondary shrink-0"
                    >
                      <Eye className="h-4 w-4" /> Moderate
                    </button>
                  </div>
                ))}
              </div>
            )
          )}
        </>
      )}

      {/* Organization Verification Drawer */}
      <SlideOver
        open={Boolean(reviewOrg)}
        onClose={() => setReviewOrg(null)}
        title={reviewOrg?.business_name || "Organization Verification"}
        subtitle={`Owner: ${reviewOrg?.owner?.full_name || ""} (${reviewOrg?.owner?.email || ""})`}
        badge={reviewOrg ? <StatusBadge status={reviewOrg.verification_status} /> : undefined}
      >
        {reviewOrg && (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1.5">
              <div><span className="text-slate-500">Registration #:</span> <strong>{reviewOrg.registration_number || "Not provided"}</strong></div>
              <div><span className="text-slate-500">Contact Email:</span> {reviewOrg.contact_email || reviewOrg.owner?.email}</div>
              <div><span className="text-slate-500">Contact Phone:</span> {reviewOrg.contact_phone || reviewOrg.owner?.phone || "—"}</div>
            </div>

            <div>
              <label className="label-field">
                Verification / Rejection Notes (mandatory for Reject or Suspend)
              </label>
              <textarea
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Explain compliance verification outcome or what must be corrected..."
                className="input-field"
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => decideOrg("verified")}
                className="btn-primary"
              >
                <CheckCircle2 className="h-4 w-4" /> Approve &amp; Verify
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => decideOrg("rejected")}
                className="btn-secondary text-rose-700 border-rose-200 hover:bg-rose-50"
              >
                <XCircle className="h-4 w-4" /> Reject
              </button>
            </div>
          </div>
        )}
      </SlideOver>

      {/* NSFAS Certificate Side-by-Side Verification Drawer */}
      <SlideOver
        open={Boolean(reviewNsfas)}
        onClose={() => setReviewNsfas(null)}
        title={reviewNsfas?.name || "NSFAS Accreditation Review"}
        subtitle={reviewNsfas?.organization?.business_name}
        badge={reviewNsfas ? <StatusBadge status={reviewNsfas.nsfas_verification_status} /> : undefined}
        size="xl"
      >
        {reviewNsfas && (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Uploaded NSFAS Accreditation Certificate (Private Signed URL)
                </span>
                {certSignedUrl && (
                  <a
                    href={certSignedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary btn-compact text-xs"
                  >
                    Open Full File <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {certSignedUrl ? (
                <div className="rounded-lg border border-slate-200 bg-white overflow-hidden h-72">
                  <iframe
                    src={certSignedUrl}
                    title="NSFAS Certificate Preview"
                    className="w-full h-full"
                  />
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-6 text-center">
                  {reviewNsfas.nsfas_certificate_path
                    ? "Loading short-lived signed certificate URL..."
                    : "No certificate file attached."}
                </p>
              )}
            </div>

            <div>
              <label className="label-field">
                Audit Note (mandatory when rejecting or revoking NSFAS Verified badge)
              </label>
              <textarea
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Record NSFAS accreditation reference or reason for rejection..."
                className="input-field"
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => decideNsfas("verified")}
                className="btn-primary"
              >
                <ShieldCheck className="h-4 w-4" /> Grant NSFAS Verified Badge
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => decideNsfas("rejected")}
                className="btn-secondary text-rose-700 border-rose-200 hover:bg-rose-50"
              >
                <XCircle className="h-4 w-4" /> Reject / Revoke Badge
              </button>
            </div>
          </div>
        )}
      </SlideOver>

      {/* Listing Moderation Drawer */}
      <SlideOver
        open={Boolean(reviewListing)}
        onClose={() => setReviewListing(null)}
        title={reviewListing?.name || "Moderate Residence Listing"}
        subtitle={reviewListing ? `${reviewListing.address}, ${reviewListing.city}` : undefined}
        badge={reviewListing ? <StatusBadge status={reviewListing.listing_status} /> : undefined}
      >
        {reviewListing && (
          <div className="space-y-5">
            {reviewListing.cover_image_url && (
              <img
                src={reviewListing.cover_image_url}
                alt={reviewListing.name}
                className="aspect-[16/10] w-full rounded-xl object-cover border border-slate-200"
              />
            )}
            <p className="text-sm text-slate-700 leading-relaxed">{reviewListing.description}</p>

            <div>
              <label className="label-field">Moderation Note (required for Draft / Suspend)</label>
              <textarea
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Notes sent to the residence manager and written to audit logs..."
                className="input-field"
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => moderateListing("published")}
                className="btn-primary"
              >
                Publish
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => moderateListing("draft")}
                className="btn-secondary"
              >
                Request Edits
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => moderateListing("suspended")}
                className="btn-secondary text-rose-700 border-rose-200 hover:bg-rose-50"
              >
                Suspend
              </button>
            </div>
          </div>
        )}
      </SlideOver>
    </div>
  );
}

export default function AdminVerificationsPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={4} />}>
      <AdminVerificationsContent />
    </Suspense>
  );
}
