"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { ResidenceCard } from "@/components/ResidenceCard";
import { ResidenceGridSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { apiFetch } from "@/lib/api";
import type { Residence, University } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [universities, setUniversities] = useState<University[]>([]);
  const [residences, setResidences] = useState<Residence[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUni, setSelectedUni] = useState("");
  const [fundingMode, setFundingMode] = useState<"all" | "nsfas" | "private">("all");

  useEffect(() => {
    Promise.all([
      apiFetch<{ universities: University[] }>("/api/public/universities", { auth: false }),
      apiFetch<{ residences: Residence[] }>("/api/public/residences", { auth: false }),
    ])
      .then(([uRes, rRes]) => {
        setUniversities(uRes.universities || []);
        setResidences(rRes.residences || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const liveStats = useMemo(() => {
    const campusCount = universities.reduce((acc, u) => acc + (u.campuses?.length || 0), 0);
    const openBeds = residences.reduce((acc, r) => acc + (r.available_beds || 0), 0);
    return {
      universities: universities.length,
      campuses: campusCount,
      openBeds,
    };
  }, [universities, residences]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedUni) params.set("university_id", selectedUni);
    if (fundingMode !== "all") params.set("funding", fundingMode);
    const qs = params.toString();
    router.push(qs ? `/residences?${qs}` : "/residences");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      <AnnouncementBanner audience="all" />
      <Navbar />

      {/* High-Trust Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
                South African University Accommodation
              </p>
              <h1 className="font-[family-name:var(--font-jakarta)] text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.08]">
                Verified student residences built for NSFAS, bursary &amp; private students.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Compare accredited accommodation near TUT, UP, Wits, UJ, UL, UCT, and UKZN.
                Upload funding documents once, track reviews live, and reserve your bed with zero double-booking.
              </p>

              {/* Inline Quick Search Bar */}
              <form
                onSubmit={handleSearch}
                className="card-surface p-4 bg-slate-50/80 space-y-3"
              >
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Funding type filter">
                  {(
                    [
                      { id: "all", label: "All Funding" },
                      { id: "nsfas", label: "NSFAS Accredited" },
                      { id: "private", label: "Private / Bursary" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFundingMode(opt.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors min-h-[36px] ${
                        fundingMode === opt.id
                          ? "bg-emerald-700 text-white"
                          : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="flex-1">
                    <label htmlFor="hero-university" className="sr-only">
                      Select University
                    </label>
                    <select
                      id="hero-university"
                      value={selectedUni}
                      onChange={(e) => setSelectedUni(e.target.value)}
                      className="input-field bg-white"
                    >
                      <option value="">All South African Universities</option>
                      {universities.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.short_code} — {u.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button type="submit" className="btn-primary whitespace-nowrap">
                    <Search className="h-4 w-4" />
                    Search Residences
                  </button>
                </div>
              </form>

              {/* Trust Highlights */}
              <div className="grid gap-3 sm:grid-cols-3 pt-1 text-xs text-slate-600">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                  Verified Residences
                </span>
                <span className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-emerald-700 shrink-0" />
                  Transparent ZAR Pricing
                </span>
                <span className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  Direct Online Applications
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                <img
                  src="/images/hatfield-exterior.jpg"
                  alt="Verified South African student residence with rooftop solar power and courtyard"
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="grid grid-cols-3 divide-x divide-slate-200 bg-white px-4 py-4 text-center">
                  <div>
                    <div className="font-[family-name:var(--font-jakarta)] text-xl font-bold text-slate-900 tabular-nums">
                      {loading ? "—" : liveStats.universities}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Universities</div>
                  </div>
                  <div>
                    <div className="font-[family-name:var(--font-jakarta)] text-xl font-bold text-slate-900 tabular-nums">
                      {loading ? "—" : liveStats.campuses}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Campuses</div>
                  </div>
                  <div>
                    <div className="font-[family-name:var(--font-jakarta)] text-xl font-bold text-emerald-700 tabular-nums">
                      {loading ? "—" : liveStats.openBeds}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Open Beds Live</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Published Residences */}
      <section className="mx-auto max-w-7xl w-full px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold tracking-tight text-slate-900">
              Published Student Residences
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Live bed availability, transparent monthly ZAR rates, and verified NSFAS status.
            </p>
          </div>
          <Link href="/residences" className="btn-secondary self-start sm:self-auto">
            Explore full directory <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <ResidenceGridSkeleton count={3} />
        ) : residences.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No published residences yet"
            description="Sign in as a Residence Manager to publish verified accommodation near South African campuses."
            actionLabel="List a Residence"
            actionHref="/signup?role=res_manager"
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {residences.slice(0, 6).map((res) => (
              <ResidenceCard key={res.id} residence={res} />
            ))}
          </div>
        )}
      </section>

      {/* Role Pathways */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="card-surface p-6 bg-slate-50/60 flex flex-col">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-4">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-slate-900">
                For Students
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed flex-1">
                Complete one dynamic profile tailored to NSFAS, private sponsorship, or bursary funding.
                Apply to verified residences and accept offers with instant atomic bed reservation.
              </p>
              <Link
                href="/signup?role=student"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
              >
                Register as Student <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="card-surface p-6 bg-slate-50/60 flex flex-col">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-4">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-slate-900">
                For Residence Managers
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed flex-1">
                Operate multiple buildings, room blocks, ZAR rates, and top-up rules from one workspace.
                Review student documents securely via signed URLs, allocate beds, and export CSV rosters.
              </p>
              <Link
                href="/signup?role=res_manager"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
              >
                List Your Residence <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="card-surface p-6 bg-slate-50/60 flex flex-col">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-4">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-slate-900">
                Verified Trust &amp; Compliance
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed flex-1">
                Platform Admins verify operator registrations, audit uploaded NSFAS accreditation
                certificates, moderate new listings, and resolve disputes with immutable audit logs.
              </p>
              <Link
                href="/residences?funding=nsfas"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
              >
                View NSFAS Accredited Sites <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-[#f8fafc] py-8 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} UniRes South Africa · Verified Student Accommodation Portal</p>
          <div className="flex flex-wrap items-center gap-5 font-medium text-slate-600">
            <Link href="/residences" className="hover:text-emerald-700">Directory</Link>
            <Link href="/residences?funding=nsfas" className="hover:text-emerald-700">NSFAS Verified</Link>
            <Link href="/signup?role=res_manager" className="hover:text-emerald-700">List a Residence</Link>
            <Link href="/login" className="hover:text-emerald-700">Portal Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
