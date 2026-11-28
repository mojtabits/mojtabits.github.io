from fastapi.testclient import TestClient
from app import app

client = TestClient(app)


def test_health_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"


def test_rejects_unauthenticated_request() -> None:
    resp = client.post(
        "/api/v1/tasks",
        json={
            "workspace_slug": "alpha-core",
            "mode": "FAST_INDEX",
            "payload_items": ["0xabc", "0xdef"],
            "idempotency_key": "idem-0001",
        },
    )
    assert resp.status_code == 401


def test_creates_and_deduplicates_task_idempotently() -> None:
    headers = {"X-API-Key": "prod_live_demo_key_99"}
    payload = {
        "workspace_slug": "defi-analytics",
        "mode": "DEEP_RECONCILE",
        "payload_items": ["eth:block:19400120", "base:block:22019400"],
        "idempotency_key": "idem-unique-2026",
    }

    r1 = client.post("/api/v1/tasks", json=payload, headers=headers)
    assert r1.status_code == 201
    b1 = r1.json()
    assert b1["status"] == "COMPLETED"
    assert b1["item_count"] == 2

    # Second identical idempotency_key returns CACHED_IDEMPOTENT with identical task_id
    r2 = client.post("/api/v1/tasks", json=payload, headers=headers)
    assert r2.status_code == 201
    b2 = r2.json()
    assert b2["status"] == "CACHED_IDEMPOTENT"
    assert b2["task_id"] == b1["task_id"]
