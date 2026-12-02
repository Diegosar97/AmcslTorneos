"""Vistas para el módulo de torneos."""
from django.core.exceptions import ValidationError
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from core.permissions import IsOrganizadorActivo

from .models import (
    ACCIONES_PERMITIDAS,
    EstadisticaTorneo,
    EstadoTorneo,
    ReglaDesempate,
    Torneo,
)
from .serializers import (
    EstadisticaTorneoSerializer,
    ReglaDesempateSerializer,
    TorneoDetailSerializer,
    TorneoListSerializer,
    TransicionEstadoSerializer,
)


class TorneoViewSet(viewsets.ModelViewSet):
    """
    CRUD de torneos para el Organizador.
    Incluye endpoints específicos para configurar estadísticas / reglas y
    para disparar transiciones de estado.
    """
    permission_classes = [IsOrganizadorActivo]

    def get_queryset(self):
        return (
            Torneo.objects
            .select_related("deporte", "categoria_genero", "rango_edad", "organizador")
            .prefetch_related("estadisticas", "reglas_desempate")
            .filter(organizador=self.request.user)
            .order_by("-created_at")
        )

    def get_serializer_class(self):
        if self.action == "list":
            return TorneoListSerializer
        return TorneoDetailSerializer

    def perform_create(self, serializer):
        serializer.save(organizador=self.request.user, estado=EstadoTorneo.BORRADOR)

    def update(self, request, *args, **kwargs):
        torneo = self.get_object()
        # Solo se puede editar la configuración en BORRADOR
        if torneo.estado != EstadoTorneo.BORRADOR and not torneo.accion_permitida("editar_configuracion"):
            return Response(
                {"detail": "No se puede editar la configuración en el estado actual."},
                status=status.HTTP_409_CONFLICT,
            )
        return super().update(request, *args, **kwargs)

    # -- Transición de estado --------------------------------------------------
    @action(detail=True, methods=["post"], url_path="transitar")
    def transitar(self, request, pk=None):
        torneo = self.get_object()
        ser = TransicionEstadoSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            torneo.transitar(ser.validated_data["nuevo_estado"], user=request.user)
        except ValidationError as e:
            return Response({"detail": e.message}, status=status.HTTP_409_CONFLICT)
        return Response(TorneoDetailSerializer(torneo).data)

    # -- Estadísticas del torneo ----------------------------------------------
    @action(detail=True, methods=["get", "post"], url_path="estadisticas")
    def estadisticas(self, request, pk=None):
        torneo = self.get_object()
        if request.method.lower() == "get":
            qs = torneo.estadisticas.all()
            return Response(EstadisticaTorneoSerializer(qs, many=True).data)

        if torneo.estado != EstadoTorneo.BORRADOR:
            return Response(
                {"detail": "Las estadísticas sólo se configuran en estado Borrador."},
                status=status.HTTP_409_CONFLICT,
            )
        ser = EstadisticaTorneoSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        ser.save(torneo=torneo)
        return Response(ser.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["patch", "delete"], url_path=r"estadisticas/(?P<est_id>\d+)")
    def estadistica_detalle(self, request, pk=None, est_id=None):
        torneo = self.get_object()
        if torneo.estado != EstadoTorneo.BORRADOR:
            return Response(
                {"detail": "Las estadísticas sólo se modifican en estado Borrador."},
                status=status.HTTP_409_CONFLICT,
            )
        try:
            est = torneo.estadisticas.get(pk=est_id)
        except EstadisticaTorneo.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        if request.method.lower() == "delete":
            est.delete(user=request.user)
            return Response(status=status.HTTP_204_NO_CONTENT)

        ser = EstadisticaTorneoSerializer(est, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)

    # -- Reglas de desempate ---------------------------------------------------
    @action(detail=True, methods=["get", "post"], url_path="reglas-desempate")
    def reglas_desempate(self, request, pk=None):
        torneo = self.get_object()
        if request.method.lower() == "get":
            qs = torneo.reglas_desempate.all()
            return Response(ReglaDesempateSerializer(qs, many=True).data)

        if torneo.estado != EstadoTorneo.BORRADOR:
            return Response(
                {"detail": "Las reglas de desempate sólo se configuran en estado Borrador."},
                status=status.HTTP_409_CONFLICT,
            )
        ser = ReglaDesempateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        regla = ser.save(torneo=torneo)
        try:
            regla.clean()
        except ValidationError as e:
            regla.hard_delete()
            return Response({"detail": "; ".join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(ReglaDesempateSerializer(regla).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="reglas-desempate/reordenar")
    def reordenar_reglas(self, request, pk=None):
        """
        Recibe una lista ordenada de IDs de reglas y reescribe el campo `orden`.
        Body: {"orden": [id1, id2, id3, ...]}
        """
        torneo = self.get_object()
        if torneo.estado != EstadoTorneo.BORRADOR:
            return Response(
                {"detail": "Las reglas de desempate sólo se reordenan en Borrador."},
                status=status.HTTP_409_CONFLICT,
            )
        ids = request.data.get("orden") or []
        reglas = {r.id: r for r in torneo.reglas_desempate.all()}
        if set(ids) != set(reglas.keys()):
            return Response(
                {"detail": "La lista debe contener exactamente los IDs de las reglas existentes."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        # Asigna órdenes temporales para evitar colisión con unique_together
        for r in reglas.values():
            r.orden = r.orden + 10000
            r.save(update_fields=["orden"])
        for i, rid in enumerate(ids, start=1):
            r = reglas[rid]
            r.orden = i
            r.save(update_fields=["orden"])
        return Response(
            ReglaDesempateSerializer(torneo.reglas_desempate.all().order_by("orden"), many=True).data
        )

    @action(detail=True, methods=["delete"], url_path=r"reglas-desempate/(?P<regla_id>\d+)")
    def eliminar_regla(self, request, pk=None, regla_id=None):
        torneo = self.get_object()
        if torneo.estado != EstadoTorneo.BORRADOR:
            return Response(
                {"detail": "No se pueden eliminar reglas fuera del estado Borrador."},
                status=status.HTTP_409_CONFLICT,
            )
        try:
            regla = torneo.reglas_desempate.get(pk=regla_id)
        except ReglaDesempate.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)
        regla.delete(user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class EstadosTorneoView(viewsets.ViewSet):
    """Endpoint informativo: estados, transiciones y acciones permitidas."""
    permission_classes = []

    def list(self, request):
        return Response({
            "estados": [
                {"codigo": e.value, "nombre": e.label} for e in EstadoTorneo
            ],
            "acciones_por_estado": {
                e.value: sorted(ACCIONES_PERMITIDAS[e]) for e in EstadoTorneo
            },
        })
