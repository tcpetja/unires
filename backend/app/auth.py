from dataclasses import dataclass
from typing import Callable
import jwt
from jwt import PyJWKClient
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import get_settings
from app.db import get_supabase_admin

bearer_scheme = HTTPBearer(auto_error=False)

_jwks_client: PyJWKClient | None = None


def _get_jwks_client(supabase_url: str) -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        jwks_url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
        _jwks_client = PyJWKClient(jwks_url, cache_keys=True, lifespan=300)
    return _jwks_client


@dataclass
class CurrentUser:
    id: str
    email: str
    full_name: str
    role: str
    account_status: str
    phone: str | None = None
    id_or_passport_number: str | None = None


def decode_supabase_jwt(token: str) -> dict:
    """Verify a Supabase JWT supporting both HS256 (legacy secret) and ES256/RS256 (JWKS)."""
    settings = get_settings()
    try:
        header = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token header",
        ) from exc

    alg = header.get("alg", "HS256")

    if alg == "HS256" and settings.supabase_jwt_secret:
        try:
            return jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience="authenticated",
            )
        except jwt.PyJWTError:
            # Fall through to Supabase auth validation as safety net
            pass

    if alg in ("ES256", "RS256") and settings.supabase_url:
        try:
            jwks_client = _get_jwks_client(settings.supabase_url)
            signing_key = jwks_client.get_signing_key_from_jwt(token)
            return jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience="authenticated",
            )
        except Exception:
            pass

    # Final fallback: validate token directly against Supabase Auth API
    try:
        sb = get_supabase_admin()
        user_resp = sb.auth.get_user(token)
        if user_resp and user_resp.user:
            return {
                "sub": str(user_resp.user.id),
                "email": user_resp.user.email or "",
            }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
        ) from exc

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate authentication credentials",
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> CurrentUser:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
        )

    payload = decode_supabase_jwt(credentials.credentials)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing subject claim",
        )

    sb = get_supabase_admin()
    res = (
        sb.table("profiles")
        .select("id, full_name, email, phone, id_or_passport_number, role, account_status")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )
    rows = res.data or []
    if not rows:
        # Bootstrap profile defensively if auth trigger was bypassed
        email = payload.get("email") or f"{user_id}@unires.local"
        inserted = (
            sb.table("profiles")
            .insert(
                {
                    "id": user_id,
                    "full_name": email.split("@")[0],
                    "email": email,
                    "role": "student",
                    "account_status": "active",
                }
            )
            .execute()
        )
        profile = (inserted.data or [{}])[0]
    else:
        profile = rows[0]

    if profile.get("account_status") == "suspended":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is suspended. Contact UniRes support.",
        )

    return CurrentUser(
        id=str(profile["id"]),
        email=profile.get("email", ""),
        full_name=profile.get("full_name", ""),
        role=profile.get("role", "student"),
        account_status=profile.get("account_status", "active"),
        phone=profile.get("phone"),
        id_or_passport_number=profile.get("id_or_passport_number"),
    )


def require_roles(*allowed_roles: str) -> Callable[[CurrentUser], CurrentUser]:
    def dependency(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires role: {', '.join(allowed_roles)}",
            )
        return user

    return dependency


require_student = require_roles("student")
require_manager = require_roles("res_manager", "platform_admin")
require_admin = require_roles("platform_admin")
