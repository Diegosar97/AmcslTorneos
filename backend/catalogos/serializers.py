from rest_framework import serializers

from .models import (
    CategoriaGenero,
    Deporte,
    EstadisticaPerfil,
    Posicion,
    RangoEdad,
    TipoEntrenamiento,
    TipoSesionEntrenamiento,
)


class DeporteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deporte
        fields = ["id", "nombre", "descripcion", "is_active"]


class PosicionSerializer(serializers.ModelSerializer):
    deporte_nombre = serializers.CharField(source="deporte.nombre", read_only=True)

    class Meta:
        model = Posicion
        fields = ["id", "deporte", "deporte_nombre", "nombre", "descripcion", "is_active"]


class EstadisticaPerfilSerializer(serializers.ModelSerializer):
    deporte_nombre = serializers.CharField(source="deporte.nombre", read_only=True)

    class Meta:
        model = EstadisticaPerfil
        fields = ["id", "deporte", "deporte_nombre", "nombre", "tipo_dato", "descripcion", "is_active"]


class CategoriaGeneroSerializer(serializers.ModelSerializer):
    class Meta:
        model = CategoriaGenero
        fields = ["id", "codigo", "nombre", "is_active"]


class RangoEdadSerializer(serializers.ModelSerializer):
    class Meta:
        model = RangoEdad
        fields = ["id", "nombre", "edad_min", "edad_max", "is_active"]

    def validate(self, attrs):
        edad_min = attrs.get("edad_min", getattr(self.instance, "edad_min", None))
        edad_max = attrs.get("edad_max", getattr(self.instance, "edad_max", None))
        nombre = attrs.get("nombre", getattr(self.instance, "nombre", ""))
        if edad_min is None and edad_max is None and nombre.lower() != "libre":
            raise serializers.ValidationError("Debe informar al menos edad mínima o máxima.")
        if edad_min is not None and edad_max is not None and edad_min > edad_max:
            raise serializers.ValidationError("La edad mínima no puede ser mayor que la máxima.")
        return attrs


class TipoSesionEntrenamientoSerializer(serializers.ModelSerializer):
    class Meta:
        model = TipoSesionEntrenamiento
        fields = ["id", "nombre", "descripcion", "is_active"]


class TipoEntrenamientoSerializer(serializers.ModelSerializer):
    class Meta:
        model = TipoEntrenamiento
        fields = ["id", "nombre", "descripcion", "is_active"]
