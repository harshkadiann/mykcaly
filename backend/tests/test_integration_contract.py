"""Automated frontend-backend contract, CORS, and full CRUD integration tests."""

from __future__ import annotations

import re
from datetime import date
from pathlib import Path

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.database import (
    POSTGRES_DDL_STATEMENTS,
    _PostgresConnectionAdapter,
    init_db,
    is_ephemeral_sqlite_warning,
)
from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "contract_caloriq.db"
    monkeypatch.setenv("CALORIQ_DB_PATH", str(db_file))
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("REQUIRE_POSTGRES", raising=False)
    init_db()
    with TestClient(app) as c:
        yield c


def _backend_route_table() -> set[tuple[str, str]]:
    """Return normalized {(METHOD, '/path')} from FastAPI's authoritative OpenAPI schema."""
    routes: set[tuple[str, str]] = set()
    schema = app.openapi()
    for path, methods in schema.get("paths", {}).items():
        normalized_path = re.sub(r"\{[^}]+\}", "{param}", path)
        for method in methods.keys():
            if method.upper() in ("HEAD", "OPTIONS"):
                continue
            routes.add((method.upper(), normalized_path))
    return routes


# ---------------------------------------------------------------------------
# 1. Frontend-to-Backend Route Contract Verification
# ---------------------------------------------------------------------------

EXPECTED_FRONTEND_CALLS: list[tuple[str, str]] = [
    ("GET", "/health"),
    ("GET", "/api/health"),
    ("GET", "/api/profile"),
    ("PUT", "/api/profile"),
    ("PATCH", "/api/profile/goal"),
    ("GET", "/api/calculator/metadata"),
    ("POST", "/api/calculator/preview"),
    ("GET", "/api/weights"),
    ("POST", "/api/weights"),
    ("PUT", "/api/weights/{param}"),
    ("DELETE", "/api/weights/{param}"),
    ("GET", "/api/foods"),
    ("GET", "/api/foods/presets"),
    ("POST", "/api/foods"),
    ("PUT", "/api/foods/{param}"),
    ("DELETE", "/api/foods/{param}"),
    ("GET", "/api/settings"),
    ("PUT", "/api/settings"),
    ("GET", "/api/settings/export"),
    ("POST", "/api/settings/sample-history"),
    ("POST", "/api/settings/reset"),
]


def test_all_frontend_api_routes_exist_on_backend():
    registered = _backend_route_table()
    missing = [pair for pair in EXPECTED_FRONTEND_CALLS if pair not in registered]
    assert not missing, f"Missing backend routes expected by frontend: {missing}"


def test_frontend_api_ts_references_only_existing_paths():
    api_ts_path = Path(__file__).resolve().parent.parent.parent / "frontend" / "src" / "lib" / "api.ts"
    content = api_ts_path.read_text(encoding="utf-8")
    # Every string starting with '/health' or '/api/' in api.ts must match a real route
    found = set(re.findall(r"['\"`](/(?:health|api(?:/[a-z0-9\-_{}$]+)*))(?:\?[^'\"`]*)?['\"`]", content))
    registered_paths = {path for _, path in _backend_route_table()}
    for raw_path in found:
        normalized = re.sub(r"\$\{[^}]+\}", "{param}", raw_path)
        assert normalized in registered_paths, f"api.ts calls unregistered path: {raw_path}"


# ---------------------------------------------------------------------------
# 2. CORS Security & Preflight Verification
# ---------------------------------------------------------------------------

def test_cors_allows_production_vercel_origin_and_preflight(client: TestClient):
    vercel_origin = "https://mykcaly-lfqh.vercel.app"
    # Simple GET
    r = client.get("/health", headers={"Origin": vercel_origin})
    assert r.status_code == 200
    assert r.headers.get("access-control-allow-origin") == vercel_origin
    assert r.headers.get("access-control-allow-origin") != "*"

    # OPTIONS preflight for PUT with JSON body
    pre = client.options(
        "/api/profile",
        headers={
            "Origin": vercel_origin,
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "content-type,accept",
        },
    )
    assert pre.status_code == 200
    assert pre.headers.get("access-control-allow-origin") == vercel_origin
    assert "PUT" in pre.headers.get("access-control-allow-methods", "")


def test_cors_allows_local_dev_origin(client: TestClient):
    local_origin = "http://localhost:5173"
    r = client.get("/health", headers={"Origin": local_origin})
    assert r.status_code == 200
    assert r.headers.get("access-control-allow-origin") == local_origin


def test_cors_rejects_untrusted_origin(client: TestClient):
    r = client.get("/health", headers={"Origin": "https://untrusted-site.example.com"})
    assert r.status_code == 200
    assert r.headers.get("access-control-allow-origin") is None


# ---------------------------------------------------------------------------
# 3. Health Checks & Schema Validation Contract
# ---------------------------------------------------------------------------

def test_health_endpoints_exact_contract(client: TestClient):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "healthy", "service": "SILYCALY API"}

    r2 = client.get("/api/health")
    assert r2.status_code == 200
    body = r2.json()
    assert body["status"] == "healthy"
    assert body["service"] == "SILYCALY API"
    assert body["database"] in ("sqlite", "postgresql")
    assert "ephemeral_warning" in body
    assert "version" in body


def test_goal_update_pydantic_validation(client: TestClient):
    # Invalid goal must return 422 from GoalUpdate schema
    r = client.patch("/api/profile/goal", json={"selected_goal": "invalid_goal"})
    assert r.status_code == 422


def test_unknown_api_endpoint_returns_json_404(client: TestClient):
    r = client.get("/api/nonexistent-route")
    assert r.status_code == 404
    assert "application/json" in r.headers.get("content-type", "")


# ---------------------------------------------------------------------------
# 4. Full End-to-End CRUD Contract (Profile, Calc, Foods, Weights, Settings)
# ---------------------------------------------------------------------------

def test_full_crud_response_shapes_match_frontend_types(client: TestClient):
    # 1. Profile creation & retrieval
    p_res = client.put(
        "/api/profile",
        json={
            "name": "Sam",
            "age": 31,
            "sex": "male",
            "height_cm": 179.0,
            "weight_kg": 82.0,
            "target_weight_kg": 76.0,
            "weekly_exercise_calories": 1800,
            "activity_level": "lightly_active",
            "selected_goal": "fat_loss",
        },
    )
    assert p_res.status_code == 200
    pdata = p_res.json()
    assert {"exists", "profile", "settings", "summary"} <= set(pdata.keys())
    assert {"bmr", "bmi", "energy", "goals", "macros", "macros_by_goal", "warnings", "disclaimer"} <= set(
        pdata["summary"].keys()
    )

    # 2. Metadata
    meta = client.get("/api/calculator/metadata").json()
    assert {"equation", "kcal_per_kg", "activity_levels"} <= set(meta.keys())
    assert len(meta["activity_levels"]) == 5

    # 3. Preview calculation
    prev = client.post(
        "/api/calculator/preview",
        json={
            "age": 31,
            "sex": "male",
            "height_cm": 179.0,
            "weight_kg": 82.0,
            "target_weight_kg": 76.0,
            "weekly_exercise_calories": 1800,
            "activity_level": "lightly_active",
            "selected_goal": "maintenance",
            "deficit_pct": 18.0,
            "surplus_pct": 8.0,
        },
    )
    assert prev.status_code == 200
    assert prev.json()["selected_goal"] == "maintenance"

    # 4. Weight CRUD + update
    today = date.today().isoformat()
    w_create = client.post("/api/weights", json={"logged_date": today, "weight_kg": 81.5, "note": "AM"})
    assert w_create.status_code == 201
    wid = w_create.json()["id"]
    assert client.put(f"/api/weights/{wid}", json={"weight_kg": 81.2, "note": "Updated"}).status_code == 200
    w_list = client.get("/api/weights").json()
    assert {"entries", "target_weight_kg", "trends"} <= set(w_list.keys())
    assert w_list["entries"][-1]["moving_avg_kg"] > 0
    assert client.delete(f"/api/weights/{wid}").status_code == 200

    # 5. Food CRUD + presets
    presets = client.get("/api/foods/presets?q=egg").json()
    assert "presets" in presets and len(presets["presets"]) >= 1
    f_create = client.post(
        "/api/foods",
        json={
            "logged_date": today,
            "meal_type": "breakfast",
            "food_name": "Eggs",
            "serving_size": "2 large",
            "calories": 144,
            "protein_g": 12.6,
            "carbs_g": 0.7,
            "fat_g": 9.5,
        },
    )
    assert f_create.status_code == 201
    fid = f_create.json()["id"]
    assert client.put(f"/api/foods/{fid}", json={"calories": 150}).status_code == 200
    f_list = client.get(f"/api/foods?date={today}").json()
    assert {"date", "entries", "totals", "targets", "remaining"} <= set(f_list.keys())
    assert f_list["totals"]["calories"] == 150
    assert client.delete(f"/api/foods/{fid}").status_code == 200

    # 6. Settings & Sample History & Export & Reset
    assert client.get("/api/settings").status_code == 200
    s_upd = client.put("/api/settings", json={"deficit_pct": 16.0})
    assert s_upd.status_code == 200
    assert s_upd.json()["settings"]["deficit_pct"] == 16.0
    sample = client.post("/api/settings/sample-history").json()
    assert sample["loaded"] is True
    exp = client.get("/api/settings/export").json()
    assert {"app", "profile", "settings", "weight_logs", "food_logs"} <= set(exp.keys())
    assert client.post("/api/settings/reset").status_code == 200


# ---------------------------------------------------------------------------
# 5. PostgreSQL Compatibility & Ephemeral Warning Checks
# ---------------------------------------------------------------------------

def test_postgres_ddl_statements_are_individual_and_valid():
    assert len(POSTGRES_DDL_STATEMENTS) >= 7
    for stmt in POSTGRES_DDL_STATEMENTS:
        cleaned = stmt.strip().rstrip(";")
        assert ";" not in cleaned, f"Expected single DDL statement, got multi-statement: {stmt[:60]}"


def test_postgres_sql_adapter_handles_returning_and_ignore():
    assert (
        _PostgresConnectionAdapter._translate_sql("INSERT OR IGNORE INTO user_settings (id) VALUES (1);")
        == "INSERT INTO user_settings (id) VALUES (1) ON CONFLICT DO NOTHING"
    )
    assert (
        _PostgresConnectionAdapter._translate_sql("UPDATE weight_logs SET weight_kg = ? WHERE id = ?")
        == "UPDATE weight_logs SET weight_kg = %s WHERE id = %s"
    )


def test_ephemeral_sqlite_warning_flag(monkeypatch):
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("CALORIQ_DB_PATH", raising=False)
    assert is_ephemeral_sqlite_warning() is True

    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pass@host:5432/caloriq")
    assert is_ephemeral_sqlite_warning() is False


def test_cors_headers_preserved_on_500_error(monkeypatch):
    from app.routers import profile as profile_router

    def _boom():
        raise RuntimeError("Simulated unhandled crash")

    monkeypatch.setattr(profile_router, "get_connection", _boom)

    with TestClient(app, raise_server_exceptions=False) as err_client:
        allowed = err_client.get("/api/profile", headers={"Origin": "https://mykcaly-lfqh.vercel.app"})
        assert allowed.status_code == 500
        assert allowed.headers.get("access-control-allow-origin") == "https://mykcaly-lfqh.vercel.app"
        assert allowed.headers.get("access-control-allow-credentials") == "true"

        blocked = err_client.get("/api/profile", headers={"Origin": "https://untrusted.example.com"})
        assert blocked.status_code == 500
        assert blocked.headers.get("access-control-allow-origin") is None
