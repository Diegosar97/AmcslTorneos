from datetime import date

from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from accounts.emails import send_activation_email
from accounts.models import ROLE_ENTRENADOR, ROLE_JUGADOR, User
from catalogos.models import Deporte, Posicion

from .models import Entrenador, Equipo, InvitacionJugador, Jugador, PertenenciaJugador


class EquipoSerializer(serializers.ModelSerializer):
    deporte_nombre = serializers.CharField(source="deporte.nombre", read_only=True)
    cantidad_jugadores = serializers.IntegerField(read_only=True)
    dueno_nombre = serializers.CharField(source="dueno.nombre", read_only=True)

    class Meta:
        model = Equipo
        fields = [
            "id", "nombre", "deporte", "deporte_nombre", "logo",
            "anio_inauguracion", "dueno", "dueno_nombre", "cantidad_jugadores",
            "created_at",
        ]
        read_only_fields = ["dueno", "cantidad_jugadores"]


class EntrenadorListSerializer(serializers.ModelSerializer):
    nombre = serializers.CharField(source="user.nombre", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    deporte_nombre = serializers.CharField(source="deporte.nombre", read_only=True)
    equipos_ids = serializers.PrimaryKeyRelatedField(
        source="equipos", many=True, read_only=True,
    )

    class Meta:
        model = Entrenador
        fields = [
            "id", "nombre", "email", "deporte", "deporte_nombre",
            "tipo_entrenamiento", "foto", "equipos_ids",
        ]


class EntrenadorCreateSerializer(serializers.Serializer):
    """
    Alta de un Entrenador por un Dueño: crea la cuenta User (inactiva) y el
    perfil Entrenador, dispara el correo de activación.
    """
    nombre = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    deporte = serializers.PrimaryKeyRelatedField(queryset=Deporte.objects.all())
    tipo_entrenamiento = serializers.ChoiceField(choices=["FISICO", "TECNICO", "AMBOS"])
    foto = serializers.ImageField()
    equipo_inicial = serializers.PrimaryKeyRelatedField(
        queryset=Equipo.objects.all(), required=False, allow_null=True,
    )

    def validate(self, attrs):
        if User.objects.filter(email__iexact=attrs["email"]).exists():
            raise serializers.ValidationError({"email": "Ya existe una cuenta con ese correo."})
        equipo = attrs.get("equipo_inicial")
        if equipo and equipo.deporte_id != attrs["deporte"].id:
            raise serializers.ValidationError(
                {"equipo_inicial": "El equipo es de otro deporte."}
            )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        equipo = validated_data.pop("equipo_inicial", None)
        user = User.objects.create_user(
            email=validated_data["email"].lower(),
            nombre=validated_data["nombre"],
            is_active=False,
        )
        user.add_role(ROLE_ENTRENADOR)
        entrenador = Entrenador.objects.create(
            user=user,
            deporte=validated_data["deporte"],
            tipo_entrenamiento=validated_data["tipo_entrenamiento"],
            foto=validated_data["foto"],
        )
        if equipo:
            entrenador.asociar_equipo(equipo)
        send_activation_email(user)
        return entrenador


class JugadorListSerializer(serializers.ModelSerializer):
    nombre = serializers.CharField(source="user.nombre", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    deporte_nombre = serializers.CharField(source="deporte.nombre", read_only=True)
    posicion_nombre = serializers.CharField(source="posicion.nombre", read_only=True)
    edad = serializers.SerializerMethodField()
    equipos_activos = serializers.SerializerMethodField()

    class Meta:
        model = Jugador
        fields = [
            "id", "nombre", "email", "deporte", "deporte_nombre",
            "fecha_nacimiento", "edad", "posicion", "posicion_nombre",
            "genero", "equipos_activos",
        ]

    def get_edad(self, obj):
        return obj.edad_actual

    def get_equipos_activos(self, obj):
        return [
            {"id": p.equipo_id, "nombre": p.equipo.nombre}
            for p in obj.pertenencias.filter(activo=True).select_related("equipo")
        ]


class JugadorDashboardSerializer(serializers.ModelSerializer):
    """Perfil deportivo del jugador autenticado para su panel de inicio."""

    nombre = serializers.CharField(source="user.nombre", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    deporte_nombre = serializers.CharField(source="deporte.nombre", read_only=True)
    posicion_nombre = serializers.CharField(source="posicion.nombre", read_only=True)
    genero_display = serializers.CharField(source="get_genero_display", read_only=True)
    edad = serializers.SerializerMethodField()
    equipos_activos = serializers.SerializerMethodField()
    equipos_historicos = serializers.SerializerMethodField()
    invitaciones_pendientes = serializers.SerializerMethodField()
    invitaciones_recientes = serializers.SerializerMethodField()
    resumen = serializers.SerializerMethodField()

    class Meta:
        model = Jugador
        fields = [
            "id", "nombre", "email",
            "deporte", "deporte_nombre",
            "posicion", "posicion_nombre",
            "genero", "genero_display",
            "fecha_nacimiento", "edad",
            "equipos_activos", "equipos_historicos",
            "invitaciones_pendientes", "invitaciones_recientes",
            "resumen",
        ]

    def get_edad(self, obj):
        return obj.edad_actual

    def _logo_url(self, equipo):
        if not equipo.logo:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(equipo.logo.url) if request else equipo.logo.url

    def get_equipos_activos(self, obj):
        equipos = []
        pertenencias = (
            obj.pertenencias.filter(activo=True)
            .select_related("equipo__deporte", "equipo__dueno")
            .prefetch_related("equipo__entrenadores__user")
        )
        for pertenencia in pertenencias:
            equipo = pertenencia.equipo
            equipos.append({
                "id": equipo.id,
                "nombre": equipo.nombre,
                "logo": self._logo_url(equipo),
                "deporte": equipo.deporte_id,
                "deporte_nombre": equipo.deporte.nombre,
                "anio_inauguracion": equipo.anio_inauguracion,
                "cantidad_jugadores": equipo.cantidad_jugadores(),
                "fecha_ingreso": (
                    pertenencia.fecha_ingreso.isoformat()
                    if pertenencia.fecha_ingreso else None
                ),
                "dueno_nombre": equipo.dueno.nombre,
                "entrenadores": [
                    {
                        "id": entrenador.id,
                        "nombre": entrenador.user.nombre,
                        "tipo_entrenamiento": entrenador.get_tipo_entrenamiento_display(),
                    }
                    for entrenador in equipo.entrenadores.all()
                ],
            })
        return equipos

    def get_equipos_historicos(self, obj):
        return obj.pertenencias.filter(activo=False).count()

    def get_invitaciones_pendientes(self, obj):
        return obj.invitaciones.filter(estado="PENDIENTE").count()

    def get_invitaciones_recientes(self, obj):
        invitaciones = (
            obj.invitaciones.select_related("equipo")
            .order_by("-created_at")[:3]
        )
        return [
            {
                "id": invitacion.id,
                "equipo_nombre": invitacion.equipo.nombre,
                "estado": invitacion.estado,
                "created_at": invitacion.created_at.isoformat(),
            }
            for invitacion in invitaciones
        ]

    def get_resumen(self, obj):
        activas = obj.pertenencias.filter(activo=True)
        companeros = set()
        for pertenencia in activas.select_related("equipo"):
            companeros.update(
                pertenencia.equipo.pertenencias.filter(activo=True)
                .exclude(jugador=obj)
                .values_list("jugador_id", flat=True)
            )
        equipos_activos = activas.count()
        invitaciones_pendientes = obj.invitaciones.filter(estado="PENDIENTE").count()
        return {
            "equipos_activos": equipos_activos,
            "equipos_historicos": obj.pertenencias.filter(activo=False).count(),
            "invitaciones_pendientes": invitaciones_pendientes,
            "companeros": len(companeros),
            "estado": "CON_EQUIPO" if equipos_activos else "SIN_EQUIPO",
        }


class JugadorCreateSerializer(serializers.Serializer):
    nombre = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    deporte = serializers.PrimaryKeyRelatedField(queryset=Deporte.objects.all())
    fecha_nacimiento = serializers.DateField()
    posicion = serializers.PrimaryKeyRelatedField(queryset=Posicion.objects.all())
    genero = serializers.ChoiceField(choices=["MASCULINO", "FEMENINO", "OTRO"])
    equipo_inicial = serializers.PrimaryKeyRelatedField(queryset=Equipo.objects.all())

    def validate(self, attrs):
        if User.objects.filter(email__iexact=attrs["email"]).exists():
            raise serializers.ValidationError({"email": "Ya existe una cuenta con ese correo."})
        if attrs["fecha_nacimiento"] >= date.today():
            raise serializers.ValidationError({"fecha_nacimiento": "Debe ser una fecha pasada."})
        if attrs["posicion"].deporte_id != attrs["deporte"].id:
            raise serializers.ValidationError(
                {"posicion": "La posición no pertenece al deporte indicado."}
            )
        if attrs["equipo_inicial"].deporte_id != attrs["deporte"].id:
            raise serializers.ValidationError(
                {"equipo_inicial": "El equipo es de otro deporte."}
            )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = User.objects.create_user(
            email=validated_data["email"].lower(),
            nombre=validated_data["nombre"],
            is_active=False,
        )
        user.add_role(ROLE_JUGADOR)
        jugador = Jugador.objects.create(
            user=user,
            deporte=validated_data["deporte"],
            fecha_nacimiento=validated_data["fecha_nacimiento"],
            posicion=validated_data["posicion"],
            genero=validated_data["genero"],
        )
        PertenenciaJugador.objects.create(
            jugador=jugador, equipo=validated_data["equipo_inicial"], activo=True,
        )
        send_activation_email(user)
        return jugador


class InvitacionSerializer(serializers.ModelSerializer):
    equipo_nombre = serializers.CharField(source="equipo.nombre", read_only=True)
    jugador_nombre = serializers.CharField(source="jugador.user.nombre", read_only=True)

    class Meta:
        model = InvitacionJugador
        fields = [
            "id", "equipo", "equipo_nombre", "jugador", "jugador_nombre",
            "estado", "respondida_en", "created_at",
        ]
        read_only_fields = ["estado", "respondida_en"]

    def validate(self, attrs):
        equipo = attrs.get("equipo", getattr(self.instance, "equipo", None))
        jugador = attrs.get("jugador", getattr(self.instance, "jugador", None))
        if not equipo or not jugador:
            return attrs
        if equipo.deporte_id != jugador.deporte_id:
            raise serializers.ValidationError(
                {"jugador": "El equipo y el jugador pertenecen a deportes distintos."}
            )
        if PertenenciaJugador.objects.filter(
            jugador=jugador, equipo__deporte=equipo.deporte, activo=True,
        ).exists():
            raise serializers.ValidationError(
                {"jugador": "El jugador ya pertenece a un equipo de ese deporte."}
            )
        if InvitacionJugador.objects.filter(
            equipo=equipo, jugador=jugador, estado="PENDIENTE",
        ).exists():
            raise serializers.ValidationError(
                {"jugador": "Ya existe una invitación pendiente para ese jugador en este equipo."}
            )
        return attrs
