"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BedDouble,
  CheckCircle2,
  FileUp,
  MapPin,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { apiFetch, uploadDirectToSignedUrl } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { DOC_TYPE_LABELS, formatZar, labelize, requiredDocsForFunding } from "@/lib/format";
import type { Profile, Residence, StudentProfile } from "@/lib/types";

export default function ResidenceDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { notify } = useToast();

  const [residence, setResidence] = useState<Residence | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePhoto, setActivePhoto] = useState<string>("");

  const [profile, setProfile] = useState<Profile | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);

  // Application form state
  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState("");
  const [academicYear, setAcademicYear] = useState(2026);
  const [moveInDate, setMoveInDate] = useState("2026-02-01");
  const [uploadedDocIds, setUploadedDocIds] = useState<Record<string, { id: string; name: string }>>({});
  const [uploadingDocType, setUploadingDocType] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ residence: Residence }>(`/api/public/residences/${params.slug}`, { auth: false })
      .then((res) => {
        setResidence(res.residence);
        setActivePhoto(res.residence.cover_image_url || "/images/hatfield-exterior.jpg");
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

  async function handleDocUpload(docType: string, file: File) {
    setUploadingDocType(docType);
    try {
      const uploadMeta = await apiFetch<{ signed_url: string; file_path: string }>(
        "/api/student/documents/upload-url",
        {
          method: "POST",
          body: JSON.stringify({ filename: file.name, content_type: file.type }),
        }
      );
      await uploadDirectToSignedUrl(uploadMeta.signed_url, file);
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
      <div className="min-h-screen bg-[#faf9f6]">
        <Navbar />
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="h-96 rounded-2xl bg-stone-200/70 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!residence) {
    return (
      <div className="min-h-screen bg-[#faf9f6]">
        <Navbar />
        <div className="mx-auto max-w-3xl px-4 py-20 text-center">
          <h1 className="text-2xl font-bold text-stone-900">Residence not found</h1>
          <Link href="/residences" className="btn-primary mt-5">
            Back to Directory
          </Link>
        </div>
      </div>
    );
  }

  const gallery = [
    residence.cover_image_url || "/images/hatfield-exterior.jpg",
    ...(residence.gallery_urls || []),
  ].filter((v, idx, arr) => v && arr.indexOf(v) === idx);

  const fundingType = studentProfile?.funding_type || "nsfas";
  const requiredDocs = requiredDocsForFunding(fundingType);

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/residences"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-[#0f4c3a] mb-5"
        >
          <ArrowLeft className="h-4 w-4" /> Back to residences
        </Link>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left 7 columns: Gallery, Details, Room Types */}
          <div className="lg:col-span-7 space-y-6">
            <div className="card-surface overflow-hidden">
              <div className="aspect-[16/10] bg-stone-100 overflow-hidden">
                <img
                  src={activePhoto || "/images/hatfield-exterior.jpg"}
                  alt={residence.name}
                  className="h-full w-full object-cover"
                />
              </div>
              {gallery.length > 1 && (
                <div className="flex gap-2.5 p-3 overflow-x-auto bg-white border-t border-[#e5e4df]">
                  {gallery.map((url) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setActivePhoto(url)}
                      className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                        activePhoto === url ? "border-[#0f4c3a]" : "border-transparent opacity-75 hover:opacity-100"
                      }`}
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="card-surface p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {residence.nsfas_verification_status === "verified" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0f4c3a] px-3 py-1 text-xs font-semibold text-white">
                    <ShieldCheck className="h-3.5 w-3.5" /> NSFAS Verified
                  </span>
                )}
                <StatusBadge status={residence.gender_policy} />
                {residence.organization?.verification_status === "verified" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0f4c3a]" />
                    Operated by {residence.organization.business_name}
                  </span>
                )}
              </div>

              <div>
                <h1 className="font-[family-name:var(--font-jakarta)] text-3xl font-bold text-stone-900">
                  {residence.name}
                </h1>
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-stone-600">
                  <MapPin className="h-4 w-4 text-[#0f4c3a]" />
                  {residence.address}, {residence.city} ·{" "}
                  <strong>{residence.distance_to_campus_km} km</strong> from{" "}
                  {residence.campus?.university?.short_code} {residence.campus?.name}
                </p>
              </div>

              <p className="text-sm text-stone-700 leading-relaxed">{residence.description}</p>

              {residence.amenities && residence.amenities.length > 0 && (
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2.5">
                    Amenities &amp; Utilities
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {residence.amenities.map((am) => (
                      <span
                        key={am}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-[#faf9f6] px-3 py-1.5 text-xs font-medium text-stone-800"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#0f4c3a]" />
                        {am}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {residence.house_rules && (
                <div className="pt-4 border-t border-stone-100">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                    House Rules
                  </h2>
                  <p className="text-sm text-stone-600 whitespace-pre-line">{residence.house_rules}</p>
                </div>
              )}
            </div>

            {/* Room Arrangements */}
            <div className="card-surface p-6 space-y-4">
              <h2 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-stone-900">
                Room Arrangements &amp; ZAR Pricing
              </h2>
              <div className="space-y-3">
                {(residence.room_types || []).map((rt) => {
                  const selected = selectedRoomTypeId === rt.id;
                  return (
                    <div
                      key={rt.id}
                      onClick={() => setSelectedRoomTypeId(rt.id)}
                      className={`cursor-pointer rounded-xl border p-4 transition-all ${
                        selected
                          ? "border-[#0f4c3a] bg-[#e8f2ee]/40 ring-1 ring-[#0f4c3a]"
                          : "border-[#e5e4df] bg-white hover:border-stone-300"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-stone-900">{rt.name}</h3>
                            {rt.nsfas_covered && (
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                                NSFAS Covered
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-stone-600">{rt.description}</p>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-stone-900">
                            {formatZar(rt.monthly_rate_zar)}
                            <span className="text-xs font-normal text-stone-500"> /mo</span>
                          </div>
                          <div className="text-xs text-stone-500">
                            Annual: {formatZar(rt.annual_rate_zar)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-stone-200/70 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-medium text-[#0f4c3a]">
                          <BedDouble className="h-3.5 w-3.5" />
                          {rt.available_beds} of {rt.total_beds} beds available
                        </span>
                        <span>Deposit: {formatZar(rt.deposit_zar)}</span>
                        <span>
                          NSFAS Top-up:{" "}
                          <strong>
                            {rt.top_up_required_zar > 0 ? `${formatZar(rt.top_up_required_zar)}/mo` : "R0"}
                          </strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 5 columns: Guided Application Panel */}
          <div className="lg:col-span-5">
            <div className="card-surface p-6 sticky top-24 space-y-5">
              <div>
                <h2 className="font-[family-name:var(--font-jakarta)] text-xl font-bold text-stone-900">
                  Apply for Accommodation
                </h2>
                <p className="mt-1 text-xs text-stone-600">
                  Direct application to {residence.name}. Your documents are stored privately and shared only with this operator.
                </p>
              </div>

              {!profile ? (
                <div className="rounded-xl border border-stone-200 bg-[#faf9f6] p-5 space-y-3">
                  <p className="text-sm text-stone-700">
                    Sign in or create a free Student account to complete your funding profile and submit an application.
                  </p>
                  <div className="flex gap-2.5">
                    <Link href={`/login?next=/residences/${residence.slug}`} className="btn-primary flex-1">
                      Sign in to Apply
                    </Link>
                    <Link href="/signup?role=student" className="btn-secondary flex-1">
                      Register
                    </Link>
                  </div>
                </div>
              ) : profile.role !== "student" ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  You are signed in as <strong>{labelize(profile.role)}</strong>. Applications can only be submitted from a Student account.
                </div>
              ) : !studentProfile?.onboarding_completed ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 space-y-3">
                  <p className="text-sm text-amber-950 font-medium">
                    Complete your Student Funding Profile first
                  </p>
                  <p className="text-xs text-amber-800">
                    Before applying, add your university, student number, emergency contact, and NSFAS / Private / Bursary funding details.
                  </p>
                  <Link href="/student/onboarding" className="btn-primary w-full">
                    Complete Onboarding Profile
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmitApplication} className="space-y-4">
                  <div className="rounded-xl bg-[#e8f2ee] px-4 py-3 text-xs text-[#0c3c2e] flex items-center justify-between">
                    <span>
                      Funding profile: <strong className="uppercase">{studentProfile.funding_type}</strong>
                    </span>
                    <Link href="/student/onboarding" className="underline font-medium">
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
                          {rt.name} — {formatZar(rt.monthly_rate_zar)}/mo ({rt.available_beds} beds open)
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
                        className="input-field"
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
                  <div className="space-y-2.5 pt-2 border-t border-stone-100">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                      <FileUp className="h-4 w-4 text-[#0f4c3a]" />
                      Documents for {fundingType.toUpperCase()} Applicants
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Upload PDF or clear photos directly to your encrypted vault (or attach later if requested).
                    </p>
                    <div className="space-y-2">
                      {requiredDocs.map((docType) => {
                        const uploaded = uploadedDocIds[docType];
                        const isBusy = uploadingDocType === docType;
                        return (
                          <div
                            key={docType}
                            className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-[#faf9f6] px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-stone-800 truncate">
                                {DOC_TYPE_LABELS[docType]}
                              </div>
                              {uploaded && (
                                <div className="text-[11px] text-emerald-700 truncate">
                                  ✓ {uploaded.name}
                                </div>
                              )}
                            </div>
                            <label className="btn-secondary py-1 px-2.5 text-xs shrink-0 cursor-pointer">
                              <Upload className="h-3.5 w-3.5" />
                              {isBusy ? "Uploading..." : uploaded ? "Replace" : "Upload"}
                              <input
                                type="file"
                                accept=".pdf,image/jpeg,image/png,image/webp"
                                className="hidden"
                                disabled={isBusy}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleDocUpload(docType, f);
                                }}
                              />
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !selectedRoomTypeId}
                    className="btn-primary w-full py-2.5"
                  >
                    {submitting ? "Submitting Application..." : "Submit Residence Application"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
