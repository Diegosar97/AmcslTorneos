import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, ExternalLink, Save, UserRound } from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Loading,
  PageHeader,
  SectionCard,
  Select,
  Textarea,
  cn,
} from "../components/ui.jsx";
import { api } from "../api/client";
import { parseApiErrors } from "../utils/validation.js";

const DISPONIBILIDAD = [
  { value: "", label: "Sin definir" },
  { value: "TIEMPO_COMPLETO", label: "Tiempo completo" },
  { value: "MEDIO_TIEMPO", label: "Medio tiempo" },
  { value: "FINES_SEMANA", label: "Fines de semana" },
  { value: "FLEXIBLE", label: "Flexible" },
];

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function toForm(perfil) {
  return {
    deportes: (perfil.deportes || []).map((item) => item.id),
    tipos_entrenamiento: (perfil.tipos_entrenamiento || []).map(
      (item) => item.id
    ),
    categorias_edad: (perfil.categorias_edad || []).map((item) => item.id),
    acerca_de: perfil.acerca_de || "",
    experiencia_anios: perfil.experiencia_anios ?? "",
    logros: perfil.logros || "",
    disponibilidad: perfil.disponibilidad || "",
    ciudad: perfil.ciudad || "",
    telefono: perfil.telefono || "",
    idiomas: perfil.idiomas || "",
    filosofia: perfil.filosofia || "",
  };
}

export default function PerfilEntrenadorPage() {
  const [perfil, setPerfil] = useState(null);
  const [form, setForm] = useState(null);
  const [foto, setFoto] = useState(null);
  const [deportes, setDeportes] = useState([]);
  const [tipos, setTipos] = useState([]);
  const [rangos, setRangos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const preview = useMemo(
    () => (foto ? URL.createObjectURL(foto) : null),
    [foto]
  );

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function load() {
    setLoading(true);
    try {
      const [perfilResponse, deportesResponse, tiposResponse, rangosResponse] =
        await Promise.all([
          api.get("/equipos/entrenadores/me/"),
          api.get("/catalogos/deportes/"),
          api.get("/catalogos/tipos-entrenamiento/"),
          api.get("/catalogos/rangos-edad/"),
        ]);
      const data = perfilResponse.data;
      setPerfil(data);
      setForm(toForm(data));
      setDeportes(unwrap(deportesResponse.data));
      setTipos(unwrap(tiposResponse.data));
      setRangos(unwrap(rangosResponse.data));
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "No se pudo cargar tu perfil de entrenador."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function setValue(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setError("");
  }

  function toggleLista(field, id, max = null) {
    setForm((current) => {
      const list = current[field];
      if (list.includes(id)) {
        return { ...current, [field]: list.filter((item) => item !== id) };
      }
      if (max && list.length >= max) return current;
      return { ...current, [field]: [...list, id] };
    });
    setErrors((current) => ({ ...current, [field]: "" }));
    setError("");
  }

  async function guardar(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const data = new FormData();
    form.deportes.forEach((id) => data.append("deportes", id));
    form.tipos_entrenamiento.forEach((id) =>
      data.append("tipos_entrenamiento", id)
    );
    form.categorias_edad.forEach((id) => data.append("categorias_edad", id));
    data.append("categorias_edad_present", "1");
    data.append("acerca_de", form.acerca_de);
    data.append("experiencia_anios", form.experiencia_anios);
    data.append("logros", form.logros);
    data.append("disponibilidad", form.disponibilidad);
    data.append("ciudad", form.ciudad);
    data.append("telefono", form.telefono);
    data.append("idiomas", form.idiomas);
    data.append("filosofia", form.filosofia);
    if (foto) data.append("foto", foto);

    try {
      const response = await api.patch("/equipos/entrenadores/me/", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPerfil(response.data);
      setForm(toForm(response.data));
      setFoto(null);
      toast.success("Perfil actualizado.");
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "deportes",
        "tipos_entrenamiento",
        "categorias_edad",
        "acerca_de",
        "experiencia_anios",
        "logros",
        "disponibilidad",
        "ciudad",
        "telefono",
        "idiomas",
        "filosofia",
        "foto",
      ]);
      setErrors(fieldErrors);
      const message = general || "No se pudo guardar el perfil.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading label="Cargando perfil…" />;

  if (!perfil || !form) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Alert tone="danger">
          {error || "No se encontró tu perfil de entrenador."}
        </Alert>
      </div>
    );
  }

  const porcentaje = perfil.porcentaje_perfil || 0;

  return (
    <div className="mx-auto max-w-5xl animate-fade-up">
      <PageHeader
        icon={UserRound}
        title="Mi perfil de entrenador"
        subtitle="Completa tus datos para que los dueños puedan encontrarte."
        actions={
          <Link
            to={`/entrenadores/${perfil.id}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-orange-300 hover:text-orange-600"
          >
            Ver perfil público <ExternalLink className="h-4 w-4" />
          </Link>
        }
      />

      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-800">
              Perfil {perfil.perfil_completo ? "completo" : "en progreso"}
            </p>
            <p className="text-xs text-slate-500">
              Un perfil completo aparece mejor en las búsquedas de los dueños.
            </p>
          </div>
          <Badge tone={porcentaje === 100 ? "green" : "amber"}>
            {porcentaje}% completado
          </Badge>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-orange-500 transition-all"
            style={{ width: `${porcentaje}%` }}
          />
        </div>
      </Card>

      <form onSubmit={guardar} noValidate className="space-y-5">
        {error ? <Alert tone="danger">{error}</Alert> : null}

        <SectionCard title="Datos principales" icon={UserRound}>
          <div className="grid gap-5 p-5 sm:grid-cols-[160px_1fr]">
            <div>
              <p className="label-base">Foto</p>
              <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50">
                {preview ? (
                  <img
                    src={preview}
                    alt="Vista previa"
                    className="h-full w-full object-cover"
                  />
                ) : perfil.foto ? (
                  <img
                    src={perfil.foto}
                    alt={perfil.nombre}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Camera className="h-8 w-8 text-slate-300" />
                )}
              </div>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-orange-600 hover:underline">
                Cambiar foto
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => setFoto(event.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
              {errors.foto ? (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.foto}
                </p>
              ) : null}
            </div>
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
                <p className="font-bold text-slate-800">{perfil.nombre}</p>
                <p className="text-xs text-slate-500">{perfil.email}</p>
              </div>
              <Field
                label="Deportes"
                hint="Selecciona de 1 a 3."
                required
                error={errors.deportes}
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  {deportes.map((deporte) => {
                    const activo = form.deportes.includes(deporte.id);
                    return (
                      <label
                        key={deporte.id}
                        className={cn(
                          "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition",
                          activo
                            ? "border-orange-300 bg-orange-50/60 font-semibold text-slate-800"
                            : "border-slate-200 text-slate-600 hover:border-orange-200"
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={activo}
                          onChange={() =>
                            toggleLista("deportes", deporte.id, 3)
                          }
                          className="h-4 w-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
                        />
                        {deporte.nombre}
                      </label>
                    );
                  })}
                </div>
              </Field>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Especialidades" icon={UserRound}>
          <div className="space-y-5 p-5">
            <Field
              label="Tipos de entrenamiento"
              hint="Puedes seleccionar varios."
              required
              error={errors.tipos_entrenamiento}
            >
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {tipos.map((tipo) => {
                  const activo = form.tipos_entrenamiento.includes(tipo.id);
                  return (
                    <label
                      key={tipo.id}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition",
                        activo
                          ? "border-orange-300 bg-orange-50/60 font-semibold text-slate-800"
                          : "border-slate-200 text-slate-600 hover:border-orange-200"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={activo}
                        onChange={() =>
                          toggleLista("tipos_entrenamiento", tipo.id)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
                      />
                      {tipo.nombre}
                    </label>
                  );
                })}
              </div>
            </Field>

            <Field
              label="Categorías de edad"
              hint="Categorías en las que tienes experiencia."
              error={errors.categorias_edad}
            >
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {rangos.map((rango) => {
                  const activo = form.categorias_edad.includes(rango.id);
                  return (
                    <label
                      key={rango.id}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition",
                        activo
                          ? "border-orange-300 bg-orange-50/60 font-semibold text-slate-800"
                          : "border-slate-200 text-slate-600 hover:border-orange-200"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={activo}
                        onChange={() =>
                          toggleLista("categorias_edad", rango.id)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
                      />
                      {rango.nombre}
                    </label>
                  );
                })}
              </div>
            </Field>
          </div>
        </SectionCard>

        <SectionCard title="Sobre ti" icon={UserRound}>
          <div className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Años de experiencia" error={errors.experiencia_anios}>
                <Input
                  type="number"
                  min={0}
                  value={form.experiencia_anios}
                  onChange={(event) =>
                    setValue("experiencia_anios", event.target.value)
                  }
                  placeholder="Ej. 5"
                />
              </Field>
              <Field label="Disponibilidad" error={errors.disponibilidad}>
                <Select
                  value={form.disponibilidad}
                  onChange={(event) =>
                    setValue("disponibilidad", event.target.value)
                  }
                >
                  {DISPONIBILIDAD.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="Acerca de mí" error={errors.acerca_de}>
              <Textarea
                value={form.acerca_de}
                onChange={(event) => setValue("acerca_de", event.target.value)}
                placeholder="Cuéntanos quién eres, tu experiencia y qué te motiva como entrenador."
              />
            </Field>

            <Field label="Logros" error={errors.logros}>
              <Textarea
                value={form.logros}
                onChange={(event) => setValue("logros", event.target.value)}
                placeholder="Campeonatos, reconocimientos, resultados relevantes…"
              />
            </Field>

            <Field label="Filosofía de entrenamiento" error={errors.filosofia}>
              <Textarea
                value={form.filosofia}
                onChange={(event) => setValue("filosofia", event.target.value)}
                placeholder="Tu estilo, metodología y forma de trabajar con los jugadores."
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Ciudad" error={errors.ciudad}>
                <Input
                  value={form.ciudad}
                  onChange={(event) => setValue("ciudad", event.target.value)}
                  placeholder="Ciudad o zona"
                />
              </Field>
              <Field label="Teléfono / contacto" error={errors.telefono}>
                <Input
                  value={form.telefono}
                  onChange={(event) => setValue("telefono", event.target.value)}
                  placeholder="Número de contacto"
                />
              </Field>
            </div>

            <Field label="Idiomas" error={errors.idiomas}>
              <Input
                value={form.idiomas}
                onChange={(event) => setValue("idiomas", event.target.value)}
                placeholder="Ej. Español, inglés"
              />
            </Field>
          </div>
        </SectionCard>

        <div className="flex justify-end">
          <Button type="submit" icon={Save} disabled={saving}>
            {saving ? "Guardando…" : "Guardar perfil"}
          </Button>
        </div>
      </form>
    </div>
  );
}
