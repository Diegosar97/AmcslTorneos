"""
ViewSets de catálogos. Lectura para todos los usuarios autenticados,
escritura restringida al Admin con el rol activo.

Implementa:
- Borrado lógico vía SoftDeleteModel (Bloque 16 ya listo).
- Rechazo de eliminación si existen datos asociados, sugiriendo desactivar.
- Desactivación (PATCH is_active=False) que preserva historial.
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from core.permissions import ReadOnlyOrAdmin

from .models import (
    CategoriaGenero,
    Deporte,
    EstadisticaPerfil,
    Posicion,
    RangoEdad,
    TipoEntrenamiento,
    TipoSesionEntrenamiento,
)
from .serializers import (
    CategoriaGeneroSerializer,
    DeporteSerializer,
    EstadisticaPerfilSerializer,
    PosicionSerializer,
    RangoEdadSerializer,
    TipoEntrenamientoSerializer,
    TipoSesionEntrenamientoSerializer,
)


class CatalogoViewSetBase(viewsets.ModelViewSet):
    """
    Base para catálogos. El método destroy intenta borrar lógicamente, pero
    si el elemento tiene datos asociados reales se rechaza y se sugiere
    desactivar.
    """
    permission_classes = [ReadOnlyOrAdmin]

    # Lista de callables (instancia -> bool) que indican si tiene datos asociados.
    usage_checks: list = []

    def _tiene_datos_asociados(self, instance) -> bool:
        return any(check(instance) for check in self.usage_checks)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if self._tiene_datos_asociados(instance):
            return Response(
                {
                    "detail": "No se puede eliminar porque tiene datos asociados.",
                    "sugerencia": "Desactivar el elemento en lugar de eliminarlo.",
                },
                status=status.HTTP_409_CONFLICT,
            )
        instance.delete(user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def desactivar(self, request, pk=None):
        obj = self.get_object()
        obj.is_active = False
        obj.save(update_fields=["is_active", "updated_at"])
        return Response(self.get_serializer(obj).data)

    @action(detail=True, methods=["post"])
    def activar(self, request, pk=None):
        obj = self.get_object()
        obj.is_active = True
        obj.save(update_fields=["is_active", "updated_at"])
        return Response(self.get_serializer(obj).data)


class DeporteViewSet(CatalogoViewSetBase):
    queryset = Deporte.objects.all().order_by("nombre")
    serializer_class = DeporteSerializer

    @property
    def usage_checks(self):
        from equipos.models import Equipo, Entrenador, Jugador
        from torneos.models import Torneo

        return [
            lambda o: Equipo.objects.filter(deporte=o).exists(),
            lambda o: Entrenador.objects.filter(deportes=o).exists(),
            lambda o: Jugador.objects.filter(deporte=o).exists(),
            lambda o: Torneo.objects.filter(deporte=o).exists(),
        ]


class PosicionViewSet(CatalogoViewSetBase):
    queryset = Posicion.objects.select_related("deporte").order_by("deporte__nombre", "nombre")
    serializer_class = PosicionSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        deporte_id = self.request.query_params.get("deporte")
        if deporte_id:
            qs = qs.filter(deporte_id=deporte_id)
        return qs

    @property
    def usage_checks(self):
        from equipos.models import Jugador
        return [lambda o: Jugador.objects.filter(posicion=o).exists()]


class EstadisticaPerfilViewSet(CatalogoViewSetBase):
    queryset = EstadisticaPerfil.objects.select_related("deporte").order_by("deporte__nombre", "nombre")
    serializer_class = EstadisticaPerfilSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        deporte_id = self.request.query_params.get("deporte")
        if deporte_id:
            qs = qs.filter(deporte_id=deporte_id)
        return qs

    # En este MVP no hay actas aún, así que no hay `usage_checks` reales.
    usage_checks = []


class CategoriaGeneroViewSet(CatalogoViewSetBase):
    queryset = CategoriaGenero.objects.all().order_by("nombre")
    serializer_class = CategoriaGeneroSerializer

    @property
    def usage_checks(self):
        from torneos.models import Torneo
        return [lambda o: Torneo.objects.filter(categoria_genero=o).exists()]


class RangoEdadViewSet(CatalogoViewSetBase):
    queryset = RangoEdad.objects.all().order_by("nombre")
    serializer_class = RangoEdadSerializer

    @property
    def usage_checks(self):
        from torneos.models import Torneo
        return [lambda o: Torneo.objects.filter(rango_edad=o).exists()]


class TipoSesionEntrenamientoViewSet(CatalogoViewSetBase):
    queryset = TipoSesionEntrenamiento.objects.all().order_by("nombre")
    serializer_class = TipoSesionEntrenamientoSerializer
    usage_checks = []  # aún no hay entrenamientos en este MVP


class TipoEntrenamientoViewSet(CatalogoViewSetBase):
    queryset = TipoEntrenamiento.objects.all().order_by("nombre")
    serializer_class = TipoEntrenamientoSerializer

    @property
    def usage_checks(self):
        from equipos.models import Entrenador
        return [lambda o: Entrenador.objects.filter(tipos_entrenamiento=o).exists()]
