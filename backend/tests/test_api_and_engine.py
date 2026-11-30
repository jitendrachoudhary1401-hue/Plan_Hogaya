from fastapi.testclient import TestClient


def test_health_and_readiness(client: TestClient):
    h = client.get("/api/v1/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"
    assert "X-Request-ID" in h.headers

    r = client.get("/api/v1/ready")
    assert r.status_code == 200
    assert r.json()["database"] == "connected"


def test_auth_login_and_tenant_isolation(client: TestClient, auth_headers: dict):
    me = client.get("/api/v1/auth/me", headers=auth_headers)
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "sarah.jenkins@horizontravel.com"

    # Unauthenticated request rejected cleanly with error envelope
    unauth = client.get("/api/v1/trips")
    assert unauth.status_code == 401
    assert unauth.json()["error"]["code"] == "AUTH_REQUIRED"

    # Second tenant cannot read Horizon trips
    signup = client.post(
        "/api/v1/auth/signup",
        json={
            "display_name": "Other Agent",
            "email": "agent@othercorp.com",
            "organization_name": "Other Corp",
            "primary_timezone": "UTC",
            "password": "StrongPassword!123",
        },
    )
    assert signup.status_code == 201 or signup.status_code == 200
    other_headers = {"Authorization": f"Bearer {signup.json()['access_token']}"}

    horizon_trips = client.get("/api/v1/trips", headers=auth_headers).json()["trips"]
    assert len(horizon_trips) >= 3
    horizon_trip_id = horizon_trips[0]["id"]

    forbidden = client.get(f"/api/v1/trips/{horizon_trip_id}", headers=other_headers)
    assert forbidden.status_code == 404
    assert forbidden.json()["error"]["code"] == "TRIP_NOT_FOUND"


def test_mumbai_seeded_scenario_and_idempotent_decision(client: TestClient, auth_headers: dict):
    trips = client.get("/api/v1/trips", headers=auth_headers).json()["trips"]
    mumbai = next(t for t in trips if t["case_code"] == "#RT-8921")
    detail = client.get(f"/api/v1/trips/{mumbai['id']}", headers=auth_headers).json()

    assert len(detail["bookings"]) == 5
    assert len(detail["dependencies"]) == 4
    assert len(detail["disruptions"]) >= 1

    disruption = detail["disruptions"][0]
    finding_types = {f["impact_type"] for f in disruption["findings"]}
    assert "direct" in finding_types
    assert "downstream" in finding_types

    options = disruption["recovery_options"]
    assert len(options) == 3
    assert options[0]["needs_verification"] is True
    assert "score_components" in options[0]

    # Apply Option 1 idempotently
    idem_key = "test-apply-option-1"
    d1 = client.post(
        f"/api/v1/trips/{mumbai['id']}/decisions",
        headers=auth_headers,
        json={
            "disruption_id": disruption["id"],
            "recovery_option_id": options[0]["id"],
            "traveler_acknowledged": True,
            "notes": "Confirmed with traveler via call",
            "idempotency_key": idem_key,
        },
    )
    assert d1.status_code == 201
    d2 = client.post(
        f"/api/v1/trips/{mumbai['id']}/decisions",
        headers=auth_headers,
        json={
            "disruption_id": disruption["id"],
            "recovery_option_id": options[0]["id"],
            "traveler_acknowledged": True,
            "notes": "Duplicate submit",
            "idempotency_key": idem_key,
        },
    )
    assert d2.status_code == 201
    assert d1.json()["decision"]["id"] == d2.json()["decision"]["id"]

    # Verify original revision #1 is preserved alongside new revision #2
    updated = client.get(f"/api/v1/trips/{mumbai['id']}", headers=auth_headers).json()
    assert len(updated["revisions"]) == 2
    assert updated["revisions"][0]["revision_number"] == 1
    assert updated["revisions"][1]["revision_number"] == 2
    assert len(updated["decisions"]) == 1


def test_dependency_cycle_rejection_and_missing_data_uncertainty(client: TestClient, auth_headers: dict):
    create_res = client.post(
        "/api/v1/trips",
        headers=auth_headers,
        json={
            "traveler_label": "Manual Test Traveler",
            "start_date": "2026-12-01",
            "end_date": "2026-12-02",
            "display_timezone": "Asia/Kolkata",
            "currency": "INR",
            "bookings": [
                {
                    "kind": "flight",
                    "title": "Flight 1",
                    "starts_at": "2026-12-01T10:00:00+05:30",
                    "ends_at": "2026-12-01T12:00:00+05:30",
                    "timezone": "Asia/Kolkata",
                },
                {
                    "kind": "transfer",
                    "title": "Unscheduled Transfer",
                    "starts_at": None,
                    "ends_at": None,
                    "timezone": None,
                },
            ],
        },
    )
    assert create_res.status_code == 201
    trip_id = create_res.json()["trip"]["id"]
    bookings = client.get(f"/api/v1/trips/{trip_id}", headers=auth_headers).json()["bookings"]
    b1, b2 = bookings[0]["id"], bookings[1]["id"]

    # Self-link rejected
    self_dep = client.post(
        f"/api/v1/trips/{trip_id}/dependencies",
        headers=auth_headers,
        json={
            "predecessor_booking_id": b1,
            "successor_booking_id": b1,
            "relationship_type": "transfer",
            "minimum_buffer_minutes": 15,
            "label": "Self link",
        },
    )
    assert self_dep.status_code == 422
    assert self_dep.json()["error"]["code"] == "DEPENDENCY_CYCLE_DETECTED"

    # Valid edge b1 -> b2
    ok_dep = client.post(
        f"/api/v1/trips/{trip_id}/dependencies",
        headers=auth_headers,
        json={
            "predecessor_booking_id": b1,
            "successor_booking_id": b2,
            "relationship_type": "transfer",
            "minimum_buffer_minutes": 15,
            "label": "Transfer follows flight",
        },
    )
    assert ok_dep.status_code == 201

    # Reverse edge b2 -> b1 rejected (cycle)
    cycle_dep = client.post(
        f"/api/v1/trips/{trip_id}/dependencies",
        headers=auth_headers,
        json={
            "predecessor_booking_id": b2,
            "successor_booking_id": b1,
            "relationship_type": "connection",
            "minimum_buffer_minutes": 10,
            "label": "Cycle edge",
        },
    )
    assert cycle_dep.status_code == 422

    # Disruption produces unknown finding for missing timestamp/timezone booking
    dis_res = client.post(
        f"/api/v1/trips/{trip_id}/disruptions",
        headers=auth_headers,
        json={
            "booking_id": b1,
            "type": "delay",
            "severity": "high",
            "estimated_delay_minutes": 60,
            "description": "Flight delayed 60m",
        },
    )
    assert dis_res.status_code == 201
    findings = dis_res.json()["findings"]
    b2_finding = next(f for f in findings if f["booking_id"] == b2)
    assert b2_finding["impact_type"] == "unknown"


def test_no_feasible_options_and_mumbai_fare_calculator(client: TestClient, auth_headers: dict):
    # Reset demo workspace first so Mumbai trip is active
    reset = client.post("/api/v1/demo-scenarios/reset", headers=auth_headers)
    assert reset.status_code == 200
    trip_id = reset.json()["primary_trip_id"]
    detail = client.get(f"/api/v1/trips/{trip_id}", headers=auth_headers).json()
    disruption_id = detail["disruptions"][0]["id"]

    # Request options with impossible max_extra_cost_minor and avoid_cancellations=True
    # (Option A = 65000, Option B = 180000, Option C = 0 but cancels dinner!)
    no_opt = client.post(
        f"/api/v1/trips/{trip_id}/recovery-options",
        headers=auth_headers,
        json={
            "disruption_id": disruption_id,
            "max_extra_cost_minor": 1000,
            "avoid_cancellations": True,
            "sort_by": "recommended",
        },
    )
    assert no_opt.status_code == 200
    assert no_opt.json()["status"] == "no_feasible_options"
    assert len(no_opt.json()["rejected_reasons"]) >= 3

    # Test Mumbai fare rules & deterministic estimator
    rules = client.get("/api/v1/fares/rules")
    assert rules.status_code == 200
    assert rules.json()["count"] >= 30

    auto_est = client.post(
        "/api/v1/fares/estimate",
        json={"mode": "auto_rickshaw", "distance_km": 11.5},
    )
    assert auto_est.status_code == 200
    # 27 + (11.5 - 1.5) * 18.22 = 209.20
    assert auto_est.json()["formula_estimate_inr"] == 209.2

    app_cab = client.post(
        "/api/v1/fares/estimate",
        json={"mode": "app_cab", "distance_km": 15.0},
    )
    assert app_cab.status_code == 200
    assert app_cab.json()["is_fixed_tariff"] is False
    assert app_cab.json()["formula_estimate_inr"] is None
