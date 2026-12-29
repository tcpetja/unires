"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, CheckCircle2, ClipboardList, Compass, FileWarning } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate, formatZar } from "@/lib/format";
import type { Application, NotificationItem, Profile, StudentProfile } from "@/lib/types";

export default function StudentDashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<{ profile: Profile; student_profile: StudentProfile | null }>("/api/me"),
      apiFetch<{ applications: Application[] }>("/api/student/applications"),
      apiFetch<{ notifications: NotificationItem[] }>("/api/me/notifications"),
    ])
      .then(([me, apps, notifs]) => {
        setProfile(me.profile);
        setStudentProfile(me.student_profile);
        setApplications(apps.applications || []);
        setNotifications(notifs.notifications || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-stone-200/60 animate-pulse" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-stone-200/60 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const offersReady = applications.filter((a) =>
    ["approved", "conditionally_approved"].includes(a.status)
  );
  const docsNeeded = applications.filter((a) => a.status === "docs_requested");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
            Welcome, {profile?.full_name || "Student"}
          </h2>
          <p className="text-sm text-stone-600 mt-0.5">
            Track your funding verification, residence applications, and room offers.
          </p>
        </div>
        <Link href="/residences" className="btn-primary self-start sm:self-auto">
          <Compass className="h-4 w-4" /> Browse Residences
        </Link>
      </div>

      {/* Onboarding Alert */}
      {!studentProfile?.onboarding_completed && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileWarning className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-amber-950 text-sm">
                Complete your Student Funding Profile
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Select NSFAS, Private, or Bursary funding and add your campus details to unlock one-click residence applications.
              </p>
            </div>
          </div>
          <Link href="/student/onboarding" className="btn-primary whitespace-nowrap">
            Complete Onboarding <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card-surface p-5">
          <div className="text-xs font-medium text-stone-500 uppercase tracking-wider">
            Funding Stream
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900 uppercase">
            {studentProfile?.onboarding_completed ? studentProfile.funding_type : "Not set"}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {studentProfile?.university?.short_code
              ? `${studentProfile.university.short_code} · ${studentProfile.campus?.name || ""}`
              : "Add campus in Funding & Profile"}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="text-xs font-medium text-stone-500 uppercase tracking-wider">
            Active Applications
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900 tabular-nums">
            {applications.length}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {docsNeeded.length > 0
              ? `${docsNeeded.length} awaiting missing documents`
              : "All submitted documents up to date"}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="text-xs font-medium text-stone-500 uppercase tracking-wider">
            Pending Offers
          </div>
          <div className="mt-2 font-[family-name:var(--font-jakarta)] text-2xl font-bold text-[#0f4c3a] tabular-nums">
            {offersReady.length}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {offersReady.length > 0
              ? "Ready for you to accept and lock your bed"
              : "Offers appear here once approved"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Applications */}
        <section className="lg:col-span-7 card-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-stone-900 flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[#0f4c3a]" /> Recent Applications
            </h3>
            <Link href="/student/applications" className="text-xs font-semibold text-[#0f4c3a] hover:underline">
              View all
            </Link>
          </div>

          {applications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 p-8 text-center">
              <p className="text-sm font-medium text-stone-800">No applications submitted yet</p>
              <p className="text-xs text-stone-500 mt-1">
                Explore NSFAS-verified and private residences near your campus.
              </p>
              <Link href="/residences" className="btn-secondary mt-4">
                Explore Residences
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {applications.slice(0, 4).map((app) => (
                <div key={app.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-stone-900 truncate">
                      {app.residence?.name || "Residence"}
                    </p>
                    <p className="text-xs text-stone-500">
                      {app.room_type?.name} · {formatZar(app.room_type?.monthly_rate_zar)}/mo · Submitted{" "}
                      {formatDate(app.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={app.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Latest Notifications */}
        <section className="lg:col-span-5 card-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-stone-900 flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0f4c3a]" /> Recent Updates
            </h3>
            <Link href="/student/support" className="text-xs font-semibold text-[#0f4c3a] hover:underline">
              Open Inbox
            </Link>
          </div>

          {notifications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 p-8 text-center text-xs text-stone-500">
              <CheckCircle2 className="h-6 w-6 text-stone-400 mx-auto mb-2" />
              You&apos;re all caught up. Updates from residence managers will appear here.
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border p-3 text-xs ${
                    n.is_read
                      ? "border-stone-100 bg-stone-50/50 text-stone-600"
                      : "border-[#c8e0d6] bg-[#e8f2ee]/40 text-stone-900"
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
    </div>
  );
}
