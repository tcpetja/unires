"""Idempotent demo data & test-account seeder for UniRes.

Creates 3 confirmed demo accounts (Student, Manager, Platform Admin),
a verified residence operator organization, 2 published NSFAS-verified
demo residences with room types & physical rooms, and a sample application.
"""
import os
import sys
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip()
SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()

if not SUPABASE_URL or not SERVICE_ROLE_KEY:
    print("ERROR: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.", file=sys.stderr)
    sys.exit(1)

sb = create_client(SUPABASE_URL, SERVICE_ROLE_KEY)

DEMO_USERS = [
    ("student@unires.co.za", "UniRes2026!", "Lerato Mokoena", "+27821112222", "student"),
    ("manager@unires.co.za", "UniRes2026!", "Sipho Ndlovu", "+27823334444", "res_manager"),
    ("admin@unires.co.za", "UniRes2026!", "Thandiwe Khumalo", "+27825556666", "platform_admin"),
]


def ensure_user(email: str, password: str, full_name: str, phone: str, role: str) -> str:
    existing_profiles = sb.table("profiles").select("id, role").eq("email", email).limit(1).execute().data or []
    if existing_profiles:
        uid = existing_profiles[0]["id"]
        if existing_profiles[0]["role"] != role:
            sb.table("profiles").update({"role": role, "account_status": "active"}).eq("id", uid).execute()
        return uid

    created = sb.auth.admin.create_user(
        {
            "email": email,
            "password": password,
            "email_confirm": True,
            "user_metadata": {
                "full_name": full_name,
                "phone": phone,
                "role": "student" if role == "platform_admin" else role,
            },
        }
    )
    uid = str(created.user.id)
    sb.table("profiles").upsert(
        {
            "id": uid,
            "full_name": full_name,
            "email": email,
            "phone": phone,
            "role": role,
            "account_status": "active",
        },
        on_conflict="id",
    ).execute()
    return uid


def main() -> None:
    ids = {role: ensure_user(email, pw, name, phone, role) for email, pw, name, phone, role in DEMO_USERS}
    print("Demo users ready:", ids)

    # Fetch campuses
    campuses = sb.table("campuses").select("id, short_code, university_id").execute().data or []
    campus_by_code = {c["short_code"]: c for c in campuses}
    up_hat = campus_by_code.get("UP-HAT") or campuses[0]
    wits_braam = campus_by_code.get("WITS-BRAAM") or campuses[0]

    # Complete student onboarding profile
    sb.table("student_profiles").upsert(
        {
            "user_id": ids["student"],
            "student_number": "u22048912",
            "university_id": up_hat["university_id"],
            "campus_id": up_hat["id"],
            "study_year": 2,
            "gender": "female",
            "funding_type": "nsfas",
            "nsfas_status": "approved",
            "nsfas_reference_number": "NSFAS-2026-849201",
            "emergency_contact_name": "Grace Mokoena",
            "emergency_contact_phone": "+27829991111",
            "onboarding_completed": True,
        },
        on_conflict="user_id",
    ).execute()

    # Verified Organization
    orgs = (
        sb.table("organizations")
        .select("*")
        .eq("owner_id", ids["res_manager"])
        .eq("business_name", "Jacaranda Student Living (Pty) Ltd")
        .limit(1)
        .execute()
        .data
        or []
    )
    if orgs:
        org_id = orgs[0]["id"]
    else:
        org_id = (
            sb.table("organizations")
            .insert(
                {
                    "owner_id": ids["res_manager"],
                    "business_name": "Jacaranda Student Living (Pty) Ltd",
                    "registration_number": "2021/458912/07",
                    "contact_email": "manager@unires.co.za",
                    "contact_phone": "+27823334444",
                    "verification_status": "verified",
                    "verification_notes": "CIPC and municipal compliance verified.",
                }
            )
            .execute()
            .data[0]["id"]
        )

    # Demo Residence 1: Jacaranda Scholar House (UP Hatfield)
    demo_residences = [
        {
            "organization_id": org_id,
            "name": "Jacaranda Scholar House",
            "slug": "jacaranda-scholar-house-hatfield",
            "campus_id": up_hat["id"],
            "address": "142 Burnett Street, Hatfield",
            "city": "Pretoria",
            "distance_to_campus_km": 0.4,
            "description": (
                "Modern NSFAS-accredited student residence steps from UP Hatfield Main Gate. "
                "Equipped with full rooftop solar backup power, uncapped 1 Gbps fibre Wi-Fi, "
                "biometric turnstile access, and quiet 24-hour study booths."
            ),
            "gender_policy": "mixed",
            "amenities": [
                "Uncapped Wi-Fi",
                "Solar / Backup Power",
                "Biometric Security",
                "24/7 CCTV & Guards",
                "Laundry Facilities",
                "Quiet Study Centre",
            ],
            "house_rules": "Quiet study hours 22:00–06:00. All visitors sign in with ID at biometric reception.",
            "nsfas_accredited": True,
            "nsfas_verification_status": "verified",
            "listing_status": "published",
            "cover_image_url": "/images/hatfield-exterior.jpg",
            "gallery_urls": ["/images/hatfield-exterior.jpg", "/images/single-room.jpg"],
            "room_types": [
                {
                    "name": "Single Study Room",
                    "description": "Private furnished room with oak study desk, wardrobe, and high-speed ethernet.",
                    "capacity_per_room": 1,
                    "monthly_rate_zar": 4850,
                    "annual_rate_zar": 48500,
                    "deposit_zar": 1500,
                    "nsfas_covered": True,
                    "top_up_required_zar": 0,
                    "total_beds": 24,
                    "available_beds": 8,
                    "rooms": [("Block A · Floor 1", "A101", 1), ("Block A · Floor 1", "A102", 1), ("Block A · Floor 2", "A201", 1)],
                },
                {
                    "name": "2-Sharing Suite",
                    "description": "Spacious twin-sharing room with dual desks, lockers, and shared kitchenette.",
                    "capacity_per_room": 2,
                    "monthly_rate_zar": 4100,
                    "annual_rate_zar": 41000,
                    "deposit_zar": 1000,
                    "nsfas_covered": True,
                    "top_up_required_zar": 0,
                    "total_beds": 40,
                    "available_beds": 14,
                    "rooms": [("Block B · Floor 1", "B101", 2), ("Block B · Floor 1", "B102", 2)],
                },
            ],
        },
        {
            "organization_id": org_id,
            "name": "Braamfontein Horizon Suites",
            "slug": "braamfontein-horizon-suites-wits",
            "campus_id": wits_braam["id"],
            "address": "88 Jorissen Street, Braamfontein",
            "city": "Johannesburg",
            "distance_to_campus_km": 0.6,
            "description": (
                "Purpose-built student living near Wits Braamfontein and UJ shuttle routes. "
                "Features solar inverter backup, dedicated computer lab, on-site gym, and rooftop terrace."
            ),
            "gender_policy": "mixed",
            "amenities": [
                "Uncapped Wi-Fi",
                "Solar / Backup Power",
                "Campus Shuttle",
                "Gym / Fitness Room",
                "Biometric Security",
                "Backup Water Tanks",
            ],
            "house_rules": "Zero tolerance for indoor smoking. Resident card required for elevator access.",
            "nsfas_accredited": True,
            "nsfas_verification_status": "verified",
            "listing_status": "published",
            "cover_image_url": "/images/single-room.jpg",
            "gallery_urls": ["/images/single-room.jpg", "/images/hatfield-exterior.jpg"],
            "room_types": [
                {
                    "name": "Ensuite Bachelor Studio",
                    "description": "Self-contained private studio with ensuite bathroom and kitchenette.",
                    "capacity_per_room": 1,
                    "monthly_rate_zar": 5800,
                    "annual_rate_zar": 58000,
                    "deposit_zar": 2500,
                    "nsfas_covered": True,
                    "top_up_required_zar": 800,
                    "total_beds": 18,
                    "available_beds": 5,
                    "rooms": [("Tower 1 · Floor 3", "301", 1), ("Tower 1 · Floor 3", "302", 1)],
                },
            ],
        },
    ]

    first_res_id = None
    first_rt_id = None
    for spec in demo_residences:
        rt_specs = spec.pop("room_types")
        existing_res = sb.table("residences").select("id").eq("slug", spec["slug"]).limit(1).execute().data or []
        if existing_res:
            res_id = existing_res[0]["id"]
        else:
            res_id = sb.table("residences").insert(spec).execute().data[0]["id"]

        if first_res_id is None:
            first_res_id = res_id

        for rt_spec in rt_specs:
            room_specs = rt_spec.pop("rooms")
            existing_rt = (
                sb.table("room_types")
                .select("id")
                .eq("residence_id", res_id)
                .eq("name", rt_spec["name"])
                .limit(1)
                .execute()
                .data
                or []
            )
            if existing_rt:
                rt_id = existing_rt[0]["id"]
            else:
                rt_payload = {**rt_spec, "residence_id": res_id}
                rt_id = sb.table("room_types").insert(rt_payload).execute().data[0]["id"]

            if first_rt_id is None:
                first_rt_id = rt_id

            for block, rm_num, cap in room_specs:
                existing_rm = (
                    sb.table("rooms")
                    .select("id")
                    .eq("residence_id", res_id)
                    .eq("block_or_floor", block)
                    .eq("room_number", rm_num)
                    .limit(1)
                    .execute()
                    .data
                    or []
                )
                if not existing_rm:
                    sb.table("rooms").insert(
                        {
                            "residence_id": res_id,
                            "room_type_id": rt_id,
                            "block_or_floor": block,
                            "room_number": rm_num,
                            "bed_capacity": cap,
                            "occupied_beds": 0,
                            "gender_restriction": "mixed",
                            "status": "available",
                        }
                    ).execute()

    print("Demo residences, room types, and physical rooms seeded successfully!")


if __name__ == "__main__":
    main()
