from fastapi import APIRouter, Depends, HTTPException, status
from app.auth import CurrentUser, get_current_user
from app.db import get_supabase_admin
from app.schemas import ProfileUpdate

router = APIRouter(prefix="/api/me", tags=["profile"])


@router.get("")
def get_me(user: CurrentUser = Depends(get_current_user)):
    sb = get_supabase_admin()
    student_profile = None
    organizations = []

    if user.role == "student":
        sp_rows = (
            sb.table("student_profiles")
            .select("*, university:universities(id, name, short_code), campus:campuses(id, name, short_code)")
            .eq("user_id", user.id)
            .limit(1)
            .execute()
            .data
            or []
        )
        student_profile = sp_rows[0] if sp_rows else None
    elif user.role in ("res_manager", "platform_admin"):
        organizations = (
            sb.table("organizations")
            .select("*")
            .eq("owner_id", user.id)
            .order("created_at", desc=True)
            .execute()
            .data
            or []
        )

    unread = (
        sb.table("notifications")
        .select("id", count="exact")
        .eq("user_id", user.id)
        .eq("is_read", False)
        .execute()
    )

    return {
        "profile": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone,
            "id_or_passport_number": user.id_or_passport_number,
            "role": user.role,
            "account_status": user.account_status,
        },
        "student_profile": student_profile,
        "organizations": organizations,
        "unread_notifications": unread.count or 0,
    }


@router.patch("")
def update_me(payload: ProfileUpdate, user: CurrentUser = Depends(get_current_user)):
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update")
    sb = get_supabase_admin()
    res = sb.table("profiles").update(updates).eq("id", user.id).execute()
    return {"profile": (res.data or [{}])[0]}


@router.get("/notifications")
def list_notifications(user: CurrentUser = Depends(get_current_user)):
    sb = get_supabase_admin()
    rows = (
        sb.table("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", desc=True)
        .limit(50)
        .execute()
        .data
        or []
    )
    return {"notifications": rows}


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: str, user: CurrentUser = Depends(get_current_user)):
    sb = get_supabase_admin()
    sb.table("notifications").update({"is_read": True}).eq("id", notification_id).eq("user_id", user.id).execute()
    return {"ok": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(user: CurrentUser = Depends(get_current_user)):
    sb = get_supabase_admin()
    sb.table("notifications").update({"is_read": True}).eq("user_id", user.id).eq("is_read", False).execute()
    return {"ok": True}
