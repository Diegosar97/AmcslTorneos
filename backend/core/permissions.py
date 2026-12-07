"""Permisos específicos por rol activo (embebido en el JWT)."""
from rest_framework.permissions import BasePermission

from accounts.models import (
    ROLE_ADMIN,
    ROLE_DUENO,
    ROLE_ENTRENADOR,
    ROLE_JUGADOR,
    ROLE_ORGANIZADOR,
)


def _rol_activo(request):
    payload = getattr(request.auth, "payload", None) or {}
    return payload.get("rol_activo")


class IsAdminActivo(BasePermission):
    message = "Se requiere el rol Admin activo."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and _rol_activo(request) == ROLE_ADMIN)


class IsOrganizadorActivo(BasePermission):
    message = "Se requiere el rol Organizador activo."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and _rol_activo(request) == ROLE_ORGANIZADOR)


class IsDuenoActivo(BasePermission):
    message = "Se requiere el rol Dueño de equipo activo."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and _rol_activo(request) == ROLE_DUENO)


class IsDuenoOEntrenador(BasePermission):
    message = "Se requiere el rol Dueño o Entrenador activo."

    def has_permission(self, request, view):
        rol = _rol_activo(request)
        return bool(
            request.user and request.user.is_authenticated
            and rol in (ROLE_DUENO, ROLE_ENTRENADOR)
        )


class IsJugadorActivo(BasePermission):
    message = "Se requiere el rol Jugador activo."

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated
            and _rol_activo(request) == ROLE_JUGADOR
        )


class IsEntrenadorActivo(BasePermission):
    message = "Se requiere el rol Entrenador activo."

    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated
            and _rol_activo(request) == ROLE_ENTRENADOR
        )


class ReadOnlyOrAdmin(BasePermission):
    """Lectura para autenticados; escritura sólo Admin."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return _rol_activo(request) == ROLE_ADMIN
