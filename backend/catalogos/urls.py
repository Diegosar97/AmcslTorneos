from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register(r"deportes", views.DeporteViewSet)
router.register(r"posiciones", views.PosicionViewSet)
router.register(r"estadisticas-perfil", views.EstadisticaPerfilViewSet)
router.register(r"categorias-genero", views.CategoriaGeneroViewSet)
router.register(r"rangos-edad", views.RangoEdadViewSet)
router.register(r"tipos-sesion", views.TipoSesionEntrenamientoViewSet)
router.register(r"tipos-entrenamiento", views.TipoEntrenamientoViewSet)

urlpatterns = router.urls
