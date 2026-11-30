import os
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

# Point tests at an isolated temporary SQLite database
TEST_DB = Path(__file__).parent / "test_resolvetrip.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["APP_SECRET_KEY"] = "test-secret-key-for-resolvetrip-unit-tests-32b"
os.environ["DEMO_SEED_ON_STARTUP"] = "true"

from app.db.base import engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def cleanup_test_db():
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


@pytest.fixture()
def auth_headers(client: TestClient):
    res = client.post("/api/v1/auth/demo-login")
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
