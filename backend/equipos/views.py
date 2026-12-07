"""Vistas del módulo equipos/entrenadores/jugadores."""
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from accounts.models import (
    Notificacion,
    ROLE_DUENO,
    ROLE_ENTRENADOR,
    ROLE_JUGADOR,
    crear_notificacion,
)
from core.permissions import (
    IsDuenoActivo,
    IsDuenoOEntrenador,
    IsEntrenadorActivo,
    IsJugadorActivo,
    IsOrganizadorActivo,
)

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
from .serializers import (
    ConvocatoriaSerializer,
    ConvocatoriaWriteSerializer,
    EntrenadorCreateSerializer,
    EntrenadorListSerializer,
    EntrenadorPerfilUpdateSerializer,
    EntrenadorPublicoSerializer,
    EquipoSerializer,
    InvitacionEntrenadorCreateSerializer,
    InvitacionEntrenadorSerializer,
    InvitacionSerializer,
    JugadorCreateSerializer,
    JugadorDashboardSerializer,
    JugadorListSerializer,
    RespuestaConvocatoriaSerializer,
    RespuestaInvitacionEntrenadorSerializer,
)


class EquipoViewSet(viewsets.ModelViewSet):
    """CRUD de equipos. El Dueño edita los suyos; el Entrenador puede leer los que dirige."""
    serializer_class = EquipoSerializer

    def get_permissions(self):
        if self.action == "disponibles":
            return [IsOrganizadorActivo()]
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsDuenoActivo()]
        return [IsDuenoOEntrenador()]

    def get_queryset(self):
        qs = Equipo.objects.select_related("deporte", "dueno").order_by("nombre")
        rol = getattr(self.request.auth, "payload", {}).get("rol_activo")
        if rol == ROLE_ENTRENADOR:
            return qs.filter(entrenadores__user=self.request.user).distinct()
        return qs.filter(dueno=self.request.user)

    def perform_create(self, serializer):
        serializer.save(dueno=self.request.user)

    @action(detail=False, methods=["get"], url_path="disponibles")
    def disponibles(self, request):
        """Equipos de un deporte para que un Organizador los invite a un torneo."""
        deporte_id = request.query_params.get("deporte")
        torneo_id = request.query_params.get("torneo")
        if not deporte_id:
            return Response(
                {"detail": "Parámetro 'deporte' requerido."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        equipos = (
            Equipo.objects
            .select_related("deporte", "dueno")
            .filter(deporte_id=deporte_id)
            .order_by("nombre")
        )
        if torneo_id:
            equipos = equipos.exclude(
                inscripciones_torneo__torneo_id=torneo_id,
                inscripciones_torneo__estado__in=["PENDIENTE", "ACEPTADA"],
            ).distinct()
        return Response(
            EquipoSerializer(equipos, many=True, context={"request": request}).data
        )

    @action(detail=True, methods=["get"])
    def plantilla(self, request, pk=None):
        equipo = self.get_object()
        pertenencias = (
            equipo.pertenencias.filter(activo=True)
            .select_related("jugador__user", "jugador__posicion")
        )
        data = [
            {
                "jugador_id": p.jugador_id,
                "nombre": p.jugador.user.nombre,
                "posicion": p.jugador.posicion.nombre,
                "edad": p.jugador.edad_actual,
                "fecha_ingreso": p.fecha_ingreso,
            }
            for p in pertenencias
        ]
        return Response({"equipo": equipo.nombre, "cantidad": len(data), "plantilla": data})


class EntrenadorViewSet(viewsets.ModelViewSet):
    """
    Listado y alta de entrenadores. Alta sólo por Dueño (Bloque 1).
    El Dueño ve los entrenadores asociados a sus equipos.
    """
    permission_classes = [IsDuenoActivo]

    def get_permissions(self):
        if self.action == "me":
            return [IsEntrenadorActivo()]
        if self.action == "publico":
            return [AllowAny()]
        return [IsDuenoActivo()]

    def get_queryset(self):
        qs = (
            Entrenador.objects.select_related("user")
            .prefetch_related(
                "equipos", "deportes", "tipos_entrenamiento", "categorias_edad"
            )
            .filter(equipos__dueno=self.request.user)
            .distinct()
        )
        return qs

    @action(detail=False, methods=["get"], url_path="disponibles")
    def disponibles(self, request):
        """Busca entrenadores existentes del deporte para invitar a un equipo."""
        deporte_id = request.query_params.get("deporte")
        if not deporte_id:
            return Response(
                {"detail": "Parámetro 'deporte' requerido."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        qs = (
            Entrenador.objects
            .select_related("user")
            .prefetch_related(
                "equipos", "deportes", "tipos_entrenamiento", "categorias_edad"
            )
            .filter(deportes__id=deporte_id)
        )
        texto = (request.query_params.get("q") or "").strip()
        if texto:
            qs = qs.filter(
                Q(user__nombre__icontains=texto)
                | Q(user__email__icontains=texto)
                | Q(acerca_de__icontains=texto)
                | Q(logros__icontains=texto)
                | Q(filosofia__icontains=texto)
                | Q(ciudad__icontains=texto)
                | Q(idiomas__icontains=texto)
            )
        tipo_id = request.query_params.get("tipo")
        if tipo_id:
            qs = qs.filter(tipos_entrenamiento__id=tipo_id)
        equipo_id = request.query_params.get("equipo")
        if equipo_id:
            qs = qs.exclude(equipos__id=equipo_id)
            qs = qs.exclude(
                invitaciones_equipo__equipo_id=equipo_id,
                invitaciones_equipo__estado="PENDIENTE",
            )
        return Response(
            EntrenadorListSerializer(
                qs.distinct(), many=True, context={"request": request}
            ).data
        )

    @action(detail=False, methods=["get", "patch"], url_path="me")
    def me(self, request):
        """Perfil propio del entrenador autenticado."""
        try:
            entrenador = (
                Entrenador.objects
                .select_related("user")
                .prefetch_related(
                    "equipos", "deportes", "tipos_entrenamiento", "categorias_edad"
                )
                .get(user=request.user)
            )
        except Entrenador.DoesNotExist:
            return Response(
                {"detail": "No tienes perfil de entrenador."},
                status=status.HTTP_404_NOT_FOUND,
            )
        if request.method.lower() == "get":
            return Response(
                EntrenadorListSerializer(
                    entrenador, context={"request": request}
                ).data
            )
        ser = EntrenadorPerfilUpdateSerializer(
            entrenador,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(
            EntrenadorListSerializer(
                entrenador, context={"request": request}
            ).data
        )

    @action(detail=True, methods=["get"], url_path="publico")
    def publico(self, request, pk=None):
        entrenador = get_object_or_404(
            Entrenador.objects
            .select_related("user")
            .prefetch_related(
                "deportes", "tipos_entrenamiento", "categorias_edad", "equipos"
            ),
            pk=pk,
        )
        return Response(
            EntrenadorPublicoSerializer(
                entrenador, context={"request": request}
            ).data
        )

    def get_serializer_class(self):
        if self.action == "create":
            return EntrenadorCreateSerializer
        if self.action == "publico":
            return EntrenadorPublicoSerializer
        return EntrenadorListSerializer

    def create(self, request, *args, **kwargs):
        ser = EntrenadorCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        entrenador = ser.save()
        return Response(
            EntrenadorListSerializer(
                entrenador, context={"request": request}
            ).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def asociar_equipo(self, request, pk=None):
        entrenador = self.get_object()
        equipo_id = request.data.get("equipo_id")
        try:
            equipo = Equipo.objects.get(pk=equipo_id, dueno=request.user)
        except Equipo.DoesNotExist:
            return Response({"detail": "Equipo no encontrado."}, status=404)
        try:
            entrenador.asociar_equipo(equipo)
        except Exception as e:
            return Response({"detail": str(e)}, status=400)
        return Response(
            EntrenadorListSerializer(
                entrenador, context={"request": request}
            ).data
        )


class JugadorViewSet(viewsets.ModelViewSet):
    """
    Listado y alta de jugadores. Alta por Dueño o Entrenador (Bloque 1).
    """
    permission_classes = [IsDuenoOEntrenador]

    def get_permissions(self):
        if self.action == "me":
            return [IsJugadorActivo()]
        return [IsDuenoOEntrenador()]

    def get_queryset(self):
        # Dueño ve jugadores de sus equipos; Entrenador ve los de sus equipos.
        user = self.request.user
        return (
            Jugador.objects.select_related("user", "deporte", "posicion")
            .prefetch_related("pertenencias__equipo")
            .filter(pertenencias__equipo__dueno=user)
            .distinct()
            | Jugador.objects.filter(
                pertenencias__equipo__entrenadores__user=user
            ).distinct()
        ).distinct()

    def get_serializer_class(self):
        if self.action == "create":
            return JugadorCreateSerializer
        if self.action == "me":
            return JugadorDashboardSerializer
        return JugadorListSerializer

    @action(detail=False, methods=["get"])
    def me(self, request):
        """Perfil deportivo del jugador autenticado (rol Jugador activo)."""
        try:
            jugador = (
                Jugador.objects
                .select_related("user", "deporte", "posicion")
                .prefetch_related(
                    "pertenencias__equipo__deporte",
                    "pertenencias__equipo__dueno",
                    "pertenencias__equipo__entrenadores__user",
                    "invitaciones__equipo",
                )
                .get(user=request.user)
            )
        except Jugador.DoesNotExist:
            return Response(
                {"detail": "No tienes un perfil de jugador."},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = JugadorDashboardSerializer(
            jugador, context={"request": request}
        )
        return Response(serializer.data)

    def create(self, request, *args, **kwargs):
        ser = JugadorCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        jugador = ser.save()
        return Response(
            JugadorListSerializer(jugador).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def retirar_de_equipo(self, request, pk=None):
        """Marca inactiva la pertenencia al equipo indicado."""
        jugador = self.get_object()
        equipo_id = request.data.get("equipo_id")
        try:
            p = PertenenciaJugador.objects.get(jugador=jugador, equipo_id=equipo_id, activo=True)
        except PertenenciaJugador.DoesNotExist:
            return Response({"detail": "Pertenencia no encontrada."}, status=404)
        p.activo = False
        p.fecha_salida = timezone.now().date()
        p.save(update_fields=["activo", "fecha_salida", "updated_at"])
        return Response({"detail": "Jugador retirado del equipo."})


class BuscarJugadoresLibresView(viewsets.ViewSet):
    """
    Busca jugadores SIN equipo activo en un deporte dado, por nombre o email.
    El Dueño usa esto para luego invitarlos (Bloque 3).
    """
    permission_classes = [IsDuenoActivo]

    def list(self, request):
        deporte_id = request.query_params.get("deporte")
        q = (request.query_params.get("q") or "").strip()
        if not deporte_id:
            return Response({"detail": "Parámetro 'deporte' requerido."}, status=400)

        jugadores = (
            Jugador.objects.select_related("user", "posicion")
            .filter(deporte_id=deporte_id)
        )
        if q:
            jugadores = jugadores.filter(user__nombre__icontains=q) | jugadores.filter(user__email__icontains=q)
        libres = [
            j for j in jugadores.distinct()
            if not j.pertenencias.filter(activo=True).exists()
        ]
        return Response(JugadorListSerializer(libres, many=True).data)


class InvitacionJugadorViewSet(viewsets.ModelViewSet):
    """
    Invitaciones del Dueño a jugadores libres.
    El jugador acepta/rechaza desde su propia vista.
    """
    serializer_class = InvitacionSerializer

    def get_queryset(self):
        user = self.request.user
        return (
            InvitacionJugador.objects
            .select_related("equipo", "jugador__user")
            .filter(equipo__dueno=user) | InvitacionJugador.objects.filter(jugador__user=user)
        ).distinct()

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsDuenoActivo()]
        return [IsAuthenticated()]

    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if ser.validated_data["equipo"].dueno_id != request.user.id:
            return Response({"detail": "No puedes invitar a un equipo que no es tuyo."}, status=403)
        self.perform_create(ser)
        return Response(ser.data, status=status.HTTP_201_CREATED)

    def perform_create(self, serializer):
        serializer.save(invitado_por=self.request.user)

    @action(detail=True, methods=["post"])
    def aceptar(self, request, pk=None):
        invit = self.get_object()
        if invit.jugador.user_id != request.user.id:
            return Response({"detail": "No es tu invitación."}, status=403)
        if invit.estado != "PENDIENTE":
            return Response({"detail": f"La invitación está {invit.estado}."}, status=400)
        # Crear pertenencia activa (valida coherencia de deporte)
        p = PertenenciaJugador(jugador=invit.jugador, equipo=invit.equipo, activo=True)
        try:
            p.clean()
        except Exception as e:
            return Response({"detail": str(e)}, status=400)
        p.save()
        invit.estado = "ACEPTADA"
        invit.respondida_en = timezone.now()
        invit.save(update_fields=["estado", "respondida_en", "updated_at"])
        return Response(InvitacionSerializer(invit).data)

    @action(detail=True, methods=["post"])
    def rechazar(self, request, pk=None):
        invit = self.get_object()
        if invit.jugador.user_id != request.user.id:
            return Response({"detail": "No es tu invitación."}, status=403)
        invit.estado = "RECHAZADA"
        invit.respondida_en = timezone.now()
        invit.save(update_fields=["estado", "respondida_en", "updated_at"])
        return Response(InvitacionSerializer(invit).data)


class ConvocatoriaViewSet(viewsets.ModelViewSet):
    """Convocatorias creadas por Entrenadores y respondidas por Jugadores."""

    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in (
            "create", "update", "partial_update", "destroy",
            "publicar", "cerrar", "cancelar",
        ):
            return [IsEntrenadorActivo()]
        if self.action == "responder":
            return [IsJugadorActivo()]
        return [IsAuthenticated()]

    def _rol_activo(self):
        payload = getattr(self.request.auth, "payload", {}) or {}
        return payload.get("rol_activo")

    def get_queryset(self):
        rol = self._rol_activo()
        qs = (
            Convocatoria.objects
            .select_related("equipo", "entrenador__user")
            .prefetch_related(
                "convocados__jugador__user",
                "convocados__jugador__posicion",
            )
            .order_by("-fecha_hora")
        )
        if rol == ROLE_ENTRENADOR:
            return qs.filter(entrenador__user=self.request.user)
        if rol == ROLE_JUGADOR:
            return qs.filter(
                convocados__jugador__user=self.request.user,
                estado__in=[
                    Convocatoria.Estado.PUBLICADA,
                    Convocatoria.Estado.CERRADA,
                    Convocatoria.Estado.CANCELADA,
                ],
            ).distinct()
        return qs.none()

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return ConvocatoriaWriteSerializer
        return ConvocatoriaSerializer

    def _serialize(self, convocatoria):
        return ConvocatoriaSerializer(
            convocatoria, context={"request": self.request}
        ).data

    def create(self, request, *args, **kwargs):
        ser = ConvocatoriaWriteSerializer(
            data=request.data, context={"request": request}
        )
        ser.is_valid(raise_exception=True)
        convocatoria = ser.save()
        return Response(
            self._serialize(convocatoria), status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        convocatoria = self.get_object()
        if convocatoria.estado != Convocatoria.Estado.BORRADOR:
            return Response(
                {"detail": "Solo se pueden editar convocatorias en borrador."},
                status=status.HTTP_409_CONFLICT,
            )
        ser = ConvocatoriaWriteSerializer(
            data=request.data, partial=True, context={"request": request}
        )
        ser.is_valid(raise_exception=True)
        convocatoria = ser.update(convocatoria, ser.validated_data)
        return Response(self._serialize(convocatoria))

    def destroy(self, request, *args, **kwargs):
        convocatoria = self.get_object()
        if convocatoria.estado != Convocatoria.Estado.BORRADOR:
            return Response(
                {"detail": "Solo se pueden eliminar convocatorias en borrador."},
                status=status.HTTP_409_CONFLICT,
            )
        convocatoria.delete(user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def publicar(self, request, pk=None):
        convocatoria = self.get_object()
        if convocatoria.estado != Convocatoria.Estado.BORRADOR:
            return Response(
                {"detail": "La convocatoria ya fue publicada."},
                status=status.HTTP_409_CONFLICT,
            )
        if not convocatoria.convocados.exists():
            return Response(
                {"detail": "Selecciona al menos un jugador para publicar."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if convocatoria.fecha_hora <= timezone.now():
            return Response(
                {"detail": "La fecha de la convocatoria debe ser futura."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        convocatoria.estado = Convocatoria.Estado.PUBLICADA
        convocatoria.save(update_fields=["estado", "updated_at"])
        for convocado in convocatoria.convocados.select_related("jugador__user"):
            crear_notificacion(
                user=convocado.jugador.user,
                tipo=Notificacion.Tipo.CONVOCATORIA,
                titulo="Nueva convocatoria",
                mensaje=(
                    f"{convocatoria.entrenador.user.nombre} te convocó para "
                    f"{convocatoria.titulo} con {convocatoria.equipo.nombre}."
                ),
                url="/convocatorias",
            )
        return Response(self._serialize(convocatoria))

    @action(detail=True, methods=["post"])
    def cerrar(self, request, pk=None):
        convocatoria = self.get_object()
        if convocatoria.estado != Convocatoria.Estado.PUBLICADA:
            return Response(
                {"detail": "Solo se pueden cerrar convocatorias publicadas."},
                status=status.HTTP_409_CONFLICT,
            )
        convocatoria.estado = Convocatoria.Estado.CERRADA
        convocatoria.save(update_fields=["estado", "updated_at"])
        return Response(self._serialize(convocatoria))

    @action(detail=True, methods=["post"])
    def cancelar(self, request, pk=None):
        convocatoria = self.get_object()
        if convocatoria.estado not in (
            Convocatoria.Estado.BORRADOR,
            Convocatoria.Estado.PUBLICADA,
        ):
            return Response(
                {"detail": "La convocatoria no se puede cancelar en su estado actual."},
                status=status.HTTP_409_CONFLICT,
            )
        estaba_publicada = convocatoria.estado == Convocatoria.Estado.PUBLICADA
        convocatoria.estado = Convocatoria.Estado.CANCELADA
        convocatoria.save(update_fields=["estado", "updated_at"])
        if estaba_publicada:
            for convocado in convocatoria.convocados.select_related("jugador__user"):
                crear_notificacion(
                    user=convocado.jugador.user,
                    tipo=Notificacion.Tipo.CONVOCATORIA_CANCELADA,
                    titulo="Convocatoria cancelada",
                    mensaje=(
                        f"La convocatoria {convocatoria.titulo} de "
                        f"{convocatoria.equipo.nombre} fue cancelada."
                    ),
                    url="/convocatorias",
                )
        return Response(self._serialize(convocatoria))

    @action(detail=True, methods=["post"])
    def responder(self, request, pk=None):
        convocatoria = self.get_object()
        if convocatoria.estado != Convocatoria.Estado.PUBLICADA:
            return Response(
                {"detail": "La convocatoria no está abierta para responder."},
                status=status.HTTP_409_CONFLICT,
            )
        if (
            convocatoria.fecha_limite_respuesta
            and timezone.now() > convocatoria.fecha_limite_respuesta
        ):
            return Response(
                {"detail": "El plazo para responder ya venció."},
                status=status.HTTP_409_CONFLICT,
            )
        convocado = convocatoria.convocados.filter(
            jugador__user=request.user
        ).first()
        if not convocado:
            return Response(
                {"detail": "No estás convocado en esta convocatoria."},
                status=status.HTTP_404_NOT_FOUND,
            )
        ser = RespuestaConvocatoriaSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        convocado.estado = ser.validated_data["estado"]
        convocado.motivo = ser.validated_data.get("motivo", "")
        convocado.respondido_en = timezone.now()
        convocado.save(
            update_fields=["estado", "motivo", "respondido_en", "updated_at"]
        )
        crear_notificacion(
            user=convocatoria.entrenador.user,
            tipo=Notificacion.Tipo.RESPUESTA_CONVOCATORIA,
            titulo="Respuesta a convocatoria",
            mensaje=(
                f"{convocado.jugador.user.nombre} "
                f"{'confirmó su asistencia' if convocado.estado == ConvocatoriaJugador.Estado.CONFIRMADO else 'rechazó la convocatoria'} "
                f"a {convocatoria.titulo}."
            ),
            url="/convocatorias",
        )
        return Response(self._serialize(convocatoria))


class InvitacionEntrenadorViewSet(viewsets.ReadOnlyModelViewSet):
    """Invitaciones de Dueños a Entrenadores existentes para unirse a un equipo."""

    serializer_class = InvitacionEntrenadorSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in ("invitar", "cancelar"):
            return [IsDuenoActivo()]
        if self.action in ("aceptar", "rechazar"):
            return [IsEntrenadorActivo()]
        return [IsAuthenticated()]

    def _rol_activo(self):
        payload = getattr(self.request.auth, "payload", {}) or {}
        return payload.get("rol_activo")

    def get_queryset(self):
        rol = self._rol_activo()
        qs = (
            InvitacionEntrenador.objects
            .select_related(
                "equipo__deporte", "equipo__dueno",
                "entrenador__user",
                "invitado_por",
            )
            .prefetch_related(
                "entrenador__deportes",
                "entrenador__tipos_entrenamiento",
            )
            .order_by("-created_at")
        )
        if rol == ROLE_ENTRENADOR:
            qs = qs.filter(entrenador__user=self.request.user)
        elif rol == ROLE_DUENO:
            qs = qs.filter(equipo__dueno=self.request.user)
        else:
            return qs.none()
        equipo_id = self.request.query_params.get("equipo")
        estado = self.request.query_params.get("estado")
        if equipo_id:
            qs = qs.filter(equipo_id=equipo_id)
        if estado:
            qs = qs.filter(estado=estado)
        return qs

    def _serialize(self, invitacion):
        return InvitacionEntrenadorSerializer(
            invitacion, context={"request": self.request}
        ).data

    @action(detail=False, methods=["post"], url_path="invitar")
    @transaction.atomic
    def invitar(self, request):
        ser = InvitacionEntrenadorCreateSerializer(
            data=request.data, context={"request": request}
        )
        ser.is_valid(raise_exception=True)
        equipo = ser.validated_data["equipo"]
        entrenador = ser.validated_data["entrenador"]
        invitacion = InvitacionEntrenador.objects.create(
            equipo=equipo,
            entrenador=entrenador,
            invitado_por=request.user,
        )
        crear_notificacion(
            user=entrenador.user,
            tipo=Notificacion.Tipo.INVITACION_ENTRENADOR,
            titulo="Invitación a equipo",
            mensaje=(
                f"{request.user.nombre} te invitó a unirte a {equipo.nombre} "
                f"({equipo.deporte.nombre})."
            ),
            url="/invitaciones-entrenador",
        )
        return Response(
            self._serialize(invitacion), status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=["post"], url_path="aceptar")
    @transaction.atomic
    def aceptar(self, request, pk=None):
        invitacion = self.get_object()
        if invitacion.estado != "PENDIENTE":
            return Response(
                {"detail": "La invitación ya fue respondida."},
                status=status.HTTP_409_CONFLICT,
            )
        if invitacion.entrenador.user_id != request.user.id:
            return Response(
                {"detail": "No puedes aceptar esta invitación."},
                status=status.HTTP_403_FORBIDDEN,
            )
        try:
            invitacion.entrenador.asociar_equipo(invitacion.equipo)
        except ValidationError as exc:
            return Response(
                {"detail": "; ".join(exc.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        invitacion.estado = "ACEPTADA"
        invitacion.respondida_en = timezone.now()
        invitacion.save(
            update_fields=["estado", "respondida_en", "updated_at"]
        )
        crear_notificacion(
            user=invitacion.equipo.dueno,
            tipo=Notificacion.Tipo.RESPUESTA_INVITACION_ENTRENADOR,
            titulo="Invitación aceptada",
            mensaje=(
                f"{invitacion.entrenador.user.nombre} aceptó unirse a "
                f"{invitacion.equipo.nombre}."
            ),
            url=f"/equipos/{invitacion.equipo_id}",
        )
        return Response(self._serialize(invitacion))

    @action(detail=True, methods=["post"], url_path="rechazar")
    @transaction.atomic
    def rechazar(self, request, pk=None):
        invitacion = self.get_object()
        if invitacion.estado != "PENDIENTE":
            return Response(
                {"detail": "La invitación ya fue respondida."},
                status=status.HTTP_409_CONFLICT,
            )
        if invitacion.entrenador.user_id != request.user.id:
            return Response(
                {"detail": "No puedes rechazar esta invitación."},
                status=status.HTTP_403_FORBIDDEN,
            )
        ser = RespuestaInvitacionEntrenadorSerializer(
            data={
                "estado": "RECHAZADA",
                "motivo": request.data.get("motivo", ""),
            }
        )
        ser.is_valid(raise_exception=True)
        motivo = ser.validated_data.get("motivo", "")
        invitacion.estado = "RECHAZADA"
        invitacion.motivo = motivo
        invitacion.respondida_en = timezone.now()
        invitacion.save(
            update_fields=["estado", "motivo", "respondida_en", "updated_at"]
        )
        crear_notificacion(
            user=invitacion.equipo.dueno,
            tipo=Notificacion.Tipo.RESPUESTA_INVITACION_ENTRENADOR,
            titulo="Invitación rechazada",
            mensaje=(
                f"{invitacion.entrenador.user.nombre} rechazó unirse a "
                f"{invitacion.equipo.nombre}. Motivo: {motivo}"
            ),
            url=f"/equipos/{invitacion.equipo_id}",
        )
        return Response(self._serialize(invitacion))

    @action(detail=True, methods=["post"], url_path="cancelar")
    @transaction.atomic
    def cancelar(self, request, pk=None):
        invitacion = self.get_object()
        if invitacion.estado != "PENDIENTE":
            return Response(
                {"detail": "La invitación no se puede cancelar en su estado actual."},
                status=status.HTTP_409_CONFLICT,
            )
        if invitacion.equipo.dueno_id != request.user.id:
            return Response(
                {"detail": "No puedes cancelar esta invitación."},
                status=status.HTTP_403_FORBIDDEN,
            )
        invitacion.estado = "CANCELADA"
        invitacion.respondida_en = timezone.now()
        invitacion.save(
            update_fields=["estado", "respondida_en", "updated_at"]
        )
        crear_notificacion(
            user=invitacion.entrenador.user,
            tipo=Notificacion.Tipo.INVITACION_ENTRENADOR_CANCELADA,
            titulo="Invitación cancelada",
            mensaje=(
                f"{request.user.nombre} canceló la invitación a "
                f"{invitacion.equipo.nombre}."
            ),
            url="/invitaciones-entrenador",
        )
        return Response(self._serialize(invitacion))
