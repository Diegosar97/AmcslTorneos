"""
Bloque 3: Equipos, entrenadores y jugadores.

Reglas destacadas:
- Un equipo pertenece a un único deporte. Tiene un Dueño (User con rol Dueño).
- Logo del equipo: obligatorio, ≤ 5 MB, formatos JPG/JPEG/PNG/WEBP, se
  redimensiona a máximo 1024x1024 al guardar.
- Entrenadores: vinculados a un deporte y a uno o varios equipos del mismo
  deporte (coherencia obligatoria).
- Jugadores:
  - Son cuentas propias, independientes de quien las crea.
  - Tienen fecha de nacimiento (edad calculada, NO es estadística).
  - Posición restringida al catálogo del deporte.
  - Pueden pertenecer a equipos de deportes distintos, pero NO a dos del mismo.
  - Si salen de un equipo, la cuenta queda sin equipo; son buscables e invitables.
"""
from datetime import date

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from accounts.models import ROLE_DUENO, ROLE_ENTRENADOR, ROLE_JUGADOR
from catalogos.models import Deporte, Posicion, RangoEdad, TipoEntrenamiento
from core.models import SoftDeleteModel


# -- helpers de imágenes ------------------------------------------------------
ALLOWED_IMAGE_EXTS = {"jpg", "jpeg", "png", "webp"}


def validate_image(file_obj):
    if file_obj is None:
        return
    ext = (file_obj.name.rsplit(".", 1)[-1] or "").lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise ValidationError("Formato de imagen no permitido. Use JPG, PNG o WEBP.")
    max_bytes = settings.MAX_IMAGE_SIZE_MB * 1024 * 1024
    if file_obj.size > max_bytes:
        raise ValidationError(f"La imagen excede {settings.MAX_IMAGE_SIZE_MB} MB.")


def resize_to_max(image_field, max_side=1024):
    """Redimensiona a max_side x max_side manteniendo proporción, si excede."""
    try:
        from PIL import Image
    except ImportError:
        return
    if not image_field:
        return
    img = Image.open(image_field.path)
    if img.width <= max_side and img.height <= max_side:
        return
    img.thumbnail((max_side, max_side))
    img.save(image_field.path)


# -- Equipo -------------------------------------------------------------------
class Equipo(SoftDeleteModel):
    nombre = models.CharField(max_length=100)
    deporte = models.ForeignKey(Deporte, on_delete=models.PROTECT, related_name="equipos")
    logo = models.ImageField(upload_to="equipos/logos/", validators=[validate_image])
    anio_inauguracion = models.PositiveSmallIntegerField(null=True, blank=True)

    dueno = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="equipos_como_dueno",
    )

    class Meta:
        unique_together = ("deporte", "nombre")

    def __str__(self):
        return f"{self.nombre} ({self.deporte.nombre})"

    def cantidad_jugadores(self) -> int:
        """Tamaño del plantel calculado desde PertenenciaJugador activa."""
        return self.pertenencias.filter(activo=True).count()

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.logo:
            resize_to_max(self.logo, 1024)


# -- Entrenador ---------------------------------------------------------------
class Entrenador(SoftDeleteModel):
    """
    La cuenta User ya existe (creada por el flujo de alta). Entrenador es el
    perfil deportivo asociado: guarda deportes, foto, especialidades y los
    equipos a los que dirige.
    """
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="perfil_entrenador",
    )
    foto = models.ImageField(upload_to="entrenadores/fotos/", validators=[validate_image])

    # Perfil ampliado
    deportes = models.ManyToManyField(
        Deporte, related_name="entrenadores_perfil", blank=True
    )
    tipos_entrenamiento = models.ManyToManyField(
        TipoEntrenamiento, related_name="entrenadores", blank=True
    )
    acerca_de = models.TextField(blank=True)
    experiencia_anios = models.PositiveSmallIntegerField(null=True, blank=True)
    logros = models.TextField(blank=True)
    disponibilidad = models.CharField(
        max_length=30,
        choices=[
            ("TIEMPO_COMPLETO", "Tiempo completo"),
            ("MEDIO_TIEMPO", "Medio tiempo"),
            ("FINES_SEMANA", "Fines de semana"),
            ("FLEXIBLE", "Flexible"),
        ],
        blank=True,
    )
    ciudad = models.CharField(max_length=100, blank=True)
    telefono = models.CharField(max_length=30, blank=True)
    idiomas = models.CharField(max_length=200, blank=True)
    filosofia = models.TextField(blank=True)
    categorias_edad = models.ManyToManyField(
        RangoEdad, related_name="entrenadores", blank=True
    )

    equipos = models.ManyToManyField(Equipo, related_name="entrenadores", blank=True)

    def __str__(self):
        deportes = ", ".join(self.deportes.values_list("nombre", flat=True))
        return f"Entrenador {self.user.nombre} ({deportes or 'Sin deporte'})"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.foto:
            resize_to_max(self.foto, 1024)

    def asociar_equipo(self, equipo: Equipo):
        if not self.deportes.filter(pk=equipo.deporte_id).exists():
            raise ValidationError(
                "El equipo pertenece a un deporte que el entrenador no tiene registrado."
            )
        self.equipos.add(equipo)

    @property
    def porcentaje_perfil(self) -> int:
        checks = [
            self.deportes.exists(),
            self.tipos_entrenamiento.exists(),
            bool(self.acerca_de.strip()),
            self.experiencia_anios is not None,
            bool(self.logros.strip()),
            bool(self.disponibilidad),
            bool(self.ciudad.strip()),
            bool(self.telefono.strip()),
            bool(self.idiomas.strip()),
            bool(self.filosofia.strip()),
            self.categorias_edad.exists(),
            bool(self.foto),
        ]
        return round(sum(1 for check in checks if check) / len(checks) * 100)

    @property
    def perfil_completo(self) -> bool:
        return self.porcentaje_perfil == 100


# -- Jugador ------------------------------------------------------------------
class Jugador(SoftDeleteModel):
    """
    Perfil deportivo de un jugador. La cuenta (User) está ligada 1-1.
    La pertenencia a un equipo se modela con `PertenenciaJugador` para
    permitir histórico y múltiples deportes simultáneos.
    """
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="perfil_jugador",
    )
    deporte = models.ForeignKey(Deporte, on_delete=models.PROTECT, related_name="jugadores")
    fecha_nacimiento = models.DateField()
    posicion = models.ForeignKey(Posicion, on_delete=models.PROTECT, related_name="jugadores")
    genero = models.CharField(
        max_length=15,
        choices=[("MASCULINO", "Masculino"), ("FEMENINO", "Femenino"), ("OTRO", "Otro")],
        default="MASCULINO",
    )

    def __str__(self):
        return f"Jugador {self.user.nombre}"

    def clean(self):
        # Coherencia: la posición debe ser del mismo deporte del jugador
        if self.posicion and self.deporte and self.posicion.deporte_id != self.deporte_id:
            raise ValidationError("La posición no pertenece al deporte del jugador.")

    def edad_en(self, fecha: date) -> int:
        fn = self.fecha_nacimiento
        return fecha.year - fn.year - ((fecha.month, fecha.day) < (fn.month, fn.day))

    @property
    def edad_actual(self) -> int:
        return self.edad_en(date.today())


class PertenenciaJugador(SoftDeleteModel):
    """
    Vínculo jugador ↔ equipo. Se conserva historial: al salir, queda
    `activo=False` con `fecha_salida` poblada.

    Regla: un jugador no puede tener dos pertenencias activas a equipos del
    mismo deporte simultáneamente.
    """
    jugador = models.ForeignKey(Jugador, on_delete=models.PROTECT, related_name="pertenencias")
    equipo = models.ForeignKey(Equipo, on_delete=models.PROTECT, related_name="pertenencias")
    fecha_ingreso = models.DateField(auto_now_add=True)
    fecha_salida = models.DateField(null=True, blank=True)
    activo = models.BooleanField(default=True)

    class Meta:
        indexes = [models.Index(fields=["jugador", "activo"])]

    def clean(self):
        if self.equipo.deporte_id != self.jugador.deporte_id:
            # El jugador puede practicar varios deportes, pero el registro
            # Jugador en este MVP es 1-por-deporte. Si el equipo es de otro
            # deporte, debe existir otro registro Jugador para ese deporte.
            raise ValidationError(
                "El equipo es de un deporte distinto al del perfil de jugador. "
                "Crea un perfil de jugador para ese deporte."
            )
        if self.activo:
            # Evitar dos pertenencias activas al mismo deporte
            colisiones = PertenenciaJugador.objects.filter(
                jugador=self.jugador,
                equipo__deporte=self.equipo.deporte,
                activo=True,
            ).exclude(pk=self.pk)
            if colisiones.exists():
                raise ValidationError(
                    "El jugador ya pertenece a otro equipo del mismo deporte."
                )


# -- Invitaciones a jugadores sin equipo --------------------------------------
class InvitacionJugador(SoftDeleteModel):
    """
    Un Dueño invita a un Jugador sin equipo a unirse a su equipo.
    El Jugador debe aceptar para que la pertenencia se active.
    """
    ESTADOS = [
        ("PENDIENTE", "Pendiente"),
        ("ACEPTADA", "Aceptada"),
        ("RECHAZADA", "Rechazada"),
        ("CANCELADA", "Cancelada"),
    ]
    equipo = models.ForeignKey(Equipo, on_delete=models.PROTECT, related_name="invitaciones")
    jugador = models.ForeignKey(Jugador, on_delete=models.PROTECT, related_name="invitaciones")
    invitado_por = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    estado = models.CharField(max_length=10, choices=ESTADOS, default="PENDIENTE")
    respondida_en = models.DateTimeField(null=True, blank=True)

    def clean(self):
        if self.equipo.deporte_id != self.jugador.deporte_id:
            raise ValidationError(
                "El equipo y el jugador pertenecen a deportes distintos."
            )


# -- Invitaciones a entrenadores ----------------------------------------------
class InvitacionEntrenador(SoftDeleteModel):
    """Invitación de un Dueño a un Entrenador existente para unirse a su equipo."""

    ESTADOS = [
        ("PENDIENTE", "Pendiente"),
        ("ACEPTADA", "Aceptada"),
        ("RECHAZADA", "Rechazada"),
        ("CANCELADA", "Cancelada"),
    ]

    equipo = models.ForeignKey(
        Equipo, on_delete=models.PROTECT, related_name="invitaciones_entrenador"
    )
    entrenador = models.ForeignKey(
        Entrenador, on_delete=models.PROTECT, related_name="invitaciones_equipo"
    )
    invitado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="+",
    )
    estado = models.CharField(
        max_length=10, choices=ESTADOS, default="PENDIENTE"
    )
    motivo = models.CharField(max_length=255, blank=True)
    respondida_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["equipo", "entrenador"],
                condition=models.Q(estado="PENDIENTE"),
                name="unique_invitacion_entrenador_pendiente",
            )
        ]
        indexes = [
            models.Index(fields=["equipo", "estado"]),
            models.Index(fields=["entrenador", "estado"]),
        ]

    def __str__(self):
        return f"{self.entrenador.user.nombre} → {self.equipo.nombre} ({self.estado})"

    def clean(self):
        if (
            self.equipo_id
            and self.entrenador_id
            and not self.entrenador.deportes.filter(
                pk=self.equipo.deporte_id
            ).exists()
        ):
            raise ValidationError(
                "El entrenador no tiene registrado el deporte del equipo."
            )


# -- Convocatorias de jugadores -----------------------------------------------
class Convocatoria(SoftDeleteModel):
    """Citación de un entrenador a los jugadores de uno de sus equipos."""

    class Tipo(models.TextChoices):
        PARTIDO = "PARTIDO", "Partido"
        ENTRENAMIENTO = "ENTRENAMIENTO", "Entrenamiento"

    class Estado(models.TextChoices):
        BORRADOR = "BORRADOR", "Borrador"
        PUBLICADA = "PUBLICADA", "Publicada"
        CERRADA = "CERRADA", "Cerrada"
        CANCELADA = "CANCELADA", "Cancelada"

    equipo = models.ForeignKey(
        Equipo, on_delete=models.CASCADE, related_name="convocatorias"
    )
    entrenador = models.ForeignKey(
        Entrenador, on_delete=models.PROTECT, related_name="convocatorias"
    )
    tipo = models.CharField(max_length=20, choices=Tipo.choices)
    titulo = models.CharField(max_length=150)
    descripcion = models.TextField(blank=True)
    lugar = models.CharField(max_length=150, blank=True)
    rival = models.CharField(max_length=150, blank=True)
    fecha_hora = models.DateTimeField()
    fecha_limite_respuesta = models.DateTimeField(null=True, blank=True)
    estado = models.CharField(
        max_length=15, choices=Estado.choices, default=Estado.BORRADOR
    )

    class Meta:
        ordering = ["-fecha_hora"]
        indexes = [
            models.Index(fields=["equipo", "estado"]),
            models.Index(fields=["entrenador", "estado"]),
        ]

    def __str__(self):
        return f"{self.titulo} ({self.equipo.nombre})"


class ConvocatoriaJugador(SoftDeleteModel):
    """Respuesta individual de un jugador a una convocatoria."""

    class Estado(models.TextChoices):
        PENDIENTE = "PENDIENTE", "Pendiente"
        CONFIRMADO = "CONFIRMADO", "Confirmado"
        RECHAZADO = "RECHAZADO", "Rechazado"

    convocatoria = models.ForeignKey(
        Convocatoria, on_delete=models.CASCADE, related_name="convocados"
    )
    jugador = models.ForeignKey(
        Jugador, on_delete=models.PROTECT, related_name="convocatorias"
    )
    estado = models.CharField(
        max_length=15, choices=Estado.choices, default=Estado.PENDIENTE
    )
    motivo = models.CharField(max_length=255, blank=True)
    respondido_en = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ("convocatoria", "jugador")
        ordering = ["jugador__user__nombre"]

    def __str__(self):
        return f"{self.jugador.user.nombre} → {self.convocatoria.titulo}"
