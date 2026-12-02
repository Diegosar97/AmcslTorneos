from django.contrib import admin

from .models import EstadisticaTorneo, ReglaDesempate, Torneo


@admin.register(Torneo)
class TorneoAdmin(admin.ModelAdmin):
    list_display = ("nombre", "deporte", "formato", "estado", "fecha_inicio", "fecha_fin")
    list_filter = ("estado", "formato", "deporte")
    search_fields = ("nombre",)


@admin.register(EstadisticaTorneo)
class EstadisticaTorneoAdmin(admin.ModelAdmin):
    list_display = ("nombre", "torneo", "tipo_dato", "ambito")
    list_filter = ("tipo_dato", "ambito")


@admin.register(ReglaDesempate)
class ReglaDesempateAdmin(admin.ModelAdmin):
    list_display = ("torneo", "orden", "tipo")
    list_filter = ("tipo",)
