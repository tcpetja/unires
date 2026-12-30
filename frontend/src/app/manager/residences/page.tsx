"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  ImagePlus,
  Pencil,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { apiFetch, uploadDirectToSignedUrl, validateUploadFile } from "@/lib/api";
import { useManagerSite } from "@/components/ManagerSiteContext";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SlideOver } from "@/components/ui/SlideOver";
import { useToast } from "@/components/ToastProvider";
import { AMENITY_OPTIONS } from "@/lib/format";
import type { Campus, Residence } from "@/lib/types";

export default function ManagerResidencesPage() {
  const { organizations, residences, refreshManagerData } = useManagerSite();
  const { notify } = useToast();

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [showCreateDrawer, setShowCreateDrawer] = useState(false);
  const [editingRes, setEditingRes] = useState<Residence | null>(null);

  // Shared form state (used for create or edit drawer)
  const [name, setName] = useState("");
  const [campusId, setCampusId] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [distance, setDistance] = useState("0.8");
  const [genderPolicy, setGenderPolicy] = useState<"mixed" | "female_only" | "male_only">("mixed");
  const [description, setDescription] = useState("");
  const [houseRules, setHouseRules] = useState("");
  const [amenities, setAmenities] = useState<string[]>([
    "Uncapped Wi-Fi",
    "Solar / Backup Power",
    "Biometric Security",
  ]);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    apiFetch<{ campuses: Campus[] }>("/api/public/campuses", { auth: false })
      .then((res) => setCampuses(res.campuses || []))
      .catch(() => {});
  }, []);

  function openCreateDrawer() {
    setEditingRes(null);
    setName("");
    setCampusId(campuses[0]?.id || "");
    setAddress("");
    setCity("");
    setDistance("0.8");
    setGenderPolicy("mixed");
    setDescription("");
    setHouseRules("");
    setAmenities(["Uncapped Wi-Fi", "Solar / Backup Power", "Biometric Security"]);
    setShowCreateDrawer(true);
  }

  function openEditDrawer(res: Residence) {
    setEditingRes(res);
    setName(res.name);
    setCampusId(res.campus_id);
    setAddress(res.address);
    setCity(res.city);
    setDistance(String(res.distance_to_campus_km));
    setGenderPolicy(res.gender_policy);
    setDescription(res.description || "");
    setHouseRules(res.house_rules || "");
    setAmenities(res.amenities || []);
    setShowCreateDrawer(true);
  }

  function toggleAmenity(am: string) {
    setAmenities((prev) => (prev.includes(am) ? prev.filter((x) => x !== am) : [...prev, am]));
  }

  async function handleSaveResidence(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingRes) {
        await apiFetch(`/api/manager/residences/${editingRes.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name,
            campus_id: campusId,
            address,
            city,
            distance_to_campus_km: Number(distance) || 1.0,
            description,
            gender_policy: genderPolicy,
            amenities,
            house_rules: houseRules,
          }),
        });
        notify(`Updated ${name}`, "success");
      } else {
        if (!organizations[0]) {
          notify("Create your organization on the Dashboard first.", "error");
          return;
        }
        await apiFetch("/api/manager/residences", {
          method: "POST",
          body: JSON.stringify({
            organization_id: organizations[0].id,
            name,
            campus_id: campusId,
            address,
            city,
            distance_to_campus_km: Number(distance) || 1.0,
            description,
            gender_policy: genderPolicy,
            amenities,
            house_rules: houseRules,
            submit_for_review: true,
          }),
        });
        notify("Residence created and submitted for Platform Admin moderation.", "success");
      }
      setShowCreateDrawer(false);
      await refreshManagerData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save residence", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoUpload(res: Residence, file: File) {
    const errMsg = validateUploadFile(file, "residence-media");
    if (errMsg) {
      notify(errMsg, "error");
      return;
    }
    setBusyId(res.id);
    setUploadProgress(0);
    try {
      const signed = await apiFetch<{ signed_url: string; public_url: string }>(
        `/api/manager/residences/${res.id}/media/upload-url`,
        {
          method: "POST",
          body: JSON.stringify({ filename: file.name, content_type: file.type }),
        }
      );
      await uploadDirectToSignedUrl(signed.signed_url, file, setUploadProgress);
      const nextGallery = [...(res.gallery_urls || []), signed.public_url];
      await apiFetch(`/api/manager/residences/${res.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          cover_image_url: res.cover_image_url || signed.public_url,
          gallery_urls: nextGallery,
        }),
      });
      notify("Photo uploaded to residence gallery!", "success");
      await refreshManagerData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Photo upload failed", "error");
    } finally {
      setBusyId(null);
      setUploadProgress(0);
    }
  }

  async function handleReorderGallery(res: Residence, idx: number, dir: -1 | 1) {
    const gallery = [...(res.gallery_urls || [])];
    const target = idx + dir;
    if (target < 0 || target >= gallery.length) return;
    [gallery[idx], gallery[target]] = [gallery[target], gallery[idx]];
    await apiFetch(`/api/manager/residences/${res.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        cover_image_url: gallery[0],
        gallery_urls: gallery,
      }),
    });
    notify("Gallery order updated", "info");
    await refreshManagerData();
  }

  async function handleNsfasUpload(resId: string, file: File) {
    const errMsg = validateUploadFile(file, "student-docs");
    if (errMsg) {
      notify(errMsg, "error");
      return;
    }
    setBusyId(resId);
    setUploadProgress(0);
    try {
      const signed = await apiFetch<{ signed_url: string; file_path: string }>(
        `/api/manager/residences/${resId}/nsfas-certificate/upload-url`,
        {
          method: "POST",
          body: JSON.stringify({ filename: file.name, content_type: file.type }),
        }
      );
      await uploadDirectToSignedUrl(signed.signed_url, file, setUploadProgress);
      await apiFetch(`/api/manager/residences/${resId}/nsfas-certificate/submit`, {
        method: "POST",
        body: JSON.stringify({ file_path: signed.file_path }),
      });
      notify("NSFAS accreditation certificate submitted for Platform Admin review!", "success");
      await refreshManagerData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Certificate upload failed", "error");
    } finally {
      setBusyId(null);
      setUploadProgress(0);
    }
  }

  async function handleSubmitForReview(resId: string) {
    setBusyId(resId);
    try {
      await apiFetch(`/api/manager/residences/${resId}`, {
        method: "PATCH",
        body: JSON.stringify({ listing_status: "pending_review" }),
      });
      notify("Listing submitted for admin publication review.", "success");
      await refreshManagerData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Update failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
            Residences, Media &amp; NSFAS Accreditation
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Create or edit properties, manage gallery photos, and submit NSFAS accreditation certificates.
          </p>
        </div>
        <button type="button" onClick={openCreateDrawer} className="btn-primary self-start sm:self-auto">
          <Plus className="h-4 w-4" /> Add Residence Site
        </button>
      </div>

      {residences.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No residences listed yet"
          description="Add your first residence property to start configuring room arrangements and accepting student applications."
          actionLabel="Add your first residence"
          onAction={openCreateDrawer}
        />
      ) : (
        <div className="space-y-5">
          {residences.map((res) => {
            const isUploading = busyId === res.id && uploadProgress > 0;
            return (
              <article key={res.id} className="card-surface p-5 sm:p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900">
                        {res.name}
                      </h3>
                      <StatusBadge status={res.listing_status} />
                      <StatusBadge
                        status={res.nsfas_verification_status}
                        label={`NSFAS: ${res.nsfas_verification_status}`}
                      />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {res.address}, {res.city} · {res.campus?.university?.short_code}{" "}
                      {res.campus?.name} ({res.distance_to_campus_km} km)
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openEditDrawer(res)}
                      className="btn-secondary btn-compact text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit Details
                    </button>

                    {res.listing_status === "draft" && (
                      <button
                        type="button"
                        disabled={busyId === res.id}
                        onClick={() => handleSubmitForReview(res.id)}
                        className="btn-secondary btn-compact text-xs"
                      >
                        <Send className="h-3.5 w-3.5" /> Submit for Review
                      </button>
                    )}

                    <label className="btn-secondary btn-compact text-xs cursor-pointer">
                      <ImagePlus className="h-3.5 w-3.5" />
                      {isUploading ? `${uploadProgress}%` : "Upload Photo"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={busyId === res.id}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handlePhotoUpload(res, f);
                          e.target.value = "";
                        }}
                      />
                    </label>

                    <label className="btn-primary btn-compact text-xs cursor-pointer">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <Upload className="h-3.5 w-3.5" />
                      NSFAS Certificate
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={busyId === res.id}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleNsfasUpload(res.id, f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                </div>

                {isUploading && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600 tabular-nums">
                      <span>Uploading directly to Supabase Storage...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-emerald-700 transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {(res.gallery_urls || []).length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Media Gallery (first photo is cover image)
                    </h4>
                    <div className="flex gap-3 overflow-x-auto pb-1">
                      {res.gallery_urls.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="w-40 shrink-0 rounded-xl border border-slate-200 overflow-hidden bg-white"
                        >
                          <img src={url} alt="" className="h-24 w-full object-cover" />
                          <div className="flex items-center justify-between px-2 py-1.5 text-[11px] bg-slate-50">
                            <span className="font-semibold text-slate-600">
                              {idx === 0 ? "Cover" : `#${idx + 1}`}
                            </span>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => handleReorderGallery(res, idx, -1)}
                                disabled={idx === 0}
                                className="p-1 text-slate-600 disabled:opacity-30 hover:bg-slate-200 rounded"
                                title="Move earlier"
                              >
                                <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReorderGallery(res, idx, 1)}
                                disabled={idx === res.gallery_urls.length - 1}
                                className="p-1 text-slate-600 disabled:opacity-30 hover:bg-slate-200 rounded"
                                title="Move later"
                              >
                                <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Residence SlideOver Drawer */}
      <SlideOver
        open={showCreateDrawer}
        onClose={() => setShowCreateDrawer(false)}
        title={editingRes ? `Edit ${editingRes.name}` : "Add Residence Site"}
        subtitle={
          editingRes
            ? "Changes save immediately to Supabase."
            : "New listings enter admin moderation for publication."
        }
        size="xl"
      >
        <form onSubmit={handleSaveResidence} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Residence Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sunnyside Scholars Court"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Primary University Campus</label>
              <select
                required
                value={campusId}
                onChange={(e) => setCampusId(e.target.value)}
                className="input-field"
              >
                <option value="">Select campus...</option>
                {campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.university?.short_code} — {c.name} ({c.city})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">Street Address</label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="142 Burnett Street, Hatfield"
                className="input-field"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-field">City</label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Pretoria"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">Distance (km)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                  className="input-field tabular-nums"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label-field">Gender Policy</label>
              <select
                value={genderPolicy}
                onChange={(e) =>
                  setGenderPolicy(e.target.value as "mixed" | "female_only" | "male_only")
                }
                className="input-field"
              >
                <option value="mixed">Mixed</option>
                <option value="female_only">Female Only</option>
                <option value="male_only">Male Only</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-field">Amenities</label>
            <div className="flex flex-wrap gap-2">
              {AMENITY_OPTIONS.map((am) => {
                const active = amenities.includes(am);
                return (
                  <button
                    key={am}
                    type="button"
                    onClick={() => toggleAmenity(am)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {am}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="label-field">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Highlight backup power, study areas, transport links, and security..."
              className="input-field"
            />
          </div>

          <div>
            <label className="label-field">House Rules</label>
            <textarea
              rows={3}
              value={houseRules}
              onChange={(e) => setHouseRules(e.target.value)}
              placeholder="Quiet hours 22:00–06:00, visitor sign-in at biometric gate..."
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowCreateDrawer(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : editingRes ? "Save Changes" : "Create & Submit for Review"}
            </button>
          </div>
        </form>
      </SlideOver>
    </div>
  );
}
