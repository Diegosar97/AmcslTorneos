from rest_framework import serializers

from equipos.models import Equipo
from .models import (
    AmbitoEstadistica,
    EstadisticaTorneo,
    EstadoTorneo,
    FormatoTorneo,
    InscripcionTorneo,
    ReglaDesempate,
    TipoReglaDesempate,
    Torneo,
    ACCIONES_PERMITIDAS,
)


class EstadisticaTorneoSerializer(serializers.ModelSerializer):
    class Meta:
        model = EstadisticaTorneo
        fields = ["id", "nombre", "tipo_dato", "ambito"]


class ReglaDesempateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReglaDesempate
        fields = ["id", "tipo", "orden", "estadistica_x", "estadistica_y"]


class TorneoListSerializer(serializers.ModelSerializer):
    deporte_nombre = serializers.CharField(source="deporte.nombre", read_only=True)
    categoria_genero_nombre = serializers.CharField(source="categoria_genero.nombre", read_only=True)
    rango_edad_nombre = serializers.CharField(source="rango_edad.nombre", read_only=True)
    organizador_nombre = serializers.CharField(source="organizador.nombre", read_only=True)
    inscripciones_aceptadas = serializers.SerializerMethodField()
    inscripciones_pendientes = serializers.SerializerMethodField()
    cupos_disponibles = serializers.SerializerMethodField()

    class Meta:
        model = Torneo
        fields = [
            "id", "nombre", "deporte", "deporte_nombre",
            "categoria_genero", "categoria_genero_nombre",
            "rango_edad", "rango_edad_nombre",
            "formato", "estado",
            "fecha_inicio", "fecha_fin",
            "maximo_equipos", "minimo_jugadores_por_equipo", "valor_inscripcion",
            "inscripciones_aceptadas", "inscripciones_pendientes", "cupos_disponibles",
            "organizador", "organizador_nombre",
            "created_at",
        ]

    def get_inscripciones_aceptadas(self, obj):
        return obj.inscripciones.filter(
            estado=InscripcionTorneo.Estado.ACEPTADA
        ).count()

    def get_inscripciones_pendientes(self, obj):
        return obj.inscripciones.filter(
            estado=InscripcionTorneo.Estado.PENDIENTE
        ).count()

    def get_cupos_disponibles(self, obj):
        return max(
            obj.maximo_equipos - self.get_inscripciones_aceptadas(obj),
            0,
        )


class TorneoDetailSerializer(serializers.ModelSerializer):
    deporte_nombre = serializers.CharField(source="deporte.nombre", read_only=True)
    categoria_genero_nombre = serializers.CharField(source="categoria_genero.nombre", read_only=True)
    rango_edad_nombre = serializers.CharField(source="rango_edad.nombre", read_only=True)
    organizador_nombre = serializers.CharField(source="organizador.nombre", read_only=True)
    estadisticas = EstadisticaTorneoSerializer(many=True, read_only=True)
    reglas_desempate = ReglaDesempateSerializer(many=True, read_only=True)
    acciones_disponibles = serializers.SerializerMethodField()
    inscripciones_aceptadas = serializers.SerializerMethodField()
    inscripciones_pendientes = serializers.SerializerMethodField()
    cupos_disponibles = serializers.SerializerMethodField()
    equipos_aceptados = serializers.SerializerMethodField()

    class Meta:
        model = Torneo
        fields = [
            "id", "nombre", "descripcion",
            "deporte", "deporte_nombre",
            "categoria_genero", "categoria_genero_nombre", "restringir_genero",
            "rango_edad", "rango_edad_nombre",
            "formato",
            "fecha_inicio", "fecha_fin",
            "valor_inscripcion", "maximo_equipos",
            "minimo_jugadores_por_equipo", "limite_jugadores_por_equipo",
            "cierre_plantilla_dias",
            "estadistica_mvp", "estadistica_fair_play",
            "estado", "acciones_disponibles",
            "inscripciones_aceptadas", "inscripciones_pendientes", "cupos_disponibles",
            "equipos_aceptados",
            "estadisticas", "reglas_desempate",
            "organizador", "organizador_nombre", "created_at", "updated_at",
        ]
        read_only_fields = ["estado", "organizador", "estadisticas", "reglas_desempate"]

    def get_acciones_disponibles(self, obj):
        return sorted(ACCIONES_PERMITIDAS.get(EstadoTorneo(obj.estado), set()))

    def get_inscripciones_aceptadas(self, obj):
        return obj.inscripciones.filter(
            estado=InscripcionTorneo.Estado.ACEPTADA
        ).count()

    def get_inscripciones_pendientes(self, obj):
        return obj.inscripciones.filter(
            estado=InscripcionTorneo.Estado.PENDIENTE
        ).count()

    def get_cupos_disponibles(self, obj):
        return max(
            obj.maximo_equipos - self.get_inscripciones_aceptadas(obj),
            0,
        )

    def get_equipos_aceptados(self, obj):
        request = self.context.get("request")
        equipos = []
        inscripciones = (
            obj.inscripciones.filter(estado=InscripcionTorneo.Estado.ACEPTADA)
            .select_related("equipo__deporte")
            .order_by("equipo__nombre")
        )
        for inscripcion in inscripciones:
            equipo = inscripcion.equipo
            logo = None
            if equipo.logo:
                logo = (
                    request.build_absolute_uri(equipo.logo.url)
                    if request else equipo.logo.url
                )
            equipos.append({
                "id": equipo.id,
                "nombre": equipo.nombre,
                "logo": logo,
                "deporte_nombre": equipo.deporte.nombre,
                "cantidad_jugadores": equipo.cantidad_jugadores(),
                "fecha_inscripcion": (
                    inscripcion.respondida_en.isoformat()
                    if inscripcion.respondida_en else None
                ),
            })
        return equipos

    def validate(self, attrs):
        fi = attrs.get("fecha_inicio", getattr(self.instance, "fecha_inicio", None))
        ff = attrs.get("fecha_fin", getattr(self.instance, "fecha_fin", None))
        if fi and ff and ff < fi:
            raise serializers.ValidationError(
                {"fecha_fin": "La fecha de finalización no puede ser anterior a la de inicio."}
            )
        max_eq = attrs.get("maximo_equipos", getattr(self.instance, "maximo_equipos", None))
        if max_eq is not None and max_eq < 2:
            raise serializers.ValidationError({"maximo_equipos": "Debe ser al menos 2."})
        minimo = attrs.get(
            "minimo_jugadores_por_equipo",
            getattr(self.instance, "minimo_jugadores_por_equipo", 0),
        )
        limite = attrs.get(
            "limite_jugadores_por_equipo",
            getattr(self.instance, "limite_jugadores_por_equipo", None),
        )
        if limite is not None and minimo > limite:
            raise serializers.ValidationError({
                "minimo_jugadores_por_equipo":
                "El mínimo no puede ser mayor que el límite de jugadores por equipo."
            })
        return attrs


class InscripcionTorneoSerializer(serializers.ModelSerializer):
    torneo_nombre = serializers.CharField(source="torneo.nombre", read_only=True)
    equipo_nombre = serializers.CharField(source="equipo.nombre", read_only=True)
    equipo_logo = serializers.SerializerMethodField()
    equipo_deporte = serializers.IntegerField(source="equipo.deporte_id", read_only=True)
    equipo_deporte_nombre = serializers.CharField(source="equipo.deporte.nombre", read_only=True)
    cantidad_jugadores = serializers.SerializerMethodField()
    dueno = serializers.IntegerField(source="equipo.dueno_id", read_only=True)
    dueno_nombre = serializers.CharField(source="equipo.dueno.nombre", read_only=True)
    origen_display = serializers.CharField(source="get_origen_display", read_only=True)
    estado_display = serializers.CharField(source="get_estado_display", read_only=True)
    creado_por_nombre = serializers.CharField(source="creado_por.nombre", read_only=True)
    respondida_por_nombre = serializers.CharField(
        source="respondida_por.nombre", read_only=True, default=None
    )

    class Meta:
        model = InscripcionTorneo
        fields = [
            "id", "torneo", "torneo_nombre",
            "equipo", "equipo_nombre", "equipo_logo",
            "equipo_deporte", "equipo_deporte_nombre", "cantidad_jugadores",
            "dueno", "dueno_nombre",
            "origen", "origen_display", "estado", "estado_display",
            "creado_por", "creado_por_nombre",
            "respondida_por", "respondida_por_nombre", "respondida_en",
            "motivo", "created_at",
        ]
        read_only_fields = fields

    def get_equipo_logo(self, obj):
        if not obj.equipo.logo:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.equipo.logo.url) if request else obj.equipo.logo.url

    def get_cantidad_jugadores(self, obj):
        return obj.equipo.cantidad_jugadores()


class InscripcionEquipoSerializer(serializers.Serializer):
    torneo = serializers.PrimaryKeyRelatedField(queryset=Torneo.objects.all())
    equipo = serializers.PrimaryKeyRelatedField(queryset=Equipo.objects.all())


class TransicionEstadoSerializer(serializers.Serializer):
    nuevo_estado = serializers.ChoiceField(choices=EstadoTorneo.choices)
