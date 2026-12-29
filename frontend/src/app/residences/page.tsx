"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Building2, Filter, RotateCcw, Search } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { ResidenceCard } from "@/components/ResidenceCard";
import { apiFetch } from "@/lib/api";
import { AMENITY_OPTIONS } from "@/lib/format";
import type { Campus, Residence, University } from "@/lib/types";

function ResidencesCatalogContent() {
  const searchParams = useSearchParams();
  const [universities, setUniversities] = useState<University[]>([]);
  const [residences, setResidences] = useState<Residence[]>([]);
  const [loading, setLoading] = useState(true);

  const [universityId, setUniversityId] = useState(searchParams.get("university_id") || "");
  const [campusId, setCampusId] = useState("");
  const [nsfasOnly, setNsfasOnly] = useState(searchParams.get("nsfas") === "true");
  const [genderPolicy, setGenderPolicy] = useState("");
  const [roomType, setRoomType] = useState("");
  const [amenity, setAmenity] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    apiFetch<{ universities: University[] }>("/api/public/universities", { auth: false })
      .then((res) => setUniversities(res.universities || []))
      .catch(() => {});
  }, []);

  const selectedUniversity = universities.find((u) => u.id === universityId);
  const availableCampuses: Campus[] = selectedUniversity?.campuses || [];

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (universityId) params.set("university_id", universityId);
    if (campusId) params.set("campus_id", campusId);
    if (nsfasOnly) params.set("nsfas_verified", "true");
    if (genderPolicy) params.set("gender_policy", genderPolicy);
    if (roomType) params.set("room_type", roomType);
    if (amenity) params.set("amenity", amenity);
    if (maxPrice) params.set("max_price", maxPrice);
    if (q.trim()) params.set("q", q.trim());

    apiFetch<{ residences: Residence[] }>(`/api/public/residences?${params.toString()}`, {
      auth: false,
    })
      .then((res) => setResidences(res.residences || []))
      .catch(() => setResidences([]))
      .finally(() => setLoading(false));
  }, [universityId, campusId, nsfasOnly, genderPolicy, roomType, amenity, maxPrice, q]);

  function resetFilters() {
    setUniversityId("");
    setCampusId("");
    setNsfasOnly(false);
    setGenderPolicy("");
    setRoomType("");
    setAmenity("");
    setMaxPrice("");
    setQ("");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6]">
      <AnnouncementBanner audience="all" />
      <Navbar />

      <main className="mx-auto max-w-7xl w-full flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="font-[family-name:var(--font-jakarta)] text-3xl font-bold tracking-tight text-stone-900">
            Residence Directory
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Filter verified student accommodation by university precinct, NSFAS status, room type, and monthly ZAR budget.
          </p>
        </div>

        {/* Filter Bar */}
        <section className="card-surface p-4 sm:p-5 mb-8 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-stone-800">
              <Filter className="h-4 w-4 text-[#0f4c3a]" />
              Search &amp; Filters
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-stone-500 hover:text-stone-900 inline-flex items-center gap-1"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset filters
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="h-4 w-4 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search residence, suburb, city..."
                className="input-field"
                style={{ paddingLeft: "2.25rem" }}
              />
            </div>

            <select
              value={universityId}
              onChange={(e) => {
                setUniversityId(e.target.value);
                setCampusId("");
              }}
              className="input-field"
              aria-label="Filter by university"
            >
              <option value="">All Universities</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.short_code} — {u.name}
                </option>
              ))}
            </select>

            <select
              value={campusId}
              onChange={(e) => setCampusId(e.target.value)}
              disabled={!universityId}
              className="input-field disabled:opacity-50"
              aria-label="Filter by campus"
            >
              <option value="">All Campuses</option>
              {availableCampuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="input-field"
              aria-label="Maximum monthly price"
            >
              <option value="">Any Monthly Budget (ZAR)</option>
              <option value="4500">Up to R4,500 /mo</option>
              <option value="5500">Up to R5,500 /mo</option>
              <option value="6500">Up to R6,500 /mo</option>
              <option value="8500">Up to R8,500 /mo</option>
            </select>

            <select
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              className="input-field"
              aria-label="Room type"
            >
              <option value="">All Room Types</option>
              <option value="Single">Single Room</option>
              <option value="Sharing">Sharing (2-Sharing / 3-Sharing)</option>
              <option value="Bachelor">Ensuite / Bachelor</option>
            </select>

            <select
              value={genderPolicy}
              onChange={(e) => setGenderPolicy(e.target.value)}
              className="input-field"
              aria-label="Gender policy"
            >
              <option value="">Any Gender Policy</option>
              <option value="mixed">Mixed</option>
              <option value="female_only">Female Only</option>
              <option value="male_only">Male Only</option>
            </select>

            <select
              value={amenity}
              onChange={(e) => setAmenity(e.target.value)}
              className="input-field"
              aria-label="Amenity"
            >
              <option value="">Any Amenity</option>
              {AMENITY_OPTIONS.map((am) => (
                <option key={am} value={am}>
                  {am}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2.5 rounded-lg border border-[#d5d4ce] bg-[#faf9f6] px-3 py-2 text-sm font-medium text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={nsfasOnly}
                onChange={(e) => setNsfasOnly(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-[#0f4c3a] focus:ring-[#0f4c3a]"
              />
              NSFAS Verified Only
            </label>
          </div>
        </section>

        {/* Results */}
        <div className="mb-4 text-xs font-medium text-stone-500">
          {loading ? "Loading residences..." : `Showing ${residences.length} verified residence(s)`}
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-surface h-80 animate-pulse bg-stone-100" />
            ))}
          </div>
        ) : residences.length === 0 ? (
          <div className="card-surface p-12 text-center">
            <Building2 className="h-9 w-9 text-stone-400 mx-auto mb-3" />
            <h2 className="text-base font-semibold text-stone-900">
              No residences match your current filters
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Try widening your ZAR price ceiling or clearing a campus filter.
            </p>
            <button type="button" onClick={resetFilters} className="btn-secondary mt-4">
              Clear all filters
            </button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {residences.map((res) => (
              <ResidenceCard key={res.id} residence={res} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ResidencesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf9f6]" />}>
      <ResidencesCatalogContent />
    </Suspense>
  );
}
