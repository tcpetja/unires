import threading
import httpx
from postgrest.utils import SyncClient
from supabase import Client, create_client
from app.config import get_settings

_thread_local = threading.local()


def get_supabase_admin() -> Client:
    """Return a thread-local Supabase admin client with HTTP/1.1 + transport retries.

    Sharing a single httpx.Client across FastAPI's threadpool causes
    intermittent `httpx.RemoteProtocolError: Server disconnected` under
    concurrent requests. Using a per-thread client with HTTP/1.1 and
    retries eliminates concurrent socket contention.
    """
    client: Client | None = getattr(_thread_local, "supabase_client", None)
    if client is not None:
        return client

    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured."
        )

    client = create_client(settings.supabase_url, settings.supabase_service_role_key)
    old_session = client.postgrest.session
    client.postgrest.session = SyncClient(
        base_url=old_session.base_url,
        headers=dict(old_session.headers),
        timeout=httpx.Timeout(20.0, connect=10.0),
        http2=False,
        limits=httpx.Limits(max_keepalive_connections=4, keepalive_expiry=5.0),
        transport=httpx.HTTPTransport(retries=2),
    )
    old_session.close()

    _thread_local.supabase_client = client
    return client
