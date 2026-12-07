"""Comando para reparar usuarios con rol Entrenador sin perfil deportivo."""
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import ROLE_ENTRENADOR, User
from catalogos.models import Deporte, TipoEntrenamiento
from equipos.models import Entrenador


class Command(BaseCommand):
    help = (
        "Crea un perfil mínimo para usuarios con rol ENTRENADOR que no tengan "
        "registro en equipos.Entrenador. Por defecto usa el primer deporte y "
        "tipo de entrenamiento activos."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--deporte",
            help="ID o nombre del deporte por defecto para los perfiles creados.",
        )
        parser.add_argument(
            "--tipo",
            help="ID o nombre del tipo de entrenamiento por defecto.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Muestra los usuarios afectados sin crear perfiles.",
        )

    def _resolver_catalogo(self, modelo, valor, etiqueta):
        if valor:
            if str(valor).isdigit():
                obj = modelo.objects.filter(pk=int(valor)).first()
            else:
                obj = modelo.objects.filter(nombre__iexact=valor).first()
            if not obj:
                raise CommandError(f"No se encontró {etiqueta}: {valor}")
            return obj
        obj = modelo.objects.filter(is_active=True).order_by("id").first()
        if not obj:
            raise CommandError(
                f"No hay {etiqueta} activos. Ejecuta 'python manage.py seed_catalogos'."
            )
        return obj

    def _crear_foto_placeholder(self):
        """Genera una imagen mínima si no existe, para cumplir foto obligatoria."""
        relative = "entrenadores/fotos/entrenador_default.png"
        absolute = Path(settings.MEDIA_ROOT) / relative
        if absolute.exists():
            return relative

        try:
            from PIL import Image, ImageDraw
        except ImportError as exc:
            raise CommandError(
                "Pillow no está instalado. Instala las dependencias del backend."
            ) from exc

        absolute.parent.mkdir(parents=True, exist_ok=True)
        image = Image.new("RGB", (400, 400), (15, 23, 42))
        draw = ImageDraw.Draw(image)
        draw.ellipse((90, 90, 310, 310), fill=(249, 115, 22))
        draw.text((165, 185), "AMCSL", fill=(255, 255, 255))
        image.save(absolute)
        return relative

    def handle(self, *args, **options):
        deporte = self._resolver_catalogo(
            Deporte, options.get("deporte"), "el deporte"
        )
        tipo = self._resolver_catalogo(
            TipoEntrenamiento, options.get("tipo"), "el tipo de entrenamiento"
        )
        foto = self._crear_foto_placeholder()

        users = (
            User.objects
            .filter(roles__code=ROLE_ENTRENADOR)
            .distinct()
            .order_by("email")
        )
        todos_los_perfiles = Entrenador.all_objects.filter(user__in=users)
        con_perfil = set(todos_los_perfiles.values_list("user_id", flat=True))
        borrados = list(
            todos_los_perfiles
            .filter(is_deleted=True)
            .select_related("user")
        )
        faltantes = [user for user in users if user.id not in con_perfil]

        if borrados:
            self.stdout.write(self.style.WARNING(
                "Perfiles borrados lógicamente (no se recrean):"
            ))
            for entrenador in borrados:
                self.stdout.write(f"  - {entrenador.user.email}")

        if not faltantes:
            self.stdout.write(self.style.SUCCESS(
                "No hay usuarios con rol ENTRENADOR sin perfil."
            ))
            return

        self.stdout.write(
            f"Usuarios con rol ENTRENADOR sin perfil: {len(faltantes)}"
        )
        for user in faltantes:
            self.stdout.write(f"  - {user.email}")

        if options.get("dry_run"):
            self.stdout.write(self.style.WARNING(
                "Dry-run: no se creó ningún perfil."
            ))
            return

        creados = 0
        with transaction.atomic():
            for user in faltantes:
                entrenador = Entrenador.objects.create(
                    user=user,
                    foto=foto,
                )
                entrenador.deportes.set([deporte])
                entrenador.tipos_entrenamiento.set([tipo])
                creados += 1
                self.stdout.write(self.style.SUCCESS(
                    f"Perfil creado para {user.email} "
                    f"(deporte: {deporte.nombre}, tipo: {tipo.nombre})."
                ))

        self.stdout.write(self.style.SUCCESS(
            f"Perfiles creados: {creados}. "
            "Los entrenadores pueden completar el resto desde 'Mi perfil'."
        ))
