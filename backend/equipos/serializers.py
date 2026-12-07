from datetime import date

from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from accounts.emails import send_activation_email
from accounts.models import ROLE_ENTRENADOR, ROLE_JUGADOR, User
from catalogos.models import Deporte, Posicion, RangoEdad, TipoEntrenamiento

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


class DeporteMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deporte
        fields = ["id", "nombre"]


class TipoEntrenamientoMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = TipoEntrenamiento
        fields = ["id", "nombre"]


class RangoEdadMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = RangoEdad
        fields = ["id", "nombre"]


class EntrenadorListSerializer(serializers.ModelSerializer):
    nombre = serializers.CharField(source="user.nombre", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    deportes = DeporteMiniSerializer(many=True, read_only=True)
    tipos_entrenamiento = TipoEntrenamientoMiniSerializer(many=True, read_only=True)
    categorias_edad = RangoEdadMiniSerializer(many=True, read_only=True)
    equipos_ids = serializers.PrimaryKeyRelatedField(
        source="equipos", many=True, read_only=True,
    )
    disponibilidad_display = serializers.CharField(
        source="get_disponibilidad_display", read_only=True
    )
    perfil_completo = serializers.ReadOnlyField()
    porcentaje_perfil = serializers.ReadOnlyField()

    class Meta:
        model = Entrenador
        fields = [
            "id", "nombre", "email",
            "deportes", "tipos_entrenamiento", "categorias_edad",
            "foto", "equipos_ids",
            "acerca_de", "experiencia_anios", "logros",
            "disponibilidad", "disponibilidad_display",
            "ciudad", "telefono", "idiomas", "filosofia",
            "perfil_completo", "porcentaje_perfil",
        ]


class EntrenadorCreateSerializer(serializers.Serializer):
    """
    Alta de un Entrenador por un Dueño: crea la cuenta User (inactiva) y el
    perfil Entrenador, dispara el correo de activación.
    """
    nombre = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    deportes = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Deporte.objects.all()
    )
    tipos_entrenamiento = serializers.PrimaryKeyRelatedField(
        many=True, queryset=TipoEntrenamiento.objects.all()
    )
    foto = serializers.ImageField()
    equipo_inicial = serializers.PrimaryKeyRelatedField(
        queryset=Equipo.objects.all(), required=False, allow_null=True,
    )

    def validate(self, attrs):
        if User.objects.filter(email__iexact=attrs["email"]).exists():
            raise serializers.ValidationError({"email": "Ya existe una cuenta con ese correo."})
        deportes = attrs.get("deportes") or []
        if not 1 <= len(deportes) <= 3:
            raise serializers.ValidationError(
                {"deportes": "Selecciona entre 1 y 3 deportes."}
            )
        if not attrs.get("tipos_entrenamiento"):
            raise serializers.ValidationError(
                {"tipos_entrenamiento": "Selecciona al menos un tipo de entrenamiento."}
            )
        equipo = attrs.get("equipo_inicial")
        if equipo and not any(d.id == equipo.deporte_id for d in deportes):
            raise serializers.ValidationError(
                {"equipo_inicial": "El equipo es de un deporte no seleccionado."}
            )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        equipo = validated_data.pop("equipo_inicial", None)
        deportes = validated_data.pop("deportes")
        tipos = validated_data.pop("tipos_entrenamiento")
        user = User.objects.create_user(
            email=validated_data["email"].lower(),
            nombre=validated_data["nombre"],
            is_active=False,
        )
        user.add_role(ROLE_ENTRENADOR)
        entrenador = Entrenador.objects.create(
            user=user,
            foto=validated_data["foto"],
        )
        entrenador.deportes.set(deportes)
        entrenador.tipos_entrenamiento.set(tipos)
        if equipo:
            entrenador.asociar_equipo(equipo)
        send_activation_email(user)
        return entrenador


class EntrenadorPerfilUpdateSerializer(serializers.ModelSerializer):
    deportes = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Deporte.objects.all(), required=False
    )
    tipos_entrenamiento = serializers.PrimaryKeyRelatedField(
        many=True, queryset=TipoEntrenamiento.objects.all(), required=False
    )
    categorias_edad = serializers.PrimaryKeyRelatedField(
        many=True, queryset=RangoEdad.objects.all(), required=False
    )

    class Meta:
        model = Entrenador
        fields = [
            "foto", "deportes", "tipos_entrenamiento", "categorias_edad",
            "acerca_de", "experiencia_anios", "logros",
            "disponibilidad", "ciudad", "telefono", "idiomas", "filosofia",
        ]
        extra_kwargs = {
            "foto": {"required": False},
        }

    def validate(self, attrs):
        deportes = attrs.get("deportes")
        if deportes is not None and not 1 <= len(deportes) <= 3:
            raise serializers.ValidationError(
                {"deportes": "Selecciona entre 1 y 3 deportes."}
            )
        tipos = attrs.get("tipos_entrenamiento")
        if tipos is not None and not tipos:
            raise serializers.ValidationError(
                {"tipos_entrenamiento": "Selecciona al menos un tipo de entrenamiento."}
            )
        return attrs

    def to_internal_value(self, data):
        if hasattr(data, "copy"):
            data = data.copy()
        if data.get("experiencia_anios") == "":
            data["experiencia_anios"] = None
        if data.get("categorias_edad_present"):
            has_values = hasattr(data, "getlist") and bool(data.getlist("categorias_edad"))
            if not has_values:
                if hasattr(data, "setlist"):
                    data.setlist("categorias_edad", [])
                else:
                    data["categorias_edad"] = []
        return super().to_internal_value(data)


class EntrenadorPublicoSerializer(serializers.ModelSerializer):
    nombre = serializers.CharField(source="user.nombre", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    deportes = DeporteMiniSerializer(many=True, read_only=True)
    tipos_entrenamiento = TipoEntrenamientoMiniSerializer(many=True, read_only=True)
    categorias_edad = RangoEdadMiniSerializer(many=True, read_only=True)
    disponibilidad_display = serializers.CharField(
        source="get_disponibilidad_display", read_only=True
    )
    equipos_actuales = serializers.SerializerMethodField()
    perfil_completo = serializers.ReadOnlyField()
    porcentaje_perfil = serializers.ReadOnlyField()

    class Meta:
        model = Entrenador
        fields = [
            "id", "nombre", "email", "foto",
            "deportes", "tipos_entrenamiento", "categorias_edad",
            "acerca_de", "experiencia_anios", "logros",
            "disponibilidad", "disponibilidad_display",
            "ciudad", "telefono", "idiomas", "filosofia",
            "equipos_actuales", "perfil_completo", "porcentaje_perfil",
        ]

    def get_equipos_actuales(self, obj):
        return list(obj.equipos.values_list("nombre", flat=True))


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
                        "tipos_entrenamiento": list(
                            entrenador.tipos_entrenamiento.values_list(
                                "nombre", flat=True
                            )
                        ),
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


class ConvocadoSerializer(serializers.ModelSerializer):
    jugador_nombre = serializers.CharField(source="jugador.user.nombre", read_only=True)
    email = serializers.EmailField(source="jugador.user.email", read_only=True)
    posicion_nombre = serializers.CharField(
        source="jugador.posicion.nombre", read_only=True
    )
    edad = serializers.IntegerField(source="jugador.edad_actual", read_only=True)

    class Meta:
        model = ConvocatoriaJugador
        fields = [
            "id", "jugador", "jugador_nombre", "email", "posicion_nombre",
            "edad", "estado", "motivo", "respondido_en",
        ]
        read_only_fields = fields


class ConvocatoriaSerializer(serializers.ModelSerializer):
    equipo_nombre = serializers.CharField(source="equipo.nombre", read_only=True)
    entrenador_nombre = serializers.CharField(
        source="entrenador.user.nombre", read_only=True
    )
    tipo_display = serializers.CharField(source="get_tipo_display", read_only=True)
    estado_display = serializers.CharField(source="get_estado_display", read_only=True)
    convocados = ConvocadoSerializer(many=True, read_only=True)
    resumen = serializers.SerializerMethodField()
    mi_estado = serializers.SerializerMethodField()
    mi_motivo = serializers.SerializerMethodField()
    mi_respondido_en = serializers.SerializerMethodField()

    class Meta:
        model = Convocatoria
        fields = [
            "id", "equipo", "equipo_nombre", "entrenador", "entrenador_nombre",
            "tipo", "tipo_display", "titulo", "descripcion", "lugar", "rival",
            "fecha_hora", "fecha_limite_respuesta", "estado", "estado_display",
            "convocados", "resumen", "mi_estado", "mi_motivo", "mi_respondido_en",
            "created_at", "updated_at",
        ]
        read_only_fields = fields

    def _mi_convocado(self, obj):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return None
        return obj.convocados.filter(jugador__user=request.user).first()

    def get_mi_estado(self, obj):
        convocado = self._mi_convocado(obj)
        return convocado.estado if convocado else None

    def get_mi_motivo(self, obj):
        convocado = self._mi_convocado(obj)
        return convocado.motivo if convocado else ""

    def get_mi_respondido_en(self, obj):
        convocado = self._mi_convocado(obj)
        return convocado.respondido_en if convocado else None

    def get_resumen(self, obj):
        convocados = obj.convocados.all()
        return {
            "total": convocados.count(),
            "pendientes": convocados.filter(
                estado=ConvocatoriaJugador.Estado.PENDIENTE
            ).count(),
            "confirmados": convocados.filter(
                estado=ConvocatoriaJugador.Estado.CONFIRMADO
            ).count(),
            "rechazados": convocados.filter(
                estado=ConvocatoriaJugador.Estado.RECHAZADO
            ).count(),
        }


class ConvocatoriaWriteSerializer(serializers.Serializer):
    equipo = serializers.PrimaryKeyRelatedField(queryset=Equipo.objects.all())
    tipo = serializers.ChoiceField(choices=Convocatoria.Tipo.choices)
    titulo = serializers.CharField(max_length=150)
    descripcion = serializers.CharField(required=False, allow_blank=True)
    lugar = serializers.CharField(required=False, allow_blank=True, max_length=150)
    rival = serializers.CharField(required=False, allow_blank=True, max_length=150)
    fecha_hora = serializers.DateTimeField()
    fecha_limite_respuesta = serializers.DateTimeField(
        required=False, allow_null=True
    )
    jugadores = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Jugador.objects.all(), required=False
    )

    def _entrenador(self):
        request = self.context.get("request")
        if not request:
            return None
        return getattr(request.user, "perfil_entrenador", None)

    def validate(self, attrs):
        entrenador = self._entrenador()
        if not entrenador:
            raise serializers.ValidationError(
                {"detail": "No tienes perfil de entrenador."}
            )
        equipo = attrs.get("equipo", getattr(self.instance, "equipo", None))
        if not equipo or not entrenador.equipos.filter(pk=equipo.pk).exists():
            raise serializers.ValidationError(
                {"equipo": "Solo puedes convocar para equipos que diriges."}
            )
        jugadores = attrs.get("jugadores")
        if jugadores is not None:
            for jugador in jugadores:
                if not jugador.pertenencias.filter(
                    equipo=equipo, activo=True
                ).exists():
                    raise serializers.ValidationError({
                        "jugadores": (
                            f"{jugador.user.nombre} no pertenece a la plantilla "
                            f"de {equipo.nombre}."
                        )
                    })
        fecha_hora = attrs.get(
            "fecha_hora", getattr(self.instance, "fecha_hora", None)
        )
        fecha_limite = attrs.get(
            "fecha_limite_respuesta",
            getattr(self.instance, "fecha_limite_respuesta", None),
        )
        if fecha_limite and fecha_hora and fecha_limite > fecha_hora:
            raise serializers.ValidationError({
                "fecha_limite_respuesta":
                "La fecha límite no puede ser posterior a la convocatoria."
            })
        return attrs

    def _sync_jugadores(self, convocatoria, jugadores):
        ConvocatoriaJugador.objects.bulk_create([
            ConvocatoriaJugador(convocatoria=convocatoria, jugador=jugador)
            for jugador in jugadores
        ])

    def create(self, validated_data):
        jugadores = validated_data.pop("jugadores", [])
        convocatoria = Convocatoria.objects.create(
            entrenador=self._entrenador(),
            **validated_data,
        )
        self._sync_jugadores(convocatoria, jugadores)
        return convocatoria

    def update(self, instance, validated_data):
        jugadores = validated_data.pop("jugadores", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if jugadores is not None:
            instance.convocados.all().hard_delete()
            self._sync_jugadores(instance, jugadores)
        return instance


class RespuestaConvocatoriaSerializer(serializers.Serializer):
    estado = serializers.ChoiceField(
        choices=[
            ConvocatoriaJugador.Estado.CONFIRMADO,
            ConvocatoriaJugador.Estado.RECHAZADO,
        ]
    )
    motivo = serializers.CharField(required=False, allow_blank=True, max_length=255)


class InvitacionEntrenadorSerializer(serializers.ModelSerializer):
    equipo_nombre = serializers.CharField(source="equipo.nombre", read_only=True)
    equipo_logo = serializers.SerializerMethodField()
    equipo_deporte = serializers.IntegerField(source="equipo.deporte_id", read_only=True)
    equipo_deporte_nombre = serializers.CharField(
        source="equipo.deporte.nombre", read_only=True
    )
    equipo_cantidad_jugadores = serializers.SerializerMethodField()
    dueno_nombre = serializers.CharField(source="equipo.dueno.nombre", read_only=True)
    entrenador_nombre = serializers.CharField(
        source="entrenador.user.nombre", read_only=True
    )
    entrenador_email = serializers.EmailField(
        source="entrenador.user.email", read_only=True
    )
    entrenador_foto = serializers.SerializerMethodField()
    entrenador_deportes = DeporteMiniSerializer(
        source="entrenador.deportes", many=True, read_only=True
    )
    entrenador_tipos_entrenamiento = TipoEntrenamientoMiniSerializer(
        source="entrenador.tipos_entrenamiento", many=True, read_only=True
    )
    invitado_por_nombre = serializers.CharField(
        source="invitado_por.nombre", read_only=True
    )
    estado_display = serializers.CharField(source="get_estado_display", read_only=True)

    class Meta:
        model = InvitacionEntrenador
        fields = [
            "id", "equipo", "equipo_nombre", "equipo_logo",
            "equipo_deporte", "equipo_deporte_nombre", "equipo_cantidad_jugadores",
            "dueno_nombre",
            "entrenador", "entrenador_nombre", "entrenador_email", "entrenador_foto",
            "entrenador_deportes", "entrenador_tipos_entrenamiento",
            "invitado_por", "invitado_por_nombre",
            "estado", "estado_display", "motivo", "respondida_en",
            "created_at", "updated_at",
        ]
        read_only_fields = fields

    def _url(self, field):
        if not field:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(field.url) if request else field.url

    def get_equipo_logo(self, obj):
        return self._url(obj.equipo.logo)

    def get_entrenador_foto(self, obj):
        return self._url(obj.entrenador.foto)

    def get_equipo_cantidad_jugadores(self, obj):
        return obj.equipo.cantidad_jugadores()


class InvitacionEntrenadorCreateSerializer(serializers.Serializer):
    equipo = serializers.PrimaryKeyRelatedField(queryset=Equipo.objects.all())
    entrenador = serializers.PrimaryKeyRelatedField(queryset=Entrenador.objects.all())

    def validate(self, attrs):
        request = self.context.get("request")
        equipo = attrs["equipo"]
        entrenador = attrs["entrenador"]
        if not request or equipo.dueno_id != request.user.id:
            raise serializers.ValidationError(
                {"equipo": "Solo puedes invitar entrenadores a tus equipos."}
            )
        if not entrenador.deportes.filter(pk=equipo.deporte_id).exists():
            raise serializers.ValidationError(
                {"entrenador": "El entrenador no tiene registrado el deporte del equipo."}
            )
        if entrenador.equipos.filter(pk=equipo.pk).exists():
            raise serializers.ValidationError(
                {"entrenador": "El entrenador ya pertenece a este equipo."}
            )
        if InvitacionEntrenador.objects.filter(
            equipo=equipo, entrenador=entrenador, estado="PENDIENTE"
        ).exists():
            raise serializers.ValidationError(
                {"entrenador": "Ya existe una invitación pendiente para este entrenador."}
            )
        return attrs


class RespuestaInvitacionEntrenadorSerializer(serializers.Serializer):
    estado = serializers.ChoiceField(choices=["ACEPTADA", "RECHAZADA"])
    motivo = serializers.CharField(required=False, allow_blank=True, max_length=255)

    def validate(self, attrs):
        if attrs["estado"] == "RECHAZADA" and not attrs.get("motivo", "").strip():
            raise serializers.ValidationError(
                {"motivo": "Debes indicar el motivo del rechazo."}
            )
        return attrs
