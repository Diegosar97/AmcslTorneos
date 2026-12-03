import { useEffect, useState } from "react";
import { CalendarDays, Flag, Save, Settings2, Trophy, Users } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Field,
  Input,
  Loading,
  Select,
  Textarea,
} from "./ui.jsx";
import { api } from "../api/client";
import { colombiaLocalToIso, isoToColombiaLocal } from "../utils/datetime";
import {
  hasErrors,
  numberInteger,
  numberMin,
  required,
} from "../utils/validation.js";

export const FORMATOS = [
  { value: "ELIMINACION_SIMPLE", label: "Eliminación simple" },
  { value: "ELIMINACION_DOBLE", label: "Eliminación doble" },
  { value: "LIGA", label: "Liga todos contra todos" },
  { value: "GRUPOS_ELIM", label: "Grupos + eliminatoria" },
  { value: "SUIZO", label: "Suizo" },
];

export const CAMPOS_TORNEO = [
  "nombre",
  "descripcion",
  "deporte",
  "categoria_genero",
  "restringir_genero",
  "rango_edad",
  "formato",
  "fecha_inicio",
  "fecha_fin",
  "valor_inscripcion",
  "maximo_equipos",
  "minimo_jugadores_por_equipo",
  "limite_jugadores_por_equipo",
  "cierre_plantilla_dias",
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
  minimo_jugadores_por_equipo: 0,
  limite_jugadores_por_equipo: "",
  cierre_plantilla_dias: 3,
};

const EMPTY_FIELD_ERRORS = {};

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
    minimo_jugadores_por_equipo: initial.minimo_jugadores_por_equipo ?? 0,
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
  fieldErrors = EMPTY_FIELD_ERRORS,
}) {
  const [form, setForm] = useState(() => toFormState(initial));
  const [errors, setErrors] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [clearedFields, setClearedFields] = useState({});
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

  useEffect(() => {
    setServerErrors(fieldErrors || EMPTY_FIELD_ERRORS);
    setClearedFields({});
  }, [fieldErrors]);

  function setValue(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setClearedFields((current) => ({ ...current, [field]: true }));
  }

  function validate() {
    const nextErrors = {
      nombre: required(form.nombre, "El nombre del torneo es obligatorio."),
      descripcion: required(form.descripcion, "La descripción es obligatoria."),
      deporte: required(form.deporte, "Selecciona un deporte."),
      categoria_genero: required(form.categoria_genero, "Selecciona una categoría de género."),
      rango_edad: required(form.rango_edad, "Selecciona un rango de edad."),
      formato: required(form.formato, "Selecciona un formato."),
      fecha_inicio: required(form.fecha_inicio, "La fecha de inicio es obligatoria."),
      fecha_fin: required(form.fecha_fin, "La fecha de fin es obligatoria."),
      valor_inscripcion:
        required(form.valor_inscripcion, "El valor de inscripción es obligatorio.") ||
        numberMin(form.valor_inscripcion, 0, "El valor no puede ser negativo."),
      maximo_equipos:
        required(form.maximo_equipos, "El máximo de equipos es obligatorio.") ||
        numberInteger(form.maximo_equipos, "Ingresa un número entero.") ||
        numberMin(form.maximo_equipos, 2, "Debe ser al menos 2."),
      minimo_jugadores_por_equipo:
        required(
          form.minimo_jugadores_por_equipo,
          "El mínimo de jugadores es obligatorio."
        ) ||
        numberInteger(
          form.minimo_jugadores_por_equipo,
          "Ingresa un número entero."
        ) ||
        numberMin(
          form.minimo_jugadores_por_equipo,
          0,
          "No puede ser negativo."
        ),
      limite_jugadores_por_equipo:
        numberInteger(
          form.limite_jugadores_por_equipo,
          "Ingresa un número entero."
        ) ||
        numberMin(
          form.limite_jugadores_por_equipo,
          1,
          "Debe ser al menos 1."
        ),
      cierre_plantilla_dias:
        required(
          form.cierre_plantilla_dias,
          "El cierre de plantilla es obligatorio."
        ) ||
        numberInteger(form.cierre_plantilla_dias, "Ingresa un número entero.") ||
        numberMin(form.cierre_plantilla_dias, 0, "No puede ser negativo."),
    };

    if (
      !nextErrors.minimo_jugadores_por_equipo &&
      !nextErrors.limite_jugadores_por_equipo &&
      form.limite_jugadores_por_equipo !== "" &&
      Number(form.minimo_jugadores_por_equipo) >
        Number(form.limite_jugadores_por_equipo)
    ) {
      nextErrors.minimo_jugadores_por_equipo =
        "El mínimo no puede ser mayor que el límite por equipo.";
    }

    if (
      !nextErrors.fecha_inicio &&
      !nextErrors.fecha_fin &&
      new Date(form.fecha_fin) < new Date(form.fecha_inicio)
    ) {
      nextErrors.fecha_fin =
        "La fecha de finalización no puede ser anterior a la de inicio.";
    }

    return nextErrors;
  }

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;

    const payload = {
      ...form,
      fecha_inicio: colombiaLocalToIso(form.fecha_inicio),
      fecha_fin: colombiaLocalToIso(form.fecha_fin),
      maximo_equipos: Number(form.maximo_equipos),
      minimo_jugadores_por_equipo: Number(form.minimo_jugadores_por_equipo),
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

  const displayErrors = { ...errors };
  Object.entries(serverErrors).forEach(([field, message]) => {
    if (!clearedFields[field] && message) displayErrors[field] = message;
  });

  if (loading) return <Loading label="Cargando catálogos…" />;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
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
          <Field label="Nombre" required error={displayErrors.nombre}>
            <Input
              value={form.nombre}
              onChange={(event) => setValue("nombre", event.target.value)}
              placeholder="Ej. Copa AMCSL 2026"
              required
            />
          </Field>
          <Field label="Descripción" required error={displayErrors.descripcion}>
            <Textarea
              value={form.descripcion}
              onChange={(event) => setValue("descripcion", event.target.value)}
              placeholder="Describe el torneo, su propósito y reglas generales."
              required
            />
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Deporte" required error={displayErrors.deporte}>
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
            <Field label="Formato" required error={displayErrors.formato}>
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
            <Field
              label="Categoría de género"
              required
              error={displayErrors.categoria_genero}
            >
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
            <Field label="Rango de edad" required error={displayErrors.rango_edad}>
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
          <Field
            label="Fecha y hora de inicio (hora Colombia)"
            required
            error={displayErrors.fecha_inicio}
          >
            <DatePicker
              mode="datetime"
              value={form.fecha_inicio}
              onChange={(value) => setValue("fecha_inicio", value)}
              placeholder="Selecciona fecha y hora"
            />
          </Field>
          <Field
            label="Fecha y hora de fin (hora Colombia)"
            required
            error={displayErrors.fecha_fin}
          >
            <DatePicker
              mode="datetime"
              value={form.fecha_fin}
              onChange={(value) => setValue("fecha_fin", value)}
              min={form.fecha_inicio || undefined}
              placeholder="Selecciona fecha y hora"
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
          <Field
            label="Valor de inscripción"
            hint="Informativo, en pesos."
            required
            error={displayErrors.valor_inscripcion}
          >
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.valor_inscripcion}
              onChange={(event) => setValue("valor_inscripcion", event.target.value)}
              required
            />
          </Field>
          <Field label="Máximo de equipos" required error={displayErrors.maximo_equipos}>
            <Input
              type="number"
              min={2}
              value={form.maximo_equipos}
              onChange={(event) => setValue("maximo_equipos", event.target.value)}
              required
            />
          </Field>
          <Field
            label="Mínimo de jugadores por equipo"
            hint="0 = sin mínimo."
            required
            error={displayErrors.minimo_jugadores_por_equipo}
          >
            <Input
              type="number"
              min={0}
              value={form.minimo_jugadores_por_equipo}
              onChange={(event) =>
                setValue("minimo_jugadores_por_equipo", event.target.value)
              }
              required
            />
          </Field>
          <Field
            label="Límite de jugadores por equipo"
            hint="Opcional."
            error={displayErrors.limite_jugadores_por_equipo}
          >
            <Input
              type="number"
              min={1}
              value={form.limite_jugadores_por_equipo}
              onChange={(event) => setValue("limite_jugadores_por_equipo", event.target.value)}
              placeholder="Sin límite"
            />
          </Field>
          <Field
            label="Cierre de plantilla (días antes del inicio)"
            required
            error={displayErrors.cierre_plantilla_dias}
          >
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
