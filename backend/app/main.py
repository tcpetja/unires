from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import admin, auth_profile, manager, public, student

settings = get_settings()

app = FastAPI(
    title="UniRes API",
    description="South African University Residence & Student Accommodation Platform API",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    origin = request.headers.get("origin", "")
    headers = {}
    if origin and origin.rstrip("/") in settings.cors_origins:
        headers["Access-Control-Allow-Origin"] = origin
        headers["Access-Control-Allow-Credentials"] = "true"
        headers["Vary"] = "Origin"
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please retry."},
        headers=headers,
    )


app.include_router(public.router)
app.include_router(auth_profile.router)
app.include_router(student.router)
app.include_router(manager.router)
app.include_router(admin.router)


@app.get("/health", tags=["health"])
def health_check():
    return {
        "status": "ok",
        "service": "unires-api",
        "environment": settings.environment,
        "supabase_configured": bool(settings.supabase_url and settings.supabase_service_role_key),
    }
