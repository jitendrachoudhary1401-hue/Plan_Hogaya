import os
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

TEST_DB = Path(__file__).parent / "test_phases2_to_7.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["APP_SECRET_KEY"] = "phase2-7-test-secret-key-32-bytes-min"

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


def _register_and_headers(client: TestClient, email: str, account_type: str = "b2c"):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "StrongPassword123!",
            "full_name": email.split("@")[0].title(),
            "account_type": account_type,
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_itinerary_dag_cycle_buffer_and_uncertainty(client: TestClient):
    headers = _register_and_headers(client, "dag@example.com")
    trip_res = client.post(
        "/api/v1/trips",
        headers=headers,
        json={
            "title": "DAG Validation Trip",
            "origin_city": "Delhi",
            "destination_city": "Mumbai",
            "start_date": "2026-12-20",
            "end_date": "2026-12-22",
        },
    )
    assert trip_res.status_code == 201
    trip_id = trip_res.json()["trip"]["id"]

    # Add item 1 (Flight)
    i1 = client.post(
        f"/api/v1/trips/{trip_id}/items",
        headers=headers,
        json={
            "item_type": "flight",
            "title": "DEL -> BOM Flight",
            "scheduled_start_utc": "2026-12-20T08:00:00Z",
            "scheduled_end_utc": "2026-12-20T10:15:00Z",
            "local_timezone": "Asia/Kolkata",
        },
    ).json()["item"]

    # Add item 2 (Cab) with tight buffer (only 20m gap minus 15m transit = 5m < 30m required)
    i2 = client.post(
        f"/api/v1/trips/{trip_id}/items",
        headers=headers,
        json={
            "item_type": "cab",
            "title": "Airport Transfer",
            "scheduled_start_utc": "2026-12-20T10:35:00Z",
            "scheduled_end_utc": "2026-12-20T11:20:00Z",
            "local_timezone": "Asia/Kolkata",
            "connect_from_item_id": i1["id"],
            "required_buffer_minutes": 30,
            "estimated_transit_minutes": 15,
        },
    ).json()["item"]

    # Add item 3 missing timestamps -> NEEDS_VERIFICATION
    i3 = client.post(
        f"/api/v1/trips/{trip_id}/items",
        headers=headers,
        json={
            "item_type": "activity",
            "title": "Unconfirmed Client Briefing",
            "local_timezone": None,
        },
    ).json()["item"]
    assert i3["dependency_status"] == "NEEDS_VERIFICATION"

    # Attempt circular dependency i2 -> i1 -> must fail 422 DEPENDENCY_CYCLE_DETECTED
    cyc = client.post(
        f"/api/v1/trips/{trip_id}/dependencies",
        headers=headers,
        json={"predecessor_item_id": i2["id"], "successor_item_id": i1["id"]},
    )
    assert cyc.status_code == 422
    assert cyc.json()["error"]["code"] == "DEPENDENCY_CYCLE_DETECTED"

    graph = client.get(f"/api/v1/trips/{trip_id}/graph", headers=headers).json()
    assert graph["journey_health"] == "WATCH"
    assert len(graph["missing_data_flags"]) == 1
    assert graph["edges"][0]["status"] == "tight"


def test_search_booking_idempotent_payment_and_recovery_lifecycle(client: TestClient):
    headers = _register_and_headers(client, "recover@example.com")

    # Search offers tagged SANDBOX
    srch = client.post(
        "/api/v1/search/flight",
        json={"origin": "Delhi", "destination": "Mumbai", "travel_date": "2026-12-18"},
    )
    assert srch.status_code == 200
    data = srch.json()
    assert data["provenance"] == "SANDBOX"
    assert data["count"] >= 3

    # Seed connected Delhi -> Mumbai -> Pune demo journey
    seed = client.post(
        "/api/v1/trips/demo/seed",
        headers=headers,
        json={"scenario": "delhi_mumbai_pune", "with_disruption": False},
    )
    assert seed.status_code == 201
    trip_id = seed.json()["trip"]["id"]

    # Idempotent payment replay check
    p1 = client.post(
        "/api/v1/payments/intents",
        headers=headers,
        json={
            "trip_id": trip_id,
            "amount_minor": 150000,
            "currency": "INR",
            "idempotency_key": "idem-key-unique-001",
        },
    )
    assert p1.status_code == 201
    assert p1.json()["idempotent_replay"] is False
    p2 = client.post(
        "/api/v1/payments/intents",
        headers=headers,
        json={
            "trip_id": trip_id,
            "amount_minor": 150000,
            "currency": "INR",
            "idempotency_key": "idem-key-unique-001",
        },
    )
    assert p2.json()["idempotent_replay"] is True

    # Trigger simulated disruption on flight
    dis = client.post(
        f"/api/v1/trips/{trip_id}/disruptions",
        headers=headers,
        json={
            "disruption_type": "delay",
            "severity": "high",
            "delay_minutes": 135,
            "source_provenance": "SIMULATED_EVENT",
            "description": "ATC congestion delay on DEL -> BOM.",
        },
    )
    assert dis.status_code == 201
    disruption = dis.json()["disruption"]
    classifications = {imp["classification"] for imp in disruption["impacts"]}
    assert "DIRECT" in classifications
    assert "AT_RISK" in classifications

    # Generate ranked plans
    plans_res = client.post(f"/api/v1/disruptions/{disruption['id']}/plans", headers=headers)
    assert plans_res.status_code == 201
    plans = plans_res.json()["plans"]
    assert len(plans) == 3
    top_plan_id = plans[0]["id"]

    # Attempting execution BEFORE approval must fail with 409
    unauth_exec = client.post(f"/api/v1/recovery-plans/{top_plan_id}/execute", headers=headers)
    assert unauth_exec.status_code == 409
    assert unauth_exec.json()["error"]["code"] == "RECOVERY_APPROVAL_REQUIRED"

    # Approve Plan 1
    app_res = client.post(
        f"/api/v1/recovery-plans/{top_plan_id}/approve",
        headers=headers,
        json={"decision": "approved", "notes": "Approved via test"},
    )
    assert app_res.status_code == 200
    assert app_res.json()["plan"]["status"] == "approved"

    # Execute Plan 1 -> provider confirmed -> new revision committed
    exec_res = client.post(f"/api/v1/recovery-plans/{top_plan_id}/execute", headers=headers)
    assert exec_res.status_code == 200
    assert exec_res.json()["plan"]["status"] == "completed"
    assert exec_res.json()["revision_number"] >= 2

    revs = client.get(f"/api/v1/trips/{trip_id}/revisions", headers=headers).json()["revisions"]
    assert any(r["trigger_type"] == "disruption_recovery" for r in revs)


def test_b2b_agency_corporate_and_admin_rbac(client: TestClient):
    b2c_headers = _register_and_headers(client, "plainuser@example.com", "b2c")
    # Plain B2C cannot access admin console
    admin_denied = client.get("/api/v1/admin/overview", headers=b2c_headers)
    assert admin_denied.status_code == 403

    # B2B Agency user creates org & views agency + admin overviews
    b2b_headers = _register_and_headers(client, "lead@apexagency.in", "b2b_user")
    org = client.post(
        "/api/v1/organizations",
        headers=b2b_headers,
        json={"name": "Apex TMC", "org_type": "agency"},
    ).json()["organization"]

    client.post(
        "/api/v1/trips/demo/seed",
        headers=b2b_headers,
        json={"organization_id": org["id"], "scenario": "delhi_mumbai_pune", "with_disruption": True},
    )

    agency = client.get("/api/v1/agency/overview", headers=b2b_headers)
    assert agency.status_code == 200
    assert agency.json()["metrics"]["total_trips"] == 1
    assert agency.json()["metrics"]["open_disruptions"] == 1

    admin_ok = client.get("/api/v1/admin/overview", headers=b2b_headers)
    assert admin_ok.status_code == 200
    assert len(admin_ok.json()["providers"]) >= 7


def test_cors_preflight_for_vercel_origin(client: TestClient):
    res = client.options(
        "/api/v1/search/flight",
        headers={
            "Origin": "https://plan-hogaya.vercel.app",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,authorization",
        },
    )
    assert res.status_code == 200
    assert res.headers.get("access-control-allow-origin") == "https://plan-hogaya.vercel.app"
