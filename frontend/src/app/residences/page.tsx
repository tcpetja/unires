"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Building2, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { ResidenceCard } from "@/components/ResidenceCard";
import { ResidenceGridSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { SlideOver } from "@/components/ui/SlideOver";
import { apiFetch } from "@/lib/api";
import { AMENITY_OPTIONS } from "@/lib/format";
import type { Campus, Residence, University } from "@/lib/types";

function ResidencesCatalogContent() {
  const searchParams = useSearchParams();
  const [universities, setUniversities] = useState<University[]>([]);
  const [residences, setResidences] = useState<Residence[]>([]);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const initialFunding =
    searchParams.get("funding") === "nsfas" || searchParams.get("nsfas") === "true"
      ? "nsfas"
      : searchParams.get("funding") === "private"
      ? "private"
      : "all";

  const [universityId, setUniversityId] = useState(searchParams.get("university_id") || "");
  const [campusId, setCampusId] = useState("");
  const [fundingMode, setFundingMode] = useState<"all" | "nsfas" | "private">(initialFunding);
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

  const activeFilterCount = useMemo(() => {
    return [
      universityId,
      campusId,
      fundingMode !== "all" ? fundingMode : "",
      genderPolicy,
      roomType,
      amenity,
      maxPrice,
    ].filter(Boolean).length;
  }, [universityId, campusId, fundingMode, genderPolicy, roomType, amenity, maxPrice]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (universityId) params.set("university_id", universityId);
    if (campusId) params.set("campus_id", campusId);
    if (fundingMode === "nsfas") params.set("nsfas_verified", "true");
    if (fundingMode !== "all") params.set("funding_mode", fundingMode);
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
  }, [universityId, campusId, fundingMode, genderPolicy, roomType, amenity, maxPrice, q]);

  function resetFilters() {
    setUniversityId("");
    setCampusId("");
    setFundingMode("all");
    setGenderPolicy("");
    setRoomType("");
    setAmenity("");
    setMaxPrice("");
    setQ("");
  }

  const filterControls = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label className="label-field lg:sr-only" htmlFor="filter-uni">
          University
        </label>
        <select
          id="filter-uni"
          value={universityId}
          onChange={(e) => {
            setUniversityId(e.target.value);
            setCampusId("");
          }}
          className="input-field"
        >
          <option value="">All Universities</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>
              {u.short_code} — {u.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label-field lg:sr-only" htmlFor="filter-campus">
          Campus
        </label>
        <select
          id="filter-campus"
          value={campusId}
          onChange={(e) => setCampusId(e.target.value)}
          disabled={!universityId}
          className="input-field disabled:opacity-50"
        >
          <option value="">All Campuses</option>
          {availableCampuses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label-field lg:sr-only" htmlFor="filter-budget">
          Max Monthly Budget
        </label>
        <select
          id="filter-budget"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="input-field"
        >
          <option value="">Any Monthly Budget (ZAR)</option>
          <option value="4500">Up to R4,500 / mo</option>
          <option value="5500">Up to R5,500 / mo</option>
          <option value="6500">Up to R6,500 / mo</option>
          <option value="8500">Up to R8,500 / mo</option>
        </select>
      </div>

      <div>
        <label className="label-field lg:sr-only" htmlFor="filter-funding">
          Funding Type
        </label>
        <select
          id="filter-funding"
          value={fundingMode}
          onChange={(e) => setFundingMode(e.target.value as "all" | "nsfas" | "private")}
          className="input-field"
        >
          <option value="all">All Funding Types</option>
          <option value="nsfas">NSFAS Verified Only</option>
          <option value="private">Private / Bursary Friendly</option>
        </select>
      </div>

      <div>
        <label className="label-field lg:sr-only" htmlFor="filter-room-type">
          Room Type
        </label>
        <select
          id="filter-room-type"
          value={roomType}
          onChange={(e) => setRoomType(e.target.value)}
          className="input-field"
        >
          <option value="">All Room Types</option>
          <option value="Single">Single Room</option>
          <option value="Sharing">Sharing (2-Sharing / 3-Sharing)</option>
          <option value="Bachelor">Ensuite / Bachelor</option>
        </select>
      </div>

      <div>
        <label className="label-field lg:sr-only" htmlFor="filter-gender">
          Gender Policy
        </label>
        <select
          id="filter-gender"
          value={genderPolicy}
          onChange={(e) => setGenderPolicy(e.target.value)}
          className="input-field"
        >
          <option value="">Any Gender Policy</option>
          <option value="mixed">Mixed</option>
          <option value="female_only">Female Only</option>
          <option value="male_only">Male Only</option>
        </select>
      </div>

      <div className="sm:col-span-2">
        <label className="label-field lg:sr-only" htmlFor="filter-amenity">
          Amenity
        </label>
        <select
          id="filter-amenity"
          value={amenity}
          onChange={(e) => setAmenity(e.target.value)}
          className="input-field"
        >
          <option value="">Any Amenity (Wi-Fi, Solar, Shuttle, Gym...)</option>
          {AMENITY_OPTIONS.map((am) => (
            <option key={am} value={am}>
              {am}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      <AnnouncementBanner audience="all" />
      <Navbar />

      <main className="mx-auto max-w-7xl w-full flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="font-[family-name:var(--font-jakarta)] text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Residence Directory
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Filter verified student accommodation by campus, NSFAS status, room arrangement, and ZAR budget.
            </p>
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="btn-secondary btn-compact self-start sm:self-auto text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset {activeFilterCount} filter(s)
            </button>
          )}
        </div>

        {/* Search + Mobile Filter Trigger */}
        <div className="flex gap-2.5 mb-4 lg:mb-0">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search residence, suburb, city, or university..."
              className="input-field"
              style={{ paddingLeft: "2.5rem" }}
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden btn-secondary shrink-0 relative"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-700 px-1.5 text-[11px] font-bold text-white tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Desktop Inline Filter Panel */}
        <section className="hidden lg:block card-surface p-5 mt-3 mb-7">
          {filterControls}
        </section>

        {/* Mobile Filter Slide-Over Sheet */}
        <SlideOver
          open={mobileFiltersOpen}
          onClose={() => setMobileFiltersOpen(false)}
          title="Filter Residences"
          subtitle="Refine by campus, funding, budget, and amenities"
          footer={
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={resetFilters}
                className="btn-secondary flex-1"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="btn-primary flex-1"
              >
                Show {residences.length} Result{residences.length === 1 ? "" : "s"}
              </button>
            </div>
          }
        >
          {filterControls}
        </SlideOver>

        {/* Results Count */}
        <div className="mb-4 flex items-center justify-between text-xs font-medium text-slate-500">
          <span>
            {loading
              ? "Loading verified residences..."
              : `Showing ${residences.length} verified residence${residences.length === 1 ? "" : "s"}`}
          </span>
          {fundingMode === "nsfas" && (
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-800 font-semibold">
              NSFAS Verified
            </span>
          )}
        </div>

        {loading ? (
          <ResidenceGridSkeleton count={3} />
        ) : residences.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No residences match your filters"
            description="Try widening your monthly ZAR ceiling, selecting All Universities, or clearing amenity filters."
            actionLabel="Clear all filters"
            onAction={resetFilters}
          />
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
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <ResidencesCatalogContent />
    </Suspense>
  );
}
