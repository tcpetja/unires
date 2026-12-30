export type UserRole = "student" | "res_manager" | "platform_admin";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  id_or_passport_number?: string | null;
  role: UserRole;
  account_status: "active" | "pending_verification" | "suspended";
  created_at?: string;
}

export interface University {
  id: string;
  name: string;
  short_code: string;
  city: string;
  province: string;
  latitude?: number | null;
  longitude?: number | null;
  campuses?: Campus[];
}

export interface Campus {
  id: string;
  university_id: string;
  name: string;
  short_code: string;
  city: string;
  province: string;
  university?: { id: string; name: string; short_code: string };
}

export interface StudentProfile {
  id?: string;
  user_id: string;
  student_number?: string | null;
  university_id?: string | null;
  campus_id?: string | null;
  study_year?: number | null;
  gender?: "female" | "male" | "non_binary" | "prefer_not_to_say" | null;
  funding_type: "nsfas" | "private" | "bursary";
  nsfas_status: "approved" | "provisionally_funded" | "awaiting_evaluation" | "appealed" | "not_applicable";
  nsfas_reference_number?: string | null;
  bursary_provider?: string | null;
  deposit_ready: boolean;
  sponsor_name?: string | null;
  sponsor_phone?: string | null;
  sponsor_email?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  onboarding_completed: boolean;
  university?: { id: string; name: string; short_code: string } | null;
  campus?: { id: string; name: string; short_code: string } | null;
}

export interface Organization {
  id: string;
  owner_id: string;
  business_name: string;
  registration_number?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  verification_status: "pending" | "verified" | "rejected" | "suspended";
  verification_notes?: string | null;
  created_at?: string;
  owner?: { id: string; full_name: string; email: string; phone?: string | null };
}

export interface RoomType {
  id: string;
  residence_id: string;
  name: string;
  description: string;
  capacity_per_room: number;
  monthly_rate_zar: number;
  annual_rate_zar: number;
  deposit_zar: number;
  nsfas_covered: boolean;
  top_up_required_zar: number;
  total_beds: number;
  available_beds: number;
  photos: string[];
}

export interface Room {
  id: string;
  residence_id: string;
  room_type_id: string;
  block_or_floor: string;
  room_number: string;
  bed_capacity: number;
  occupied_beds: number;
  gender_restriction: "mixed" | "female_only" | "male_only";
  status: "available" | "full" | "maintenance";
  room_type?: { id: string; name: string; monthly_rate_zar: number };
}

export interface Residence {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  campus_id: string;
  address: string;
  city: string;
  distance_to_campus_km: number;
  description: string;
  gender_policy: "mixed" | "female_only" | "male_only";
  amenities: string[];
  house_rules: string;
  nsfas_accredited: boolean;
  nsfas_verification_status: "none" | "pending" | "verified" | "rejected";
  nsfas_certificate_path?: string | null;
  listing_status: "draft" | "pending_review" | "published" | "suspended";
  cover_image_url?: string | null;
  gallery_urls: string[];
  campus?: Campus;
  organization?: Organization;
  room_types?: RoomType[];
  min_monthly_rate_zar?: number | null;
  max_monthly_rate_zar?: number | null;
  min_top_up_zar?: number | null;
  total_beds?: number;
  available_beds?: number;
}

export interface ApplicationDocument {
  id: string;
  application_id?: string | null;
  student_id: string;
  doc_type: string;
  file_name: string;
  file_path: string;
  verification_status: "pending" | "approved" | "rejected";
  review_comment?: string | null;
  created_at: string;
}

export interface StatusHistoryEntry {
  status: string;
  changed_by?: string;
  note?: string;
  timestamp: string;
}

export interface Application {
  id: string;
  student_id: string;
  residence_id: string;
  preferred_room_type_id: string;
  allocated_room_id?: string | null;
  academic_year: number;
  move_in_date?: string | null;
  funding_type_snapshot: "nsfas" | "private" | "bursary";
  status:
    | "draft"
    | "submitted"
    | "under_review"
    | "docs_requested"
    | "waitlisted"
    | "conditionally_approved"
    | "approved"
    | "offer_accepted"
    | "rejected"
    | "withdrawn";
  manager_notes?: string | null;
  rejection_reason?: string | null;
  status_history: StatusHistoryEntry[];
  created_at: string;
  updated_at: string;
  residence?: Residence;
  room_type?: RoomType;
  allocated_room?: Room | null;
  documents?: ApplicationDocument[];
  student?: Profile;
  student_profile?: StudentProfile | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: string;
  link_url?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  created_by: string;
  residence_id?: string | null;
  application_id?: string | null;
  subject: string;
  description: string;
  category: string;
  priority: "low" | "normal" | "high" | "urgent";
  status: "open" | "in_progress" | "resolved" | "closed";
  resolution_notes?: string | null;
  created_at: string;
  creator?: { id: string; full_name: string; email: string; role: string };
  residence?: { id: string; name: string } | null;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  audience: "all" | "student" | "res_manager";
  severity: "info" | "warning" | "success";
  is_active: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id?: string | null;
  actor_role?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details: Record<string, unknown>;
  created_at: string;
  actor?: { full_name: string; email: string } | null;
}
