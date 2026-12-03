"""
Bloques 4 y 5: Torneos y máquina de estados.

Bloque 4 — Configuración del torneo:
- Campos obligatorios y opcionales según la especificación.
- Formatos válidos: Eliminación simple/doble, Liga, Grupos+eliminatoria, Suizo.
- Estadísticas del torneo con (nombre, tipo_dato, ámbito) — modeladas en
  EstadisticaTorneo.
- Reglas de desempate ordenadas por prioridad — ReglaDesempate.
- Restricción estricta por género (Sí/No) y restricción por rango de edad
  (siempre estricta, evaluada a la fecha de inicio del torneo).

Bloque 5 — Máquina de estados:
- Estados: Borrador, Inscripción abierta, Inscripción cerrada, Sorteo realizado,
  En juego, Finalizado, Archivado.
- Sólo se permiten transiciones específicas (TRANSICIONES_VALIDAS).
- Las acciones disponibles dependen del estado.
"""
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from catalogos.models import CategoriaGenero, Deporte, EstadisticaPerfil, RangoEdad
from core.models import SoftDeleteModel


# -- Estados ------------------------------------------------------------------
class EstadoTorneo(models.TextChoices):
    BORRADOR = "BORRADOR", "Borrador"
    INSCRIPCION_ABIERTA = "INSCRIPCION_ABIERTA", "Inscripción abierta"
    INSCRIPCION_CERRADA = "INSCRIPCION_CERRADA", "Inscripción cerrada"
    SORTEO_REALIZADO = "SORTEO_REALIZADO", "Sorteo realizado"
    EN_JUEGO = "EN_JUEGO", "En juego"
    FINALIZADO = "FINALIZADO", "Finalizado"
    ARCHIVADO = "ARCHIVADO", "Archivado"


# Diccionario de transiciones válidas: (origen) -> set(destinos)
TRANSICIONES_VALIDAS = {
    EstadoTorneo.BORRADOR: {EstadoTorneo.INSCRIPCION_ABIERTA},
    EstadoTorneo.INSCRIPCION_ABIERTA: {EstadoTorneo.INSCRIPCION_CERRADA},
    EstadoTorneo.INSCRIPCION_CERRADA: {EstadoTorneo.SORTEO_REALIZADO},
    EstadoTorneo.SORTEO_REALIZADO: {EstadoTorneo.EN_JUEGO},
    EstadoTorneo.EN_JUEGO: {EstadoTorneo.FINALIZADO},
    EstadoTorneo.FINALIZADO: {EstadoTorneo.ARCHIVADO},
    EstadoTorneo.ARCHIVADO: set(),
}

# Acciones permitidas por estado (Bloque 5). El frontend usa esto para
# habilitar/deshabilitar botones, y el backend lo enforce en cada endpoint.
ACCIONES_PERMITIDAS = {
    EstadoTorneo.BORRADOR: {"editar_configuracion", "agregar_arbitros", "publicar"},
    EstadoTorneo.INSCRIPCION_ABIERTA: {
        "invitar_equipos", "responder_invitacion", "cerrar_inscripcion",
    },
    EstadoTorneo.INSCRIPCION_CERRADA: {"completar_plantillas", "ejecutar_sorteo"},
    EstadoTorneo.SORTEO_REALIZADO: {"asignar_arbitros", "reprogramar_partidos"},
    EstadoTorneo.EN_JUEGO: {
        "registrar_actas", "reprogramar_partidos", "reemplazar_equipo_walkover",
    },
    EstadoTorneo.FINALIZADO: {"emitir_reportes", "corregir_actas", "archivar"},
    EstadoTorneo.ARCHIVADO: set(),
}


# -- Formatos -----------------------------------------------------------------
class FormatoTorneo(models.TextChoices):
    ELIMINACION_SIMPLE = "ELIMINACION_SIMPLE", "Eliminación simple"
    ELIMINACION_DOBLE = "ELIMINACION_DOBLE", "Eliminación doble"
    LIGA = "LIGA", "Liga todos contra todos"
    GRUPOS_ELIM = "GRUPOS_ELIM", "Grupos + eliminatoria"
    SUIZO = "SUIZO", "Suizo"


# -- Torneo -------------------------------------------------------------------
class Torneo(SoftDeleteModel):
    nombre = models.CharField(max_length=150)
    descripcion = models.TextField()
    deporte = models.ForeignKey(Deporte, on_delete=models.PROTECT, related_name="torneos")

    organizador = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="torneos_organizados",
    )

    # Categoría y género
    categoria_genero = models.ForeignKey(
        CategoriaGenero, on_delete=models.PROTECT, related_name="torneos",
    )
    restringir_genero = models.BooleanField(default=False)

    # Rango de edad (siempre estricto al validar elegibilidad)
    rango_edad = models.ForeignKey(
        RangoEdad, on_delete=models.PROTECT, related_name="torneos",
    )

    # Formato y fechas
    formato = models.CharField(max_length=25, choices=FormatoTorneo.choices)
    fecha_inicio = models.DateTimeField()
    fecha_fin = models.DateTimeField()

    valor_inscripcion = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Valor informativo de la inscripción.",
    )
    maximo_equipos = models.PositiveSmallIntegerField()
    minimo_jugadores_por_equipo = models.PositiveSmallIntegerField(
        default=0,
        help_text="Mínimo de jugadores en plantilla para aceptar la inscripción. 0 = sin mínimo.",
    )
    limite_jugadores_por_equipo = models.PositiveSmallIntegerField(null=True, blank=True)

    # Cierre de plantilla = N días antes del inicio
    cierre_plantilla_dias = models.PositiveSmallIntegerField()

    # Premios opcionales según estadísticas configuradas en el torneo
    estadistica_mvp = models.ForeignKey(
        "EstadisticaTorneo",
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="torneos_como_mvp",
    )
    estadistica_fair_play = models.ForeignKey(
        "EstadisticaTorneo",
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="torneos_como_fairplay",
    )

    estado = models.CharField(
        max_length=25, choices=EstadoTorneo.choices, default=EstadoTorneo.BORRADOR,
    )

    def __str__(self):
        return f"{self.nombre} ({self.deporte.nombre})"

    def clean(self):
        if self.fecha_fin and self.fecha_inicio and self.fecha_fin < self.fecha_inicio:
            raise ValidationError("La fecha de finalización no puede ser anterior a la de inicio.")
        if self.maximo_equipos is not None and self.maximo_equipos < 2:
            raise ValidationError("El máximo de equipos debe ser al menos 2.")
        if (
            self.limite_jugadores_por_equipo is not None
            and self.minimo_jugadores_por_equipo > self.limite_jugadores_por_equipo
        ):
            raise ValidationError(
                "El mínimo de jugadores no puede ser mayor que el límite por equipo."
            )

    # -- Máquina de estados --
    def transitar(self, nuevo_estado: str, *, user=None):
        """Cambia el estado validando la transición."""
        permitidos = TRANSICIONES_VALIDAS.get(EstadoTorneo(self.estado), set())
        try:
            destino = EstadoTorneo(nuevo_estado)
        except ValueError:
            raise ValidationError(f"Estado desconocido: {nuevo_estado}.")
        if destino not in permitidos:
            raise ValidationError(
                f"Transición no permitida: {self.estado} → {nuevo_estado}."
            )
        self.estado = destino.value
        self.save(update_fields=["estado", "updated_at"])

    def accion_permitida(self, accion: str) -> bool:
        return accion in ACCIONES_PERMITIDAS.get(EstadoTorneo(self.estado), set())

    # -- Elegibilidad de jugador (lo usa Bloque 7 en el futuro; útil ya) --
    def es_jugador_elegible(self, jugador, *, fecha_referencia=None) -> tuple[bool, str | None]:
        """
        Verifica si un jugador es elegible para este torneo según:
        - Rango de edad (estricto, evaluado a la fecha de inicio del torneo).
        - Restricción estricta por género (si está activa).
        - Coherencia de deporte.
        """
        from datetime import date
        ref = fecha_referencia or self.fecha_inicio.date()
        if jugador.deporte_id != self.deporte_id:
            return False, "El jugador practica un deporte distinto."
        edad = jugador.edad_en(ref)
        if not self.rango_edad.incluye_edad(edad):
            return False, f"La edad del jugador ({edad}) no está en el rango '{self.rango_edad.nombre}'."
        if self.restringir_genero:
            cat_codigo = self.categoria_genero.codigo
            jg = jugador.genero
            if cat_codigo in ("MASCULINO", "FEMENINO") and jg != cat_codigo:
                return False, "El género del jugador no coincide con la categoría del torneo."
        return True, None


# -- Estadísticas configuradas para el torneo --------------------------------
class AmbitoEstadistica(models.TextChoices):
    JUGADOR = "JUGADOR", "Jugador"
    EQUIPO = "EQUIPO", "Equipo"


class EstadisticaTorneo(SoftDeleteModel):
    """Estadística que el Organizador define para registrar en actas."""
    torneo = models.ForeignKey(Torneo, on_delete=models.CASCADE, related_name="estadisticas")
    nombre = models.CharField(max_length=80)
    # Mismos tipos válidos que en EstadisticaPerfil del catálogo
    tipo_dato = models.CharField(
        max_length=20,
        choices=[
            ("entero", "Entero ≥ 0"),
            ("decimal", "Decimal"),
            ("escala_1_5", "Escala 1-5"),
            ("escala_1_10", "Escala 1-10"),
            ("booleano", "Booleano"),
            ("tiempo", "Tiempo"),
        ],
    )
    ambito = models.CharField(max_length=10, choices=AmbitoEstadistica.choices)

    class Meta:
        unique_together = ("torneo", "nombre")

    def __str__(self):
        return f"{self.nombre} [{self.torneo.nombre}]"


# -- Reglas de desempate ordenadas -------------------------------------------
class TipoReglaDesempate(models.TextChoices):
    PUNTOS = "PUNTOS", "Puntos"
    DIFERENCIA = "DIFERENCIA", "Diferencia (estadística X - Y)"
    ENFRENTAMIENTO_DIRECTO = "ENFRENTAMIENTO_DIRECTO", "Enfrentamiento directo"
    FAIR_PLAY = "FAIR_PLAY", "Estadística de fair play"
    SORTEO = "SORTEO", "Sorteo"


class ReglaDesempate(SoftDeleteModel):
    torneo = models.ForeignKey(Torneo, on_delete=models.CASCADE, related_name="reglas_desempate")
    tipo = models.CharField(max_length=25, choices=TipoReglaDesempate.choices)
    orden = models.PositiveSmallIntegerField()
    # Para "Diferencia": estadísticas X e Y. Para "Fair play": la estadística usada.
    estadistica_x = models.ForeignKey(
        EstadisticaTorneo,
        null=True, blank=True,
        on_delete=models.PROTECT,
        related_name="reglas_x",
    )
    estadistica_y = models.ForeignKey(
        EstadisticaTorneo,
        null=True, blank=True,
        on_delete=models.PROTECT,
        related_name="reglas_y",
    )

    class Meta:
        ordering = ["orden"]
        unique_together = ("torneo", "orden")

    def clean(self):
        if self.tipo == TipoReglaDesempate.DIFERENCIA and (not self.estadistica_x or not self.estadistica_y):
            raise ValidationError("Diferencia requiere estadísticas X e Y.")
        if self.tipo == TipoReglaDesempate.FAIR_PLAY and not self.estadistica_x:
            raise ValidationError("Fair play requiere indicar la estadística.")


# -- Inscripciones de equipos a torneos ---------------------------------------
class InscripcionTorneo(SoftDeleteModel):
    """
    Vínculo entre un equipo y un torneo. Puede originarse por invitación del
    organizador o por solicitud del dueño del equipo.
    """

    class Origen(models.TextChoices):
        INVITACION = "INVITACION", "Invitación del organizador"
        SOLICITUD = "SOLICITUD", "Solicitud del dueño"

    class Estado(models.TextChoices):
        PENDIENTE = "PENDIENTE", "Pendiente"
        ACEPTADA = "ACEPTADA", "Aceptada"
        RECHAZADA = "RECHAZADA", "Rechazada"
        CANCELADA = "CANCELADA", "Cancelada"

    torneo = models.ForeignKey(
        Torneo, on_delete=models.CASCADE, related_name="inscripciones"
    )
    equipo = models.ForeignKey(
        "equipos.Equipo", on_delete=models.PROTECT, related_name="inscripciones_torneo"
    )
    origen = models.CharField(max_length=12, choices=Origen.choices)
    estado = models.CharField(
        max_length=12, choices=Estado.choices, default=Estado.PENDIENTE
    )
    creado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="inscripciones_creadas",
    )
    respondida_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="inscripciones_respondidas",
    )
    respondida_en = models.DateTimeField(null=True, blank=True)
    motivo = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["torneo", "equipo"],
                condition=models.Q(estado__in=["PENDIENTE", "ACEPTADA"]),
                name="unique_inscripcion_activa_torneo_equipo",
            )
        ]
        indexes = [
            models.Index(fields=["torneo", "estado"]),
            models.Index(fields=["equipo", "estado"]),
        ]

    def __str__(self):
        return f"{self.equipo.nombre} → {self.torneo.nombre} ({self.estado})"

    def clean(self):
        if (
            self.equipo_id
            and self.torneo_id
            and self.equipo.deporte_id != self.torneo.deporte_id
        ):
            raise ValidationError(
                "El equipo pertenece a un deporte distinto al del torneo."
            )
