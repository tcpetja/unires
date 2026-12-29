import csv
import io
import re
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Response, status
from app.auth import CurrentUser, require_manager
from app.db import get_supabase_admin
from app.schemas import (
    ApplicationTransitionRequest,
    DocumentReviewRequest,
    NsfasCertificateSubmit,
    OrganizationCreate,
    ResidenceCreate,
    ResidenceUpdate,
    RoomCreate,
    RoomTypeCreate,
    RoomTypeUpdate,
    RoomUpdate,
    SupportTicketCreate,
    UploadUrlRequest,
)
from app.services.audit import create_notification, log_audit
from app.services.storage import create_signed_download_url, create_signed_upload_url

router = APIRouter(prefix="/api/manager", tags=["manager"])


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return f"{slug or 'residence'}-{uuid.uuid4().hex[:6]}"


def _get_manager_org_ids(user: CurrentUser) -> list[str]:
    sb = get_supabase_admin()
    if user.role == "platform_admin":
        rows = sb.table("organizations").select("id").execute().data or []
    else:
        rows = sb.table("organizations").select("id").eq("owner_id", user.id).execute().data or []
    return [r["id"] for r in rows]


def _assert_manages_residence(user: CurrentUser, residence_id: str) -> dict:
    sb = get_supabase_admin()
    rows = (
        sb.table("residences")
        .select("*, organization:organizations(id, owner_id, business_name, verification_status)")
        .eq("id", residence_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Residence not found")
    res = rows[0]
    org = res.get("organization") or {}
    if user.role != "platform_admin" and org.get("owner_id") != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not manage this residence")
    return res


@router.get("/organizations")
def list_organizations(user: CurrentUser = Depends(require_manager)):
    sb = get_supabase_admin()
    query = sb.table("organizations").select("*").order("created_at", desc=True)
    if user.role != "platform_admin":
        query = query.eq("owner_id", user.id)
    return {"organizations": query.execute().data or []}


@router.post("/organizations", status_code=status.HTTP_201_CREATED)
def create_organization(payload: OrganizationCreate, user: CurrentUser = Depends(require_manager)):
    sb = get_supabase_admin()
    data = payload.model_dump()
    data["owner_id"] = user.id
    data["verification_status"] = "pending"
    inserted = sb.table("organizations").insert(data).execute().data or []
    org = inserted[0]
    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action="organization_created",
        entity_type="organization",
        entity_id=org["id"],
        details={"business_name": org["business_name"]},
    )
    return {"organization": org}


@router.get("/dashboard")
def get_manager_dashboard(
    residence_id: str | None = None,
    user: CurrentUser = Depends(require_manager),
):
    sb = get_supabase_admin()
    org_ids = _get_manager_org_ids(user)
    if not org_ids:
        return {
            "kpis": {
                "total_sites": 0,
                "total_beds": 0,
                "occupied_beds": 0,
                "available_beds": 0,
                "occupancy_rate": 0.0,
                "pending_applications": 0,
                "docs_requested": 0,
                "approved_or_accepted": 0,
            },
            "residences": [],
        }

    res_query = (
        sb.table("residences")
        .select("id, name, slug, listing_status, nsfas_verification_status, city")
        .in_("organization_id", org_ids)
        .order("created_at", desc=True)
    )
    residences = res_query.execute().data or []
    target_ids = [r["id"] for r in residences]
    if residence_id:
        if residence_id not in target_ids:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Residence not managed by you")
        target_ids = [residence_id]

    if not target_ids:
        return {
            "kpis": {
                "total_sites": 0,
                "total_beds": 0,
                "occupied_beds": 0,
                "available_beds": 0,
                "occupancy_rate": 0.0,
                "pending_applications": 0,
                "docs_requested": 0,
                "approved_or_accepted": 0,
            },
            "residences": residences,
        }

    room_types = (
        sb.table("room_types")
        .select("total_beds, available_beds")
        .in_("residence_id", target_ids)
        .execute()
        .data
        or []
    )
    total_beds = sum(int(rt.get("total_beds") or 0) for rt in room_types)
    available_beds = sum(int(rt.get("available_beds") or 0) for rt in room_types)
    occupied_beds = max(total_beds - available_beds, 0)
    occupancy_rate = round((occupied_beds / total_beds) * 100, 1) if total_beds > 0 else 0.0

    apps = (
        sb.table("applications")
        .select("status")
        .in_("residence_id", target_ids)
        .execute()
        .data
        or []
    )
    pending_apps = sum(1 for a in apps if a["status"] in ("submitted", "under_review"))
    docs_requested = sum(1 for a in apps if a["status"] == "docs_requested")
    approved_or_accepted = sum(
        1 for a in apps if a["status"] in ("conditionally_approved", "approved", "offer_accepted")
    )

    return {
        "kpis": {
            "total_sites": len(target_ids),
            "total_beds": total_beds,
            "occupied_beds": occupied_beds,
            "available_beds": available_beds,
            "occupancy_rate": occupancy_rate,
            "pending_applications": pending_apps,
            "docs_requested": docs_requested,
            "approved_or_accepted": approved_or_accepted,
        },
        "residences": residences,
    }


@router.get("/residences")
def list_manager_residences(user: CurrentUser = Depends(require_manager)):
    sb = get_supabase_admin()
    org_ids = _get_manager_org_ids(user)
    if not org_ids:
        return {"residences": []}
    rows = (
        sb.table("residences")
        .select(
            "*, campus:campuses(id, name, short_code, university:universities(id, name, short_code)), "
            "organization:organizations(id, business_name, verification_status), room_types(*)"
        )
        .in_("organization_id", org_ids)
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )
    return {"residences": rows}


@router.post("/residences", status_code=status.HTTP_201_CREATED)
def create_residence(payload: ResidenceCreate, user: CurrentUser = Depends(require_manager)):
    sb = get_supabase_admin()
    org_ids = _get_manager_org_ids(user)
    if payload.organization_id not in org_ids:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Organization not owned by you")

    data = payload.model_dump(exclude={"submit_for_review"})
    data["slug"] = payload.slug.strip().lower() if payload.slug else _slugify(payload.name)
    data["listing_status"] = "pending_review" if payload.submit_for_review else "draft"

    inserted = sb.table("residences").insert(data).execute().data or []
    res = inserted[0]
    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action="residence_created",
        entity_type="residence",
        entity_id=res["id"],
        details={"name": res["name"], "listing_status": res["listing_status"]},
    )
    return {"residence": res}


@router.patch("/residences/{residence_id}")
def update_residence(
    residence_id: str,
    payload: ResidenceUpdate,
    user: CurrentUser = Depends(require_manager),
):
    _assert_manages_residence(user, residence_id)
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update")
    sb = get_supabase_admin()
    updated = sb.table("residences").update(updates).eq("id", residence_id).execute().data or []
    return {"residence": updated[0] if updated else None}


@router.post("/residences/{residence_id}/media/upload-url")
def mint_residence_media_upload_url(
    residence_id: str,
    payload: UploadUrlRequest,
    user: CurrentUser = Depends(require_manager),
):
    _assert_manages_residence(user, residence_id)
    return create_signed_upload_url("residence-media", residence_id, payload.filename)


@router.post("/residences/{residence_id}/nsfas-certificate/upload-url")
def mint_nsfas_cert_upload_url(
    residence_id: str,
    payload: UploadUrlRequest,
    user: CurrentUser = Depends(require_manager),
):
    _assert_manages_residence(user, residence_id)
    return create_signed_upload_url("student-docs", f"nsfas-certs/{residence_id}", payload.filename)


@router.post("/residences/{residence_id}/nsfas-certificate/submit")
def submit_nsfas_certificate(
    residence_id: str,
    payload: NsfasCertificateSubmit,
    user: CurrentUser = Depends(require_manager),
):
    _assert_manages_residence(user, residence_id)
    sb = get_supabase_admin()
    updated = (
        sb.table("residences")
        .update(
            {
                "nsfas_certificate_path": payload.file_path,
                "nsfas_verification_status": "pending",
            }
        )
        .eq("id", residence_id)
        .execute()
        .data
        or []
    )
    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action="nsfas_certificate_submitted",
        entity_type="residence",
        entity_id=residence_id,
        details={"file_path": payload.file_path},
    )
    return {"residence": updated[0] if updated else None}


# --- Room Types ---
@router.get("/residences/{residence_id}/room-types")
def list_room_types(residence_id: str, user: CurrentUser = Depends(require_manager)):
    _assert_manages_residence(user, residence_id)
    sb = get_supabase_admin()
    rows = (
        sb.table("room_types")
        .select("*")
        .eq("residence_id", residence_id)
        .order("monthly_rate_zar")
        .execute()
        .data
        or []
    )
    return {"room_types": rows}


@router.post("/residences/{residence_id}/room-types", status_code=status.HTTP_201_CREATED)
def create_room_type(
    residence_id: str,
    payload: RoomTypeCreate,
    user: CurrentUser = Depends(require_manager),
):
    _assert_manages_residence(user, residence_id)
    sb = get_supabase_admin()
    data = payload.model_dump()
    data["residence_id"] = residence_id
    inserted = sb.table("room_types").insert(data).execute().data or []
    return {"room_type": inserted[0]}


@router.patch("/room-types/{room_type_id}")
def update_room_type(
    room_type_id: str,
    payload: RoomTypeUpdate,
    user: CurrentUser = Depends(require_manager),
):
    sb = get_supabase_admin()
    rt_rows = sb.table("room_types").select("residence_id").eq("id", room_type_id).limit(1).execute().data or []
    if not rt_rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room type not found")
    _assert_manages_residence(user, rt_rows[0]["residence_id"])
    updates = payload.model_dump(exclude_none=True)
    updated = sb.table("room_types").update(updates).eq("id", room_type_id).execute().data or []
    return {"room_type": updated[0] if updated else None}


@router.delete("/room-types/{room_type_id}")
def delete_room_type(room_type_id: str, user: CurrentUser = Depends(require_manager)):
    sb = get_supabase_admin()
    rt_rows = sb.table("room_types").select("residence_id").eq("id", room_type_id).limit(1).execute().data or []
    if not rt_rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room type not found")
    _assert_manages_residence(user, rt_rows[0]["residence_id"])
    sb.table("room_types").delete().eq("id", room_type_id).execute()
    return {"ok": True}


# --- Physical Rooms ---
@router.get("/residences/{residence_id}/rooms")
def list_rooms(residence_id: str, user: CurrentUser = Depends(require_manager)):
    _assert_manages_residence(user, residence_id)
    sb = get_supabase_admin()
    rows = (
        sb.table("rooms")
        .select("*, room_type:room_types(id, name, monthly_rate_zar)")
        .eq("residence_id", residence_id)
        .order("block_or_floor")
        .order("room_number")
        .execute()
        .data
        or []
    )
    return {"rooms": rows}


@router.post("/residences/{residence_id}/rooms", status_code=status.HTTP_201_CREATED)
def create_room(
    residence_id: str,
    payload: RoomCreate,
    user: CurrentUser = Depends(require_manager),
):
    _assert_manages_residence(user, residence_id)
    sb = get_supabase_admin()
    data = payload.model_dump()
    data["residence_id"] = residence_id
    inserted = sb.table("rooms").insert(data).execute().data or []
    return {"room": inserted[0]}


@router.patch("/rooms/{room_id}")
def update_room(room_id: str, payload: RoomUpdate, user: CurrentUser = Depends(require_manager)):
    sb = get_supabase_admin()
    rows = sb.table("rooms").select("residence_id").eq("id", room_id).limit(1).execute().data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
    _assert_manages_residence(user, rows[0]["residence_id"])
    updates = payload.model_dump(exclude_none=True)
    updated = sb.table("rooms").update(updates).eq("id", room_id).execute().data or []
    return {"room": updated[0] if updated else None}


@router.delete("/rooms/{room_id}")
def delete_room(room_id: str, user: CurrentUser = Depends(require_manager)):
    sb = get_supabase_admin()
    rows = sb.table("rooms").select("residence_id").eq("id", room_id).limit(1).execute().data or []
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
    _assert_manages_residence(user, rows[0]["residence_id"])
    sb.table("rooms").delete().eq("id", room_id).execute()
    return {"ok": True}


# --- Applications Review & CSV Export ---
@router.get("/applications")
def list_manager_applications(
    residence_id: str | None = None,
    status_filter: str | None = None,
    funding_type: str | None = None,
    user: CurrentUser = Depends(require_manager),
):
    sb = get_supabase_admin()
    org_ids = _get_manager_org_ids(user)
    if not org_ids:
        return {"applications": []}
    res_rows = sb.table("residences").select("id").in_("organization_id", org_ids).execute().data or []
    managed_ids = [r["id"] for r in res_rows]
    if not managed_ids:
        return {"applications": []}

    if residence_id:
        if residence_id not in managed_ids:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Residence not managed by you")
        target_ids = [residence_id]
    else:
        target_ids = managed_ids

    query = (
        sb.table("applications")
        .select(
            "*, student:profiles!applications_student_id_fkey(id, full_name, email, phone, id_or_passport_number), "
            "residence:residences(id, name, slug), "
            "room_type:room_types(id, name, monthly_rate_zar), "
            "allocated_room:rooms(id, block_or_floor, room_number, bed_capacity, occupied_beds), "
            "documents:application_documents(*)"
        )
        .in_("residence_id", target_ids)
        .order("created_at", desc=True)
    )
    if status_filter and status_filter != "all":
        query = query.eq("status", status_filter)
    if funding_type and funding_type != "all":
        query = query.eq("funding_type_snapshot", funding_type)

    apps = query.execute().data or []

    # Enrich with student_profiles
    student_ids = list({a["student_id"] for a in apps})
    sp_map = {}
    if student_ids:
        sps = (
            sb.table("student_profiles")
            .select("*, university:universities(short_code, name), campus:campuses(name)")
            .in_("user_id", student_ids)
            .execute()
            .data
            or []
        )
        sp_map = {sp["user_id"]: sp for sp in sps}

    for a in apps:
        a["student_profile"] = sp_map.get(a["student_id"])

    return {"applications": apps}


@router.get("/applications/{app_id}/documents/{doc_id}/signed-url")
def manager_preview_document(
    app_id: str,
    doc_id: str,
    user: CurrentUser = Depends(require_manager),
):
    sb = get_supabase_admin()
    app_rows = sb.table("applications").select("id, residence_id").eq("id", app_id).limit(1).execute().data or []
    if not app_rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")
    _assert_manages_residence(user, app_rows[0]["residence_id"])

    doc_rows = (
        sb.table("application_documents")
        .select("id, file_path")
        .eq("id", doc_id)
        .eq("application_id", app_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not doc_rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found on application")

    url = create_signed_download_url("student-docs", doc_rows[0]["file_path"], expires_in=300)
    return {"signed_url": url, "expires_in": 300}


@router.patch("/applications/{app_id}/documents/{doc_id}")
def review_application_document(
    app_id: str,
    doc_id: str,
    payload: DocumentReviewRequest,
    user: CurrentUser = Depends(require_manager),
):
    sb = get_supabase_admin()
    app_rows = (
        sb.table("applications")
        .select("id, residence_id, student_id")
        .eq("id", app_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not app_rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")
    _assert_manages_residence(user, app_rows[0]["residence_id"])

    updated = (
        sb.table("application_documents")
        .update(
            {
                "verification_status": payload.verification_status,
                "review_comment": payload.review_comment,
            }
        )
        .eq("id", doc_id)
        .eq("application_id", app_id)
        .execute()
        .data
        or []
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    if payload.verification_status == "rejected":
        create_notification(
            user_id=app_rows[0]["student_id"],
            title="Document Needs Attention",
            body=payload.review_comment or "A residence manager rejected one of your documents. Please re-upload.",
            category="document",
            link_url="/student/applications",
        )

    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action=f"document_{payload.verification_status}",
        entity_type="application_document",
        entity_id=doc_id,
        details={"application_id": app_id, "comment": payload.review_comment},
    )
    return {"document": updated[0]}


@router.post("/applications/{app_id}/transition")
def transition_application(
    app_id: str,
    payload: ApplicationTransitionRequest,
    user: CurrentUser = Depends(require_manager),
):
    sb = get_supabase_admin()
    rows = (
        sb.table("applications")
        .select("*, residence:residences(name)")
        .eq("id", app_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")
    app_row = rows[0]
    _assert_manages_residence(user, app_row["residence_id"])

    if payload.allocated_room_id:
        rm = (
            sb.table("rooms")
            .select("id, residence_id, status, bed_capacity, occupied_beds")
            .eq("id", payload.allocated_room_id)
            .eq("residence_id", app_row["residence_id"])
            .limit(1)
            .execute()
            .data
            or []
        )
        if not rm:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Room not found in this residence")
        if rm[0]["status"] == "maintenance" or rm[0]["occupied_beds"] >= rm[0]["bed_capacity"]:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected room has no free beds")

    history = list(app_row.get("status_history") or [])
    history.append(
        {
            "status": payload.status,
            "changed_by": user.id,
            "note": payload.note or payload.rejection_reason or f"Status changed to {payload.status}",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )

    update_body: dict = {
        "status": payload.status,
        "status_history": history,
    }
    if payload.note is not None:
        update_body["manager_notes"] = payload.note
    if payload.rejection_reason is not None:
        update_body["rejection_reason"] = payload.rejection_reason
    if payload.allocated_room_id is not None:
        update_body["allocated_room_id"] = payload.allocated_room_id

    updated = sb.table("applications").update(update_body).eq("id", app_id).execute().data or []

    res_name = (app_row.get("residence") or {}).get("name", "your residence")
    status_messages = {
        "under_review": f"Your application for {res_name} is now under review.",
        "docs_requested": f"{res_name} requested additional documents: {payload.note or 'Please review your application.'}",
        "waitlisted": f"You have been placed on the waitlist for {res_name}.",
        "conditionally_approved": f"You received a conditional approval for {res_name}!",
        "approved": f"Congratulations! Your application for {res_name} is approved. Log in to accept your offer.",
        "rejected": f"Your application for {res_name} was not approved. Reason: {payload.rejection_reason}",
    }
    create_notification(
        user_id=app_row["student_id"],
        title=f"Application Update: {payload.status.replace('_', ' ').title()}",
        body=status_messages.get(payload.status, f"Status updated to {payload.status}"),
        category="application",
        link_url="/student/applications",
    )

    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action=f"application_{payload.status}",
        entity_type="application",
        entity_id=app_id,
        details={
            "allocated_room_id": payload.allocated_room_id,
            "note": payload.note,
            "rejection_reason": payload.rejection_reason,
        },
    )

    return {"application": updated[0] if updated else None}


@router.get("/residents/export.csv")
def export_residents_csv(
    residence_id: str | None = None,
    user: CurrentUser = Depends(require_manager),
):
    sb = get_supabase_admin()
    org_ids = _get_manager_org_ids(user)
    if not org_ids:
        return Response(content="", media_type="text/csv")
    res_rows = sb.table("residences").select("id").in_("organization_id", org_ids).execute().data or []
    managed_ids = [r["id"] for r in res_rows]
    target_ids = [residence_id] if (residence_id and residence_id in managed_ids) else managed_ids

    apps = (
        sb.table("applications")
        .select(
            "id, status, academic_year, funding_type_snapshot, move_in_date, "
            "student:profiles!applications_student_id_fkey(full_name, email, phone), "
            "residence:residences(name), "
            "room_type:room_types(name, monthly_rate_zar), "
            "allocated_room:rooms(block_or_floor, room_number)"
        )
        .in_("residence_id", target_ids)
        .in_("status", ["approved", "offer_accepted"])
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Application ID",
            "Student Name",
            "Email",
            "Phone",
            "Residence",
            "Room Type",
            "Block/Floor",
            "Room Number",
            "Funding Type",
            "Status",
            "Academic Year",
            "Move-In Date",
            "Monthly Rate (ZAR)",
        ]
    )
    for a in apps:
        st = a.get("student") or {}
        res = a.get("residence") or {}
        rt = a.get("room_type") or {}
        rm = a.get("allocated_room") or {}
        writer.writerow(
            [
                a["id"],
                st.get("full_name", ""),
                st.get("email", ""),
                st.get("phone", ""),
                res.get("name", ""),
                rt.get("name", ""),
                rm.get("block_or_floor", "Unassigned"),
                rm.get("room_number", "Unassigned"),
                a.get("funding_type_snapshot", ""),
                a.get("status", ""),
                a.get("academic_year", ""),
                a.get("move_in_date", ""),
                rt.get("monthly_rate_zar", ""),
            ]
        )

    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="unires-residents.csv"'},
    )


@router.get("/tickets")
def list_manager_tickets(user: CurrentUser = Depends(require_manager)):
    sb = get_supabase_admin()
    rows = (
        sb.table("support_tickets")
        .select("*, residence:residences(id, name)")
        .eq("created_by", user.id)
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )
    return {"tickets": rows}


@router.post("/tickets", status_code=status.HTTP_201_CREATED)
def create_manager_ticket(payload: SupportTicketCreate, user: CurrentUser = Depends(require_manager)):
    sb = get_supabase_admin()
    data = payload.model_dump()
    data["created_by"] = user.id
    res = sb.table("support_tickets").insert(data).execute()
    return {"ticket": (res.data or [{}])[0]}
