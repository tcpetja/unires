from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from app.auth import CurrentUser, require_student
from app.db import get_supabase_admin
from app.schemas import (
    ApplicationCreate,
    DocumentCreate,
    StudentProfileUpsert,
    SupportTicketCreate,
    UploadUrlRequest,
)
from app.services.audit import create_notification, log_audit
from app.services.storage import create_signed_download_url, create_signed_upload_url

router = APIRouter(prefix="/api/student", tags=["student"])


@router.get("/profile")
def get_student_profile(user: CurrentUser = Depends(require_student)):
    sb = get_supabase_admin()
    rows = (
        sb.table("student_profiles")
        .select("*, university:universities(id, name, short_code), campus:campuses(id, name, short_code)")
        .eq("user_id", user.id)
        .limit(1)
        .execute()
        .data
        or []
    )
    return {"student_profile": rows[0] if rows else None}


@router.put("/profile")
def upsert_student_profile(payload: StudentProfileUpsert, user: CurrentUser = Depends(require_student)):
    sb = get_supabase_admin()
    data = payload.model_dump()
    data["user_id"] = user.id
    data["onboarding_completed"] = True

    res = sb.table("student_profiles").upsert(data, on_conflict="user_id").execute()
    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action="student_profile_updated",
        entity_type="student_profile",
        entity_id=user.id,
        details={"funding_type": payload.funding_type, "nsfas_status": payload.nsfas_status},
    )
    return {"student_profile": (res.data or [data])[0]}


@router.get("/documents")
def list_student_documents(
    application_id: str | None = None,
    user: CurrentUser = Depends(require_student),
):
    sb = get_supabase_admin()
    query = sb.table("application_documents").select("*").eq("student_id", user.id).order("created_at", desc=True)
    if application_id:
        query = query.eq("application_id", application_id)
    return {"documents": query.execute().data or []}


@router.post("/documents/upload-url")
def mint_student_doc_upload_url(
    payload: UploadUrlRequest,
    user: CurrentUser = Depends(require_student),
):
    return create_signed_upload_url("student-docs", user.id, payload.filename)


@router.post("/documents", status_code=status.HTTP_201_CREATED)
def register_student_document(
    payload: DocumentCreate,
    user: CurrentUser = Depends(require_student),
):
    sb = get_supabase_admin()
    # Enforce path prefix belongs to this student
    if not payload.file_path.startswith(f"{user.id}/"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Document path must belong to your private storage folder",
        )

    if payload.application_id:
        app_rows = (
            sb.table("applications")
            .select("id, student_id, status, status_history, residence_id")
            .eq("id", payload.application_id)
            .eq("student_id", user.id)
            .limit(1)
            .execute()
            .data
            or []
        )
        if not app_rows:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")

    inserted = (
        sb.table("application_documents")
        .insert(
            {
                "application_id": payload.application_id,
                "student_id": user.id,
                "doc_type": payload.doc_type,
                "file_name": payload.file_name,
                "file_path": payload.file_path,
                "verification_status": "pending",
            }
        )
        .execute()
        .data
        or []
    )
    doc = inserted[0] if inserted else {}

    # If application was in docs_requested, move it back to under_review so manager sees re-upload
    if payload.application_id:
        app_row = app_rows[0]
        if app_row.get("status") == "docs_requested":
            history = list(app_row.get("status_history") or [])
            history.append(
                {
                    "status": "under_review",
                    "changed_by": user.id,
                    "note": f"Student uploaded requested document ({payload.doc_type}).",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            )
            sb.table("applications").update(
                {"status": "under_review", "status_history": history}
            ).eq("id", payload.application_id).execute()

    return {"document": doc}


@router.get("/documents/{doc_id}/signed-url")
def get_student_doc_signed_url(doc_id: str, user: CurrentUser = Depends(require_student)):
    sb = get_supabase_admin()
    rows = (
        sb.table("application_documents")
        .select("id, student_id, file_path")
        .eq("id", doc_id)
        .eq("student_id", user.id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    url = create_signed_download_url("student-docs", rows[0]["file_path"], expires_in=300)
    return {"signed_url": url, "expires_in": 300}


@router.get("/applications")
def list_student_applications(user: CurrentUser = Depends(require_student)):
    sb = get_supabase_admin()
    apps = (
        sb.table("applications")
        .select(
            "*, residence:residences(id, name, slug, city, address, nsfas_verification_status, cover_image_url), "
            "room_type:room_types(id, name, monthly_rate_zar, deposit_zar, nsfas_covered, top_up_required_zar), "
            "allocated_room:rooms(id, block_or_floor, room_number, bed_capacity, occupied_beds), "
            "documents:application_documents(*)"
        )
        .eq("student_id", user.id)
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )
    return {"applications": apps}


@router.post("/applications", status_code=status.HTTP_201_CREATED)
def create_application(payload: ApplicationCreate, user: CurrentUser = Depends(require_student)):
    sb = get_supabase_admin()

    sp_rows = (
        sb.table("student_profiles")
        .select("*")
        .eq("user_id", user.id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not sp_rows or not sp_rows[0].get("onboarding_completed"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please complete your student onboarding profile before applying.",
        )
    sp = sp_rows[0]

    res_rows = (
        sb.table("residences")
        .select("id, name, organization_id, listing_status, organization:organizations(owner_id)")
        .eq("id", payload.residence_id)
        .eq("listing_status", "published")
        .limit(1)
        .execute()
        .data
        or []
    )
    if not res_rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Published residence not found")
    residence = res_rows[0]

    rt_rows = (
        sb.table("room_types")
        .select("id, name, residence_id")
        .eq("id", payload.preferred_room_type_id)
        .eq("residence_id", payload.residence_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rt_rows:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid room type for residence")

    now_iso = datetime.now(timezone.utc).isoformat()
    initial_history = [
        {
            "status": "submitted",
            "changed_by": user.id,
            "note": f"Application submitted under {sp['funding_type'].upper()} funding.",
            "timestamp": now_iso,
        }
    ]

    inserted = (
        sb.table("applications")
        .insert(
            {
                "student_id": user.id,
                "residence_id": payload.residence_id,
                "preferred_room_type_id": payload.preferred_room_type_id,
                "academic_year": payload.academic_year,
                "move_in_date": payload.move_in_date.isoformat() if payload.move_in_date else None,
                "funding_type_snapshot": sp["funding_type"],
                "status": "submitted",
                "status_history": initial_history,
            }
        )
        .execute()
        .data
        or []
    )
    app_row = inserted[0]

    # Attach any pre-uploaded student documents to this application
    if payload.document_ids:
        sb.table("application_documents").update({"application_id": app_row["id"]}).in_(
            "id", payload.document_ids
        ).eq("student_id", user.id).execute()
    else:
        # Also attach unlinked profile onboarding docs if present
        unlinked = (
            sb.table("application_documents")
            .select("id")
            .eq("student_id", user.id)
            .is_("application_id", "null")
            .execute()
            .data
            or []
        )
        if unlinked:
            sb.table("application_documents").update({"application_id": app_row["id"]}).in_(
                "id", [d["id"] for d in unlinked]
            ).eq("student_id", user.id).execute()

    owner_id = (residence.get("organization") or {}).get("owner_id")
    if owner_id:
        create_notification(
            user_id=owner_id,
            title=f"New Application for {residence['name']}",
            body=f"{user.full_name} submitted a {sp['funding_type'].upper()} application for {rt_rows[0]['name']}.",
            category="application",
            link_url="/manager/applications",
        )

    log_audit(
        actor_id=user.id,
        actor_role=user.role,
        action="application_submitted",
        entity_type="application",
        entity_id=app_row["id"],
        details={"residence_id": payload.residence_id, "funding_type": sp["funding_type"]},
    )

    return {"application": app_row}


@router.post("/applications/{app_id}/accept-offer")
def accept_offer(app_id: str, user: CurrentUser = Depends(require_student)):
    sb = get_supabase_admin()
    try:
        rpc_res = sb.rpc(
            "accept_residence_offer",
            {"p_application_id": app_id, "p_student_id": user.id},
        ).execute()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    return {"result": rpc_res.data}


@router.post("/applications/{app_id}/decline-offer")
def decline_offer(app_id: str, user: CurrentUser = Depends(require_student)):
    sb = get_supabase_admin()
    rows = (
        sb.table("applications")
        .select("*")
        .eq("id", app_id)
        .eq("student_id", user.id)
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")
    app_row = rows[0]
    if app_row["status"] in ("offer_accepted", "rejected", "withdrawn"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot decline/withdraw application in status '{app_row['status']}'",
        )

    history = list(app_row.get("status_history") or [])
    history.append(
        {
            "status": "withdrawn",
            "changed_by": user.id,
            "note": "Student declined offer / withdrew application.",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
    updated = (
        sb.table("applications")
        .update({"status": "withdrawn", "status_history": history})
        .eq("id", app_id)
        .execute()
        .data
        or []
    )
    return {"application": updated[0] if updated else None}


@router.get("/tickets")
def list_student_tickets(user: CurrentUser = Depends(require_student)):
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
def create_student_ticket(payload: SupportTicketCreate, user: CurrentUser = Depends(require_student)):
    sb = get_supabase_admin()
    data = payload.model_dump()
    data["created_by"] = user.id
    res = sb.table("support_tickets").insert(data).execute()
    return {"ticket": (res.data or [{}])[0]}
