from typing import Any
from app.db import get_supabase_admin


def create_notification(
    user_id: str,
    title: str,
    body: str,
    category: str = "general",
    link_url: str | None = None,
) -> None:
    try:
        sb = get_supabase_admin()
        sb.table("notifications").insert(
            {
                "user_id": user_id,
                "title": title,
                "body": body,
                "category": category,
                "link_url": link_url,
            }
        ).execute()
    except Exception:
        # Notifications are non-blocking side effects
        pass


def log_audit(
    actor_id: str | None,
    actor_role: str | None,
    action: str,
    entity_type: str,
    entity_id: str | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    try:
        sb = get_supabase_admin()
        sb.table("audit_logs").insert(
            {
                "actor_id": actor_id,
                "actor_role": actor_role,
                "action": action,
                "entity_type": entity_type,
                "entity_id": str(entity_id) if entity_id else None,
                "details": details or {},
            }
        ).execute()
    except Exception:
        pass
