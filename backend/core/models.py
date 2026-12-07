"""
Mixins y modelos base transversales.

Implementa dos convenciones globales del documento:

- Bloque 16: borrado lógico universal. Ninguna entidad se borra físicamente;
  todas heredan de `SoftDeleteModel` y usan el manager que filtra eliminados.
- Auditoría: timestamps de creación / modificación en todas las entidades.
"""
from django.conf import settings
from django.db import models
from django.utils import timezone


class SoftDeleteQuerySet(models.QuerySet):
    def delete(self):
        # Borrado lógico masivo
        return self.update(is_deleted=True, deleted_at=timezone.now())

    def hard_delete(self):
        return super().delete()

    def alive(self):
        return self.filter(is_deleted=False)

    def dead(self):
        return self.filter(is_deleted=True)


class SoftDeleteManager(models.Manager):
    """Manager que por defecto oculta los registros eliminados."""

    def __init__(self, *args, include_deleted=False, **kwargs):
        self.include_deleted = include_deleted
        super().__init__(*args, **kwargs)

    def get_queryset(self):
        qs = SoftDeleteQuerySet(self.model, using=self._db)
        if self.include_deleted:
            return qs
        return qs.filter(is_deleted=False)


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class SoftDeleteModel(TimeStampedModel):
    """
    Toda entidad del sistema hereda de aquí. La "eliminación" desde la UI marca
    el registro como eliminado pero preserva el dato, según el Bloque 16.
    """
    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    deleted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )

    objects = SoftDeleteManager()
    all_objects = SoftDeleteManager(include_deleted=True)

    class Meta:
        abstract = True

    def delete(self, using=None, keep_parents=False, user=None):
        self.is_deleted = True
        self.deleted_at = timezone.now()
        if user is not None:
            self.deleted_by = user
        self.save(update_fields=["is_deleted", "deleted_at", "deleted_by", "updated_at"])

    def hard_delete(self, using=None, keep_parents=False):
        super().delete(using=using, keep_parents=keep_parents)

    def restore(self):
        self.is_deleted = False
        self.deleted_at = None
        self.deleted_by = None
        self.save(update_fields=["is_deleted", "deleted_at", "deleted_by", "updated_at"])


class ConfiguracionSistema(models.Model):
    """Configuración global editable por el Admin."""

    tiempo_inactividad_minutos = models.PositiveIntegerField(
        default=30,
        help_text="Minutos de inactividad antes de cerrar la sesión. 0 desactiva.",
    )
    segundos_aviso_inactividad = models.PositiveSmallIntegerField(
        default=30,
        help_text="Segundos antes del cierre para mostrar el aviso. Máximo 50.",
    )
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Configuración del sistema"
        verbose_name_plural = "Configuración del sistema"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(
            pk=1,
            defaults={
                "tiempo_inactividad_minutos": 30,
                "segundos_aviso_inactividad": 30,
            },
        )
        return obj

    def __str__(self):
        return (
            f"Inactividad: {self.tiempo_inactividad_minutos} min "
            f"(aviso {self.segundos_aviso_inactividad} s)"
        )
