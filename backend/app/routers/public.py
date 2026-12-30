from fastapi import APIRouter, HTTPException, Query, status
from app.db import get_supabase_admin

router = APIRouter(prefix="/api/public", tags=["public"])


@router.get("/universities")
def list_universities():
    sb = get_supabase_admin()
    unis = (
        sb.table("universities")
        .select("*, campuses(*)")
        .order("name")
        .execute()
        .data
        or []
    )
    return {"universities": unis}


@router.get("/campuses")
def list_campuses(university_id: str | None = None):
    sb = get_supabase_admin()
    query = sb.table("campuses").select("*, university:universities(id, name, short_code)").order("name")
    if university_id:
        query = query.eq("university_id", university_id)
    return {"campuses": query.execute().data or []}


@router.get("/announcements")
def list_active_announcements(audience: str | None = None):
    sb = get_supabase_admin()
    query = sb.table("announcements").select("*").eq("is_active", True).order("created_at", desc=True)
    rows = query.execute().data or []
    if audience and audience != "all":
        rows = [r for r in rows if r.get("audience") in ("all", audience)]
    return {"announcements": rows}


@router.get("/residences")
def list_public_residences(
    university_id: str | None = None,
    campus_id: str | None = None,
    nsfas_verified: bool | None = None,
    funding_mode: str | None = None,
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    room_type: str | None = None,
    gender_policy: str | None = None,
    amenity: str | None = None,
    q: str | None = None,
):
    sb = get_supabase_admin()
    query = (
        sb.table("residences")
        .select(
            "*, campus:campuses(id, name, short_code, city, province, university_id, "
            "university:universities(id, name, short_code)), "
            "organization:organizations(id, business_name, verification_status), "
            "room_types(*)"
        )
        .eq("listing_status", "published")
        .order("created_at", desc=True)
    )
    if campus_id:
        query = query.eq("campus_id", campus_id)
    if gender_policy:
        query = query.eq("gender_policy", gender_policy)
    if nsfas_verified is True or funding_mode == "nsfas":
        query = query.eq("nsfas_verification_status", "verified")

    rows = query.execute().data or []
    filtered = []
    q_lower = q.strip().lower() if q else ""
    rt_lower = room_type.strip().lower() if room_type else ""
    am_lower = amenity.strip().lower() if amenity else ""

    for res in rows:
        campus = res.get("campus") or {}
        if university_id and campus.get("university_id") != university_id:
            continue

        if q_lower:
            haystack = " ".join(
                [
                    str(res.get("name", "")),
                    str(res.get("city", "")),
                    str(res.get("address", "")),
                    str(campus.get("name", "")),
                    str((campus.get("university") or {}).get("short_code", "")),
                ]
            ).lower()
            if q_lower not in haystack:
                continue

        if am_lower:
            amenities_list = [str(a).lower() for a in (res.get("amenities") or [])]
            if not any(am_lower in a for a in amenities_list):
                continue

        room_types = res.get("room_types") or []
        if rt_lower:
            if not any(rt_lower in str(rt.get("name", "")).lower() for rt in room_types):
                continue

        prices = [float(rt["monthly_rate_zar"]) for rt in room_types if rt.get("monthly_rate_zar") is not None]
        min_rt_price = min(prices) if prices else None
        max_rt_price = max(prices) if prices else None
        top_ups = [float(rt.get("top_up_required_zar") or 0) for rt in room_types]
        min_top_up = min(top_ups) if top_ups else 0.0

        if min_price is not None and (max_rt_price is None or max_rt_price < min_price):
            continue
        if max_price is not None and (min_rt_price is None or min_rt_price > max_price):
            continue

        total_beds = sum(int(rt.get("total_beds") or 0) for rt in room_types)
        available_beds = sum(int(rt.get("available_beds") or 0) for rt in room_types)

        res["min_monthly_rate_zar"] = min_rt_price
        res["max_monthly_rate_zar"] = max_rt_price
        res["min_top_up_zar"] = min_top_up
        res["total_beds"] = total_beds
        res["available_beds"] = available_beds
        filtered.append(res)

    return {"residences": filtered, "total": len(filtered)}


@router.get("/residences/{slug}")
def get_public_residence(slug: str):
    sb = get_supabase_admin()
    rows = (
        sb.table("residences")
        .select(
            "*, campus:campuses(id, name, short_code, city, province, university_id, "
            "university:universities(id, name, short_code)), "
            "organization:organizations(id, business_name, verification_status), "
            "room_types(*)"
        )
        .eq("slug", slug)
        .eq("listing_status", "published")
        .limit(1)
        .execute()
        .data
        or []
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Residence not found")
    res = rows[0]
    room_types = res.get("room_types") or []
    res["total_beds"] = sum(int(rt.get("total_beds") or 0) for rt in room_types)
    res["available_beds"] = sum(int(rt.get("available_beds") or 0) for rt in room_types)
    return {"residence": res}
