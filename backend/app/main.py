"""FastAPI application entrypoint for SILYCALY — Personal Calorie Intelligence."""

from __future__ import annotations

import logging
import os
import re
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .database import get_db_backend_name, init_db, is_ephemeral_sqlite_warning
from .routers import calculator, foods, profile, settings, weights

logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
logger = logging.getLogger("caloriq.api")

PRODUCTION_DEFAULT_ORIGINS = [
    "https://mykcaly-lfqh.vercel.app",
]

DEFAULT_LOCAL_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]


def _get_allowed_origins() -> list[str]:
    """Build strict CORS origin allowlist from CORS_ALLOWED_ORIGINS env var + known frontend/local origins."""
    raw = os.environ.get("CORS_ALLOWED_ORIGINS", "").strip()
    origins: list[str] = []
    if raw:
        for item in raw.split(","):
            cleaned = item.strip().rstrip("/")
            # Never allow wildcard '*' with credentials
            if cleaned and cleaned != "*":
                origins.append(cleaned)
    for prod_origin in PRODUCTION_DEFAULT_ORIGINS:
        if prod_origin not in origins:
            origins.append(prod_origin)
    # Include local dev origins separately only when not explicitly restricted to prod-only
    if os.environ.get("ENV", "development").lower() != "production" or not raw:
        for local_origin in DEFAULT_LOCAL_ORIGINS:
            if local_origin not in origins:
                origins.append(local_origin)
    return origins


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    logger.info(
        "SILYCALY API started | db_backend=%s | cors_origins=%d",
        get_db_backend_name(),
        len(_get_allowed_origins()),
    )
    yield


app = FastAPI(
    title="SILYCALY API",
    description="Scientifically grounded personal calorie, metabolism, macro, weight, and food tracking API.",
    version="1.0.0",
    lifespan=lifespan,
)

cors_origin_regex = os.environ.get("CORS_ORIGIN_REGEX", "").strip() or None
_allowed_origins = _get_allowed_origins()
_compiled_origin_regex = re.compile(cors_origin_regex) if cors_origin_regex else None


def _is_origin_allowed(origin: str) -> bool:
    cleaned = origin.strip().rstrip("/")
    if not cleaned:
        return False
    if cleaned in _allowed_origins:
        return True
    if _compiled_origin_regex and _compiled_origin_regex.fullmatch(cleaned):
        return True
    return False


app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_origin_regex=cors_origin_regex,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "Accept"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    headers: dict[str, str] = {}
    origin = request.headers.get("origin", "")
    # Starlette's ServerErrorMiddleware sits outside CORSMiddleware, so attach
    # exact allowlisted CORS headers here to prevent browsers masking 500s as CORS errors.
    if origin and _is_origin_allowed(origin):
        headers["Access-Control-Allow-Origin"] = origin.rstrip("/")
        headers["Access-Control-Allow-Credentials"] = "true"
        headers["Vary"] = "Origin"
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please try again later."},
        headers=headers,
    )


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "SILYCALY API",
    }


@app.get("/api/health")
def api_health():
    return {
        "status": "healthy",
        "service": "SILYCALY API",
        "database": get_db_backend_name(),
        "ephemeral_warning": is_ephemeral_sqlite_warning(),
        "version": "1.0.0",
    }


app.include_router(profile.router)
app.include_router(calculator.router)
app.include_router(weights.router)
app.include_router(foods.router)
app.include_router(settings.router)


# Optional single-host static serving when frontend/dist exists
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        # Never swallow unknown API paths with index.html — return real 404 JSON
        if full_path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "API endpoint not found."})
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
