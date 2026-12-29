import os
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.schemas import StudentProfileUpsert


client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "unires-api"


def test_protected_routes_require_auth():
    for path in [
        "/api/me",
        "/api/student/profile",
        "/api/student/applications",
        "/api/manager/dashboard",
        "/api/manager/residences",
        "/api/admin/analytics",
        "/api/admin/verifications/organizations",
    ]:
        resp = client.get(path)
        assert resp.status_code == 401, f"Expected 401 on {path}, got {resp.status_code}"


def test_dynamic_funding_validation():
    # NSFAS requires status != not_applicable and reference number
    with pytest.raises(Exception):
        StudentProfileUpsert(
            student_number="22001234",
            university_id="u1",
            campus_id="c1",
            study_year=2,
            gender="female",
            funding_type="nsfas",
            nsfas_status="approved",
            nsfas_reference_number="",
            emergency_contact_name="Nomsa Dlamini",
            emergency_contact_phone="+27821234567",
        )

    # Valid NSFAS passes
    valid_nsfas = StudentProfileUpsert(
        student_number="22001234",
        university_id="u1",
        campus_id="c1",
        study_year=2,
        gender="female",
        funding_type="nsfas",
        nsfas_status="approved",
        nsfas_reference_number="NSFAS-2026-9981",
        emergency_contact_name="Nomsa Dlamini",
        emergency_contact_phone="+27821234567",
    )
    assert valid_nsfas.funding_type == "nsfas"

    # Private requires sponsor name & phone
    with pytest.raises(Exception):
        StudentProfileUpsert(
            student_number="22009999",
            university_id="u1",
            campus_id="c1",
            study_year=1,
            gender="male",
            funding_type="private",
            sponsor_name="",
            emergency_contact_name="Sipho Mokoena",
            emergency_contact_phone="+27829998888",
        )

    # Bursary requires bursary provider
    with pytest.raises(Exception):
        StudentProfileUpsert(
            student_number="22007777",
            university_id="u1",
            campus_id="c1",
            study_year=3,
            gender="male",
            funding_type="bursary",
            bursary_provider="",
            emergency_contact_name="Thabo Nkosi",
            emergency_contact_phone="+27827776666",
        )
