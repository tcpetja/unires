"use client";

import { useEffect, useState } from "react";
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
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { ResidenceCard } from "@/components/ResidenceCard";
import { apiFetch } from "@/lib/api";
import type { Residence, University } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [universities, setUniversities] = useState<University[]>([]);
  const [residences, setResidences] = useState<Residence[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUni, setSelectedUni] = useState("");
  const [nsfasOnly, setNsfasOnly] = useState(false);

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

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedUni) params.set("university_id", selectedUni);
    if (nsfasOnly) params.set("nsfas", "true");
    router.push(`/residences?${params.toString()}`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6]">
      <AnnouncementBanner audience="all" />
      <Navbar />

      {/* Editorial Hero */}
      <section className="relative border-b border-[#e5e4df] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0f4c3a]">
                South African Student Accommodation Network
              </p>
              <h1 className="font-[family-name:var(--font-jakarta)] text-4xl sm:text-5xl font-bold tracking-tight text-stone-900 leading-[1.08]">
                Verified university residences, built for NSFAS, bursary &amp; private students.
              </h1>
              <p className="text-base text-stone-600 leading-relaxed max-w-xl">
                Compare accredited off-campus accommodation near TUT, UP, Wits, UJ, UL, UCT, and UKZN.
                Upload funding documents once, track reviews live, and lock in your allocated bed atomically.
              </p>

              {/* Quick Campus Finder */}
              <form
                onSubmit={handleSearch}
                className="card-surface p-3 sm:p-4 bg-[#faf9f6] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
              >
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

                <label className="flex items-center gap-2 text-xs font-medium text-stone-700 px-2 whitespace-nowrap cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nsfasOnly}
                    onChange={(e) => setNsfasOnly(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-300 text-[#0f4c3a] focus:ring-[#0f4c3a]"
                  />
                  NSFAS Verified only
                </label>

                <button type="submit" className="btn-primary whitespace-nowrap">
                  <Search className="h-4 w-4" />
                  Find Beds
                </button>
              </form>

              <div className="flex flex-wrap gap-6 pt-2 text-xs text-stone-600">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#0f4c3a]" />
                  Admin-checked NSFAS certificates
                </span>
                <span className="flex items-center gap-1.5">
                  <FileCheck2 className="h-4 w-4 text-[#0f4c3a]" />
                  Private encrypted document vault
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#0f4c3a]" />
                  Zero double-booking bed locks
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[#e5e4df] shadow-sm bg-stone-100">
                <img
                  src="/images/hatfield-exterior.jpg"
                  alt="Verified South African student residence with rooftop solar power and courtyard"
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="grid grid-cols-3 divide-x divide-[#e5e4df] bg-white px-4 py-3.5 text-center">
                  <div>
                    <div className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-stone-900 tabular-nums">
                      7
                    </div>
                    <div className="text-[11px] text-stone-500">Major Universities</div>
                  </div>
                  <div>
                    <div className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-stone-900 tabular-nums">
                      13+
                    </div>
                    <div className="text-[11px] text-stone-500">Campus Precincts</div>
                  </div>
                  <div>
                    <div className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-[#0f4c3a] tabular-nums">
                      100%
                    </div>
                    <div className="text-[11px] text-stone-500">Verified Operators</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Verified Residences */}
      <section className="mx-auto max-w-7xl w-full px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold tracking-tight text-stone-900">
              Published Student Residences
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Live bed availability, transparent ZAR rates, and verified NSFAS status.
            </p>
          </div>
          <Link href="/residences" className="btn-secondary self-start sm:self-auto">
            Explore full directory <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-surface h-80 animate-pulse bg-stone-100/70" />
            ))}
          </div>
        ) : residences.length === 0 ? (
          <div className="card-surface p-10 text-center">
            <Building2 className="h-8 w-8 text-stone-400 mx-auto mb-3" />
            <h3 className="font-semibold text-stone-900">No published residences yet</h3>
            <p className="text-sm text-stone-600 mt-1">
              Sign in as a Residence Manager to publish properties or browse again shortly.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {residences.slice(0, 6).map((res) => (
              <ResidenceCard key={res.id} residence={res} />
            ))}
          </div>
        )}
      </section>

      {/* Role Pathways */}
      <section className="border-t border-[#e5e4df] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="card-surface p-6 bg-[#faf9f6]">
              <Users className="h-6 w-6 text-[#0f4c3a] mb-3" />
              <h3 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-stone-900">
                For Students
              </h3>
              <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                Complete one dynamic profile tailored to NSFAS, private sponsorship, or bursary funding.
                Apply to multiple residences and accept offers with instant room reservation.
              </p>
              <Link
                href="/signup?role=student"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f4c3a] hover:underline"
              >
                Register as Student <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="card-surface p-6 bg-[#faf9f6]">
              <Building2 className="h-6 w-6 text-[#0f4c3a] mb-3" />
              <h3 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-stone-900">
                For Residence Managers
              </h3>
              <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                Manage multiple buildings, room blocks, ZAR rates, and top-up rules. Review student
                documents via secure signed URLs, allocate beds, and export resident CSV rosters.
              </p>
              <Link
                href="/signup?role=res_manager"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f4c3a] hover:underline"
              >
                List Your Residence <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="card-surface p-6 bg-[#faf9f6]">
              <ShieldCheck className="h-6 w-6 text-[#0f4c3a] mb-3" />
              <h3 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-stone-900">
                Verified Trust &amp; Compliance
              </h3>
              <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                Platform Admins verify operator registrations, audit uploaded NSFAS accreditation
                certificates, moderate listings, and resolve student-manager disputes transparently.
              </p>
              <Link
                href="/residences?nsfas=true"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f4c3a] hover:underline"
              >
                View NSFAS Accredited Sites <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#e5e4df] bg-[#faf9f6] py-8 text-center text-xs text-stone-500">
        © {new Date().getFullYear()} UniRes South Africa · Student Accommodation &amp; NSFAS Placement Portal
      </footer>
    </div>
  );
}
