from rest_framework import serializers

from .models import (
    AmbitoEstadistica,
    EstadisticaTorneo,
    EstadoTorneo,
    FormatoTorneo,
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

    class Meta:
        model = Torneo
        fields = [
            "id", "nombre", "deporte", "deporte_nombre",
            "categoria_genero", "categoria_genero_nombre",
            "rango_edad", "rango_edad_nombre",
            "formato", "estado",
            "fecha_inicio", "fecha_fin",
            "maximo_equipos", "valor_inscripcion",
            "organizador", "organizador_nombre",
            "created_at",
        ]


class TorneoDetailSerializer(serializers.ModelSerializer):
    deporte_nombre = serializers.CharField(source="deporte.nombre", read_only=True)
    categoria_genero_nombre = serializers.CharField(source="categoria_genero.nombre", read_only=True)
    rango_edad_nombre = serializers.CharField(source="rango_edad.nombre", read_only=True)
    estadisticas = EstadisticaTorneoSerializer(many=True, read_only=True)
    reglas_desempate = ReglaDesempateSerializer(many=True, read_only=True)
    acciones_disponibles = serializers.SerializerMethodField()

    class Meta:
        model = Torneo
        fields = [
            "id", "nombre", "descripcion",
            "deporte", "deporte_nombre",
            "categoria_genero", "categoria_genero_nombre", "restringir_genero",
            "rango_edad", "rango_edad_nombre",
            "formato",
            "fecha_inicio", "fecha_fin",
            "valor_inscripcion", "maximo_equipos", "limite_jugadores_por_equipo",
            "cierre_plantilla_dias",
            "estadistica_mvp", "estadistica_fair_play",
            "estado", "acciones_disponibles",
            "estadisticas", "reglas_desempate",
            "organizador", "created_at", "updated_at",
        ]
        read_only_fields = ["estado", "organizador", "estadisticas", "reglas_desempate"]

    def get_acciones_disponibles(self, obj):
        return sorted(ACCIONES_PERMITIDAS.get(EstadoTorneo(obj.estado), set()))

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
        return attrs


class TransicionEstadoSerializer(serializers.Serializer):
    nuevo_estado = serializers.ChoiceField(choices=EstadoTorneo.choices)
