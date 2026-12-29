import Link from "next/link";
import { MapPin, ShieldCheck, BedDouble, ArrowRight } from "lucide-react";
import { formatZar, labelize } from "@/lib/format";
import type { Residence } from "@/lib/types";

export function ResidenceCard({ residence }: { residence: Residence }) {
  const imageSrc = residence.cover_image_url || "/images/hatfield-exterior.jpg";
  const campusLabel = residence.campus
    ? `${residence.campus.university?.short_code || ""} · ${residence.campus.name}`
    : residence.city;

  return (
    <Link
      href={`/residences/${residence.slug}`}
      className="group card-surface overflow-hidden flex flex-col transition-all duration-200 hover:shadow-md hover:border-stone-300"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-100">
        <img
          src={imageSrc}
          alt={residence.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {residence.nsfas_verification_status === "verified" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0f4c3a] px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5" />
              NSFAS Verified
            </span>
          )}
          <span className="inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-stone-800 shadow-sm">
            {labelize(residence.gender_policy)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-stone-900 group-hover:text-[#0f4c3a] transition-colors">
              {residence.name}
            </h3>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-stone-500">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              <span className="truncate">
                {campusLabel} ({residence.distance_to_campus_km} km)
              </span>
            </p>
          </div>
        </div>

        {residence.amenities && residence.amenities.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {residence.amenities.slice(0, 3).map((amenity) => (
              <span
                key={amenity}
                className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700"
              >
                {amenity}
              </span>
            ))}
            {residence.amenities.length > 3 && (
              <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] text-stone-500">
                +{residence.amenities.length - 3} more
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-4 mt-4 border-t border-stone-100 flex items-end justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-stone-500 font-medium">
              From
            </div>
            <div className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-stone-900 tabular-nums">
              {residence.min_monthly_rate_zar
                ? `${formatZar(residence.min_monthly_rate_zar)}`
                : "Contact"}
              <span className="text-xs font-normal text-stone-500"> /mo</span>
            </div>
          </div>

          <div className="text-right">
            <div className="inline-flex items-center gap-1 text-xs font-medium text-[#0f4c3a] tabular-nums">
              <BedDouble className="h-3.5 w-3.5" />
              {residence.available_beds ?? 0} beds open
            </div>
            <div className="mt-0.5 flex items-center justify-end gap-1 text-xs font-semibold text-stone-700 group-hover:text-[#0f4c3a]">
              View &amp; Apply <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
