"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, ShieldCheck, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import type { Organization, Residence } from "@/lib/types";

export default function AdminVerificationsPage() {
  const { notify } = useToast();
  const [tab, setTab] = useState<"orgs" | "nsfas" | "listings">("orgs");
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [nsfasQueue, setNsfasQueue] = useState<Residence[]>([]);
  const [listings, setListings] = useState<Residence[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadAll() {
    const [oRes, nRes, lRes] = await Promise.all([
      apiFetch<{ organizations: Organization[] }>("/api/admin/verifications/organizations"),
      apiFetch<{ residences: Residence[] }>("/api/admin/verifications/nsfas"),
      apiFetch<{ residences: Residence[] }>("/api/admin/verifications/residences"),
    ]);
    setOrgs(oRes.organizations || []);
    setNsfasQueue(nRes.residences || []);
    setListings(lRes.residences || []);
  }

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  async function decideOrg(orgId: string, decision: "verified" | "rejected" | "suspended") {
    setBusyId(orgId);
    try {
      await apiFetch(`/api/admin/verifications/organizations/${orgId}`, {
        method: "POST",
        body: JSON.stringify({ decision, notes: notes[orgId] || null }),
      });
      notify(`Organization marked ${decision}`, "success");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function previewNsfasCert(resId: string) {
    try {
      const res = await apiFetch<{ signed_url: string }>(
        `/api/admin/verifications/nsfas/${resId}/certificate-url`
      );
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not open certificate", "error");
    }
  }

  async function decideNsfas(resId: string, decision: "verified" | "rejected") {
    setBusyId(resId);
    try {
      await apiFetch(`/api/admin/verifications/nsfas/${resId}`, {
        method: "POST",
        body: JSON.stringify({ decision, notes: notes[resId] || null }),
      });
      notify(
        decision === "verified"
          ? "Official NSFAS Verified badge granted!"
          : "NSFAS accreditation rejected.",
        "success"
      );
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function moderateListing(resId: string, listing_status: "published" | "draft" | "suspended") {
    setBusyId(resId);
    try {
      await apiFetch(`/api/admin/verifications/residences/${resId}`, {
        method: "POST",
        body: JSON.stringify({ listing_status, notes: notes[resId] || null }),
      });
      notify(`Residence listing moved to ${listing_status}`, "success");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Moderation failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
          Verification &amp; Moderation Queues
        </h2>
        <p className="text-sm text-stone-600 mt-0.5">
          Approve residence operator organizations, inspect NSFAS certificates, and publish moderated listings.
        </p>
      </div>

      <div className="flex gap-2">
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
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? "bg-[#0f4c3a] text-white"
                : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "orgs" && (
        <div className="space-y-3">
          {orgs.length === 0 ? (
            <div className="card-surface p-8 text-center text-sm text-stone-500">
              No organizations registered yet.
            </div>
          ) : (
            orgs.map((org) => (
              <div key={org.id} className="card-surface p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-stone-900">{org.business_name}</h3>
                      <StatusBadge status={org.verification_status} />
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Owner: {org.owner?.full_name} ({org.owner?.email}) · Reg #:{" "}
                      {org.registration_number || "N/A"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === org.id}
                      onClick={() => decideOrg(org.id, "verified")}
                      className="btn-primary py-1.5 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                    </button>
                    <button
                      type="button"
                      disabled={busyId === org.id}
                      onClick={() => decideOrg(org.id, "rejected")}
                      className="btn-secondary py-1.5 text-xs text-red-700 border-red-200"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Optional verification note..."
                  value={notes[org.id] ?? org.verification_notes ?? ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [org.id]: e.target.value }))}
                  className="input-field py-1.5 text-xs"
                />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "nsfas" && (
        <div className="space-y-3">
          {nsfasQueue.length === 0 ? (
            <div className="card-surface p-8 text-center text-sm text-stone-500">
              No NSFAS accreditation certificates submitted yet.
            </div>
          ) : (
            nsfasQueue.map((res) => (
              <div key={res.id} className="card-surface p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-stone-900">{res.name}</h3>
                      <StatusBadge status={res.nsfas_verification_status} />
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {res.organization?.business_name} · {res.campus?.university?.short_code}{" "}
                      {res.campus?.name}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {res.nsfas_certificate_path && (
                      <button
                        type="button"
                        onClick={() => previewNsfasCert(res.id)}
                        className="btn-secondary py-1.5 text-xs"
                      >
                        Inspect Certificate <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === res.id}
                      onClick={() => decideNsfas(res.id, "verified")}
                      className="btn-primary py-1.5 text-xs"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Grant NSFAS Verified
                    </button>
                    <button
                      type="button"
                      disabled={busyId === res.id}
                      onClick={() => decideNsfas(res.id, "rejected")}
                      className="btn-secondary py-1.5 text-xs text-red-700 border-red-200"
                    >
                      Revoke / Reject
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Optional feedback for residence manager..."
                  value={notes[res.id] || ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [res.id]: e.target.value }))}
                  className="input-field py-1.5 text-xs"
                />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "listings" && (
        <div className="space-y-3">
          {listings.map((res) => (
            <div key={res.id} className="card-surface p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-stone-900">{res.name}</h3>
                    <StatusBadge status={res.listing_status} />
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {res.organization?.business_name} · {res.address}, {res.city}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === res.id}
                    onClick={() => moderateListing(res.id, "published")}
                    className="btn-primary py-1.5 text-xs"
                  >
                    Publish Listing
                  </button>
                  <button
                    type="button"
                    disabled={busyId === res.id}
                    onClick={() => moderateListing(res.id, "draft")}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    Request Edits (Draft)
                  </button>
                  <button
                    type="button"
                    disabled={busyId === res.id}
                    onClick={() => moderateListing(res.id, "suspended")}
                    className="btn-secondary py-1.5 text-xs text-red-700 border-red-200"
                  >
                    Suspend
                  </button>
                </div>
              </div>
              <input
                type="text"
                placeholder="Optional moderation note..."
                value={notes[res.id] || ""}
                onChange={(e) => setNotes((prev) => ({ ...prev, [res.id]: e.target.value }))}
                className="input-field py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
