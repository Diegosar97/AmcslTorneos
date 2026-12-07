"""Serializers del bloque de autenticación."""
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from core.models import ConfiguracionSistema

from .models import (
    Notificacion, OneTimeToken, Role, TokenPurpose, User,
    SELF_REGISTRABLE_ROLES, ROLE_CHOICES,
)


class UserPublicSerializer(serializers.ModelSerializer):
    roles = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "nombre", "is_active", "roles"]

    def get_roles(self, obj):
        return obj.role_codes()


class RegisterSerializer(serializers.Serializer):
    """Autoregistro. Solo permite Organizador o Dueño de equipo."""
    nombre = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    rol = serializers.ChoiceField(choices=[(r[0], r[1]) for r in ROLE_CHOICES])

    def validate_rol(self, value):
        if value not in SELF_REGISTRABLE_ROLES:
            raise serializers.ValidationError(
                "Solo puedes autoregistrarte como 'Organizador' o 'Dueño de equipo'."
            )
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Ya existe una cuenta con ese correo.")
        return value.lower()

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        rol = validated_data.pop("rol")
        password = validated_data.pop("password")
        user = User.objects.create_user(
            email=validated_data["email"],
            nombre=validated_data["nombre"],
            password=password,
            is_active=True,  # autoregistro: contraseña definida en el formulario
        )
        user.add_role(rol)
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class RoleSelectSerializer(serializers.Serializer):
    rol = serializers.ChoiceField(choices=[(r[0], r[1]) for r in ROLE_CHOICES])


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate_password(self, value):
        validate_password(value)
        return value


class ActivateAccountSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate_password(self, value):
        validate_password(value)
        return value


class NotificacionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notificacion
        fields = [
            "id", "tipo", "titulo", "mensaje", "url",
            "leida", "leida_en", "created_at",
        ]
        read_only_fields = fields


class ConfiguracionSistemaSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConfiguracionSistema
        fields = [
            "tiempo_inactividad_minutos",
            "segundos_aviso_inactividad",
            "actualizado_en",
        ]
        read_only_fields = ["actualizado_en"]

    def validate_tiempo_inactividad_minutos(self, value):
        if value > 1440:
            raise serializers.ValidationError(
                "El tiempo no puede superar 1440 minutos (24 horas)."
            )
        return value

    def validate_segundos_aviso_inactividad(self, value):
        if value < 1 or value > 50:
            raise serializers.ValidationError(
                "El aviso debe estar entre 1 y 50 segundos."
            )
        return value
