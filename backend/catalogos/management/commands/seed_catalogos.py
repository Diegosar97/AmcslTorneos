"""
Carga un conjunto mínimo de catálogos base para poder probar el sistema.
Se puede ejecutar varias veces: todo usa get_or_create.
"""
from django.core.management.base import BaseCommand

from accounts.models import Role, ROLE_CHOICES
from catalogos.models import (
    CategoriaGenero,
    Deporte,
    EstadisticaPerfil,
    Posicion,
    RangoEdad,
    TipoEntrenamiento,
    TipoSesionEntrenamiento,
)


class Command(BaseCommand):
    help = "Carga catálogos paramétricos base (idempotente)."

    def handle(self, *args, **opts):
        # Roles
        for code, _ in ROLE_CHOICES:
            Role.objects.get_or_create(code=code)
        self.stdout.write(self.style.SUCCESS("Roles OK"))

        # Deportes básicos
        deportes = {}
        for nombre in ["Fútbol", "Baloncesto", "Voleibol", "Tenis"]:
            d, _ = Deporte.objects.get_or_create(nombre=nombre)
            deportes[nombre] = d
        self.stdout.write(self.style.SUCCESS(f"Deportes: {list(deportes.keys())}"))

        # Posiciones por deporte
        posiciones = {
            "Fútbol": ["Portero", "Defensa", "Mediocampista", "Delantero"],
            "Baloncesto": ["Base", "Escolta", "Alero", "Ala-Pívot", "Pívot"],
            "Voleibol": ["Colocador", "Opuesto", "Central", "Receptor", "Líbero"],
            "Tenis": ["Individual"],
        }
        for dep, pos_list in posiciones.items():
            for nombre in pos_list:
                Posicion.objects.get_or_create(deporte=deportes[dep], nombre=nombre)
        self.stdout.write(self.style.SUCCESS("Posiciones OK"))

        # Estadísticas de perfil por deporte
        stats = {
            "Fútbol": [("Goles", "entero"), ("Asistencias", "entero"), ("Tarjetas amarillas", "entero")],
            "Baloncesto": [("Puntos", "entero"), ("Rebotes", "entero"), ("Asistencias", "entero")],
            "Voleibol": [("Ataques", "entero"), ("Bloqueos", "entero"), ("Saques directos", "entero")],
            "Tenis": [("Partidos ganados", "entero"), ("Aces", "entero")],
        }
        for dep, items in stats.items():
            for nombre, tipo in items:
                EstadisticaPerfil.objects.get_or_create(
                    deporte=deportes[dep], nombre=nombre, defaults={"tipo_dato": tipo},
                )
        self.stdout.write(self.style.SUCCESS("Estadísticas de perfil OK"))

        # Categorías de género
        for codigo, nombre in [
            ("MASCULINO", "Masculino"), ("FEMENINO", "Femenino"),
            ("MIXTO", "Mixto"), ("INDIVIDUAL", "Individual"),
        ]:
            CategoriaGenero.objects.get_or_create(codigo=codigo, defaults={"nombre": nombre})
        self.stdout.write(self.style.SUCCESS("Categorías de género OK"))

        # Rangos de edad
        rangos = [
            ("Sub-15", None, 15),
            ("Sub-17", None, 17),
            ("Sub-20", None, 20),
            ("Libre", None, None),
            ("Master 35+", 35, None),
        ]
        for nombre, emin, emax in rangos:
            RangoEdad.objects.get_or_create(
                nombre=nombre, defaults={"edad_min": emin, "edad_max": emax},
            )
        self.stdout.write(self.style.SUCCESS("Rangos de edad OK"))

        # Tipos de sesión
        for t in ["Físico", "Técnico", "Táctico", "Partido de práctica"]:
            TipoSesionEntrenamiento.objects.get_or_create(nombre=t)
        self.stdout.write(self.style.SUCCESS("Tipos de sesión OK"))

        # Tipos de entrenamiento (especialidades del entrenador)
        for t in ["Físico", "Técnico", "Táctico", "Porteros", "Mental", "Readaptación"]:
            TipoEntrenamiento.objects.get_or_create(nombre=t)
        self.stdout.write(self.style.SUCCESS("Tipos de entrenamiento OK"))

        self.stdout.write(self.style.SUCCESS("\n✓ Catálogos base cargados."))
