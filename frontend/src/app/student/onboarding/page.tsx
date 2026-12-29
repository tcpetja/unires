"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, FileText, Save, Upload } from "lucide-react";
import { apiFetch, uploadDirectToSignedUrl } from "@/lib/api";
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
  const [uploading, setUploading] = useState<string | null>(null);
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
      notify("Student profile and funding details saved!", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save profile", "error");
    }
  }

  async function handleDocUpload(docType: string, file: File) {
    setUploading(docType);
    try {
      const signed = await apiFetch<{ signed_url: string; file_path: string }>(
        "/api/student/documents/upload-url",
        {
          method: "POST",
          body: JSON.stringify({ filename: file.name, content_type: file.type }),
        }
      );
      await uploadDirectToSignedUrl(signed.signed_url, file);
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
    }
  }

  const fundingDocTypes =
    fundingType === "nsfas"
      ? ["id_document", "proof_of_registration_or_acceptance", "nsfas_approval_letter"]
      : fundingType === "bursary"
      ? ["id_document", "proof_of_registration_or_acceptance", "bursary_letter"]
      : ["id_document", "proof_of_registration_or_acceptance", "sponsor_id", "proof_of_income"];

  if (loading) {
    return <div className="h-96 rounded-2xl bg-stone-200/60 animate-pulse" />;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
          Dynamic Student Onboarding &amp; Funding Profile
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          Your academic and funding details automatically adapt document checklists for every residence you apply to.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card-surface p-6 space-y-6">
        {/* Academic Details */}
        <div>
          <h3 className="font-semibold text-sm text-stone-900 mb-3">1. Academic Information</h3>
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
                <p className="text-xs text-red-600 mt-1">{errors.student_number.message}</p>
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
                <p className="text-xs text-red-600 mt-1">{errors.university_id.message}</p>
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
                <p className="text-xs text-red-600 mt-1">{errors.campus_id.message}</p>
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

        {/* Dynamic Funding Branch */}
        <div className="pt-5 border-t border-stone-100 space-y-4">
          <h3 className="font-semibold text-sm text-stone-900">2. Funding Source</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                { id: "nsfas", label: "NSFAS Funded", desc: "Government allowance & accreditation" },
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
                    ? "border-[#0f4c3a] bg-[#e8f2ee]/60 ring-1 ring-[#0f4c3a]"
                    : "border-stone-200 bg-white hover:border-stone-300"
                }`}
              >
                <div className="font-semibold text-sm text-stone-900">{opt.label}</div>
                <div className="text-xs text-stone-500 mt-0.5">{opt.desc}</div>
              </button>
            ))}
          </div>

          {fundingType === "nsfas" && (
            <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-stone-200 bg-[#faf9f6] p-4">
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
                  <p className="text-xs text-red-600 mt-1">{errors.nsfas_status.message}</p>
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
                  <p className="text-xs text-red-600 mt-1">
                    {errors.nsfas_reference_number.message}
                  </p>
                )}
              </div>
            </div>
          )}

          {fundingType === "private" && (
            <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-stone-200 bg-[#faf9f6] p-4">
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
                  <p className="text-xs text-red-600 mt-1">{errors.sponsor_name.message}</p>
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
                  <p className="text-xs text-red-600 mt-1">{errors.sponsor_phone.message}</p>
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
              <div className="flex items-center pt-5">
                <label className="flex items-center gap-2 text-sm text-stone-800 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("deposit_ready")}
                    className="h-4 w-4 rounded border-stone-300 text-[#0f4c3a]"
                  />
                  Deposit is ready upon offer approval
                </label>
              </div>
            </div>
          )}

          {fundingType === "bursary" && (
            <div className="rounded-xl border border-stone-200 bg-[#faf9f6] p-4">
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
                <p className="text-xs text-red-600 mt-1">{errors.bursary_provider.message}</p>
              )}
            </div>
          )}
        </div>

        {/* Emergency Contact */}
        <div className="pt-5 border-t border-stone-100">
          <h3 className="font-semibold text-sm text-stone-900 mb-3">3. Emergency Contact</h3>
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
                <p className="text-xs text-red-600 mt-1">{errors.emergency_contact_name.message}</p>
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
                <p className="text-xs text-red-600 mt-1">{errors.emergency_contact_phone.message}</p>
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

      {/* Funding Proof Vault */}
      <section className="card-surface p-6 space-y-4">
        <div>
          <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-stone-900">
            Private Supporting Documents ({fundingType.toUpperCase()})
          </h3>
          <p className="text-xs text-stone-600 mt-0.5">
            Files upload directly to the private <code>student-docs</code> bucket and attach automatically to your applications.
          </p>
        </div>

        <div className="space-y-2.5">
          {fundingDocTypes.map((docType) => {
            const existing = docs.find((d) => d.doc_type === docType);
            const busy = uploading === docType;
            return (
              <div
                key={docType}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#faf9f6] p-3.5"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {existing ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
                  ) : (
                    <FileText className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-stone-900">
                      {DOC_TYPE_LABELS[docType]}
                    </div>
                    <div className="text-xs text-stone-500 truncate">
                      {existing ? `Uploaded: ${existing.file_name}` : "PDF, JPG, or PNG (max 15 MB)"}
                    </div>
                  </div>
                </div>
                <label className="btn-secondary text-xs py-1.5 px-3 cursor-pointer shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  {busy ? "Uploading..." : existing ? "Upload New Version" : "Upload Document"}
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={busy}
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
      </section>
    </div>
  );
}
