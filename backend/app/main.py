from contextlib import asynccontextmanager
import json
from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from app.api import (
    activities,
    admin,
    analytics,
    auth,
    currencies,
    dashboard,
    data_sync,
    expenses,
    ghosts,
    groups,
    notifications,
    quick_add,
    realtime,
    recurring,
    settlements,
    sync,
)
from app.core.config import settings
from app.core.rate_limit import get_client_ip, limiter
from app.core.time import (
    convert_datetimes_to_client_timezone,
    resolve_timezone,
    set_current_client_timezone,
)
from app.db.session import init_db

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    lifespan=lifespan,
    docs_url="/docs",
    openapi_url="/openapi.json",
)

# Enable CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def ddos_rate_limit_middleware(request: Request, call_next):
    # Allow docs and health check unrestricted
    if request.url.path in ["/", "/docs", "/openapi.json"]:
        return await call_next(request)

    ip = get_client_ip(request)
    allowed, remaining, retry_after = limiter.is_allowed(f"global:{ip}", max_requests=180, window_seconds=60)
    if not allowed:
        return Response(
            content='{"detail":"Too many requests. Please slow down."}',
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            media_type="application/json",
            headers={"Retry-After": str(retry_after)},
        )
    response = await call_next(request)
    response.headers["X-RateLimit-Limit"] = "180"
    response.headers["X-RateLimit-Remaining"] = str(remaining)
    return response

app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)
app.include_router(ghosts.router, prefix=settings.API_V1_STR)
app.include_router(groups.router, prefix=settings.API_V1_STR)
app.include_router(expenses.router, prefix=settings.API_V1_STR)
app.include_router(settlements.router, prefix=settings.API_V1_STR)
app.include_router(activities.router, prefix=settings.API_V1_STR)
app.include_router(data_sync.router, prefix=settings.API_V1_STR)
app.include_router(recurring.router, prefix=settings.API_V1_STR)
app.include_router(currencies.router, prefix=settings.API_V1_STR)
app.include_router(sync.router, prefix=settings.API_V1_STR)
app.include_router(quick_add.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(realtime.router, prefix=settings.API_V1_STR)


@app.middleware("http")
async def client_timezone_middleware(request: Request, call_next):
    header_tz = request.headers.get("x-client-timezone") or request.headers.get("x-timezone")
    client_tz = resolve_timezone(header_tz, fallback="UTC")
    set_current_client_timezone(client_tz)

    response = await call_next(request)

    content_type = response.headers.get("content-type", "")
    if client_tz != "UTC" and "application/json" in content_type:
        body = [chunk async for chunk in response.body_iterator]
        full_body = b"".join(body)
        try:
            parsed = json.loads(full_body)
            converted = convert_datetimes_to_client_timezone(parsed, client_tz)
            new_content = json.dumps(converted).encode("utf-8")
            headers = dict(response.headers)
            headers["content-length"] = str(len(new_content))
            return Response(
                content=new_content,
                status_code=response.status_code,
                headers=headers,
                media_type="application/json",
            )
        except Exception:
            return Response(
                content=full_body,
                status_code=response.status_code,
                headers=dict(response.headers),
                media_type=response.media_type,
            )
    return response


@app.get(f"{settings.API_V1_STR}/health")
async def api_health():
    """Public probe — use from phone browser to confirm this process has dashboard/analytics mounted."""
    paths = app.openapi()["paths"]
    return {
        "ok": True,
        "dashboard_summary": "/api/dashboard/summary" in paths,
        "analytics_me": "/api/analytics/me" in paths,
    }


@app.get("/")
async def root():
    return {"message": "Fairshare API is online", "status": "healthy"}
