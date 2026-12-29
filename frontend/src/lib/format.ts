export function formatZar(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return "R0";
  }
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("en-ZA", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("en-ZA", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export function labelize(slug: string | null | undefined): string {
  if (!slug) return "";
  return slug
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export const AMENITY_OPTIONS = [
  "Uncapped Wi-Fi",
  "Solar / Backup Power",
  "Biometric Security",
  "24/7 CCTV & Guards",
  "Campus Shuttle",
  "Laundry Facilities",
  "Quiet Study Centre",
  "Gym / Fitness Room",
  "Communal Kitchen",
  "Backup Water Tanks",
];

export const DOC_TYPE_LABELS: Record<string, string> = {
  id_document: "South African ID / Passport",
  proof_of_registration_or_acceptance: "Proof of Registration / Acceptance Letter",
  nsfas_approval_letter: "NSFAS Funding / Approval Letter",
  bursary_letter: "Bursary Confirmation Letter",
  sponsor_id: "Sponsor / Payer ID Copy",
  proof_of_income: "Sponsor Proof of Income / Bank Statement",
  signed_lease: "Signed Lease Agreement",
  proof_of_deposit: "Proof of Deposit Payment",
  other: "Supporting Document",
};

export function requiredDocsForFunding(fundingType: "nsfas" | "private" | "bursary"): string[] {
  if (fundingType === "nsfas") {
    return ["id_document", "proof_of_registration_or_acceptance", "nsfas_approval_letter"];
  }
  if (fundingType === "bursary") {
    return ["id_document", "proof_of_registration_or_acceptance", "bursary_letter"];
  }
  return ["id_document", "proof_of_registration_or_acceptance", "sponsor_id", "proof_of_income"];
}
