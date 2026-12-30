"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  Building2,
  FileCheck2,
  LifeBuoy,
  ShieldCheck,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { KpiRowSkeleton } from "@/components/ui/Skeleton";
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
      <div className="space-y-6">
        <KpiRowSkeleton count={4} />
        <KpiRowSkeleton count={4} />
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

  const priorityQueues = [
    {
      title: "Pending Organizations",
      count: data.queues.pending_organizations,
      href: "/admin/verifications?tab=orgs",
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      title: "NSFAS Certificates",
      count: data.queues.pending_nsfas_certificates,
      href: "/admin/verifications?tab=nsfas",
      icon: <ShieldCheck className="h-4 w-4" />,
    },
    {
      title: "Residences Pending Review",
      count: data.queues.pending_listings,
      href: "/admin/verifications?tab=listings",
      icon: <FileCheck2 className="h-4 w-4" />,
    },
    {
      title: "Open Support Tickets",
      count: data.queues.open_tickets,
      href: "/admin/disputes?status=open",
      icon: <LifeBuoy className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
          Platform Operations &amp; Compliance
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Action priority verification queues and monitor student placement health across South Africa.
        </p>
      </div>

      {/* Operations-First Priority Action Queue Cards */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Priority Verification &amp; Support Queues
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {priorityQueues.map((q) => {
            const urgent = q.count > 0;
            return (
              <Link
                key={q.title}
                href={q.href}
                className={`card-interactive p-4 flex flex-col justify-between gap-3 ${
                  urgent ? "border-amber-300 bg-amber-50/40" : ""
                }`}
              >
                <div className="flex items-center justify-between text-slate-600">
                  <span className="text-xs font-semibold">{q.title}</span>
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                      urgent ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {q.icon}
                  </span>
                </div>
                <div className="flex items-end justify-between">
                  <span
                    className={`font-[family-name:var(--font-jakarta)] text-3xl font-bold tabular-nums ${
                      urgent ? "text-amber-800" : "text-slate-900"
                    }`}
                  >
                    {q.count}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                    Open queue <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Platform Health Metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            Registered Students <Users className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-slate-900 tabular-nums">
            {data.students.total}
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {data.students.onboarded} completed funding onboarding
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            Published Residences <Building2 className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-slate-900 tabular-nums">
            {data.residences.published}
            <span className="text-sm font-normal text-slate-500"> / {data.residences.total}</span>
          </div>
          <p className="mt-1 text-xs text-emerald-700 font-semibold tabular-nums">
            {data.residences.nsfas_verified} NSFAS Verified
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            Bed Utilization <BedDouble className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-3xl font-bold text-emerald-700 tabular-nums">
            {data.beds.occupancy_rate}%
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {data.beds.occupied} occupied · {data.beds.available} available of {data.beds.total}
          </p>
        </div>
      </div>

      {/* Funding Breakdown & Funnel */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 card-surface p-5 sm:p-6 space-y-4">
          <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-slate-900">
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
              <div key={item.key} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {item.count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-700"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </section>

        <section className="lg:col-span-7 card-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-slate-900">
              Application Conversion Funnel
            </h3>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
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
                  <div className="col-span-5 sm:col-span-4 font-medium text-slate-700 truncate">
                    {labelize(stage)}
                  </div>
                  <div className="col-span-5 sm:col-span-6 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-700/85"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="col-span-2 text-right font-semibold text-slate-900 tabular-nums">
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
