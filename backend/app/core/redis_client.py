from typing import Optional
import redis

from app.core.config import settings


def get_redis_client() -> Optional[redis.Redis]:
    try:
        return redis.Redis.from_url(settings.redis_url, decode_responses=True, socket_connect_timeout=1)
    except Exception:
        return None


def check_redis_health() -> str:
    client = get_redis_client()
    if client is None:
        return "unconfigured"
    try:
        client.ping()
        return "connected"
    except Exception:
        return "unavailable"
