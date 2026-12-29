import { labelize } from "@/lib/format";

const STATUS_STYLES: Record<string, string> = {
  published: "bg-emerald-50 text-emerald-800 border-emerald-200",
  verified: "bg-emerald-50 text-emerald-800 border-emerald-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  offer_accepted: "bg-teal-50 text-teal-900 border-teal-200",
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  available: "bg-emerald-50 text-emerald-800 border-emerald-200",
  resolved: "bg-emerald-50 text-emerald-800 border-emerald-200",

  submitted: "bg-sky-50 text-sky-800 border-sky-200",
  under_review: "bg-indigo-50 text-indigo-800 border-indigo-200",
  conditionally_approved: "bg-cyan-50 text-cyan-800 border-cyan-200",
  in_progress: "bg-sky-50 text-sky-800 border-sky-200",

  pending: "bg-amber-50 text-amber-900 border-amber-200",
  pending_review: "bg-amber-50 text-amber-900 border-amber-200",
  pending_verification: "bg-amber-50 text-amber-900 border-amber-200",
  docs_requested: "bg-orange-50 text-orange-900 border-orange-200",
  waitlisted: "bg-amber-50 text-amber-900 border-amber-200",
  maintenance: "bg-amber-50 text-amber-900 border-amber-200",
  open: "bg-amber-50 text-amber-900 border-amber-200",

  rejected: "bg-red-50 text-red-800 border-red-200",
  suspended: "bg-red-50 text-red-800 border-red-200",
  full: "bg-stone-100 text-stone-700 border-stone-200",
  withdrawn: "bg-stone-100 text-stone-600 border-stone-200",
  draft: "bg-stone-100 text-stone-700 border-stone-200",
  closed: "bg-stone-100 text-stone-600 border-stone-200",
  none: "bg-stone-100 text-stone-600 border-stone-200",
};

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const cls = STATUS_STYLES[status] || "bg-stone-100 text-stone-700 border-stone-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}
    >
      {label || labelize(status)}
    </span>
  );
}
