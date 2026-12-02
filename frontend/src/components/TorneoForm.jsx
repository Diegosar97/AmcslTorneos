import { useEffect, useState } from "react";
import { CalendarDays, Flag, Save, Settings2, Trophy, Users } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  Loading,
  Select,
  Textarea,
} from "./ui.jsx";
import { api } from "../api/client";
import { colombiaLocalToIso, isoToColombiaLocal } from "../utils/datetime";

export const FORMATOS = [
  { value: "ELIMINACION_SIMPLE", label: "Eliminación simple" },
  { value: "ELIMINACION_DOBLE", label: "Eliminación doble" },
  { value: "LIGA", label: "Liga todos contra todos" },
  { value: "GRUPOS_ELIM", label: "Grupos + eliminatoria" },
  { value: "SUIZO", label: "Suizo" },
];

const EMPTY = {
  nombre: "",
  descripcion: "",
  deporte: "",
  categoria_genero: "",
  restringir_genero: false,
  rango_edad: "",
  formato: "LIGA",
  fecha_inicio: "",
  fecha_fin: "",
  valor_inscripcion: "0",
  maximo_equipos: 8,
  limite_jugadores_por_equipo: "",
  cierre_plantilla_dias: 3,
};

function toFormState(initial) {
  if (!initial) return { ...EMPTY };
  return {
    nombre: initial.nombre ?? "",
    descripcion: initial.descripcion ?? "",
    deporte: initial.deporte ?? "",
    categoria_genero: initial.categoria_genero ?? "",
    restringir_genero: Boolean(initial.restringir_genero),
    rango_edad: initial.rango_edad ?? "",
    formato: initial.formato ?? "LIGA",
    fecha_inicio: isoToColombiaLocal(initial.fecha_inicio),
    fecha_fin: isoToColombiaLocal(initial.fecha_fin),
    valor_inscripcion: initial.valor_inscripcion ?? "0",
    maximo_equipos: initial.maximo_equipos ?? 8,
    limite_jugadores_por_equipo: initial.limite_jugadores_por_equipo ?? "",
    cierre_plantilla_dias: initial.cierre_plantilla_dias ?? 3,
  };
}

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function TorneoForm({
  initial = null,
  onSubmit,
  onCancel,
  submitLabel = "Crear torneo (Borrador)",
  submitting = false,
  error = "",
}) {
  const [form, setForm] = useState(() => toFormState(initial));
  const [deportes, setDeportes] = useState([]);
  const [generos, setGeneros] = useState([]);
  const [rangos, setRangos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let activo = true;
    Promise.all([
      api.get("/catalogos/deportes/"),
      api.get("/catalogos/categorias-genero/"),
      api.get("/catalogos/rangos-edad/"),
    ])
      .then(([deportesResponse, generosResponse, rangosResponse]) => {
        if (!activo) return;
        setDeportes(unwrap(deportesResponse.data));
        setGeneros(unwrap(generosResponse.data));
        setRangos(unwrap(rangosResponse.data));
      })
      .catch(() => {
        if (activo) setLoadError("No se pudieron cargar los catálogos del torneo.");
      })
      .finally(() => {
        if (activo) setLoading(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  function setValue(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const payload = {
      ...form,
      fecha_inicio: colombiaLocalToIso(form.fecha_inicio),
      fecha_fin: colombiaLocalToIso(form.fecha_fin),
      maximo_equipos: Number(form.maximo_equipos),
      cierre_plantilla_dias: Number(form.cierre_plantilla_dias),
      valor_inscripcion: form.valor_inscripcion === "" ? "0" : form.valor_inscripcion,
    };
    if (form.limite_jugadores_por_equipo === "" || form.limite_jugadores_por_equipo === null) {
      delete payload.limite_jugadores_por_equipo;
    } else {
      payload.limite_jugadores_por_equipo = Number(form.limite_jugadores_por_equipo);
    }
    onSubmit(payload);
  }

  if (loading) return <Loading label="Cargando catálogos…" />;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {loadError ? <Alert tone="danger">{loadError}</Alert> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Card className="overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
          <Trophy className="h-5 w-5 text-orange-500" />
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
              Información general
            </h2>
            <p className="text-xs text-slate-400">Nombre, deporte y categoría del torneo</p>
          </div>
        </div>
        <div className="space-y-4 p-5">
          <Field label="Nombre" required>
            <Input
              value={form.nombre}
              onChange={(event) => setValue("nombre", event.target.value)}
              placeholder="Ej. Copa AMCSL 2026"
              required
            />
          </Field>
          <Field label="Descripción" required>
            <Textarea
              value={form.descripcion}
              onChange={(event) => setValue("descripcion", event.target.value)}
              placeholder="Describe el torneo, su propósito y reglas generales."
              required
            />
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Deporte" required>
              <Select
                value={form.deporte}
                onChange={(event) => setValue("deporte", event.target.value)}
                required
              >
                <option value="">Selecciona un deporte…</option>
                {deportes.map((deporte) => (
                  <option key={deporte.id} value={deporte.id}>
                    {deporte.nombre}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Formato" required>
              <Select
                value={form.formato}
                onChange={(event) => setValue("formato", event.target.value)}
              >
                {FORMATOS.map((formato) => (
                  <option key={formato.value} value={formato.value}>
                    {formato.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Categoría de género" required>
              <Select
                value={form.categoria_genero}
                onChange={(event) => setValue("categoria_genero", event.target.value)}
                required
              >
                <option value="">Selecciona una categoría…</option>
                {generos.map((genero) => (
                  <option key={genero.id} value={genero.id}>
                    {genero.nombre}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Rango de edad" required>
              <Select
                value={form.rango_edad}
                onChange={(event) => setValue("rango_edad", event.target.value)}
                required
              >
                <option value="">Selecciona un rango…</option>
                {rangos.map((rango) => (
                  <option key={rango.id} value={rango.id}>
                    {rango.nombre}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
            <input
              type="checkbox"
              checked={form.restringir_genero}
              onChange={(event) => setValue("restringir_genero", event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-700">
                Restringir estrictamente por género
              </span>
              <span className="block text-xs text-slate-500">
                Si la categoría es masculina o femenina, sólo se admitirán jugadores de ese género.
              </span>
            </span>
          </label>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
          <CalendarDays className="h-5 w-5 text-orange-500" />
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
              Fechas y sede
            </h2>
            <p className="text-xs text-slate-400">Todas las horas se registran en hora Colombia</p>
          </div>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Field label="Fecha y hora de inicio (hora Colombia)" required>
            <Input
              type="datetime-local"
              value={form.fecha_inicio}
              onChange={(event) => setValue("fecha_inicio", event.target.value)}
              required
            />
          </Field>
          <Field label="Fecha y hora de fin (hora Colombia)" required>
            <Input
              type="datetime-local"
              value={form.fecha_fin}
              onChange={(event) => setValue("fecha_fin", event.target.value)}
              required
            />
          </Field>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
          <Settings2 className="h-5 w-5 text-orange-500" />
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
              Inscripción y cupos
            </h2>
            <p className="text-xs text-slate-400">Capacidad y cierre de plantillas</p>
          </div>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Field label="Valor de inscripción" hint="Informativo, en pesos." required>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.valor_inscripcion}
              onChange={(event) => setValue("valor_inscripcion", event.target.value)}
              required
            />
          </Field>
          <Field label="Máximo de equipos" required>
            <Input
              type="number"
              min={2}
              value={form.maximo_equipos}
              onChange={(event) => setValue("maximo_equipos", event.target.value)}
              required
            />
          </Field>
          <Field label="Límite de jugadores por equipo" hint="Opcional.">
            <Input
              type="number"
              min={1}
              value={form.limite_jugadores_por_equipo}
              onChange={(event) => setValue("limite_jugadores_por_equipo", event.target.value)}
              placeholder="Sin límite"
            />
          </Field>
          <Field label="Cierre de plantilla (días antes del inicio)" required>
            <Input
              type="number"
              min={0}
              value={form.cierre_plantilla_dias}
              onChange={(event) => setValue("cierre_plantilla_dias", event.target.value)}
              required
            />
          </Field>
        </div>
        <div className="flex items-start gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-500">
          <Users className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Tras crear el torneo podrás añadir estadísticas, reglas de desempate y publicarlo.
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancelar
          </Button>
        ) : null}
        <Button type="submit" icon={submitting ? Flag : Save} disabled={submitting}>
          {submitting ? "Guardando…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
