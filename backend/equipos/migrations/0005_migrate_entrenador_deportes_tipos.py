from django.db import migrations


def forwards(apps, schema_editor):
    Entrenador = apps.get_model("equipos", "Entrenador")
    TipoEntrenamiento = apps.get_model("catalogos", "TipoEntrenamiento")

    tipos = {}
    for nombre in ["Físico", "Técnico", "Táctico", "Porteros", "Mental", "Readaptación"]:
        tipo, _ = TipoEntrenamiento.objects.get_or_create(nombre=nombre)
        tipos[nombre] = tipo

    mapping = {
        "FISICO": ["Físico"],
        "TECNICO": ["Técnico"],
        "AMBOS": ["Físico", "Técnico"],
    }

    for entrenador in Entrenador.objects.all().iterator():
        if entrenador.deporte_id:
            entrenador.deportes.add(entrenador.deporte_id)
        for nombre in mapping.get(entrenador.tipo_entrenamiento, []):
            entrenador.tipos_entrenamiento.add(tipos[nombre])


def backwards(apps, schema_editor):
    Entrenador = apps.get_model("equipos", "Entrenador")
    for entrenador in Entrenador.objects.all().iterator():
        entrenador.deportes.clear()
        entrenador.tipos_entrenamiento.clear()


class Migration(migrations.Migration):

    dependencies = [
        ("equipos", "0004_entrenador_acerca_de_entrenador_categorias_edad_and_more"),
        ("catalogos", "0002_tipoentrenamiento"),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
    ]
