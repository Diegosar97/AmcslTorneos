"""
Bloque 1: Usuarios, roles y autenticación.

Puntos clave de la especificación implementados aquí:

- El email es el identificador único y es obligatorio en todas las altas.
- Un usuario puede acumular varios roles (Admin, Organizador, Dueño de equipo,
  Entrenador, Jugador, Árbitro). Los roles se guardan en un M2M y se pueden
  ir añadiendo conforme el usuario participa en nuevos flujos.
- El rol Admin no es autoregistrable: se controla en los serializers de registro.
- Bloqueo de cuenta: tras `LOGIN_MAX_FAILED_ATTEMPTS` fallos seguidos se
  bloquea por `LOGIN_LOCK_MINUTES` minutos.
- Tokens de activación y reset de contraseña con expiración.
"""
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

from core.models import TimeStampedModel


ROLE_ADMIN = "ADMIN"
ROLE_ORGANIZADOR = "ORGANIZADOR"
ROLE_DUENO = "DUENO"
ROLE_ENTRENADOR = "ENTRENADOR"
ROLE_JUGADOR = "JUGADOR"
ROLE_ARBITRO = "ARBITRO"

ROLE_CHOICES = [
    (ROLE_ADMIN, "Admin"),
    (ROLE_ORGANIZADOR, "Organizador"),
    (ROLE_DUENO, "Dueño de equipo"),
    (ROLE_ENTRENADOR, "Entrenador"),
    (ROLE_JUGADOR, "Jugador"),
    (ROLE_ARBITRO, "Árbitro"),
]

# Roles que un usuario puede elegir al autoregistrarse (Admin NO).
SELF_REGISTRABLE_ROLES = {ROLE_ORGANIZADOR, ROLE_DUENO}


class Role(models.Model):
    code = models.CharField(max_length=20, choices=ROLE_CHOICES, unique=True)

    def __str__(self):
        return self.get_code_display()


class UserManager(BaseUserManager):
    def _create_user(self, email, password, **extra):
        if not email:
            raise ValueError("El correo electrónico es obligatorio.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        extra.setdefault("is_active", True)
        user = self._create_user(email, password, **extra)
        admin_role, _ = Role.objects.get_or_create(code=ROLE_ADMIN)
        user.roles.add(admin_role)
        return user


class User(AbstractBaseUser, PermissionsMixin):
    email = models.EmailField(unique=True)
    nombre = models.CharField(max_length=150)

    # Un usuario puede tener varios roles (ver Bloque 1: "los roles se acumulan")
    roles = models.ManyToManyField(Role, related_name="users", blank=True)

    is_active = models.BooleanField(default=False)   # activo tras definir contraseña
    is_staff = models.BooleanField(default=False)

    # Control de bloqueo por intentos fallidos (Bloque 1)
    failed_login_attempts = models.PositiveIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)

    # Última actividad autenticada (cierre por inactividad)
    ultima_actividad = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["nombre"]

    def __str__(self):
        return f"{self.nombre} <{self.email}>"

    # ----- Roles -----
    def has_role(self, code: str) -> bool:
        return self.roles.filter(code=code).exists()

    def add_role(self, code: str):
        role, _ = Role.objects.get_or_create(code=code)
        self.roles.add(role)

    def role_codes(self):
        return list(self.roles.values_list("code", flat=True))

    # ----- Bloqueo -----
    @property
    def is_locked(self) -> bool:
        return self.locked_until is not None and self.locked_until > timezone.now()

    def register_failed_login(self):
        self.failed_login_attempts = (self.failed_login_attempts or 0) + 1
        if self.failed_login_attempts >= settings.LOGIN_MAX_FAILED_ATTEMPTS:
            self.locked_until = timezone.now() + timedelta(minutes=settings.LOGIN_LOCK_MINUTES)
        self.save(update_fields=["failed_login_attempts", "locked_until", "updated_at"])

    def reset_failed_login(self):
        if self.failed_login_attempts or self.locked_until:
            self.failed_login_attempts = 0
            self.locked_until = None
            self.save(update_fields=["failed_login_attempts", "locked_until", "updated_at"])


class TokenPurpose(models.TextChoices):
    ACTIVATION = "ACTIVATION", "Activación"
    PASSWORD_RESET = "PASSWORD_RESET", "Recuperación de contraseña"


class OneTimeToken(models.Model):
    """
    Tokens de un solo uso para activación y reset de contraseña.
    - Activación: 72 horas (Bloque 1).
    - Reset: 2 horas (Bloque 1).
    """
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="tokens")
    purpose = models.CharField(max_length=20, choices=TokenPurpose.choices)
    token = models.CharField(max_length=64, unique=True, db_index=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def issue(cls, user: User, purpose: str) -> "OneTimeToken":
        if purpose == TokenPurpose.ACTIVATION:
            hours = settings.ACTIVATION_TOKEN_HOURS
        else:
            hours = settings.PASSWORD_RESET_TOKEN_HOURS
        return cls.objects.create(
            user=user,
            purpose=purpose,
            token=secrets.token_urlsafe(32),
            expires_at=timezone.now() + timedelta(hours=hours),
        )

    @property
    def is_valid(self) -> bool:
        return self.used_at is None and self.expires_at > timezone.now()

    def consume(self):
        self.used_at = timezone.now()
        self.save(update_fields=["used_at"])


class Notificacion(TimeStampedModel):
    """Notificación persistente para el panel del usuario."""

    class Tipo(models.TextChoices):
        INVITACION_TORNEO = "INVITACION_TORNEO", "Invitación a torneo"
        SOLICITUD_TORNEO = "SOLICITUD_TORNEO", "Solicitud de inscripción"
        RESPUESTA_INVITACION = "RESPUESTA_INVITACION", "Respuesta a invitación"
        RESPUESTA_SOLICITUD = "RESPUESTA_SOLICITUD", "Respuesta a solicitud"
        INSCRIPCION_CANCELADA = "INSCRIPCION_CANCELADA", "Inscripción cancelada"
        CONVOCATORIA = "CONVOCATORIA", "Nueva convocatoria"
        RESPUESTA_CONVOCATORIA = "RESPUESTA_CONVOCATORIA", "Respuesta a convocatoria"
        CONVOCATORIA_CANCELADA = "CONVOCATORIA_CANCELADA", "Convocatoria cancelada"
        INVITACION_ENTRENADOR = "INVITACION_ENTRENADOR", "Invitación a equipo"
        RESPUESTA_INVITACION_ENTRENADOR = "RESPUESTA_INVITACION_ENTRENADOR", "Respuesta a invitación de equipo"
        INVITACION_ENTRENADOR_CANCELADA = "INVITACION_ENTRENADOR_CANCELADA", "Invitación a equipo cancelada"

    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="notificaciones"
    )
    tipo = models.CharField(max_length=40, choices=Tipo.choices)
    titulo = models.CharField(max_length=150)
    mensaje = models.TextField()
    url = models.CharField(max_length=255, blank=True)
    leida = models.BooleanField(default=False)
    leida_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "leida"])]

    def __str__(self):
        return f"{self.titulo} → {self.user.email}"

    def marcar_leida(self):
        if not self.leida:
            self.leida = True
            self.leida_en = timezone.now()
            self.save(update_fields=["leida", "leida_en", "updated_at"])


def crear_notificacion(*, user, tipo, titulo, mensaje, url=""):
    return Notificacion.objects.create(
        user=user,
        tipo=tipo,
        titulo=titulo,
        mensaje=mensaje,
        url=url,
    )
