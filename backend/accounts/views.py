"""Vistas de autenticación y ciclo de vida de cuenta."""
from datetime import timedelta

from django.contrib.auth import authenticate
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from core.models import ConfiguracionSistema
from core.permissions import IsAdminActivo

from .emails import send_activation_email, send_login_alert, send_password_reset_email
from .models import Notificacion, OneTimeToken, TokenPurpose, User
from .serializers import (
    ActivateAccountSerializer,
    ConfiguracionSistemaSerializer,
    LoginSerializer,
    NotificacionSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    RoleSelectSerializer,
    UserPublicSerializer,
)


def _tokens_for(user: User, rol_activo: str | None = None) -> dict:
    refresh = RefreshToken.for_user(user)
    if rol_activo:
        refresh["rol_activo"] = rol_activo
    access = refresh.access_token
    if rol_activo:
        access["rol_activo"] = rol_activo
    return {"access": str(access), "refresh": str(refresh)}


class RegisterView(APIView):
    """Autoregistro público (Organizador o Dueño de equipo)."""
    permission_classes = [AllowAny]

    def post(self, request):
        ser = RegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = ser.save()
        return Response(
            {"user": UserPublicSerializer(user).data, "mensaje": "Cuenta creada. Puedes iniciar sesión."},
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """
    Login con email + password. Si es correcto, devuelve la lista de roles
    para que el cliente muestre el selector (ver Bloque 1).
    """
    permission_classes = [AllowAny]

    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        email = ser.validated_data["email"].lower()
        password = ser.validated_data["password"]

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            # No filtramos info: respuesta genérica
            return Response({"detail": "Credenciales inválidas."}, status=status.HTTP_401_UNAUTHORIZED)

        if user.is_locked:
            minutes = int((user.locked_until - timezone.now()).total_seconds() // 60) + 1
            return Response(
                {"detail": f"Cuenta bloqueada. Intenta de nuevo en {minutes} minutos."},
                status=status.HTTP_423_LOCKED,
            )

        auth_user = authenticate(request, username=email, password=password)
        if auth_user is None or not auth_user.is_active:
            user.register_failed_login()
            if user.is_locked:
                send_login_alert(user)
            return Response({"detail": "Credenciales inválidas."}, status=status.HTTP_401_UNAUTHORIZED)

        user.reset_failed_login()
        user.ultima_actividad = timezone.now()
        user.save(update_fields=["ultima_actividad"])

        return Response({
            "user": UserPublicSerializer(user).data,
            "roles": user.role_codes(),  # el cliente debe pedir selectRole si hay >=1
        })


class SelectRoleView(APIView):
    """
    Segundo paso del login: el cliente envía email+password otra vez junto al
    rol elegido, y devolvemos los JWT con `rol_activo` embebido.
    Esto sigue el Bloque 1 ("el usuario debe elegir uno para continuar").
    """
    permission_classes = [AllowAny]

    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        rol_ser = RoleSelectSerializer(data=request.data)
        rol_ser.is_valid(raise_exception=True)

        email = ser.validated_data["email"].lower()
        password = ser.validated_data["password"]
        rol = rol_ser.validated_data["rol"]

        user = authenticate(request, username=email, password=password)
        if user is None or not user.is_active:
            return Response({"detail": "Credenciales inválidas."}, status=status.HTTP_401_UNAUTHORIZED)
        if user.is_locked:
            return Response({"detail": "Cuenta bloqueada."}, status=status.HTTP_423_LOCKED)
        if not user.has_role(rol):
            return Response({"detail": "No tienes ese rol."}, status=status.HTTP_403_FORBIDDEN)

        user.ultima_actividad = timezone.now()
        user.save(update_fields=["ultima_actividad"])
        tokens = _tokens_for(user, rol_activo=rol)
        return Response({
            "user": UserPublicSerializer(user).data,
            "rol_activo": rol,
            **tokens,
        })


class SwitchRoleView(APIView):
    """Cambio de rol activo sin cerrar sesión (Bloque 1)."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        rol = request.data.get("rol")
        if not rol or not request.user.has_role(rol):
            return Response({"detail": "No tienes ese rol."}, status=status.HTTP_403_FORBIDDEN)
        request.user.ultima_actividad = timezone.now()
        request.user.save(update_fields=["ultima_actividad"])
        tokens = _tokens_for(request.user, rol_activo=rol)
        return Response({"rol_activo": rol, **tokens})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        rol_activo = getattr(request.auth, "payload", {}).get("rol_activo") if request.auth else None
        return Response({
            "user": UserPublicSerializer(request.user).data,
            "rol_activo": rol_activo,
        })


class ActivateView(APIView):
    """Activación de cuenta creada por un tercero (define contraseña)."""
    permission_classes = [AllowAny]

    def post(self, request):
        ser = ActivateAccountSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            tk = OneTimeToken.objects.select_related("user").get(
                token=ser.validated_data["token"],
                purpose=TokenPurpose.ACTIVATION,
            )
        except OneTimeToken.DoesNotExist:
            return Response({"detail": "El link no es válido."}, status=status.HTTP_400_BAD_REQUEST)

        if not tk.is_valid:
            return Response(
                {"detail": "El link no es válido.", "expirado": True},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = tk.user
        user.set_password(ser.validated_data["password"])
        user.is_active = True
        user.save()
        tk.consume()
        return Response({"detail": "Cuenta activada. Ya puedes iniciar sesión."})


class ResendActivationView(APIView):
    """Reemite el link de activación si expiró."""
    permission_classes = [AllowAny]

    def post(self, request):
        email = (request.data.get("email") or "").lower()
        try:
            user = User.objects.get(email__iexact=email, is_active=False)
        except User.DoesNotExist:
            # Respuesta genérica, sin filtrar
            return Response({"detail": "Si existe la cuenta, se envió un nuevo enlace."})
        send_activation_email(user)
        return Response({"detail": "Si existe la cuenta, se envió un nuevo enlace."})


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        ser = PasswordResetRequestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            user = User.objects.get(email__iexact=ser.validated_data["email"])
            send_password_reset_email(user)
        except User.DoesNotExist:
            pass  # respuesta uniforme
        return Response({"detail": "Si existe la cuenta, se envió un enlace de restablecimiento."})


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        ser = PasswordResetConfirmSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            tk = OneTimeToken.objects.select_related("user").get(
                token=ser.validated_data["token"],
                purpose=TokenPurpose.PASSWORD_RESET,
            )
        except OneTimeToken.DoesNotExist:
            return Response({"detail": "El link no es válido."}, status=status.HTTP_400_BAD_REQUEST)

        if not tk.is_valid:
            return Response({"detail": "El link expiró o ya se usó."}, status=status.HTTP_400_BAD_REQUEST)

        user = tk.user
        user.set_password(ser.validated_data["password"])
        user.save()
        tk.consume()
        return Response({"detail": "Contraseña actualizada."})


class NotificacionViewSet(viewsets.ReadOnlyModelViewSet):
    """Notificaciones del usuario autenticado."""

    serializer_class = NotificacionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Notificacion.objects.filter(user=self.request.user).order_by("-created_at")
        leida = self.request.query_params.get("leida")
        if leida in ("true", "false"):
            qs = qs.filter(leida=leida == "true")
        return qs

    @action(detail=True, methods=["post"], url_path="marcar-leida")
    def marcar_leida(self, request, pk=None):
        notificacion = self.get_object()
        notificacion.marcar_leida()
        return Response(NotificacionSerializer(notificacion).data)

    @action(detail=False, methods=["post"], url_path="marcar-todas")
    def marcar_todas(self, request):
        actualizadas = self.get_queryset().filter(leida=False).update(
            leida=True, leida_en=timezone.now()
        )
        return Response({"actualizadas": actualizadas})

    @action(detail=False, methods=["get"], url_path="no-leidas")
    def no_leidas(self, request):
        count = self.get_queryset().filter(leida=False).count()
        return Response({"count": count})


class ConfiguracionSistemaView(APIView):
    """Lectura para autenticados; edición solo para Admin activo."""

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsAuthenticated()]
        return [IsAdminActivo()]

    def get(self, request):
        config = ConfiguracionSistema.get_solo()
        return Response(ConfiguracionSistemaSerializer(config).data)

    def patch(self, request):
        config = ConfiguracionSistema.get_solo()
        ser = ConfiguracionSistemaSerializer(config, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class ExtenderSesionView(APIView):
    """Extiende la sesión usando el refresh token, con un margen de gracia."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        refresh = request.data.get("refresh")
        if not refresh:
            return Response(
                {"detail": "Refresh token requerido."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            token = RefreshToken(refresh)
            user = User.objects.get(pk=token["user_id"])
        except Exception:
            return Response(
                {"detail": "Refresh token inválido.", "code": "refresh_invalido"},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        config = ConfiguracionSistema.get_solo()
        minutos = config.tiempo_inactividad_minutos or 0
        ahora = timezone.now()
        if minutos > 0 and user.ultima_actividad:
            limite = user.ultima_actividad + timedelta(minutes=minutos)
            gracia = timedelta(
                seconds=max(config.segundos_aviso_inactividad or 30, 60)
            )
            if ahora > limite + gracia:
                return Response(
                    {
                        "detail": "Sesión cerrada por inactividad.",
                        "code": "inactividad",
                    },
                    status=status.HTTP_401_UNAUTHORIZED,
                )

        user.ultima_actividad = ahora
        user.save(update_fields=["ultima_actividad"])
        return Response({"detail": "Sesión extendida."})


class InactivityTokenRefreshView(TokenRefreshView):
    """Rechaza el refresh si la sesión superó el tiempo de inactividad."""

    def post(self, request, *args, **kwargs):
        refresh = request.data.get("refresh")
        if refresh:
            try:
                token = RefreshToken(refresh)
                user = User.objects.get(pk=token["user_id"])
            except Exception:
                return super().post(request, *args, **kwargs)

            config = ConfiguracionSistema.get_solo()
            minutos = config.tiempo_inactividad_minutos or 0
            ahora = timezone.now()
            if (
                minutos > 0
                and user.ultima_actividad
                and ahora > user.ultima_actividad + timedelta(minutes=minutos)
            ):
                return Response(
                    {
                        "detail": "Sesión cerrada por inactividad.",
                        "code": "inactividad",
                    },
                    status=status.HTTP_401_UNAUTHORIZED,
                )
            user.ultima_actividad = ahora
            user.save(update_fields=["ultima_actividad"])

        return super().post(request, *args, **kwargs)
