"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BedDouble, Building2, ShieldAlert, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { labelize } from "@/lib/format";

interface AnalyticsData {
  students: {
    total: number;
    onboarded: number;
    funding_breakdown: { nsfas: number; private: number; bursary: number };
  };
  residences: { total: number; published: number; nsfas_verified: number };
  beds: { total: number; occupied: number; available: number; occupancy_rate: number };
  applications: { total: number; funnel: Record<string, number> };
  queues: {
    pending_organizations: number;
    pending_nsfas_certificates: number;
    pending_listings: number;
    open_tickets: number;
  };
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AnalyticsData>("/api/admin/analytics")
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-stone-200/60 animate-pulse" />
        ))}
      </div>
    );
  }

  const totalStudents = Math.max(data.students.total, 1);
  const funnelStages = [
    "submitted",
    "under_review",
    "docs_requested",
    "waitlisted",
    "approved",
    "offer_accepted",
    "rejected",
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
          Platform Analytics &amp; Compliance Overview
        </h2>
        <p className="text-sm text-stone-600 mt-0.5">
          Real-time metrics across South African students, verified residences, bed capacity, and verification queues.
        </p>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-stone-500">
            Registered Students <Users className="h-4 w-4 text-[#0f4c3a]" />
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-stone-900 tabular-nums">
            {data.students.total}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {data.students.onboarded} completed funding onboarding
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-stone-500">
            Verified Residences <Building2 className="h-4 w-4 text-[#0f4c3a]" />
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-stone-900 tabular-nums">
            {data.residences.published}
            <span className="text-sm font-normal text-stone-500"> / {data.residences.total}</span>
          </div>
          <p className="mt-1 text-xs text-[#0f4c3a] font-medium">
            {data.residences.nsfas_verified} NSFAS Verified
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-stone-500">
            Bed Utilization <BedDouble className="h-4 w-4 text-[#0f4c3a]" />
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-[#0f4c3a] tabular-nums">
            {data.beds.occupancy_rate}%
          </div>
          <p className="mt-1 text-xs text-stone-500 tabular-nums">
            {data.beds.occupied} occupied · {data.beds.available} available of {data.beds.total}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-stone-500">
            Action Queues <ShieldAlert className="h-4 w-4 text-[#c86d2d]" />
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-[#c86d2d] tabular-nums">
            {data.queues.pending_organizations +
              data.queues.pending_nsfas_certificates +
              data.queues.pending_listings +
              data.queues.open_tickets}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {data.queues.pending_nsfas_certificates} NSFAS · {data.queues.pending_listings} listings ·{" "}
            {data.queues.open_tickets} tickets
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Funding Breakdown */}
        <section className="lg:col-span-5 card-surface p-6 space-y-4">
          <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-stone-900">
            Student Funding Breakdown
          </h3>
          {(
            [
              { key: "nsfas", label: "NSFAS Funded", count: data.students.funding_breakdown.nsfas },
              { key: "private", label: "Private / Self-Funded", count: data.students.funding_breakdown.private },
              { key: "bursary", label: "Bursary / Sponsor", count: data.students.funding_breakdown.bursary },
            ] as const
          ).map((item) => {
            const pct = Math.round((item.count / totalStudents) * 100);
            return (
              <div key={item.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-stone-700">{item.label}</span>
                  <span className="font-semibold text-stone-900 tabular-nums">
                    {item.count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0f4c3a]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}

          <div className="pt-4 border-t border-stone-100 flex flex-wrap gap-2">
            <Link href="/admin/verifications" className="btn-primary text-xs">
              Open Verification Queues <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/admin/disputes" className="btn-secondary text-xs">
              Open Support Center
            </Link>
          </div>
        </section>

        {/* Application Conversion Funnel */}
        <section className="lg:col-span-7 card-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-stone-900">
              Application Conversion Funnel
            </h3>
            <span className="text-xs font-medium text-stone-500 tabular-nums">
              {data.applications.total} total applications
            </span>
          </div>
          <div className="space-y-2.5">
            {funnelStages.map((stage) => {
              const count = data.applications.funnel[stage] || 0;
              const pct =
                data.applications.total > 0
                  ? Math.round((count / data.applications.total) * 100)
                  : 0;
              return (
                <div key={stage} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-4 font-medium text-stone-700">{labelize(stage)}</div>
                  <div className="col-span-6 h-2.5 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0f4c3a]/85"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="col-span-2 text-right font-semibold text-stone-900 tabular-nums">
                    {count}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
