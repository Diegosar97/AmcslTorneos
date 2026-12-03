from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register(r"equipos", views.EquipoViewSet, basename="equipos")
router.register(r"entrenadores", views.EntrenadorViewSet, basename="entrenadores")
router.register(r"jugadores", views.JugadorViewSet, basename="jugadores")
router.register(r"invitaciones", views.InvitacionJugadorViewSet, basename="invitaciones")

urlpatterns = router.urls + [
    path(
        "jugadores-libres/",
        views.BuscarJugadoresLibresView.as_view({"get": "list"}),
        name="jugadores-libres",
    ),
]
