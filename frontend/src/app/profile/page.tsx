"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api";
import { labelize } from "@/lib/format";
import type { Profile } from "@/lib/types";

export default function ProfilePage() {
  const { notify } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ profile: Profile }>("/api/me")
      .then((res) => {
        setProfile(res.profile);
        setFullName(res.profile.full_name || "");
        setPhone(res.profile.phone || "");
        setIdNumber(res.profile.id_or_passport_number || "");
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ profile: Profile }>("/api/me", {
        method: "PATCH",
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          id_or_passport_number: idNumber.trim() || null,
        }),
      });
      setProfile(res.profile);
      notify("Account details updated.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update profile", "error");
    } finally {
      setSaving(false);
    }
  }

  const portalHref =
    profile?.role === "platform_admin"
      ? "/admin"
      : profile?.role === "res_manager"
      ? "/manager"
      : "/student";

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      <Navbar />
      <main className="mx-auto max-w-2xl w-full flex-1 px-4 py-8 sm:px-6">
        <Link
          href={portalHref}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-700 mb-5"
        >
          <ArrowLeft className="h-4 w-4" /> Back to my portal
        </Link>

        {loading ? (
          <div className="card-surface p-8 space-y-4 animate-pulse">
            <div className="h-6 w-48 rounded bg-slate-200" />
            <div className="h-10 w-full rounded bg-slate-100" />
            <div className="h-10 w-full rounded bg-slate-100" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="card-surface p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
              <div>
                <h1 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
                  Account &amp; Profile
                </h1>
                <p className="text-sm text-slate-600 mt-0.5">
                  Manage your personal contact information used across UniRes.
                </p>
              </div>
              {profile && (
                <div className="flex items-center gap-2">
                  <StatusBadge status={profile.account_status} />
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {labelize(profile.role)}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div>
                <label className="label-field" htmlFor="profile-email">
                  Email Address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  disabled
                  value={profile?.email || ""}
                  className="input-field bg-slate-50 text-slate-500 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="label-field" htmlFor="profile-name">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field" htmlFor="profile-phone">
                    South African Mobile Number
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+27 82 123 4567"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field" htmlFor="profile-id">
                    SA ID / Passport Number
                  </label>
                  <input
                    id="profile-id"
                    type="text"
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                    placeholder="Optional"
                    className="input-field"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {profile?.role === "student" ? (
                <Link href="/student/onboarding" className="text-sm font-semibold text-emerald-700 hover:underline">
                  Edit Academic &amp; Funding Profile →
                </Link>
              ) : (
                <span />
              )}
              <button type="submit" disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
