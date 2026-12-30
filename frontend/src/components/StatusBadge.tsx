import { labelize } from "@/lib/format";

const STATUS_STYLES: Record<string, string> = {
  // Emerald: Verified / Approved / NSFAS Covered / Active / Available
  published: "bg-emerald-50 text-emerald-800 border-emerald-200",
  verified: "bg-emerald-50 text-emerald-800 border-emerald-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  offer_accepted: "bg-emerald-100 text-emerald-900 border-emerald-300",
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  available: "bg-emerald-50 text-emerald-800 border-emerald-200",
  resolved: "bg-emerald-50 text-emerald-800 border-emerald-200",

  // Sky: Submitted / Under Review / Info / In Progress
  submitted: "bg-sky-50 text-sky-800 border-sky-200",
  under_review: "bg-sky-50 text-sky-900 border-sky-200",
  conditionally_approved: "bg-sky-50 text-sky-900 border-sky-200",
  in_progress: "bg-sky-50 text-sky-800 border-sky-200",

  // Amber: Pending Review / Docs Requested / Waitlisted / Maintenance / Partially Filled
  pending: "bg-amber-50 text-amber-900 border-amber-200",
  pending_review: "bg-amber-50 text-amber-900 border-amber-200",
  pending_verification: "bg-amber-50 text-amber-900 border-amber-200",
  docs_requested: "bg-amber-100 text-amber-950 border-amber-300",
  waitlisted: "bg-amber-50 text-amber-900 border-amber-200",
  maintenance: "bg-amber-50 text-amber-900 border-amber-200",
  partially_filled: "bg-amber-50 text-amber-900 border-amber-200",
  open: "bg-amber-50 text-amber-900 border-amber-200",

  // Rose: Rejected / Full / Suspended / Action Required
  rejected: "bg-rose-50 text-rose-800 border-rose-200",
  suspended: "bg-rose-50 text-rose-800 border-rose-200",
  full: "bg-rose-50 text-rose-800 border-rose-200",

  // Neutral: Draft / Withdrawn / Closed / Gender Policies
  withdrawn: "bg-slate-100 text-slate-600 border-slate-200",
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
  none: "bg-slate-100 text-slate-600 border-slate-200",
  mixed: "bg-slate-100 text-slate-700 border-slate-200",
  female_only: "bg-slate-100 text-slate-700 border-slate-200",
  male_only: "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const cls = STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}
    >
      {label || labelize(status)}
    </span>
  );
}
