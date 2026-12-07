"""Autenticación JWT con control de inactividad."""
from datetime import timedelta

from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication

from .models import ConfiguracionSistema


class InactivityJWTAuthentication(JWTAuthentication):
    """Valida el JWT y rechaza sesiones inactivas según la configuración global."""

    def authenticate(self, request):
        result = super().authenticate(request)
        if result is None:
            return None

        user, token = result
        config = ConfiguracionSistema.get_solo()
        minutos = config.tiempo_inactividad_minutos or 0
        ahora = timezone.now()

        if minutos > 0 and user.ultima_actividad:
            limite = user.ultima_actividad + timedelta(minutes=minutos)
            if ahora > limite:
                raise AuthenticationFailed(
                    {
                        "detail": "Sesión cerrada por inactividad.",
                        "code": "inactividad",
                    }
                )

        user.ultima_actividad = ahora
        user.save(update_fields=["ultima_actividad"])
        return user, token
