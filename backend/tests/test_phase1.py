import os
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

TEST_DB = Path(__file__).parent / "test_phase1.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["APP_SECRET_KEY"] = "phase1-test-secret-key-32-bytes-minimum"

from app.core.database import engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def cleanup_db():
    if TEST_DB.exists():
        TEST_DB.unlink()
    yield
    engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink()


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


def test_phase1_register_login_and_me(client: TestClient):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "priya@example.com",
            "password": "StrongPassword123!",
            "full_name": "Priya Sharma",
            "phone": "+919820154321",
            "account_type": "b2c",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["email"] == "priya@example.com"

    # Duplicate email returns 409
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "email": "priya@example.com",
            "password": "StrongPassword123!",
            "full_name": "Priya Duplicate",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"

    # Login succeeds
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "priya@example.com", "password": "StrongPassword123!"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["user"]["full_name"] == "Priya Sharma"


def test_phase1_organization_members_and_roles(client: TestClient):
    # Register org creator
    r1 = client.post(
        "/api/v1/auth/register",
        json={
            "email": "admin@horizonagency.in",
            "password": "AgencyPass123!",
            "full_name": "Ananya Verma",
            "account_type": "b2b_user",
        },
    )
    assert r1.status_code == 201
    admin_headers = {"Authorization": f"Bearer {r1.json()['access_token']}"}

    # Create agency organization
    org_res = client.post(
        "/api/v1/organizations",
        headers=admin_headers,
        json={
            "name": "Horizon Travel Agency",
            "org_type": "agency",
            "default_currency": "INR",
            "default_timezone": "Asia/Kolkata",
        },
    )
    assert org_res.status_code == 201
    org_id = org_res.json()["organization"]["id"]

    # Register second user to add as agency_agent
    r2 = client.post(
        "/api/v1/auth/register",
        json={
            "email": "agent@horizonagency.in",
            "password": "AgentPass123!",
            "full_name": "Rohan Mehta",
            "account_type": "b2b_user",
        },
    )
    assert r2.status_code == 201
    agent_headers = {"Authorization": f"Bearer {r2.json()['access_token']}"}

    # Add member with role
    add_res = client.post(
        f"/api/v1/organizations/{org_id}/members",
        headers=admin_headers,
        json={
            "email": "agent@horizonagency.in",
            "role_code": "agency_agent",
            "spending_limit_minor": 5000000,
        },
    )
    assert add_res.status_code == 201
    assert add_res.json()["member"]["role_code"] == "agency_agent"

    # Non-admin member cannot add further members (403)
    forbidden = client.post(
        f"/api/v1/organizations/{org_id}/members",
        headers=agent_headers,
        json={
            "email": "finance@horizonagency.in",
            "full_name": "Finance Viewer",
            "role_code": "finance_viewer",
        },
    )
    assert forbidden.status_code == 403
    assert forbidden.json()["error"]["code"] == "INSUFFICIENT_ROLE"

    # Verify org detail lists both members
    detail = client.get(f"/api/v1/organizations/{org_id}", headers=agent_headers)
    assert detail.status_code == 200
    assert len(detail.json()["organization"]["members"]) == 2


def test_phase1_trip_creation_retrieval_and_isolation(client: TestClient):
    # User A creates B2C trip
    u1 = client.post(
        "/api/v1/auth/register",
        json={
            "email": "traveler1@example.com",
            "password": "Password123!",
            "full_name": "Traveler One",
        },
    ).json()
    u1_headers = {"Authorization": f"Bearer {u1['access_token']}"}

    t_res = client.post(
        "/api/v1/trips",
        headers=u1_headers,
        json={
            "title": "Mumbai to Pune Business Trip",
            "trip_mode": "b2c",
            "origin_city": "Delhi",
            "destination_city": "Pune",
            "start_date": "2026-12-10",
            "end_date": "2026-12-12",
            "primary_timezone": "Asia/Kolkata",
            "currency": "INR",
        },
    )
    assert t_res.status_code == 201
    trip_id = t_res.json()["trip"]["id"]

    # Retrieve & list own trip
    listed = client.get("/api/v1/trips", headers=u1_headers)
    assert listed.status_code == 200
    assert any(t["id"] == trip_id for t in listed.json()["trips"])

    fetched = client.get(f"/api/v1/trips/{trip_id}", headers=u1_headers)
    assert fetched.status_code == 200
    assert fetched.json()["trip"]["title"] == "Mumbai to Pune Business Trip"

    # User B cannot access User A's trip (strict tenant isolation)
    u2 = client.post(
        "/api/v1/auth/register",
        json={
            "email": "stranger@example.com",
            "password": "Password123!",
            "full_name": "Stranger",
        },
    ).json()
    u2_headers = {"Authorization": f"Bearer {u2['access_token']}"}

    denied = client.get(f"/api/v1/trips/{trip_id}", headers=u2_headers)
    assert denied.status_code == 404
    assert denied.json()["error"]["code"] == "TRIP_NOT_FOUND"
