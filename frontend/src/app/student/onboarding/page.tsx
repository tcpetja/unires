"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Save,
  Upload,
} from "lucide-react";
import { apiFetch, uploadDirectToSignedUrl, validateUploadFile } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { StepIndicator } from "@/components/ui/StepIndicator";
import { useToast } from "@/components/ToastProvider";
import { DOC_TYPE_LABELS } from "@/lib/format";
import type { ApplicationDocument, StudentProfile, University } from "@/lib/types";

const onboardingSchema = z
  .object({
    student_number: z.string().min(3, "Student number is required"),
    university_id: z.string().min(1, "Select your university"),
    campus_id: z.string().min(1, "Select your campus"),
    study_year: z.coerce.number().min(1).max(10),
    gender: z.enum(["female", "male", "non_binary", "prefer_not_to_say"]),
    funding_type: z.enum(["nsfas", "private", "bursary"]),
    nsfas_status: z.enum([
      "approved",
      "provisionally_funded",
      "awaiting_evaluation",
      "appealed",
      "not_applicable",
    ]),
    nsfas_reference_number: z.string().optional(),
    bursary_provider: z.string().optional(),
    deposit_ready: z.boolean().default(false),
    sponsor_name: z.string().optional(),
    sponsor_phone: z.string().optional(),
    sponsor_email: z.string().optional(),
    emergency_contact_name: z.string().min(2, "Emergency contact name is required"),
    emergency_contact_phone: z.string().min(6, "Emergency contact phone is required"),
  })
  .superRefine((val, ctx) => {
    if (val.funding_type === "nsfas") {
      if (val.nsfas_status === "not_applicable") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["nsfas_status"],
          message: "Select your current NSFAS status",
        });
      }
      if (!val.nsfas_reference_number?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["nsfas_reference_number"],
          message: "NSFAS reference number is required",
        });
      }
    }
    if (val.funding_type === "private") {
      if (!val.sponsor_name?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["sponsor_name"],
          message: "Sponsor / payer full name is required",
        });
      }
      if (!val.sponsor_phone?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["sponsor_phone"],
          message: "Sponsor / payer phone is required",
        });
      }
    }
    if (val.funding_type === "bursary" && !val.bursary_provider?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["bursary_provider"],
        message: "Bursary provider name is required",
      });
    }
  });

type OnboardingFormValues = z.infer<typeof onboardingSchema>;

export default function StudentOnboardingPage() {
  const { notify } = useToast();
  const [universities, setUniversities] = useState<University[]>([]);
  const [docs, setDocs] = useState<ApplicationDocument[]>([]);
  const [profileCompleted, setProfileCompleted] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      study_year: 1,
      gender: "female",
      funding_type: "nsfas",
      nsfas_status: "approved",
      deposit_ready: false,
    },
  });

  const selectedUniId = watch("university_id");
  const fundingType = watch("funding_type");

  useEffect(() => {
    Promise.all([
      apiFetch<{ universities: University[] }>("/api/public/universities", { auth: false }),
      apiFetch<{ student_profile: StudentProfile | null }>("/api/student/profile"),
      apiFetch<{ documents: ApplicationDocument[] }>("/api/student/documents"),
    ])
      .then(([uRes, spRes, dRes]) => {
        setUniversities(uRes.universities || []);
        setDocs(dRes.documents || []);
        const sp = spRes.student_profile;
        if (sp) {
          setProfileCompleted(Boolean(sp.onboarding_completed));
          reset({
            student_number: sp.student_number || "",
            university_id: sp.university_id || "",
            campus_id: sp.campus_id || "",
            study_year: sp.study_year || 1,
            gender: sp.gender || "female",
            funding_type: sp.funding_type || "nsfas",
            nsfas_status:
              sp.funding_type === "nsfas" && sp.nsfas_status === "not_applicable"
                ? "approved"
                : sp.nsfas_status || "approved",
            nsfas_reference_number: sp.nsfas_reference_number || "",
            bursary_provider: sp.bursary_provider || "",
            deposit_ready: Boolean(sp.deposit_ready),
            sponsor_name: sp.sponsor_name || "",
            sponsor_phone: sp.sponsor_phone || "",
            sponsor_email: sp.sponsor_email || "",
            emergency_contact_name: sp.emergency_contact_name || "",
            emergency_contact_phone: sp.emergency_contact_phone || "",
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [reset]);

  const campuses = universities.find((u) => u.id === selectedUniId)?.campuses || [];

  async function onSubmit(values: OnboardingFormValues) {
    try {
      await apiFetch("/api/student/profile", {
        method: "PUT",
        body: JSON.stringify(values),
      });
      setProfileCompleted(true);
      notify("Student profile and funding details saved!", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save profile", "error");
    }
  }

  async function handleDocUpload(docType: string, file: File) {
    const errMsg = validateUploadFile(file, "student-docs");
    if (errMsg) {
      notify(errMsg, "error");
      return;
    }
    setUploading(docType);
    setUploadProgress(0);
    try {
      const signed = await apiFetch<{ signed_url: string; file_path: string }>(
        "/api/student/documents/upload-url",
        {
          method: "POST",
          body: JSON.stringify({ filename: file.name, content_type: file.type }),
        }
      );
      await uploadDirectToSignedUrl(signed.signed_url, file, setUploadProgress);
      const saved = await apiFetch<{ document: ApplicationDocument }>("/api/student/documents", {
        method: "POST",
        body: JSON.stringify({
          doc_type: docType,
          file_name: file.name,
          file_path: signed.file_path,
        }),
      });
      setDocs((prev) => [saved.document, ...prev]);
      notify(`Uploaded ${DOC_TYPE_LABELS[docType]}`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploading(null);
      setUploadProgress(0);
    }
  }

  async function handlePreviewDoc(docId: string) {
    try {
      const res = await apiFetch<{ signed_url: string }>(
        `/api/student/documents/${docId}/signed-url`
      );
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not open document", "error");
    }
  }

  const fundingDocTypes =
    fundingType === "nsfas"
      ? ["id_document", "proof_of_registration_or_acceptance", "nsfas_approval_letter"]
      : fundingType === "bursary"
      ? ["id_document", "proof_of_registration_or_acceptance", "bursary_letter"]
      : ["id_document", "proof_of_registration_or_acceptance", "sponsor_id", "proof_of_income"];

  const uploadedRequiredCount = fundingDocTypes.filter((dt) =>
    docs.some((d) => d.doc_type === dt)
  ).length;
  const stepIndex = !profileCompleted ? 0 : uploadedRequiredCount < fundingDocTypes.length ? 2 : 3;

  if (loading) {
    return <div className="h-96 rounded-2xl bg-slate-200/70 animate-pulse" />;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
            Funding Profile &amp; Document Vault
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Complete your academic &amp; funding profile once — documents attach automatically to residence applications.
          </p>
        </div>
        {profileCompleted && (
          <Link href="/residences" className="btn-secondary self-start sm:self-auto">
            Choose a Residence <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      <StepIndicator
        currentIndex={stepIndex}
        steps={[
          { id: "profile", label: "Profile & Funding", description: "Academic + NSFAS/Private" },
          { id: "room", label: "Choose Room", description: "Browse verified sites" },
          { id: "docs", label: "Upload Documents", description: `${uploadedRequiredCount}/${fundingDocTypes.length} uploaded` },
          { id: "submit", label: "Review & Apply", description: "Track offers live" },
        ]}
      />

      <form onSubmit={handleSubmit(onSubmit)} className="card-surface p-5 sm:p-6 space-y-6">
        <div>
          <h3 className="font-semibold text-sm text-slate-900 mb-3">1. Academic Information</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field" htmlFor="student_number">
                Student Number
              </label>
              <input
                id="student_number"
                {...register("student_number")}
                placeholder="e.g. 221045678"
                className="input-field"
              />
              {errors.student_number && (
                <p className="text-xs text-rose-600 mt-1">{errors.student_number.message}</p>
              )}
            </div>

            <div>
              <label className="label-field" htmlFor="study_year">
                Year of Study
              </label>
              <select id="study_year" {...register("study_year")} className="input-field">
                {[1, 2, 3, 4, 5, 6].map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-field" htmlFor="university_id">
                University
              </label>
              <select
                id="university_id"
                {...register("university_id")}
                onChange={(e) => {
                  setValue("university_id", e.target.value);
                  setValue("campus_id", "");
                }}
                className="input-field"
              >
                <option value="">Select university...</option>
                {universities.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.short_code} — {u.name}
                  </option>
                ))}
              </select>
              {errors.university_id && (
                <p className="text-xs text-rose-600 mt-1">{errors.university_id.message}</p>
              )}
            </div>

            <div>
              <label className="label-field" htmlFor="campus_id">
                Campus
              </label>
              <select
                id="campus_id"
                {...register("campus_id")}
                disabled={!selectedUniId}
                className="input-field disabled:opacity-50"
              >
                <option value="">Select campus...</option>
                {campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.city})
                  </option>
                ))}
              </select>
              {errors.campus_id && (
                <p className="text-xs text-rose-600 mt-1">{errors.campus_id.message}</p>
              )}
            </div>

            <div>
              <label className="label-field" htmlFor="gender">
                Gender
              </label>
              <select id="gender" {...register("gender")} className="input-field">
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="non_binary">Non-binary</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100 space-y-4">
          <h3 className="font-semibold text-sm text-slate-900">2. Funding Source</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                { id: "nsfas", label: "NSFAS Funded", desc: "Government allowance & accredited sites" },
                { id: "private", label: "Private / Self-Funded", desc: "Parent, guardian, or self-payer" },
                { id: "bursary", label: "Bursary / Sponsor", desc: "Corporate or institutional bursary" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setValue("funding_type", opt.id);
                  if (opt.id === "nsfas") setValue("nsfas_status", "approved");
                  else setValue("nsfas_status", "not_applicable");
                }}
                className={`text-left rounded-xl border p-4 transition-all ${
                  fundingType === opt.id
                    ? "border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="font-semibold text-sm text-slate-900">{opt.label}</div>
                <div className="text-xs text-slate-500 mt-0.5">{opt.desc}</div>
              </button>
            ))}
          </div>

          {fundingType === "nsfas" && (
            <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <label className="label-field" htmlFor="nsfas_status">
                  NSFAS Funding Status
                </label>
                <select id="nsfas_status" {...register("nsfas_status")} className="input-field">
                  <option value="approved">Approved</option>
                  <option value="provisionally_funded">Provisionally Funded</option>
                  <option value="awaiting_evaluation">Awaiting Evaluation</option>
                  <option value="appealed">Appealed</option>
                </select>
                {errors.nsfas_status && (
                  <p className="text-xs text-rose-600 mt-1">{errors.nsfas_status.message}</p>
                )}
              </div>
              <div>
                <label className="label-field" htmlFor="nsfas_reference_number">
                  NSFAS Reference Number
                </label>
                <input
                  id="nsfas_reference_number"
                  {...register("nsfas_reference_number")}
                  placeholder="e.g. NSFAS-2026-481290"
                  className="input-field"
                />
                {errors.nsfas_reference_number && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.nsfas_reference_number.message}
                  </p>
                )}
              </div>
            </div>
          )}

          {fundingType === "private" && (
            <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <label className="label-field" htmlFor="sponsor_name">
                  Sponsor / Payer Full Name
                </label>
                <input
                  id="sponsor_name"
                  {...register("sponsor_name")}
                  placeholder="Parent or guardian name"
                  className="input-field"
                />
                {errors.sponsor_name && (
                  <p className="text-xs text-rose-600 mt-1">{errors.sponsor_name.message}</p>
                )}
              </div>
              <div>
                <label className="label-field" htmlFor="sponsor_phone">
                  Sponsor / Payer Phone
                </label>
                <input
                  id="sponsor_phone"
                  {...register("sponsor_phone")}
                  placeholder="+27 83 555 0101"
                  className="input-field"
                />
                {errors.sponsor_phone && (
                  <p className="text-xs text-rose-600 mt-1">{errors.sponsor_phone.message}</p>
                )}
              </div>
              <div>
                <label className="label-field" htmlFor="sponsor_email">
                  Sponsor Email
                </label>
                <input
                  id="sponsor_email"
                  type="email"
                  {...register("sponsor_email")}
                  placeholder="sponsor@example.co.za"
                  className="input-field"
                />
              </div>
              <div className="flex items-center pt-4">
                <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("deposit_ready")}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  Deposit ready upon offer approval
                </label>
              </div>
            </div>
          )}

          {fundingType === "bursary" && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <label className="label-field" htmlFor="bursary_provider">
                Bursary Provider Name
              </label>
              <input
                id="bursary_provider"
                {...register("bursary_provider")}
                placeholder="e.g. Sasol Foundation, Funza Lushaka, Allan Gray"
                className="input-field"
              />
              {errors.bursary_provider && (
                <p className="text-xs text-rose-600 mt-1">{errors.bursary_provider.message}</p>
              )}
            </div>
          )}
        </div>

        <div className="pt-5 border-t border-slate-100">
          <h3 className="font-semibold text-sm text-slate-900 mb-3">3. Emergency Contact</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field" htmlFor="emergency_contact_name">
                Full Name
              </label>
              <input
                id="emergency_contact_name"
                {...register("emergency_contact_name")}
                placeholder="Next of kin name"
                className="input-field"
              />
              {errors.emergency_contact_name && (
                <p className="text-xs text-rose-600 mt-1">{errors.emergency_contact_name.message}</p>
              )}
            </div>
            <div>
              <label className="label-field" htmlFor="emergency_contact_phone">
                Phone Number
              </label>
              <input
                id="emergency_contact_phone"
                {...register("emergency_contact_phone")}
                placeholder="+27 82 555 0199"
                className="input-field"
              />
              {errors.emergency_contact_phone && (
                <p className="text-xs text-rose-600 mt-1">{errors.emergency_contact_phone.message}</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            <Save className="h-4 w-4" />
            {isSubmitting ? "Saving..." : "Save Student Profile"}
          </button>
        </div>
      </form>

      {/* Private Document Vault */}
      <section className="card-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-slate-900">
              Private Document Vault ({fundingType.toUpperCase()})
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Stored privately in encrypted storage (PDF, JPG, PNG, WEBP up to 15 MB). Preview via short-lived signed URLs.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 tabular-nums">
            {uploadedRequiredCount}/{fundingDocTypes.length} ready
          </span>
        </div>

        <div className="space-y-2.5">
          {fundingDocTypes.map((docType) => {
            const existing = docs.find((d) => d.doc_type === docType);
            const busy = uploading === docType;
            const isRejected = existing?.verification_status === "rejected";
            return (
              <div
                key={docType}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  isRejected
                    ? "border-rose-200 bg-rose-50/40"
                    : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {existing ? (
                      <CheckCircle2
                        className={`h-4 w-4 mt-0.5 shrink-0 ${
                          isRejected ? "text-rose-600" : "text-emerald-700"
                        }`}
                      />
                    ) : (
                      <FileText className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {DOC_TYPE_LABELS[docType]}
                        </span>
                        {existing && <StatusBadge status={existing.verification_status} />}
                      </div>
                      <div className="text-xs text-slate-600 truncate mt-0.5">
                        {existing ? existing.file_name : "Not uploaded yet · PDF, JPG, or PNG (max 15 MB)"}
                      </div>
                      {existing?.review_comment && (
                        <div className="text-xs text-rose-800 mt-1 font-medium">
                          Reviewer comment: {existing.review_comment}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {existing && (
                      <button
                        type="button"
                        onClick={() => handlePreviewDoc(existing.id)}
                        className="btn-secondary btn-compact text-xs"
                      >
                        Preview <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <label
                      className={`${
                        isRejected ? "btn-primary" : "btn-secondary"
                      } btn-compact text-xs cursor-pointer`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {busy
                        ? `Uploading ${uploadProgress}%`
                        : isRejected
                        ? "Re-upload Now"
                        : existing
                        ? "Replace"
                        : "Upload"}
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={Boolean(uploading)}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleDocUpload(docType, f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                </div>

                {busy && (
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
      </section>
    </div>
  );
}
