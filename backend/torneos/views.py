"""Vistas para el módulo de torneos."""
from django.core.exceptions import ValidationError
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import (
    Notificacion,
    ROLE_DUENO,
    ROLE_ORGANIZADOR,
    crear_notificacion,
)
from core.permissions import IsDuenoActivo, IsOrganizadorActivo

from .models import (
    ACCIONES_PERMITIDAS,
    EstadisticaTorneo,
    EstadoTorneo,
    InscripcionTorneo,
    ReglaDesempate,
    Torneo,
)
from .serializers import (
    EstadisticaTorneoSerializer,
    InscripcionEquipoSerializer,
    InscripcionTorneoSerializer,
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

    def get_permissions(self):
        if self.action in ("disponibles", "detalle"):
            return [IsDuenoActivo()]
        return [IsOrganizadorActivo()]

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
        nuevo_estado = ser.validated_data["nuevo_estado"]
        if nuevo_estado == EstadoTorneo.INSCRIPCION_CERRADA:
            pendientes = torneo.inscripciones.filter(
                estado=InscripcionTorneo.Estado.PENDIENTE
            ).count()
            if pendientes:
                return Response(
                    {
                        "detail": (
                            f"Hay {pendientes} inscripción(es) pendiente(s). "
                            "Acéptalas o recházalas antes de cerrar la inscripción."
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )
        try:
            torneo.transitar(nuevo_estado, user=request.user)
        except ValidationError as e:
            return Response({"detail": e.message}, status=status.HTTP_409_CONFLICT)
        return Response(TorneoDetailSerializer(torneo).data)

    # -- Torneos disponibles para que un Dueño solicite inscripción -----------
    @action(detail=False, methods=["get"], url_path="disponibles")
    def disponibles(self, request):
        deporte_id = request.query_params.get("deporte")
        if not deporte_id:
            return Response(
                {"detail": "Parámetro 'deporte' requerido."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        torneos = (
            Torneo.objects
            .select_related("deporte", "categoria_genero", "rango_edad", "organizador")
            .filter(
                estado=EstadoTorneo.INSCRIPCION_ABIERTA,
                deporte_id=deporte_id,
            )
            .order_by("fecha_inicio", "nombre")
        )
        return Response(TorneoListSerializer(torneos, many=True).data)

    @action(detail=True, methods=["get"], url_path="detalle")
    def detalle(self, request, pk=None):
        """Detalle de un torneo visible para un Dueño antes de inscribirse."""
        torneo = get_object_or_404(
            Torneo.objects
            .select_related("deporte", "categoria_genero", "rango_edad", "organizador")
            .prefetch_related("estadisticas", "reglas_desempate"),
            pk=pk,
        )
        tiene_inscripcion_activa = InscripcionTorneo.objects.filter(
            torneo=torneo,
            equipo__dueno=request.user,
            estado__in=[
                InscripcionTorneo.Estado.PENDIENTE,
                InscripcionTorneo.Estado.ACEPTADA,
            ],
        ).exists()
        if (
            torneo.estado != EstadoTorneo.INSCRIPCION_ABIERTA
            and not tiene_inscripcion_activa
        ):
            return Response(
                {"detail": "El torneo no está disponible para inscripción."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(
            TorneoDetailSerializer(torneo, context={"request": request}).data
        )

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


class InscripcionTorneoViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Invitaciones y solicitudes de inscripción de equipos a torneos.

    - Organizador: invita equipos y responde solicitudes.
    - Dueño: responde invitaciones y solicita inscripción.
    """

    serializer_class = InscripcionTorneoSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action == "invitar":
            return [IsOrganizadorActivo()]
        if self.action == "solicitar":
            return [IsDuenoActivo()]
        return [IsAuthenticated()]

    def _rol_activo(self):
        payload = getattr(self.request.auth, "payload", {}) or {}
        return payload.get("rol_activo")

    def get_queryset(self):
        rol = self._rol_activo()
        qs = (
            InscripcionTorneo.objects
            .select_related(
                "torneo", "torneo__organizador",
                "equipo", "equipo__deporte", "equipo__dueno",
                "creado_por", "respondida_por",
            )
            .order_by("-created_at")
        )
        if rol == ROLE_ORGANIZADOR:
            qs = qs.filter(torneo__organizador=self.request.user)
        elif rol == ROLE_DUENO:
            qs = qs.filter(equipo__dueno=self.request.user)
        else:
            return qs.none()

        torneo_id = self.request.query_params.get("torneo")
        equipo_id = self.request.query_params.get("equipo")
        estado = self.request.query_params.get("estado")
        origen = self.request.query_params.get("origen")
        if torneo_id:
            qs = qs.filter(torneo_id=torneo_id)
        if equipo_id:
            qs = qs.filter(equipo_id=equipo_id)
        if estado:
            qs = qs.filter(estado=estado)
        if origen:
            qs = qs.filter(origen=origen)
        return qs

    def _validar_equipo(self, torneo, equipo):
        if equipo.deporte_id != torneo.deporte_id:
            return Response(
                {"detail": "El equipo pertenece a un deporte distinto al del torneo."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        minimo = torneo.minimo_jugadores_por_equipo or 0
        if minimo and equipo.cantidad_jugadores() < minimo:
            return Response(
                {
                    "detail": (
                        f"El equipo tiene {equipo.cantidad_jugadores()} jugadores y "
                        f"el torneo exige un mínimo de {minimo}."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return None

    def _inscripcion_activa(self, torneo, equipo):
        return InscripcionTorneo.objects.filter(
            torneo=torneo,
            equipo=equipo,
            estado__in=[
                InscripcionTorneo.Estado.PENDIENTE,
                InscripcionTorneo.Estado.ACEPTADA,
            ],
        ).exists()

    def _puede_responder(self, inscripcion, rol):
        if inscripcion.origen == InscripcionTorneo.Origen.INVITACION:
            return (
                rol == ROLE_DUENO
                and inscripcion.equipo.dueno_id == self.request.user.id
            )
        return (
            rol == ROLE_ORGANIZADOR
            and inscripcion.torneo.organizador_id == self.request.user.id
        )

    def _responder(self, inscripcion, nuevo_estado, motivo=""):
        inscripcion.estado = nuevo_estado
        inscripcion.respondida_por = self.request.user
        inscripcion.respondida_en = timezone.now()
        if motivo:
            inscripcion.motivo = motivo
        inscripcion.save(
            update_fields=[
                "estado", "respondida_por", "respondida_en", "motivo", "updated_at"
            ]
        )
        return Response(self.get_serializer(inscripcion).data)

    def _notificar_respuesta(self, inscripcion, accion):
        torneo = inscripcion.torneo
        equipo = inscripcion.equipo
        if inscripcion.origen == InscripcionTorneo.Origen.INVITACION:
            verbo = "aceptó" if accion == "aceptada" else "rechazó"
            crear_notificacion(
                user=torneo.organizador,
                tipo=Notificacion.Tipo.RESPUESTA_INVITACION,
                titulo=f"Invitación {accion}",
                mensaje=(
                    f"{equipo.nombre} {verbo} la invitación al torneo "
                    f"{torneo.nombre}."
                ),
                url=f"/torneos/{torneo.id}",
            )
        else:
            crear_notificacion(
                user=equipo.dueno,
                tipo=Notificacion.Tipo.RESPUESTA_SOLICITUD,
                titulo=f"Solicitud {accion}",
                mensaje=(
                    f"Tu solicitud para inscribir a {equipo.nombre} en "
                    f"{torneo.nombre} fue {accion}."
                ),
                url="/inscripciones",
            )

    @action(detail=False, methods=["post"], url_path="invitar")
    @transaction.atomic
    def invitar(self, request):
        ser = InscripcionEquipoSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        torneo = ser.validated_data["torneo"]
        equipo = ser.validated_data["equipo"]

        if torneo.organizador_id != request.user.id:
            return Response(
                {"detail": "No puedes invitar equipos a un torneo que no es tuyo."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if torneo.estado != EstadoTorneo.INSCRIPCION_ABIERTA:
            return Response(
                {"detail": "La inscripción del torneo no está abierta."},
                status=status.HTTP_409_CONFLICT,
            )
        error = self._validar_equipo(torneo, equipo)
        if error:
            return error
        if self._inscripcion_activa(torneo, equipo):
            return Response(
                {"detail": "El equipo ya tiene una inscripción activa en este torneo."},
                status=status.HTTP_409_CONFLICT,
            )

        inscripcion = InscripcionTorneo.objects.create(
            torneo=torneo,
            equipo=equipo,
            origen=InscripcionTorneo.Origen.INVITACION,
            creado_por=request.user,
        )
        crear_notificacion(
            user=equipo.dueno,
            tipo=Notificacion.Tipo.INVITACION_TORNEO,
            titulo="Invitación a torneo",
            mensaje=(
                f"{request.user.nombre} invitó a {equipo.nombre} al torneo "
                f"{torneo.nombre}."
            ),
            url="/inscripciones",
        )
        return Response(
            self.get_serializer(inscripcion).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["post"], url_path="solicitar")
    @transaction.atomic
    def solicitar(self, request):
        ser = InscripcionEquipoSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        torneo = ser.validated_data["torneo"]
        equipo = ser.validated_data["equipo"]

        if equipo.dueno_id != request.user.id:
            return Response(
                {"detail": "No puedes solicitar inscripción con un equipo que no es tuyo."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if torneo.estado != EstadoTorneo.INSCRIPCION_ABIERTA:
            return Response(
                {"detail": "La inscripción del torneo no está abierta."},
                status=status.HTTP_409_CONFLICT,
            )
        error = self._validar_equipo(torneo, equipo)
        if error:
            return error
        if self._inscripcion_activa(torneo, equipo):
            return Response(
                {"detail": "El equipo ya tiene una inscripción activa en este torneo."},
                status=status.HTTP_409_CONFLICT,
            )

        inscripcion = InscripcionTorneo.objects.create(
            torneo=torneo,
            equipo=equipo,
            origen=InscripcionTorneo.Origen.SOLICITUD,
            creado_por=request.user,
        )
        crear_notificacion(
            user=torneo.organizador,
            tipo=Notificacion.Tipo.SOLICITUD_TORNEO,
            titulo="Nueva solicitud de inscripción",
            mensaje=(
                f"{request.user.nombre} solicitó inscribir a {equipo.nombre} "
                f"en {torneo.nombre}."
            ),
            url=f"/torneos/{torneo.id}",
        )
        return Response(
            self.get_serializer(inscripcion).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="aceptar")
    @transaction.atomic
    def aceptar(self, request, pk=None):
        inscripcion = self.get_object()
        if not self._puede_responder(inscripcion, self._rol_activo()):
            return Response(
                {"detail": "No puedes aceptar esta inscripción."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if inscripcion.estado != InscripcionTorneo.Estado.PENDIENTE:
            return Response(
                {"detail": "La inscripción ya fue respondida."},
                status=status.HTTP_409_CONFLICT,
            )
        torneo = inscripcion.torneo
        if torneo.estado != EstadoTorneo.INSCRIPCION_ABIERTA:
            return Response(
                {"detail": "La inscripción del torneo no está abierta."},
                status=status.HTTP_409_CONFLICT,
            )
        aceptadas = torneo.inscripciones.filter(
            estado=InscripcionTorneo.Estado.ACEPTADA
        ).exclude(pk=inscripcion.pk).count()
        if aceptadas >= torneo.maximo_equipos:
            return Response(
                {"detail": "No hay cupos disponibles en este torneo."},
                status=status.HTTP_409_CONFLICT,
            )
        error = self._validar_equipo(torneo, inscripcion.equipo)
        if error:
            return error
        response = self._responder(
            inscripcion, InscripcionTorneo.Estado.ACEPTADA
        )
        self._notificar_respuesta(inscripcion, "aceptada")
        return response

    @action(detail=True, methods=["post"], url_path="rechazar")
    @transaction.atomic
    def rechazar(self, request, pk=None):
        inscripcion = self.get_object()
        if not self._puede_responder(inscripcion, self._rol_activo()):
            return Response(
                {"detail": "No puedes rechazar esta inscripción."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if inscripcion.estado != InscripcionTorneo.Estado.PENDIENTE:
            return Response(
                {"detail": "La inscripción ya fue respondida."},
                status=status.HTTP_409_CONFLICT,
            )
        response = self._responder(
            inscripcion,
            InscripcionTorneo.Estado.RECHAZADA,
            request.data.get("motivo", ""),
        )
        self._notificar_respuesta(inscripcion, "rechazada")
        return response

    @action(detail=True, methods=["post"], url_path="cancelar")
    @transaction.atomic
    def cancelar(self, request, pk=None):
        inscripcion = self.get_object()
        rol = self._rol_activo()
        es_dueno = (
            rol == ROLE_DUENO
            and inscripcion.equipo.dueno_id == request.user.id
        )
        es_organizador = (
            rol == ROLE_ORGANIZADOR
            and inscripcion.torneo.organizador_id == request.user.id
        )
        if not (es_dueno or es_organizador):
            return Response(
                {"detail": "No puedes cancelar esta inscripción."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if inscripcion.estado not in (
            InscripcionTorneo.Estado.PENDIENTE,
            InscripcionTorneo.Estado.ACEPTADA,
        ):
            return Response(
                {"detail": "La inscripción no se puede cancelar en su estado actual."},
                status=status.HTTP_409_CONFLICT,
            )
        response = self._responder(
            inscripcion,
            InscripcionTorneo.Estado.CANCELADA,
            request.data.get("motivo", ""),
        )
        if es_dueno:
            destinatario = inscripcion.torneo.organizador
            mensaje = (
                f"{inscripcion.equipo.nombre} canceló su inscripción en "
                f"{inscripcion.torneo.nombre}."
            )
            url = f"/torneos/{inscripcion.torneo_id}"
        else:
            destinatario = inscripcion.equipo.dueno
            mensaje = (
                f"El organizador canceló la inscripción de "
                f"{inscripcion.equipo.nombre} en {inscripcion.torneo.nombre}."
            )
            url = "/inscripciones"
        crear_notificacion(
            user=destinatario,
            tipo=Notificacion.Tipo.INSCRIPCION_CANCELADA,
            titulo="Inscripción cancelada",
            mensaje=mensaje,
            url=url,
        )
        return response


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
