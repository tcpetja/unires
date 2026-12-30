from fastapi import APIRouter, Depends, HTTPException, status
from app.auth import CurrentUser, require_admin
from app.db import get_supabase_admin
from app.schemas import (
    AnnouncementCreate,
    AnnouncementUpdate,
    CampusCreate,
    ListingModerationDecision,
    SupportTicketUpdate,
    UniversityCreate,
    UserStatusUpdate,
    VerificationDecision,
)
from app.services.audit import create_notification, log_audit
from app.services.storage import create_signed_download_url

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/analytics")
def get_platform_analytics(user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()

    student_profiles = sb.table("student_profiles").select("funding_type, onboarding_completed").execute().data or []
    funding_breakdown = {"nsfas": 0, "private": 0, "bursary": 0}
    for sp in student_profiles:
        ft = sp.get("funding_type", "nsfas")
        funding_breakdown[ft] = funding_breakdown.get(ft, 0) + 1

    residences = (
        sb.table("residences")
        .select("id, listing_status, nsfas_verification_status")
        .execute()
        .data
        or []
    )
    published_residences = sum(1 for r in residences if r["listing_status"] == "published")
    nsfas_verified_residences = sum(1 for r in residences if r["nsfas_verification_status"] == "verified")
    pending_nsfas = sum(1 for r in residences if r["nsfas_verification_status"] == "pending")
    pending_listings = sum(1 for r in residences if r["listing_status"] == "pending_review")

    orgs = sb.table("organizations").select("verification_status").execute().data or []
    pending_orgs = sum(1 for o in orgs if o["verification_status"] == "pending")

    room_types = sb.table("room_types").select("total_beds, available_beds").execute().data or []
    total_beds = sum(int(rt.get("total_beds") or 0) for rt in room_types)
    available_beds = sum(int(rt.get("available_beds") or 0) for rt in room_types)
    occupied_beds = max(total_beds - available_beds, 0)

    apps = sb.table("applications").select("status").execute().data or []
    funnel: dict[str, int] = {}
    for a in apps:
        st = a["status"]
        funnel[st] = funnel.get(st, 0) + 1

    open_tickets = (
        sb.table("support_tickets")
        .select("id", count="exact")
        .in_("status", ["open", "in_progress"])
        .execute()
        .count
        or 0
    )

    return {
        "students": {
            "total": len(student_profiles),
            "onboarded": sum(1 for sp in student_profiles if sp.get("onboarding_completed")),
            "funding_breakdown": funding_breakdown,
        },
        "residences": {
            "total": len(residences),
            "published": published_residences,
            "nsfas_verified": nsfas_verified_residences,
        },
        "beds": {
            "total": total_beds,
            "occupied": occupied_beds,
            "available": available_beds,
            "occupancy_rate": round((occupied_beds / total_beds) * 100, 1) if total_beds > 0 else 0.0,
        },
        "applications": {
            "total": len(apps),
            "funnel": funnel,
        },
        "queues": {
            "pending_organizations": pending_orgs,
            "pending_nsfas_certificates": pending_nsfas,
            "pending_listings": pending_listings,
            "open_tickets": open_tickets,
        },
    }


# --- Verification Queues ---
@router.get("/verifications/organizations")
def list_org_verifications(
    status_filter: str | None = None,
    user: CurrentUser = Depends(require_admin),
):
    sb = get_supabase_admin()
    query = (
        sb.table("organizations")
        .select("*, owner:profiles!organizations_owner_id_fkey(id, full_name, email, phone)")
        .order("created_at", desc=True)
    )
    if status_filter and status_filter != "all":
        query = query.eq("verification_status", status_filter)
    return {"organizations": query.execute().data or []}


@router.post("/verifications/organizations/{org_id}")
def decide_org_verification(
    org_id: str,
    payload: VerificationDecision,
    user: CurrentUser = Depends(require_admin),
):
    sb = get_supabase_admin()
    updated = (
        sb.table("organizations")
        .update(
            {
                "verification_status": payload.decision,
                "verification_notes": payload.notes,
            }
        )
        .eq("id", org_id)
        .execute()
        .data
        or []
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")
    org = updated[0]
    create_notification(
        user_id=org["owner_id"],
        title=f"Organization Verification: {payload.decision.title()}",
        body=payload.notes or f"Your organization '{org['business_name']}' is now {payload.decision}.",
        category="verification",
        link_url="/manager",
    )
    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action=f"org_verification_{payload.decision}",
        entity_type="organization",
        entity_id=org_id,
        details={"notes": payload.notes},
    )
    return {"organization": org}


@router.get("/verifications/nsfas")
def list_nsfas_verifications(user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    rows = (
        sb.table("residences")
        .select(
            "id, name, slug, city, nsfas_accredited, nsfas_verification_status, nsfas_certificate_path, "
            "organization:organizations(id, business_name, owner_id), "
            "campus:campuses(name, university:universities(short_code))"
        )
        .neq("nsfas_verification_status", "none")
        .order("updated_at", desc=True)
        .execute()
        .data
        or []
    )
    return {"residences": rows}


@router.get("/verifications/nsfas/{residence_id}/certificate-url")
def get_nsfas_certificate_signed_url(residence_id: str, user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    rows = (
        sb.table("residences")
        .select("nsfas_certificate_path")
        .eq("id", residence_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows or not rows[0].get("nsfas_certificate_path"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NSFAS certificate not uploaded")
    url = create_signed_download_url("student-docs", rows[0]["nsfas_certificate_path"], expires_in=300)
    return {"signed_url": url, "expires_in": 300}


@router.post("/verifications/nsfas/{residence_id}")
def decide_nsfas_verification(
    residence_id: str,
    payload: VerificationDecision,
    user: CurrentUser = Depends(require_admin),
):
    sb = get_supabase_admin()
    is_verified = payload.decision == "verified"
    new_status = "verified" if is_verified else "rejected"
    updated = (
        sb.table("residences")
        .update(
            {
                "nsfas_accredited": is_verified,
                "nsfas_verification_status": new_status,
            }
        )
        .eq("id", residence_id)
        .execute()
        .data
        or []
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Residence not found")
    res = updated[0]
    org_rows = sb.table("organizations").select("owner_id").eq("id", res["organization_id"]).limit(1).execute().data or []
    if org_rows:
        create_notification(
            user_id=org_rows[0]["owner_id"],
            title=f"NSFAS Accreditation {new_status.title()}: {res['name']}",
            body=payload.notes or f"NSFAS Verified badge status is now {new_status}.",
            category="verification",
            link_url="/manager/residences",
        )
    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action=f"nsfas_badge_{new_status}",
        entity_type="residence",
        entity_id=residence_id,
        details={"notes": payload.notes},
    )
    return {"residence": res}


@router.get("/verifications/residences")
def list_residence_moderation_queue(
    status_filter: str | None = None,
    user: CurrentUser = Depends(require_admin),
):
    sb = get_supabase_admin()
    query = (
        sb.table("residences")
        .select(
            "*, organization:organizations(id, business_name, owner_id, verification_status), "
            "campus:campuses(name, university:universities(short_code))"
        )
        .order("updated_at", desc=True)
    )
    if status_filter and status_filter != "all":
        query = query.eq("listing_status", status_filter)
    return {"residences": query.execute().data or []}


@router.post("/verifications/residences/{residence_id}")
def moderate_residence_listing(
    residence_id: str,
    payload: ListingModerationDecision,
    user: CurrentUser = Depends(require_admin),
):
    sb = get_supabase_admin()
    updated = (
        sb.table("residences")
        .update({"listing_status": payload.listing_status})
        .eq("id", residence_id)
        .execute()
        .data
        or []
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Residence not found")
    res = updated[0]
    org_rows = sb.table("organizations").select("owner_id").eq("id", res["organization_id"]).limit(1).execute().data or []
    if org_rows:
        create_notification(
            user_id=org_rows[0]["owner_id"],
            title=f"Listing {payload.listing_status.title()}: {res['name']}",
            body=payload.notes or f"Listing moderation status changed to {payload.listing_status}.",
            category="verification",
            link_url="/manager/residences",
        )
    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action=f"listing_{payload.listing_status}",
        entity_type="residence",
        entity_id=residence_id,
        details={"notes": payload.notes},
    )
    return {"residence": res}


# --- Universities & Campuses CRUD ---
@router.get("/universities")
def admin_list_universities(user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    rows = sb.table("universities").select("*, campuses(*)").order("name").execute().data or []
    return {"universities": rows}


@router.post("/universities", status_code=status.HTTP_201_CREATED)
def admin_create_university(payload: UniversityCreate, user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    inserted = sb.table("universities").insert(payload.model_dump()).execute().data or []
    uni = inserted[0]
    log_audit(user.id, user.role, "university_created", "university", uni["id"], {"short_code": uni["short_code"]})
    return {"university": uni}


@router.delete("/universities/{university_id}")
def admin_delete_university(university_id: str, user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    sb.table("universities").delete().eq("id", university_id).execute()
    log_audit(user.id, user.role, "university_deleted", "university", university_id)
    return {"ok": True}


@router.post("/campuses", status_code=status.HTTP_201_CREATED)
def admin_create_campus(payload: CampusCreate, user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    inserted = sb.table("campuses").insert(payload.model_dump()).execute().data or []
    campus = inserted[0]
    log_audit(user.id, user.role, "campus_created", "campus", campus["id"], {"name": campus["name"]})
    return {"campus": campus}


@router.delete("/campuses/{campus_id}")
def admin_delete_campus(campus_id: str, user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    sb.table("campuses").delete().eq("id", campus_id).execute()
    log_audit(user.id, user.role, "campus_deleted", "campus", campus_id)
    return {"ok": True}


# --- Disputes & Support Tickets ---
@router.get("/tickets")
def admin_list_tickets(status_filter: str | None = None, user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    query = (
        sb.table("support_tickets")
        .select(
            "*, creator:profiles!support_tickets_created_by_fkey(id, full_name, email, role), "
            "residence:residences(id, name)"
        )
        .order("created_at", desc=True)
    )
    if status_filter and status_filter != "all":
        query = query.eq("status", status_filter)
    return {"tickets": query.execute().data or []}


@router.patch("/tickets/{ticket_id}")
def admin_update_ticket(
    ticket_id: str,
    payload: SupportTicketUpdate,
    user: CurrentUser = Depends(require_admin),
):
    sb = get_supabase_admin()
    updates = {
        "status": payload.status,
        "resolution_notes": payload.resolution_notes,
    }
    if payload.status in ("resolved", "closed"):
        updates["resolved_by"] = user.id
    updated = sb.table("support_tickets").update(updates).eq("id", ticket_id).execute().data or []
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
    ticket = updated[0]
    create_notification(
        user_id=ticket["created_by"],
        title=f"Support Ticket {payload.status.replace('_', ' ').title()}",
        body=payload.resolution_notes or f"Your support ticket '{ticket['subject']}' was updated.",
        category="support",
    )
    log_audit(user.id, user.role, f"ticket_{payload.status}", "support_ticket", ticket_id)
    return {"ticket": ticket}


# --- Audit Logs & Announcements ---
@router.get("/audit-logs")
def admin_list_audit_logs(
    q: str | None = None,
    entity_type: str | None = None,
    limit: int = 100,
    user: CurrentUser = Depends(require_admin),
):
    sb = get_supabase_admin()
    query = (
        sb.table("audit_logs")
        .select("*, actor:profiles!audit_logs_actor_id_fkey(full_name, email)")
        .order("created_at", desc=True)
        .limit(min(limit, 250))
    )
    if entity_type and entity_type != "all":
        query = query.eq("entity_type", entity_type)
    rows = query.execute().data or []
    if q and q.strip():
        needle = q.strip().lower()
        rows = [
            r
            for r in rows
            if needle in str(r.get("action", "")).lower()
            or needle in str(r.get("entity_type", "")).lower()
            or needle in str(r.get("details", "")).lower()
            or needle in str((r.get("actor") or {}).get("email", "")).lower()
        ]
    return {"audit_logs": rows}


@router.get("/announcements")
def admin_list_announcements(user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    rows = sb.table("announcements").select("*").order("created_at", desc=True).execute().data or []
    return {"announcements": rows}


@router.post("/announcements", status_code=status.HTTP_201_CREATED)
def admin_create_announcement(payload: AnnouncementCreate, user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    data = payload.model_dump()
    data["created_by"] = user.id
    inserted = sb.table("announcements").insert(data).execute().data or []
    ann = inserted[0]
    log_audit(user.id, user.role, "announcement_created", "announcement", ann["id"], {"title": ann["title"]})
    return {"announcement": ann}


@router.patch("/announcements/{announcement_id}")
def admin_update_announcement(
    announcement_id: str,
    payload: AnnouncementUpdate,
    user: CurrentUser = Depends(require_admin),
):
    sb = get_supabase_admin()
    updates = payload.model_dump(exclude_none=True)
    updated = sb.table("announcements").update(updates).eq("id", announcement_id).execute().data or []
    return {"announcement": updated[0] if updated else None}


@router.delete("/announcements/{announcement_id}")
def admin_delete_announcement(announcement_id: str, user: CurrentUser = Depends(require_admin)):
    sb = get_supabase_admin()
    sb.table("announcements").delete().eq("id", announcement_id).execute()
    log_audit(user.id, user.role, "announcement_deleted", "announcement", announcement_id)
    return {"ok": True}


# --- Users Directory ---
@router.get("/users")
def admin_list_users(
    role: str | None = None,
    account_status: str | None = None,
    q: str | None = None,
    user: CurrentUser = Depends(require_admin),
):
    sb = get_supabase_admin()
    query = sb.table("profiles").select("*").order("created_at", desc=True).limit(250)
    if role and role != "all":
        query = query.eq("role", role)
    if account_status and account_status != "all":
        query = query.eq("account_status", account_status)
    rows = query.execute().data or []
    if q and q.strip():
        needle = q.strip().lower()
        rows = [
            r
            for r in rows
            if needle in str(r.get("full_name", "")).lower()
            or needle in str(r.get("email", "")).lower()
            or needle in str(r.get("phone", "")).lower()
        ]
    return {"users": rows}


@router.patch("/users/{target_user_id}")
def admin_update_user_status(
    target_user_id: str,
    payload: UserStatusUpdate,
    user: CurrentUser = Depends(require_admin),
):
    if target_user_id == user.id and payload.account_status == "suspended":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot suspend your own administrator account",
        )
    sb = get_supabase_admin()
    updated = (
        sb.table("profiles")
        .update({"account_status": payload.account_status})
        .eq("id", target_user_id)
        .execute()
        .data
        or []
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action=f"user_status_{payload.account_status}",
        entity_type="profile",
        entity_id=target_user_id,
        details={"notes": payload.notes},
    )
    return {"user": updated[0]}

