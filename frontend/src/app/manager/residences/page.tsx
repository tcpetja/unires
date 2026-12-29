"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Send, ShieldCheck, Upload } from "lucide-react";
import { apiFetch, uploadDirectToSignedUrl } from "@/lib/api";
import { useManagerSite } from "@/components/ManagerSiteContext";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { AMENITY_OPTIONS } from "@/lib/format";
import type { Campus, Residence } from "@/lib/types";

export default function ManagerResidencesPage() {
  const { organizations, residences, refreshManagerData } = useManagerSite();
  const { notify } = useToast();

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [showForm, setShowForm] = useState(false);

  // New residence form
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
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ campuses: Campus[] }>("/api/public/campuses", { auth: false })
      .then((res) => setCampuses(res.campuses || []))
      .catch(() => {});
  }, []);

  function toggleAmenity(am: string) {
    setAmenities((prev) => (prev.includes(am) ? prev.filter((x) => x !== am) : [...prev, am]));
  }

  async function handleCreateResidence(e: React.FormEvent) {
    e.preventDefault();
    if (!organizations[0]) {
      notify("Create your organization on the Dashboard first.", "error");
      return;
    }
    setCreating(true);
    try {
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
      setShowForm(false);
      setName("");
      setAddress("");
      setCity("");
      setDescription("");
      await refreshManagerData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create residence", "error");
    } finally {
      setCreating(false);
    }
  }

  async function handlePhotoUpload(res: Residence, file: File) {
    setBusyId(res.id);
    try {
      const signed = await apiFetch<{ signed_url: string; public_url: string }>(
        `/api/manager/residences/${res.id}/media/upload-url`,
        {
          method: "POST",
          body: JSON.stringify({ filename: file.name, content_type: file.type }),
        }
      );
      await uploadDirectToSignedUrl(signed.signed_url, file);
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
    await refreshManagerData();
  }

  async function handleNsfasUpload(resId: string, file: File) {
    setBusyId(resId);
    try {
      const signed = await apiFetch<{ signed_url: string; file_path: string }>(
        `/api/manager/residences/${resId}/nsfas-certificate/upload-url`,
        {
          method: "POST",
          body: JSON.stringify({ filename: file.name, content_type: file.type }),
        }
      );
      await uploadDirectToSignedUrl(signed.signed_url, file);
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
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
            Residences, Media &amp; NSFAS Accreditation
          </h2>
          <p className="text-sm text-stone-600 mt-0.5">
            Create properties, manage gallery order, and upload NSFAS accreditation certificates.
          </p>
        </div>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="btn-primary">
          <Plus className="h-4 w-4" />
          {showForm ? "Close Form" : "Add Residence Site"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreateResidence} className="card-surface p-6 space-y-4">
          <h3 className="font-semibold text-base text-stone-900">New Residence Property</h3>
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
                <label className="label-field">Distance to Campus (km)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
            <div>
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
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-[#0f4c3a] bg-[#e8f2ee] text-[#0f4c3a]"
                        : "border-stone-200 bg-white text-stone-600"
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
              rows={2}
              value={houseRules}
              onChange={(e) => setHouseRules(e.target.value)}
              placeholder="Quiet hours 22:00–06:00, visitor sign-in at biometric gate..."
              className="input-field"
            />
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={creating} className="btn-primary">
              {creating ? "Creating..." : "Create & Submit for Review"}
            </button>
          </div>
        </form>
      )}

      {/* Existing Residences */}
      <div className="space-y-5">
        {residences.map((res) => (
          <article key={res.id} className="card-surface p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-stone-900">
                    {res.name}
                  </h3>
                  <StatusBadge status={res.listing_status} />
                  <StatusBadge
                    status={res.nsfas_verification_status}
                    label={`NSFAS: ${res.nsfas_verification_status}`}
                  />
                </div>
                <p className="text-xs text-stone-600 mt-1">
                  {res.address}, {res.city} · {res.campus?.university?.short_code} {res.campus?.name} (
                  {res.distance_to_campus_km} km)
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {res.listing_status === "draft" && (
                  <button
                    type="button"
                    disabled={busyId === res.id}
                    onClick={() => handleSubmitForReview(res.id)}
                    className="btn-secondary text-xs"
                  >
                    <Send className="h-3.5 w-3.5" /> Submit for Publication
                  </button>
                )}

                <label className="btn-secondary text-xs cursor-pointer">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {busyId === res.id ? "Uploading..." : "Upload Photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={busyId === res.id}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePhotoUpload(res, f);
                    }}
                  />
                </label>

                <label className="btn-primary text-xs cursor-pointer">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <Upload className="h-3.5 w-3.5" />
                  Submit NSFAS Certificate
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={busyId === res.id}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleNsfasUpload(res.id, f);
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Gallery Reordering */}
            {(res.gallery_urls || []).length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">
                  Media Gallery (first photo is cover image)
                </h4>
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {res.gallery_urls.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="w-40 shrink-0 rounded-xl border border-stone-200 overflow-hidden bg-white"
                    >
                      <img src={url} alt="" className="h-24 w-full object-cover" />
                      <div className="flex items-center justify-between px-2 py-1 text-[11px] bg-[#faf9f6]">
                        <span className="font-medium text-stone-600">
                          {idx === 0 ? "Cover" : `#${idx + 1}`}
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleReorderGallery(res, idx, -1)}
                            disabled={idx === 0}
                            className="p-0.5 text-stone-600 disabled:opacity-30"
                            title="Move earlier"
                          >
                            <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReorderGallery(res, idx, 1)}
                            disabled={idx === res.gallery_urls.length - 1}
                            className="p-0.5 text-stone-600 disabled:opacity-30"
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
        ))}
      </div>
    </div>
  );
}
