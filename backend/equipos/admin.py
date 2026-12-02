from django.contrib import admin

from .models import Entrenador, Equipo, InvitacionJugador, Jugador, PertenenciaJugador


@admin.register(Equipo)
class EquipoAdmin(admin.ModelAdmin):
    list_display = ("nombre", "deporte", "dueno", "is_deleted", "created_at")
    list_filter = ("deporte",)
    search_fields = ("nombre",)


@admin.register(Entrenador)
class EntrenadorAdmin(admin.ModelAdmin):
    list_display = ("user", "deporte", "tipo_entrenamiento", "is_deleted")
    list_filter = ("deporte", "tipo_entrenamiento")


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
