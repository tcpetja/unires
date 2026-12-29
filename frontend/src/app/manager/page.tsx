"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BedDouble, Building2, ClipboardCheck, FileWarning, Plus } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useManagerSite } from "@/components/ManagerSiteContext";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";

interface ManagerKpis {
  total_sites: number;
  total_beds: number;
  occupied_beds: number;
  available_beds: number;
  occupancy_rate: number;
  pending_applications: number;
  docs_requested: number;
  approved_or_accepted: number;
}

export default function ManagerDashboardPage() {
  const { organizations, residences, selectedResidenceId, refreshManagerData, loading: ctxLoading } =
    useManagerSite();
  const { notify } = useToast();

  const [kpis, setKpis] = useState<ManagerKpis | null>(null);
  const [bizName, setBizName] = useState("");
  const [regNum, setRegNum] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [creatingOrg, setCreatingOrg] = useState(false);

  useEffect(() => {
    const q = selectedResidenceId ? `?residence_id=${encodeURIComponent(selectedResidenceId)}` : "";
    apiFetch<{ kpis: ManagerKpis }>(`/api/manager/dashboard${q}`)
      .then((res) => setKpis(res.kpis))
      .catch(() => {});
  }, [selectedResidenceId, residences.length]);

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    setCreatingOrg(true);
    try {
      await apiFetch("/api/manager/organizations", {
        method: "POST",
        body: JSON.stringify({
          business_name: bizName,
          registration_number: regNum || null,
          contact_email: contactEmail || null,
        }),
      });
      notify("Organization registered! Submitted for Platform Admin verification.", "success");
      setBizName("");
      setRegNum("");
      await refreshManagerData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create organization", "error");
    } finally {
      setCreatingOrg(false);
    }
  }

  if (ctxLoading) {
    return <div className="h-64 rounded-2xl bg-stone-200/60 animate-pulse" />;
  }

  if (organizations.length === 0) {
    return (
      <div className="max-w-xl mx-auto">
        <form onSubmit={handleCreateOrg} className="card-surface p-7 space-y-5">
          <div>
            <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
              Register Your Accommodation Operator Organization
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Create your operator profile to list one or multiple student residences across South African campuses.
            </p>
          </div>
          <div>
            <label className="label-field" htmlFor="org-name">
              Business / Operator Name
            </label>
            <input
              id="org-name"
              required
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder="e.g. Jacaranda Student Living (Pty) Ltd"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field" htmlFor="org-reg">
              CIPC Registration Number
            </label>
            <input
              id="org-reg"
              value={regNum}
              onChange={(e) => setRegNum(e.target.value)}
              placeholder="e.g. 2021/458912/07"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field" htmlFor="org-email">
              Operations Contact Email
            </label>
            <input
              id="org-email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="placements@jacarandaliving.co.za"
              className="input-field"
            />
          </div>
          <button type="submit" disabled={creatingOrg} className="btn-primary w-full">
            <Plus className="h-4 w-4" />
            {creatingOrg ? "Registering..." : "Create Operator Organization"}
          </button>
        </form>
      </div>
    );
  }

  const primaryOrg = organizations[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
              {primaryOrg.business_name}
            </h2>
            <StatusBadge status={primaryOrg.verification_status} />
          </div>
          <p className="text-sm text-stone-600 mt-0.5">
            {selectedResidenceId
              ? `Viewing metrics for ${residences.find((r) => r.id === selectedResidenceId)?.name || "selected site"}`
              : `Portfolio overview across ${residences.length} managed site(s)`}
          </p>
        </div>

        <div className="flex gap-2.5">
          <Link href="/manager/residences" className="btn-secondary">
            <Building2 className="h-4 w-4" /> Manage Sites
          </Link>
          <Link href="/manager/applications" className="btn-primary">
            <ClipboardCheck className="h-4 w-4" /> Review Applications
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-stone-500">
            Occupancy Rate
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-[#0f4c3a] tabular-nums">
            {kpis ? `${kpis.occupancy_rate}%` : "—"}
          </div>
          <p className="mt-1 text-xs text-stone-500 tabular-nums">
            {kpis ? `${kpis.occupied_beds} occupied / ${kpis.total_beds} total beds` : ""}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-stone-500">
            Available Beds
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-stone-900 tabular-nums">
            {kpis?.available_beds ?? 0}
          </div>
          <p className="mt-1 text-xs text-stone-500">Live inventory across selected site(s)</p>
        </div>

        <div className="card-surface p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-stone-500">
            Pending Review
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-stone-900 tabular-nums">
            {kpis?.pending_applications ?? 0}
          </div>
          <p className="mt-1 text-xs text-stone-500">Submitted &amp; under review applications</p>
        </div>

        <div className="card-surface p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-stone-500">
            Awaiting Student Docs
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-[#c86d2d] tabular-nums">
            {kpis?.docs_requested ?? 0}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {kpis?.approved_or_accepted ?? 0} approved / accepted offers
          </p>
        </div>
      </div>

      {/* Site List Summary */}
      <section className="card-surface p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-stone-900">
            Managed Properties
          </h3>
          <Link href="/manager/residences" className="text-xs font-semibold text-[#0f4c3a] hover:underline">
            Add or edit properties <ArrowRight className="inline h-3.5 w-3.5" />
          </Link>
        </div>

        {residences.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-200 p-8 text-center">
            <BedDouble className="h-7 w-7 text-stone-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-stone-800">No residence sites added yet</p>
            <Link href="/manager/residences" className="btn-primary mt-3">
              Create Your First Residence
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="py-2.5 pr-4">Residence</th>
                  <th className="py-2.5 pr-4">Campus</th>
                  <th className="py-2.5 pr-4">Listing Status</th>
                  <th className="py-2.5 pr-4">NSFAS Badge</th>
                  <th className="py-2.5 text-right">Room Types</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {residences.map((res) => (
                  <tr key={res.id}>
                    <td className="py-3 pr-4 font-semibold text-stone-900">{res.name}</td>
                    <td className="py-3 pr-4 text-stone-600 text-xs">
                      {res.campus?.university?.short_code} · {res.campus?.name}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={res.listing_status} />
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={res.nsfas_verification_status} />
                    </td>
                    <td className="py-3 text-right tabular-nums text-stone-700">
                      {res.room_types?.length || 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {primaryOrg.verification_status === "pending" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center gap-3 text-xs text-amber-950">
          <FileWarning className="h-4 w-4 text-amber-700 shrink-0" />
          Your organization is pending Platform Admin verification. You can prepare residence listings, rooms, and upload NSFAS accreditation certificates now.
        </div>
      )}
    </div>
  );
}
