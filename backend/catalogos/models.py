"""
Bloque 2: Catálogos paramétricos administrados por el Admin.

Entidades implementadas:
- Deporte
- Posicion (por deporte)
- EstadisticaPerfil (por deporte)
- CategoriaGenero (Masculino, Femenino, Mixto, Individual)
- RangoEdad (nombre + edad_min y/o edad_max, al menos uno)
- TipoSesionEntrenamiento

Reglas que se aplican en la capa de servicios / views, no sólo en el modelo:
- No se puede eliminar un paramétrico con datos asociados => desactivar.
- Eliminación física sólo si nunca tuvo datos (en nuestro caso: borrado lógico).
- Desactivación preserva historial (los registros que lo usan siguen visibles
  en modo lectura).
- Cambios cosméticos (nombre/descripción) se propagan libremente.
- Cambios semánticos requieren confirmación + log (se hace en las views).
- Cambios estructurales (p.ej. tipo de dato de una estadística) no están
  permitidos; se sugiere crear una nueva y desactivar la anterior.
"""
from django.db import models

from core.models import SoftDeleteModel


class Activable(models.Model):
    """Catálogo activable/desactivable. Desactivado => no permite nuevos usos."""
    is_active = models.BooleanField(default=True)

    class Meta:
        abstract = True


class Deporte(SoftDeleteModel, Activable):
    nombre = models.CharField(max_length=80, unique=True)
    descripcion = models.TextField(blank=True)

    def __str__(self):
        return self.nombre


class Posicion(SoftDeleteModel, Activable):
    """Posiciones por deporte (ej: Delantero, Base, Pitcher...)."""
    deporte = models.ForeignKey(Deporte, on_delete=models.PROTECT, related_name="posiciones")
    nombre = models.CharField(max_length=80)
    descripcion = models.TextField(blank=True)

    class Meta:
        unique_together = ("deporte", "nombre")

    def __str__(self):
        return f"{self.nombre} ({self.deporte.nombre})"


# Tipos de dato válidos para estadísticas (Bloque 4 también los usa)
TIPO_DATO_CHOICES = [
    ("entero", "Entero ≥ 0"),
    ("decimal", "Decimal"),
    ("escala_1_5", "Escala 1-5"),
    ("escala_1_10", "Escala 1-10"),
    ("booleano", "Booleano"),
    ("tiempo", "Tiempo"),
]


class EstadisticaPerfil(SoftDeleteModel, Activable):
    """Estadísticas que aparecen en el perfil de un jugador para un deporte."""
    deporte = models.ForeignKey(Deporte, on_delete=models.PROTECT, related_name="estadisticas_perfil")
    nombre = models.CharField(max_length=80)
    tipo_dato = models.CharField(max_length=20, choices=TIPO_DATO_CHOICES)
    descripcion = models.TextField(blank=True)

    class Meta:
        unique_together = ("deporte", "nombre")

    def __str__(self):
        return f"{self.nombre} ({self.deporte.nombre})"


CATEGORIA_GENERO_CHOICES = [
    ("MASCULINO", "Masculino"),
    ("FEMENINO", "Femenino"),
    ("MIXTO", "Mixto"),
    ("INDIVIDUAL", "Individual"),
]


class CategoriaGenero(SoftDeleteModel, Activable):
    codigo = models.CharField(max_length=20, choices=CATEGORIA_GENERO_CHOICES, unique=True)
    nombre = models.CharField(max_length=30)

    def __str__(self):
        return self.nombre


class RangoEdad(SoftDeleteModel, Activable):
    """
    Rango de edad parametrizable.
    - Al menos uno de edad_min / edad_max debe estar informado.
    - Cualquiera puede quedar vacío (ej. Libre: ambos vacíos tampoco es válido).
    """
    nombre = models.CharField(max_length=40, unique=True)
    edad_min = models.PositiveSmallIntegerField(null=True, blank=True)
    edad_max = models.PositiveSmallIntegerField(null=True, blank=True)

    def clean(self):
        from django.core.exceptions import ValidationError
        if self.edad_min is None and self.edad_max is None and self.nombre.lower() != "libre":
            raise ValidationError("Debe informar al menos una edad mínima o máxima.")
        if self.edad_min is not None and self.edad_max is not None and self.edad_min > self.edad_max:
            raise ValidationError("La edad mínima no puede ser mayor que la máxima.")

    def incluye_edad(self, edad: int) -> bool:
        if self.edad_min is not None and edad < self.edad_min:
            return False
        if self.edad_max is not None and edad > self.edad_max:
            return False
        return True

    def __str__(self):
        return self.nombre


class TipoSesionEntrenamiento(SoftDeleteModel, Activable):
    nombre = models.CharField(max_length=60, unique=True)
    descripcion = models.TextField(blank=True)

    def __str__(self):
        return self.nombre


class TipoEntrenamiento(SoftDeleteModel, Activable):
    """Especialidades de entrenamiento: físico, técnico, táctico, etc."""

    nombre = models.CharField(max_length=60, unique=True)
    descripcion = models.TextField(blank=True)

    def __str__(self):
        return self.nombre
