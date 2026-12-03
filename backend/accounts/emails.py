"""Servicio sencillo de envío de correos para activación y reset."""
from django.conf import settings
from django.core.mail import send_mail

from .models import OneTimeToken, TokenPurpose, User


def send_activation_email(user: User) -> OneTimeToken:
    token = OneTimeToken.issue(user, TokenPurpose.ACTIVATION)
    link = f"{settings.FRONTEND_BASE_URL}/activar/{token.token}"
    send_mail(
        subject="Activa tu cuenta en AMCSL Torneos",
        message=(
            f"Hola {user.nombre},\n\n"
            f"Se creó una cuenta para ti en AMCSL. Activa tu cuenta y define tu "
            f"contraseña usando el siguiente enlace:\n\n{link}\n\n"
            f"El enlace expira en {settings.ACTIVATION_TOKEN_HOURS} horas.\n"
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )
    return token


def send_password_reset_email(user: User) -> OneTimeToken:
    token = OneTimeToken.issue(user, TokenPurpose.PASSWORD_RESET)
    link = f"{settings.FRONTEND_BASE_URL}/reset/{token.token}"
    send_mail(
        subject="Restablece tu contraseña en AMCSL Torneos",
        message=(
            f"Hola {user.nombre},\n\n"
            f"Para restablecer tu contraseña usa el siguiente enlace "
            f"(válido por {settings.PASSWORD_RESET_TOKEN_HOURS} horas):\n\n{link}\n"
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )
    return token


def send_login_alert(user: User):
    send_mail(
        subject="Cuenta bloqueada temporalmente",
        message=(
            f"Hola {user.nombre},\n\n"
            f"Tu cuenta quedó bloqueada por {settings.LOGIN_LOCK_MINUTES} minutos "
            f"debido a múltiples intentos fallidos de inicio de sesión.\n"
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=True,
    )
