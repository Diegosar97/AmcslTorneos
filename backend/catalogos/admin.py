from django.contrib import admin

from .models import (
    CategoriaGenero,
    Deporte,
    EstadisticaPerfil,
    Posicion,
    RangoEdad,
    TipoEntrenamiento,
    TipoSesionEntrenamiento,
)


@admin.register(Deporte)
class DeporteAdmin(admin.ModelAdmin):
    list_display = ("nombre", "is_active", "is_deleted")
    search_fields = ("nombre",)


@admin.register(Posicion)
class PosicionAdmin(admin.ModelAdmin):
    list_display = ("nombre", "deporte", "is_active", "is_deleted")
    list_filter = ("deporte",)
    search_fields = ("nombre",)


@admin.register(EstadisticaPerfil)
class EstadisticaPerfilAdmin(admin.ModelAdmin):
    list_display = ("nombre", "deporte", "tipo_dato", "is_active", "is_deleted")
    list_filter = ("deporte", "tipo_dato")


@admin.register(CategoriaGenero)
class CategoriaGeneroAdmin(admin.ModelAdmin):
    list_display = ("codigo", "nombre", "is_active")


@admin.register(RangoEdad)
class RangoEdadAdmin(admin.ModelAdmin):
    list_display = ("nombre", "edad_min", "edad_max", "is_active")


@admin.register(TipoSesionEntrenamiento)
class TipoSesionEntrenamientoAdmin(admin.ModelAdmin):
    list_display = ("nombre", "is_active")


@admin.register(TipoEntrenamiento)
class TipoEntrenamientoAdmin(admin.ModelAdmin):
    list_display = ("nombre", "is_active")
    search_fields = ("nombre",)
