from django.contrib import admin

from .models import (
    Convocatoria,
    ConvocatoriaJugador,
    Entrenador,
    Equipo,
    InvitacionEntrenador,
    InvitacionJugador,
    Jugador,
    PertenenciaJugador,
)


@admin.register(Equipo)
class EquipoAdmin(admin.ModelAdmin):
    list_display = ("nombre", "deporte", "dueno", "is_deleted", "created_at")
    list_filter = ("deporte",)
    search_fields = ("nombre",)


@admin.register(Entrenador)
class EntrenadorAdmin(admin.ModelAdmin):
    list_display = ("user", "deportes_list", "tipos_list", "is_deleted")
    list_filter = ("deportes", "tipos_entrenamiento")
    search_fields = ("user__nombre", "user__email")

    def deportes_list(self, obj):
        return ", ".join(obj.deportes.values_list("nombre", flat=True))

    def tipos_list(self, obj):
        return ", ".join(obj.tipos_entrenamiento.values_list("nombre", flat=True))


@admin.register(Jugador)
class JugadorAdmin(admin.ModelAdmin):
    list_display = ("user", "deporte", "posicion", "fecha_nacimiento", "is_deleted")
    list_filter = ("deporte", "posicion")


@admin.register(PertenenciaJugador)
class PertenenciaJugadorAdmin(admin.ModelAdmin):
    list_display = ("jugador", "equipo", "activo", "fecha_ingreso", "fecha_salida")
    list_filter = ("activo",)


@admin.register(InvitacionJugador)
class InvitacionJugadorAdmin(admin.ModelAdmin):
    list_display = ("equipo", "jugador", "estado", "created_at", "respondida_en")
    list_filter = ("estado",)


@admin.register(Convocatoria)
class ConvocatoriaAdmin(admin.ModelAdmin):
    list_display = ("titulo", "equipo", "entrenador", "tipo", "fecha_hora", "estado")
    list_filter = ("tipo", "estado")
    search_fields = ("titulo", "equipo__nombre")


@admin.register(ConvocatoriaJugador)
class ConvocatoriaJugadorAdmin(admin.ModelAdmin):
    list_display = ("convocatoria", "jugador", "estado", "respondido_en")
    list_filter = ("estado",)


@admin.register(InvitacionEntrenador)
class InvitacionEntrenadorAdmin(admin.ModelAdmin):
    list_display = ("equipo", "entrenador", "estado", "created_at", "respondida_en")
    list_filter = ("estado",)
    search_fields = ("equipo__nombre", "entrenador__user__nombre")
