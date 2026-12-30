"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BedDouble,
  BookOpen,
  Bus,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Dumbbell,
  Expand,
  FileUp,
  MapPin,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  Utensils,
  Wifi,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { StepIndicator } from "@/components/ui/StepIndicator";
import { useToast } from "@/components/ToastProvider";
import { apiFetch, uploadDirectToSignedUrl, validateUploadFile } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { DOC_TYPE_LABELS, formatZar, labelize, requiredDocsForFunding } from "@/lib/format";
import type { Profile, Residence, StudentProfile } from "@/lib/types";

function AmenityIcon({ label }: { label: string }) {
  const lower = label.toLowerCase();
  if (lower.includes("wi-fi") || lower.includes("wifi")) return <Wifi className="h-4 w-4 text-emerald-700 shrink-0" />;
  if (lower.includes("solar") || lower.includes("power")) return <Sun className="h-4 w-4 text-emerald-700 shrink-0" />;
  if (lower.includes("shuttle")) return <Bus className="h-4 w-4 text-emerald-700 shrink-0" />;
  if (lower.includes("cctv") || lower.includes("guard")) return <Camera className="h-4 w-4 text-emerald-700 shrink-0" />;
  if (lower.includes("security") || lower.includes("biometric")) return <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />;
  if (lower.includes("study")) return <BookOpen className="h-4 w-4 text-emerald-700 shrink-0" />;
  if (lower.includes("gym") || lower.includes("fitness")) return <Dumbbell className="h-4 w-4 text-emerald-700 shrink-0" />;
  if (lower.includes("water") || lower.includes("laundry")) return <Droplets className="h-4 w-4 text-emerald-700 shrink-0" />;
  if (lower.includes("kitchen")) return <Utensils className="h-4 w-4 text-emerald-700 shrink-0" />;
  return <Sparkles className="h-4 w-4 text-emerald-700 shrink-0" />;
}

export default function ResidenceDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { notify } = useToast();

  const [residence, setResidence] = useState<Residence | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);

  // Application form state
  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState("");
  const [academicYear, setAcademicYear] = useState(2026);
  const [moveInDate, setMoveInDate] = useState("2026-02-01");
  const [uploadedDocIds, setUploadedDocIds] = useState<Record<string, { id: string; name: string }>>({});
  const [uploadingDocType, setUploadingDocType] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ residence: Residence }>(`/api/public/residences/${params.slug}`, { auth: false })
      .then((res) => {
        setResidence(res.residence);
        if (res.residence.room_types && res.residence.room_types.length > 0) {
          setSelectedRoomTypeId(res.residence.room_types[0].id);
        }
      })
      .catch(() => setResidence(null))
      .finally(() => setLoading(false));

    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        apiFetch<{ profile: Profile; student_profile: StudentProfile | null }>("/api/me")
          .then((me) => {
            setProfile(me.profile);
            setStudentProfile(me.student_profile);
          })
          .catch(() => {});
      }
    });
  }, [params.slug]);

  const gallery = residence
    ? [
        residence.cover_image_url || "/images/hatfield-exterior.jpg",
        ...(residence.gallery_urls || []),
      ].filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
    : [];

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowRight") setActivePhotoIdx((i) => (i + 1) % Math.max(gallery.length, 1));
      if (e.key === "ArrowLeft")
        setActivePhotoIdx((i) => (i - 1 + Math.max(gallery.length, 1)) % Math.max(gallery.length, 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen, gallery.length]);

  async function handleDocUpload(docType: string, file: File) {
    const validationErr = validateUploadFile(file, "student-docs");
    if (validationErr) {
      notify(validationErr, "error");
      return;
    }
    setUploadingDocType(docType);
    setUploadProgress(0);
    try {
      const uploadMeta = await apiFetch<{ signed_url: string; file_path: string }>(
        "/api/student/documents/upload-url",
        {
          method: "POST",
          body: JSON.stringify({ filename: file.name, content_type: file.type }),
        }
      );
      await uploadDirectToSignedUrl(uploadMeta.signed_url, file, setUploadProgress);
      const saved = await apiFetch<{ document: { id: string; file_name: string } }>(
        "/api/student/documents",
        {
          method: "POST",
          body: JSON.stringify({
            doc_type: docType,
            file_name: file.name,
            file_path: uploadMeta.file_path,
          }),
        }
      );
      setUploadedDocIds((prev) => ({
        ...prev,
        [docType]: { id: saved.document.id, name: saved.document.file_name },
      }));
      notify(`Uploaded ${DOC_TYPE_LABELS[docType] || docType}`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploadingDocType(null);
      setUploadProgress(0);
    }
  }

  async function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!residence || !selectedRoomTypeId) return;
    setSubmitting(true);
    try {
      await apiFetch("/api/student/applications", {
        method: "POST",
        body: JSON.stringify({
          residence_id: residence.id,
          preferred_room_type_id: selectedRoomTypeId,
          academic_year: academicYear,
          move_in_date: moveInDate || null,
          document_ids: Object.values(uploadedDocIds).map((d) => d.id),
        }),
      });
      notify("Application submitted! Track its live status in My Applications.", "success");
      router.push("/student/applications");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not submit application", "error");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc]">
        <Navbar />
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 animate-pulse">
          <div className="h-5 w-40 rounded bg-slate-200" />
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <div className="aspect-[16/10] rounded-2xl bg-slate-200" />
              <div className="h-48 rounded-2xl bg-slate-200" />
            </div>
            <div className="lg:col-span-5">
              <div className="h-96 rounded-2xl bg-slate-200" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!residence) {
    return (
      <div className="min-h-screen bg-[#f8fafc]">
        <Navbar />
        <div className="mx-auto max-w-3xl px-4 py-20 text-center">
          <h1 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
            Residence not found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This residence may have been unpublished or moved.
          </p>
          <Link href="/residences" className="btn-primary mt-5">
            Back to Directory
          </Link>
        </div>
      </div>
    );
  }

  const activePhoto = gallery[activePhotoIdx] || "/images/hatfield-exterior.jpg";
  const selectedRoomType = (residence.room_types || []).find((rt) => rt.id === selectedRoomTypeId);
  const fundingType = studentProfile?.funding_type || "nsfas";
  const requiredDocs = requiredDocsForFunding(fundingType);
  const currentStepIdx = !studentProfile?.onboarding_completed
    ? 0
    : Object.keys(uploadedDocIds).length === 0
    ? 2
    : 3;

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-24 lg:pb-12">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="flex items-center justify-between gap-4 mb-5">
          <Link
            href="/residences"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-700"
          >
            <ArrowLeft className="h-4 w-4" /> Back to residences
          </Link>
          <span className="text-xs text-slate-500 hidden sm:inline">
            {residence.campus?.university?.short_code} · {residence.campus?.name}
          </span>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left 7 columns: Gallery, Details, Amenities, Room Types, House Rules */}
          <div className="lg:col-span-7 space-y-6">
            {/* Photo Gallery with Lightbox Trigger */}
            <div className="card-surface overflow-hidden">
              <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden group">
                <img
                  src={activePhoto}
                  alt={residence.name}
                  className="h-full w-full object-cover cursor-zoom-in"
                  onClick={() => setLightboxOpen(true)}
                />
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900 transition-colors"
                >
                  <Expand className="h-3.5 w-3.5" />
                  View photos ({gallery.length})
                </button>
              </div>
              {gallery.length > 1 && (
                <div className="flex gap-2.5 p-3 overflow-x-auto bg-white border-t border-slate-200">
                  {gallery.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setActivePhotoIdx(idx)}
                      className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                        activePhotoIdx === idx
                          ? "border-emerald-700"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Residence Overview */}
            <section className="card-surface p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                {residence.nsfas_verification_status === "verified" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1 text-xs font-semibold text-white">
                    <ShieldCheck className="h-3.5 w-3.5" /> NSFAS Verified
                  </span>
                )}
                <StatusBadge status={residence.gender_policy} />
                {residence.organization?.verification_status === "verified" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                    {residence.organization.business_name}
                  </span>
                )}
              </div>

              <div>
                <h1 className="font-[family-name:var(--font-jakarta)] text-2xl sm:text-3xl font-bold text-slate-900">
                  {residence.name}
                </h1>
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    {residence.address}, {residence.city} ·{" "}
                    <strong className="text-slate-800">{residence.distance_to_campus_km} km</strong> from{" "}
                    {residence.campus?.university?.short_code} {residence.campus?.name}
                  </span>
                </p>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{residence.description}</p>

              {/* Amenities Grid with Lucide Icons */}
              {residence.amenities && residence.amenities.length > 0 && (
                <div className="pt-4 border-t border-slate-100">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                    Amenities &amp; Utilities
                  </h2>
                  <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3">
                    {residence.amenities.map((am) => (
                      <div
                        key={am}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs font-medium text-slate-800"
                      >
                        <AmenityIcon label={am} />
                        <span className="truncate">{am}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* House Rules Accordion */}
              {residence.house_rules && (
                <div className="pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setRulesOpen((v) => !v)}
                    aria-expanded={rulesOpen}
                    className="flex w-full items-center justify-between py-2 text-left text-sm font-semibold text-slate-900 hover:text-emerald-800"
                  >
                    <span>House Rules &amp; Residence Policy</span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-500 transition-transform ${
                        rulesOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {rulesOpen && (
                    <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {residence.house_rules}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Room Arrangements Comparison */}
            <section className="card-surface p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900">
                  Room Arrangements &amp; ZAR Pricing
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Select a room arrangement to pre-fill your application.
                </p>
              </div>
              <div className="space-y-3">
                {(residence.room_types || []).map((rt) => {
                  const selected = selectedRoomTypeId === rt.id;
                  return (
                    <button
                      type="button"
                      key={rt.id}
                      onClick={() => setSelectedRoomTypeId(rt.id)}
                      className={`w-full text-left rounded-xl border p-4 transition-all ${
                        selected
                          ? "border-emerald-700 bg-emerald-50/40 ring-1 ring-emerald-700"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-slate-900">{rt.name}</h3>
                            {rt.nsfas_covered && (
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                NSFAS Covered
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-600">{rt.description}</p>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <div className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900">
                            {formatZar(rt.monthly_rate_zar)}
                            <span className="text-xs font-normal text-slate-500"> / mo</span>
                          </div>
                          <div className="text-xs text-slate-500">
                            Annual: {formatZar(rt.annual_rate_zar)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            rt.available_beds > 0 ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          <BedDouble className="h-3.5 w-3.5" />
                          {rt.available_beds} of {rt.total_beds} beds available
                        </span>
                        <span>Deposit: {formatZar(rt.deposit_zar)}</span>
                        <span>
                          NSFAS Top-up:{" "}
                          <strong className="text-slate-900">
                            {rt.top_up_required_zar > 0 ? `${formatZar(rt.top_up_required_zar)}/mo` : "R0"}
                          </strong>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right 5 columns: Sticky Guided Application Panel */}
          <div id="apply-panel" className="lg:col-span-5 scroll-mt-24">
            <div className="card-surface p-5 sm:p-6 lg:sticky lg:top-24 space-y-5">
              <div>
                <h2 className="font-[family-name:var(--font-jakarta)] text-xl font-bold text-slate-900">
                  Apply for Accommodation
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Direct application to {residence.name}. Files upload directly to your private encrypted vault.
                </p>
              </div>

              {profile?.role === "student" && (
                <StepIndicator
                  currentIndex={currentStepIdx}
                  steps={[
                    { id: "profile", label: "Profile" },
                    { id: "room", label: "Room" },
                    { id: "docs", label: "Docs" },
                    { id: "submit", label: "Submit" },
                  ]}
                />
              )}

              {!profile ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3.5">
                  <p className="text-sm text-slate-700 leading-relaxed">
                    Sign in or create a free Student account to complete your funding profile and submit your online application.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <Link
                      href={`/login?next=/residences/${residence.slug}`}
                      className="btn-primary flex-1"
                    >
                      Sign in to Apply
                    </Link>
                    <Link href="/signup?role=student" className="btn-secondary flex-1">
                      Register
                    </Link>
                  </div>
                </div>
              ) : profile.role !== "student" ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  You are signed in as <strong>{labelize(profile.role)}</strong>. Residence applications can only be submitted from a Student account.
                </div>
              ) : !studentProfile?.onboarding_completed ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 space-y-3">
                  <p className="text-sm text-amber-950 font-semibold">
                    Step 1: Complete your Student Funding Profile
                  </p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Add your university, student number, emergency contact, and NSFAS / Private / Bursary funding details before applying.
                  </p>
                  <Link href="/student/onboarding" className="btn-primary w-full">
                    Complete Onboarding Profile
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmitApplication} className="space-y-4">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-950 flex items-center justify-between gap-2">
                    <span>
                      Funding stream: <strong className="uppercase">{studentProfile.funding_type}</strong>
                    </span>
                    <Link href="/student/onboarding" className="underline font-semibold">
                      Edit profile
                    </Link>
                  </div>

                  <div>
                    <label className="label-field" htmlFor="room-type-select">
                      Preferred Room Arrangement
                    </label>
                    <select
                      id="room-type-select"
                      value={selectedRoomTypeId}
                      onChange={(e) => setSelectedRoomTypeId(e.target.value)}
                      required
                      className="input-field"
                    >
                      {(residence.room_types || []).map((rt) => (
                        <option key={rt.id} value={rt.id}>
                          {rt.name} — {formatZar(rt.monthly_rate_zar)}/mo ({rt.available_beds} open)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label-field" htmlFor="academic-year">
                        Academic Year
                      </label>
                      <input
                        id="academic-year"
                        type="number"
                        min={2025}
                        max={2030}
                        value={academicYear}
                        onChange={(e) => setAcademicYear(Number(e.target.value))}
                        className="input-field tabular-nums"
                        required
                      />
                    </div>
                    <div>
                      <label className="label-field" htmlFor="move-in-date">
                        Preferred Move-In
                      </label>
                      <input
                        id="move-in-date"
                        type="date"
                        value={moveInDate}
                        onChange={(e) => setMoveInDate(e.target.value)}
                        className="input-field"
                      />
                    </div>
                  </div>

                  {/* Dynamic Required Documents Checklist */}
                  <div className="space-y-2.5 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <FileUp className="h-4 w-4 text-emerald-700" />
                      Required Documents ({fundingType.toUpperCase()})
                    </div>
                    <p className="text-[11px] text-slate-500">
                      PDF, JPG, PNG, or WEBP up to 15 MB. Uploaded directly to your private vault.
                    </p>
                    <div className="space-y-2">
                      {requiredDocs.map((docType) => {
                        const uploaded = uploadedDocIds[docType];
                        const isBusy = uploadingDocType === docType;
                        return (
                          <div
                            key={docType}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900 truncate">
                                  {DOC_TYPE_LABELS[docType]}
                                </div>
                                {uploaded && (
                                  <div className="text-[11px] text-emerald-700 font-medium truncate">
                                    ✓ {uploaded.name}
                                  </div>
                                )}
                              </div>
                              <label className="btn-secondary btn-compact text-xs px-3 shrink-0 cursor-pointer">
                                <Upload className="h-3.5 w-3.5" />
                                {isBusy ? `${uploadProgress}%` : uploaded ? "Replace" : "Upload"}
                                <input
                                  type="file"
                                  accept=".pdf,image/jpeg,image/png,image/webp"
                                  className="hidden"
                                  disabled={Boolean(uploadingDocType)}
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) handleDocUpload(docType, f);
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            </div>
                            {isBusy && (
                              <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-700 transition-all"
                                  style={{ width: `${uploadProgress}%` }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !selectedRoomTypeId || Boolean(uploadingDocType)}
                    className="btn-primary w-full"
                  >
                    {submitting ? "Submitting Application..." : "Submit Residence Application"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Sticky Bottom Apply Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0 tabular-nums">
          <div className="text-[11px] text-slate-500">
            {selectedRoomType?.name || "Starting from"}
          </div>
          <div className="font-[family-name:var(--font-jakarta)] text-base font-bold text-slate-900 truncate">
            {formatZar(selectedRoomType?.monthly_rate_zar ?? residence.min_monthly_rate_zar)}
            <span className="text-xs font-normal text-slate-500"> / mo</span>
          </div>
        </div>
        <a href="#apply-panel" className="btn-primary shrink-0">
          Apply Now
        </a>
      </div>

      {/* Full-Screen Photo Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Residence photo gallery"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            aria-label="Close gallery"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="relative max-w-5xl w-full flex items-center justify-center">
            {gallery.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActivePhotoIdx((i) => (i - 1 + gallery.length) % gallery.length)
                }
                className="absolute left-2 sm:left-4 flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900"
                aria-label="Previous photo"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <img
              src={activePhoto}
              alt={`${residence.name} photo ${activePhotoIdx + 1}`}
              className="max-h-[80vh] w-auto max-w-full rounded-xl object-contain"
            />
            {gallery.length > 1 && (
              <button
                type="button"
                onClick={() => setActivePhotoIdx((i) => (i + 1) % gallery.length)}
                className="absolute right-2 sm:right-4 flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900"
                aria-label="Next photo"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-300 tabular-nums">
            Photo {activePhotoIdx + 1} of {gallery.length} · {residence.name}
          </p>
        </div>
      )}
    </div>
  );
}
