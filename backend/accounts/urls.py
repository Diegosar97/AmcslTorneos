from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register(r"notificaciones", views.NotificacionViewSet, basename="notificaciones")

urlpatterns = router.urls + [
    path("register/", views.RegisterView.as_view(), name="register"),
    path("login/", views.LoginView.as_view(), name="login"),
    path("select-role/", views.SelectRoleView.as_view(), name="select-role"),
    path("switch-role/", views.SwitchRoleView.as_view(), name="switch-role"),
    path("me/", views.MeView.as_view(), name="me"),
    path("extender-sesion/", views.ExtenderSesionView.as_view(), name="extender-sesion"),
    path("configuracion/", views.ConfiguracionSistemaView.as_view(), name="configuracion"),

    path("activate/", views.ActivateView.as_view(), name="activate"),
    path("activate/resend/", views.ResendActivationView.as_view(), name="activate-resend"),

    path("password/reset/", views.PasswordResetRequestView.as_view(), name="password-reset"),
    path("password/reset/confirm/", views.PasswordResetConfirmView.as_view(), name="password-reset-confirm"),

    path("token/refresh/", views.InactivityTokenRefreshView.as_view(), name="token-refresh"),
]
