"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileWarning,
  Sparkles,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { ResidenceCard } from "@/components/ResidenceCard";
import { KpiRowSkeleton, ResidenceGridSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatZar } from "@/lib/format";
import type {
  Application,
  NotificationItem,
  Profile,
  Residence,
  StudentProfile,
} from "@/lib/types";

export default function StudentDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [recommended, setRecommended] = useState<Residence[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<{ profile: Profile; student_profile: StudentProfile | null }>("/api/me"),
      apiFetch<{ applications: Application[] }>("/api/student/applications"),
      apiFetch<{ notifications: NotificationItem[] }>("/api/me/notifications"),
      apiFetch<{ residences: Residence[] }>("/api/public/residences", { auth: false }),
    ])
      .then(([me, apps, notifs, resList]) => {
        setProfile(me.profile);
        setStudentProfile(me.student_profile);
        setApplications(apps.applications || []);
        setNotifications(notifs.notifications || []);
        setRecommended((resList.residences || []).slice(0, 3));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <KpiRowSkeleton count={3} />
        <ResidenceGridSkeleton count={3} />
      </div>
    );
  }

  const offersReady = applications.filter((a) =>
    ["approved", "conditionally_approved"].includes(a.status)
  );
  const docsRequestedApps = applications.filter((a) => a.status === "docs_requested");
  const rejectedDocsCount = applications.reduce(
    (sum, a) =>
      sum + (a.documents || []).filter((d) => d.verification_status === "rejected").length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
            Welcome back, {profile?.full_name || "Student"}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Track your funding verification, residence applications, and room offers.
          </p>
        </div>
        <Link href="/residences" className="btn-primary self-start sm:self-auto">
          <Compass className="h-4 w-4" /> Browse Residences
        </Link>
      </div>

      {/* Action-First Urgent Status Banners */}
      <div className="space-y-3">
        {offersReady.length > 0 && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-emerald-950 text-sm">
                  {offersReady.length} Residence Offer{offersReady.length === 1 ? "" : "s"} Ready to Accept
                </h3>
                <p className="text-xs text-emerald-900 mt-0.5">
                  Accept your approved offer to lock in your room and reserve your bed immediately.
                </p>
              </div>
            </div>
            <Link href="/student/applications" className="btn-primary whitespace-nowrap">
              Review &amp; Accept Offer <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        {(docsRequestedApps.length > 0 || rejectedDocsCount > 0) && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-amber-950 text-sm">
                  Action Required:{" "}
                  {rejectedDocsCount > 0
                    ? `${rejectedDocsCount} document${rejectedDocsCount === 1 ? "" : "s"} need re-upload`
                    : `${docsRequestedApps.length} application${docsRequestedApps.length === 1 ? "" : "s"} awaiting additional documents`}
                </h3>
                <p className="text-xs text-amber-900 mt-0.5">
                  Upload replacement files directly in My Applications to move back into manager review.
                </p>
              </div>
            </div>
            <Link href="/student/applications" className="btn-secondary whitespace-nowrap">
              Re-upload Documents <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        {!studentProfile?.onboarding_completed && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <FileWarning className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-amber-950 text-sm">
                  Complete your Student Funding Profile
                </h3>
                <p className="text-xs text-amber-900 mt-0.5">
                  Select NSFAS, Private, or Bursary funding and add your campus details to apply online.
                </p>
              </div>
            </div>
            <Link href="/student/onboarding" className="btn-primary whitespace-nowrap">
              Complete Onboarding <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>

      {/* 3 Actionable KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card-surface p-5">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Funding Stream
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900 uppercase">
            {studentProfile?.onboarding_completed ? studentProfile.funding_type : "Not set"}
          </div>
          <p className="mt-1 text-xs text-slate-500 truncate">
            {studentProfile?.university?.short_code
              ? `${studentProfile.university.short_code} · ${studentProfile.campus?.name || ""}`
              : "Add campus in Funding & Vault"}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Applications
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900 tabular-nums">
            {applications.length}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {docsRequestedApps.length > 0
              ? `${docsRequestedApps.length} awaiting documents`
              : "All submitted applications tracked live"}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Pending Offers
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-emerald-700 tabular-nums">
            {offersReady.length}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {offersReady.length > 0
              ? "Ready for immediate bed reservation"
              : "Approved offers appear here"}
          </p>
        </div>
      </div>

      {/* Applications & Notifications */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 card-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-slate-900 flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-emerald-700" /> Application Activity
            </h3>
            <Link href="/student/applications" className="text-xs font-semibold text-emerald-700 hover:underline">
              View all
            </Link>
          </div>

          {applications.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-5 w-5" />}
              title="No applications yet"
              description="Browse verified residences near your campus to submit your first online application."
              actionLabel="Browse verified residences"
              actionHref="/residences"
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {applications.slice(0, 4).map((app) => (
                <Link
                  key={app.id}
                  href="/student/applications"
                  className="py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-slate-900 truncate">
                      {app.residence?.name || "Residence"}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {app.room_type?.name} · {formatZar(app.room_type?.monthly_rate_zar)}/mo ·{" "}
                      {formatDate(app.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={app.status} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 card-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-slate-900 flex items-center gap-2">
              <Bell className="h-4 w-4 text-emerald-700" /> Recent Updates
            </h3>
            <Link href="/student/support" className="text-xs font-semibold text-emerald-700 hover:underline">
              Open Inbox
            </Link>
          </div>

          {notifications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
              <CheckCircle2 className="h-6 w-6 text-slate-400 mx-auto mb-2" />
              You&apos;re all caught up. Updates from residence managers will appear here.
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3.5 text-xs ${
                    n.is_read
                      ? "border-slate-200 bg-slate-50/50 text-slate-600"
                      : "border-emerald-200 bg-emerald-50/50 text-slate-900"
                  }`}
                >
                  <div className="font-semibold">{n.title}</div>
                  <p className="mt-0.5 leading-relaxed">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recommended Verified Residences */}
      {recommended.length > 0 && (
        <section className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900">
                Recommended Verified Residences
              </h3>
              <p className="text-xs text-slate-600">
                Published properties with open beds ready for online applications.
              </p>
            </div>
            <Link href="/residences" className="text-xs font-semibold text-emerald-700 hover:underline">
              See all →
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {recommended.map((r) => (
              <ResidenceCard key={r.id} residence={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
