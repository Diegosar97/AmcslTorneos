"""Utilidades comunes."""
from datetime import datetime
from zoneinfo import ZoneInfo
from django.conf import settings

COLOMBIA_TZ = ZoneInfo(settings.DISPLAY_TIME_ZONE)


def to_colombia(dt: datetime) -> datetime:
    """Convierte un datetime (UTC) a hora Colombia para la UI."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=ZoneInfo("UTC"))
    return dt.astimezone(COLOMBIA_TZ)


def format_co(dt: datetime) -> str:
    """Formatea un datetime en hora Colombia con sufijo legible."""
    if dt is None:
        return ""
    local = to_colombia(dt)
    return local.strftime("%Y-%m-%d %H:%M") + " (hora Colombia)"
