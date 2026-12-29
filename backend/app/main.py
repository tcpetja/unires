from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import admin, auth_profile, manager, public, student

settings = get_settings()

app = FastAPI(
    title="UniRes API",
    description="South African University Residence & Student Accommodation Platform API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
