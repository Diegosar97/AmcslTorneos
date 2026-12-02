from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register(r"torneos", views.TorneoViewSet, basename="torneos")

urlpatterns = router.urls + [
    path(
        "estados/",
        views.EstadosTorneoView.as_view({"get": "list"}),
        name="estados-torneo",
    ),
]
