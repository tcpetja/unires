from datetime import date
from typing import Literal
from pydantic import BaseModel, Field, model_validator


# --- Profile & Auth ---
class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=32)
    id_or_passport_number: str | None = Field(default=None, max_length=40)


# --- Student Onboarding ---
class StudentProfileUpsert(BaseModel):
    student_number: str = Field(min_length=3, max_length=40)
    university_id: str
    campus_id: str
    study_year: int = Field(ge=1, le=10)
    gender: Literal["female", "male", "non_binary", "prefer_not_to_say"]
    funding_type: Literal["nsfas", "private", "bursary"]
    nsfas_status: Literal[
        "approved",
        "provisionally_funded",
        "awaiting_evaluation",
        "appealed",
        "not_applicable",
    ] = "not_applicable"
    nsfas_reference_number: str | None = None
    bursary_provider: str | None = None
    deposit_ready: bool = False
    sponsor_name: str | None = None
    sponsor_phone: str | None = None
    sponsor_email: str | None = None
    emergency_contact_name: str = Field(min_length=2, max_length=120)
    emergency_contact_phone: str = Field(min_length=6, max_length=32)

    @model_validator(mode="after")
    def validate_funding_requirements(self) -> "StudentProfileUpsert":
        if self.funding_type == "nsfas":
            if self.nsfas_status == "not_applicable":
                raise ValueError("NSFAS status is required when funding type is NSFAS")
            if not (self.nsfas_reference_number and self.nsfas_reference_number.strip()):
                raise ValueError("NSFAS reference number is required for NSFAS students")
        elif self.funding_type == "private":
            if not (self.sponsor_name and self.sponsor_name.strip()):
                raise ValueError("Sponsor/payer name is required for private funding")
            if not (self.sponsor_phone and self.sponsor_phone.strip()):
                raise ValueError("Sponsor/payer phone is required for private funding")
            self.nsfas_status = "not_applicable"
        elif self.funding_type == "bursary":
            if not (self.bursary_provider and self.bursary_provider.strip()):
                raise ValueError("Bursary provider name is required for bursary funding")
            self.nsfas_status = "not_applicable"
        return self


# --- Storage Upload Request ---
class UploadUrlRequest(BaseModel):
    filename: str = Field(min_length=3, max_length=180)
    content_type: str | None = None


# --- Student Applications & Docs ---
class ApplicationCreate(BaseModel):
    residence_id: str
    preferred_room_type_id: str
    academic_year: int = Field(default=2026, ge=2024, le=2035)
    move_in_date: date | None = None
    document_ids: list[str] = Field(default_factory=list)


class DocumentCreate(BaseModel):
    application_id: str | None = None
    doc_type: Literal[
        "id_document",
        "proof_of_registration_or_acceptance",
        "nsfas_approval_letter",
        "bursary_letter",
        "sponsor_id",
        "proof_of_income",
        "signed_lease",
        "proof_of_deposit",
        "other",
    ]
    file_name: str = Field(min_length=1, max_length=180)
    file_path: str = Field(min_length=3, max_length=400)


# --- Manager: Organization, Residences, Room Types, Rooms ---
class OrganizationCreate(BaseModel):
    business_name: str = Field(min_length=2, max_length=150)
    registration_number: str | None = Field(default=None, max_length=60)
    contact_email: str | None = None
    contact_phone: str | None = None


class ResidenceCreate(BaseModel):
    organization_id: str
    name: str = Field(min_length=2, max_length=160)
    slug: str | None = None
    campus_id: str
    address: str = Field(min_length=4, max_length=250)
    city: str = Field(min_length=2, max_length=100)
    distance_to_campus_km: float = Field(default=1.0, ge=0, le=50)
    description: str = ""
    gender_policy: Literal["mixed", "female_only", "male_only"] = "mixed"
    amenities: list[str] = Field(default_factory=list)
    house_rules: str = ""
    cover_image_url: str | None = None
    gallery_urls: list[str] = Field(default_factory=list)
    submit_for_review: bool = False


class ResidenceUpdate(BaseModel):
    name: str | None = None
    campus_id: str | None = None
    address: str | None = None
    city: str | None = None
    distance_to_campus_km: float | None = Field(default=None, ge=0, le=50)
    description: str | None = None
    gender_policy: Literal["mixed", "female_only", "male_only"] | None = None
    amenities: list[str] | None = None
    house_rules: str | None = None
    cover_image_url: str | None = None
    gallery_urls: list[str] | None = None
    listing_status: Literal["draft", "pending_review"] | None = None


class NsfasCertificateSubmit(BaseModel):
    file_path: str = Field(min_length=3, max_length=400)


class RoomTypeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = ""
    capacity_per_room: int = Field(default=1, ge=1, le=8)
    monthly_rate_zar: float = Field(ge=0)
    annual_rate_zar: float = Field(ge=0)
    deposit_zar: float = Field(default=0, ge=0)
    nsfas_covered: bool = True
    top_up_required_zar: float = Field(default=0, ge=0)
    total_beds: int = Field(default=0, ge=0)
    available_beds: int = Field(default=0, ge=0)
    photos: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_beds(self) -> "RoomTypeCreate":
        if self.available_beds > self.total_beds:
            raise ValueError("available_beds cannot exceed total_beds")
        return self


class RoomTypeUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    capacity_per_room: int | None = Field(default=None, ge=1, le=8)
    monthly_rate_zar: float | None = Field(default=None, ge=0)
    annual_rate_zar: float | None = Field(default=None, ge=0)
    deposit_zar: float | None = Field(default=None, ge=0)
    nsfas_covered: bool | None = None
    top_up_required_zar: float | None = Field(default=None, ge=0)
    total_beds: int | None = Field(default=None, ge=0)
    available_beds: int | None = Field(default=None, ge=0)
    photos: list[str] | None = None


class RoomCreate(BaseModel):
    room_type_id: str
    block_or_floor: str = Field(default="Block A", min_length=1, max_length=60)
    room_number: str = Field(min_length=1, max_length=40)
    bed_capacity: int = Field(default=1, ge=1, le=8)
    occupied_beds: int = Field(default=0, ge=0)
    gender_restriction: Literal["mixed", "female_only", "male_only"] = "mixed"
    status: Literal["available", "full", "maintenance"] = "available"


class RoomUpdate(BaseModel):
    block_or_floor: str | None = None
    room_number: str | None = None
    bed_capacity: int | None = Field(default=None, ge=1, le=8)
    occupied_beds: int | None = Field(default=None, ge=0)
    gender_restriction: Literal["mixed", "female_only", "male_only"] | None = None
    status: Literal["available", "full", "maintenance"] | None = None


class DocumentReviewRequest(BaseModel):
    verification_status: Literal["approved", "rejected"]
    review_comment: str | None = None


class ApplicationTransitionRequest(BaseModel):
    status: Literal[
        "under_review",
        "docs_requested",
        "waitlisted",
        "conditionally_approved",
        "approved",
        "rejected",
    ]
    note: str | None = None
    rejection_reason: str | None = None
    allocated_room_id: str | None = None

    @model_validator(mode="after")
    def validate_transition(self) -> "ApplicationTransitionRequest":
        if self.status == "rejected" and not (self.rejection_reason and self.rejection_reason.strip()):
            raise ValueError("rejection_reason is required when rejecting an application")
        return self


# --- Support Tickets ---
class SupportTicketCreate(BaseModel):
    residence_id: str | None = None
    application_id: str | None = None
    subject: str = Field(min_length=3, max_length=160)
    description: str = Field(min_length=5, max_length=2000)
    category: Literal[
        "general",
        "application_dispute",
        "nsfas_issue",
        "maintenance",
        "billing",
        "manager_escalation",
    ] = "general"
    priority: Literal["low", "normal", "high", "urgent"] = "normal"


class SupportTicketUpdate(BaseModel):
    status: Literal["open", "in_progress", "resolved", "closed"]
    resolution_notes: str | None = None


# --- Admin ---
class VerificationDecision(BaseModel):
    decision: Literal["verified", "rejected", "suspended"]
    notes: str | None = None

    @model_validator(mode="after")
    def validate_rejection_notes(self) -> "VerificationDecision":
        if self.decision in ("rejected", "suspended") and not (self.notes and self.notes.strip()):
            raise ValueError("A written reason/note is required when rejecting or suspending")
        return self


class UserStatusUpdate(BaseModel):
    account_status: Literal["active", "pending_verification", "suspended"]
    notes: str | None = None


class ListingModerationDecision(BaseModel):
    listing_status: Literal["published", "draft", "suspended"]
    notes: str | None = None


class UniversityCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    short_code: str = Field(min_length=2, max_length=20)
    city: str = Field(min_length=2, max_length=100)
    province: str = Field(min_length=2, max_length=100)
    latitude: float | None = None
    longitude: float | None = None


class CampusCreate(BaseModel):
    university_id: str
    name: str = Field(min_length=2, max_length=160)
    short_code: str = Field(min_length=2, max_length=30)
    city: str = Field(min_length=2, max_length=100)
    province: str = Field(min_length=2, max_length=100)
    latitude: float | None = None
    longitude: float | None = None


class AnnouncementCreate(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=5, max_length=1000)
    audience: Literal["all", "student", "res_manager"] = "all"
    severity: Literal["info", "warning", "success"] = "info"
    is_active: bool = True


class AnnouncementUpdate(BaseModel):
    title: str | None = None
    message: str | None = None
    audience: Literal["all", "student", "res_manager"] | None = None
    severity: Literal["info", "warning", "success"] | None = None
    is_active: bool | None = None
