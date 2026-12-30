"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BedDouble, Building2, MapPin, ShieldCheck } from "lucide-react";
import { formatZar, labelize } from "@/lib/format";
import type { Residence } from "@/lib/types";

export function ResidenceCard({ residence }: { residence: Residence }) {
  const [imgError, setImgError] = useState(false);
  const imageSrc = residence.cover_image_url || "/images/hatfield-exterior.jpg";
  const campusLabel = residence.campus
    ? `${residence.campus.university?.short_code || ""} · ${residence.campus.name}`
    : residence.city;

  const availableBeds = residence.available_beds ?? 0;
  const topUp = residence.min_top_up_zar ?? 0;

  return (
    <Link
      href={`/residences/${residence.slug}`}
      className="group card-interactive overflow-hidden flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        {!imgError ? (
          <img
            src={imageSrc}
            alt={residence.name}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 flex flex-col items-center justify-center text-white/80 p-6">
            <Building2 className="h-10 w-10 mb-2 opacity-80" />
            <span className="text-xs font-medium tracking-wide uppercase">
              {residence.city} Residence
            </span>
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {residence.nsfas_verification_status === "verified" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5" />
              NSFAS Verified
            </span>
          )}
          <span className="inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-slate-800 shadow-sm">
            {labelize(residence.gender_policy)}
          </span>
        </div>

        <div className="absolute bottom-3 right-3">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm tabular-nums ${
              availableBeds > 0
                ? "bg-white/95 text-emerald-800"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            <BedDouble className="h-3.5 w-3.5" />
            {availableBeds > 0 ? `${availableBeds} beds available` : "Full"}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-slate-900 group-hover:text-emerald-800 transition-colors leading-snug">
          {residence.name}
        </h3>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">
            {campusLabel} · <strong className="font-semibold text-slate-700">{residence.distance_to_campus_km} km</strong>
          </span>
        </p>

        {residence.amenities && residence.amenities.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {residence.amenities.slice(0, 3).map((amenity) => (
              <span
                key={amenity}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
              >
                {amenity}
              </span>
            ))}
            {residence.amenities.length > 3 && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                +{residence.amenities.length - 3}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-4 mt-4 border-t border-slate-100 flex items-end justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
              From
            </div>
            <div className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900 tabular-nums leading-tight">
              {residence.min_monthly_rate_zar
                ? formatZar(residence.min_monthly_rate_zar)
                : "Contact"}
              <span className="text-xs font-normal text-slate-500"> / mo</span>
            </div>
            {residence.nsfas_verification_status === "verified" && (
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                {topUp > 0 ? `+ ${formatZar(topUp)} NSFAS top-up` : "R0 NSFAS top-up options"}
              </div>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
            View &amp; Apply <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
