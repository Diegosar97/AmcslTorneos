"""Vistas del módulo equipos/entrenadores/jugadores."""
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import ROLE_DUENO, ROLE_ENTRENADOR
from core.permissions import IsDuenoActivo, IsDuenoOEntrenador, IsOrganizadorActivo, IsJugadorActivo

from .models import Entrenador, Equipo, InvitacionJugador, Jugador, PertenenciaJugador
from .serializers import (
    EntrenadorCreateSerializer,
    EntrenadorListSerializer,
    EquipoSerializer,
    InvitacionSerializer,
    JugadorCreateSerializer,
    JugadorDashboardSerializer,
    JugadorListSerializer,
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

    def get_queryset(self):
        qs = (
            Entrenador.objects.select_related("user", "deporte")
            .prefetch_related("equipos")
            .filter(equipos__dueno=self.request.user)
            .distinct()
        )
        return qs

    def get_serializer_class(self):
        if self.action == "create":
            return EntrenadorCreateSerializer
        return EntrenadorListSerializer

    def create(self, request, *args, **kwargs):
        ser = EntrenadorCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        entrenador = ser.save()
        return Response(
            EntrenadorListSerializer(entrenador).data,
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
        return Response(EntrenadorListSerializer(entrenador).data)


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
