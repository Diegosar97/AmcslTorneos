import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ClipboardList,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  Badge,
  Button,
  Card,
  DatePicker,
  EmptyState,
  Field,
  Input,
  Loading,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Textarea,
  cn,
} from "../components/ui.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { api } from "../api/client";
import { colombiaLocalToIso, formatCo, isoToColombiaLocal } from "../utils/datetime";
import {
  hasErrors,
  parseApiErrors,
  required,
} from "../utils/validation.js";

const ESTADO_TONE = {
  BORRADOR: "neutral",
  PUBLICADA: "green",
  CERRADA: "blue",
  CANCELADA: "red",
};

const RESPUESTA_TONE = {
  PENDIENTE: "amber",
  CONFIRMADO: "green",
  RECHAZADO: "red",
};

const TIPO_LABEL = {
  PARTIDO: "Partido",
  ENTRENAMIENTO: "Entrenamiento",
};

const EMPTY_FORM = {
  equipo: "",
  tipo: "PARTIDO",
  titulo: "",
  descripcion: "",
  lugar: "",
  rival: "",
  fecha_hora: "",
  fecha_limite_respuesta: "",
  jugadores: [],
};

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function formDesdeConvocatoria(convocatoria) {
  return {
    equipo: convocatoria.equipo,
    tipo: convocatoria.tipo,
    titulo: convocatoria.titulo,
    descripcion: convocatoria.descripcion || "",
    lugar: convocatoria.lugar || "",
    rival: convocatoria.rival || "",
    fecha_hora: isoToColombiaLocal(convocatoria.fecha_hora),
    fecha_limite_respuesta: convocatoria.fecha_limite_respuesta
      ? isoToColombiaLocal(convocatoria.fecha_limite_respuesta)
      : "",
    jugadores: (convocatoria.convocados || []).map((item) => item.jugador),
  };
}

export default function ConvocatoriasPage() {
  const { rolActivo } = useAuth();
  const esEntrenador = rolActivo === "ENTRENADOR";

  const [convocatorias, setConvocatorias] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [plantilla, setPlantilla] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingPlantilla, setLoadingPlantilla] = useState(false);
  const [working, setWorking] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadConvocatorias() {
    setLoading(true);
    try {
      const response = await api.get("/equipos/convocatorias/");
      setConvocatorias(unwrap(response.data));
    } catch {
      toast.error("No se pudieron cargar las convocatorias.");
      setConvocatorias([]);
    } finally {
      setLoading(false);
    }
  }

  async function loadEquipos() {
    if (!esEntrenador) return;
    try {
      const response = await api.get("/equipos/equipos/");
      const data = unwrap(response.data);
      setEquipos(data);
      if (data.length) {
        setForm((current) =>
          current.equipo ? current : { ...current, equipo: String(data[0].id) }
        );
      }
    } catch {
      setEquipos([]);
    }
  }

  useEffect(() => {
    loadConvocatorias();
    loadEquipos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolActivo]);

  async function loadPlantilla(equipoId) {
    if (!equipoId) {
      setPlantilla([]);
      return;
    }
    setLoadingPlantilla(true);
    try {
      const response = await api.get(`/equipos/equipos/${equipoId}/plantilla/`);
      setPlantilla(response.data?.plantilla || []);
    } catch {
      toast.error("No se pudo cargar la plantilla del equipo.");
      setPlantilla([]);
    } finally {
      setLoadingPlantilla(false);
    }
  }

  function setValue(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setError("");
  }

  function cambiarEquipo(value) {
    setForm((current) => ({ ...current, equipo: value, jugadores: [] }));
    setErrors((current) => ({ ...current, equipo: "" }));
    setError("");
    loadPlantilla(value);
  }

  function toggleJugador(jugadorId) {
    setForm((current) => ({
      ...current,
      jugadores: current.jugadores.includes(jugadorId)
        ? current.jugadores.filter((id) => id !== jugadorId)
        : [...current.jugadores, jugadorId],
    }));
    setErrors((current) => ({ ...current, jugadores: "" }));
  }

  function abrirNueva() {
    const equipoInicial = equipos[0] ? String(equipos[0].id) : "";
    setEditing(null);
    setForm({ ...EMPTY_FORM, equipo: equipoInicial });
    setErrors({});
    setError("");
    setModalOpen(true);
    if (equipoInicial) loadPlantilla(equipoInicial);
  }

  function abrirEditar(convocatoria) {
    setEditing(convocatoria);
    setForm(formDesdeConvocatoria(convocatoria));
    setErrors({});
    setError("");
    setModalOpen(true);
    loadPlantilla(convocatoria.equipo);
  }

  function cerrarModal() {
    setModalOpen(false);
    setEditing(null);
    setErrors({});
    setError("");
  }

  function validate() {
    return {
      equipo: required(form.equipo, "Selecciona un equipo."),
      tipo: required(form.tipo, "Selecciona el tipo de convocatoria."),
      titulo: required(form.titulo, "El título es obligatorio."),
      fecha_hora: required(form.fecha_hora, "La fecha y hora son obligatorias."),
    };
  }

  async function guardar(event) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      setError("");
      return;
    }
    setSaving(true);
    setError("");
    const payload = {
      equipo: Number(form.equipo),
      tipo: form.tipo,
      titulo: form.titulo,
      descripcion: form.descripcion,
      lugar: form.lugar,
      rival: form.rival,
      fecha_hora: colombiaLocalToIso(form.fecha_hora),
      fecha_limite_respuesta: form.fecha_limite_respuesta
        ? colombiaLocalToIso(form.fecha_limite_respuesta)
        : null,
      jugadores: form.jugadores,
    };
    try {
      if (editing) {
        await api.patch(`/equipos/convocatorias/${editing.id}/`, payload);
        toast.success("Convocatoria actualizada.");
      } else {
        await api.post("/equipos/convocatorias/", payload);
        toast.success("Convocatoria creada en borrador.");
      }
      cerrarModal();
      await loadConvocatorias();
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "equipo",
        "tipo",
        "titulo",
        "descripcion",
        "lugar",
        "rival",
        "fecha_hora",
        "fecha_limite_respuesta",
        "jugadores",
      ]);
      setErrors(fieldErrors);
      const message = general || "No se pudo guardar la convocatoria.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function accion(convocatoria, nombre) {
    setWorking(`${convocatoria.id}-${nombre}`);
    try {
      await api.post(`/equipos/convocatorias/${convocatoria.id}/${nombre}/`);
      const mensajes = {
        publicar: "Convocatoria publicada.",
        cerrar: "Convocatoria cerrada.",
        cancelar: "Convocatoria cancelada.",
      };
      toast.success(mensajes[nombre] || "Acción realizada.");
      await loadConvocatorias();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo completar la acción.");
    } finally {
      setWorking(null);
    }
  }

  async function eliminar(convocatoria) {
    setWorking(`${convocatoria.id}-eliminar`);
    try {
      await api.delete(`/equipos/convocatorias/${convocatoria.id}/`);
      toast.success("Borrador eliminado.");
      await loadConvocatorias();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo eliminar.");
    } finally {
      setWorking(null);
    }
  }

  async function responder(convocatoria, estado) {
    setWorking(`${convocatoria.id}-respuesta`);
    try {
      await api.post(`/equipos/convocatorias/${convocatoria.id}/responder/`, {
        estado,
      });
      toast.success(
        estado === "CONFIRMADO"
          ? "Asistencia confirmada."
          : "Respuesta registrada."
      );
      await loadConvocatorias();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo responder.");
    } finally {
      setWorking(null);
    }
  }

  const resumen = useMemo(() => {
    return {
      publicadas: convocatorias.filter((item) => item.estado === "PUBLICADA").length,
      borradores: convocatorias.filter((item) => item.estado === "BORRADOR").length,
      pendientes: convocatorias.filter(
        (item) => item.mi_estado === "PENDIENTE" || !item.mi_estado
      ).length,
      confirmadas: convocatorias.filter(
        (item) => item.mi_estado === "CONFIRMADO"
      ).length,
    };
  }, [convocatorias]);

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={ClipboardList}
        title="Convocatorias"
        subtitle={
          esEntrenador
            ? "Convoca a los jugadores de tus equipos para partidos y entrenamientos."
            : "Revisa tus convocatorias y confirma tu asistencia."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon={RefreshCw} onClick={loadConvocatorias}>
              Actualizar
            </Button>
            {esEntrenador ? (
              <Button icon={Plus} onClick={abrirNueva} disabled={!equipos.length}>
                Nueva convocatoria
              </Button>
            ) : null}
          </div>
        }
      />

      {esEntrenador && !equipos.length ? (
        <EmptyState
          icon={Users}
          title="No tienes equipos asignados"
          description="Cuando un dueño te asigne a un equipo, podrás crear convocatorias."
        />
      ) : loading ? (
        <Loading label="Cargando convocatorias…" />
      ) : convocatorias.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={esEntrenador ? "Aún no hay convocatorias" : "No tienes convocatorias"}
          description={
            esEntrenador
              ? "Crea una convocatoria para partido o entrenamiento y selecciona a los jugadores."
              : "Cuando un entrenador te convoque, aparecerá aquí para que confirmes o rechaces."
          }
          action={
            esEntrenador ? (
              <Button icon={Plus} onClick={abrirNueva} disabled={!equipos.length}>
                Crear convocatoria
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard
              label={esEntrenador ? "Publicadas" : "Convocatorias"}
              value={esEntrenador ? resumen.publicadas : convocatorias.length}
              icon={Send}
              tone="orange"
            />
            <StatCard
              label={esEntrenador ? "Borradores" : "Por responder"}
              value={esEntrenador ? resumen.borradores : resumen.pendientes}
              icon={ClipboardList}
              tone="blue"
            />
            <StatCard
              label={esEntrenador ? "Jugadores convocados" : "Confirmadas"}
              value={
                esEntrenador
                  ? convocatorias.reduce(
                      (total, item) => total + (item.resumen?.total || 0),
                      0
                    )
                  : resumen.confirmadas
              }
              icon={Users}
              tone="green"
            />
          </section>

          <div className="space-y-3">
            {convocatorias.map((convocatoria) => (
              <Card key={convocatoria.id} className="overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-black tracking-tight text-slate-900">
                        {convocatoria.titulo}
                      </h3>
                      <Badge tone="violet">
                        {TIPO_LABEL[convocatoria.tipo] || convocatoria.tipo}
                      </Badge>
                      <Badge tone={ESTADO_TONE[convocatoria.estado] || "neutral"}>
                        {convocatoria.estado_display}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      {convocatoria.equipo_nombre} ·{" "}
                      {formatCo(convocatoria.fecha_hora)}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      {convocatoria.lugar ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {convocatoria.lugar}
                        </span>
                      ) : null}
                      {convocatoria.rival ? (
                        <span>Rival: {convocatoria.rival}</span>
                      ) : null}
                      {convocatoria.fecha_limite_respuesta ? (
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          Responder antes de{" "}
                          {formatCo(convocatoria.fecha_limite_respuesta)}
                        </span>
                      ) : null}
                    </p>
                    {convocatoria.descripcion ? (
                      <p className="mt-2 max-w-3xl text-sm text-slate-600">
                        {convocatoria.descripcion}
                      </p>
                    ) : null}
                  </div>

                  {esEntrenador ? (
                    <div className="flex flex-wrap gap-2">
                      {convocatoria.estado === "BORRADOR" ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            icon={Pencil}
                            onClick={() => abrirEditar(convocatoria)}
                          >
                            Editar
                          </Button>
                          <Button
                            size="sm"
                            icon={Send}
                            onClick={() => accion(convocatoria, "publicar")}
                            disabled={working === `${convocatoria.id}-publicar`}
                          >
                            Publicar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={Trash2}
                            onClick={() => eliminar(convocatoria)}
                            disabled={working === `${convocatoria.id}-eliminar`}
                          >
                            Eliminar
                          </Button>
                        </>
                      ) : null}
                      {convocatoria.estado === "PUBLICADA" ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => accion(convocatoria, "cerrar")}
                            disabled={working === `${convocatoria.id}-cerrar`}
                          >
                            Cerrar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => accion(convocatoria, "cancelar")}
                            disabled={working === `${convocatoria.id}-cancelar`}
                          >
                            Cancelar
                          </Button>
                        </>
                      ) : null}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={RESPUESTA_TONE[convocatoria.mi_estado] || "neutral"}
                      >
                        {convocatoria.mi_estado || "SIN RESPUESTA"}
                      </Badge>
                      {convocatoria.estado === "PUBLICADA" ? (
                        <>
                          <Button
                            size="sm"
                            icon={Check}
                            onClick={() => responder(convocatoria, "CONFIRMADO")}
                            disabled={
                              working === `${convocatoria.id}-respuesta` ||
                              convocatoria.mi_estado === "CONFIRMADO"
                            }
                          >
                            Confirmar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            icon={X}
                            onClick={() => responder(convocatoria, "RECHAZADO")}
                            disabled={
                              working === `${convocatoria.id}-respuesta` ||
                              convocatoria.mi_estado === "RECHAZADO"
                            }
                          >
                            No puedo
                          </Button>
                        </>
                      ) : null}
                    </div>
                  )}
                </div>

                {convocatoria.resumen ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3">
                    <Badge tone="green">
                      {convocatoria.resumen.confirmados} confirmados
                    </Badge>
                    <Badge tone="amber">
                      {convocatoria.resumen.pendientes} pendientes
                    </Badge>
                    <Badge tone="red">
                      {convocatoria.resumen.rechazados} rechazados
                    </Badge>
                    <span className="text-xs text-slate-400">
                      Total: {convocatoria.resumen.total} jugadores
                    </span>
                  </div>
                ) : null}

                {esEntrenador && convocatoria.convocados?.length ? (
                  <details className="border-t border-slate-100 px-4 py-3">
                    <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide text-slate-500">
                      Respuestas de jugadores
                    </summary>
                    <div className="mt-2 divide-y divide-slate-100">
                      {convocatoria.convocados.map((convocado) => (
                        <div
                          key={convocado.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-700">
                              {convocado.jugador_nombre}
                            </p>
                            <p className="text-xs text-slate-400">
                              {convocado.posicion_nombre} · {convocado.edad} años
                            </p>
                          </div>
                          <Badge
                            tone={RESPUESTA_TONE[convocado.estado] || "neutral"}
                          >
                            {convocado.estado}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
              </Card>
            ))}
          </div>
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={cerrarModal}
        title={editing ? "Editar convocatoria" : "Nueva convocatoria"}
        subtitle="Selecciona el equipo, la fecha y los jugadores convocados."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={cerrarModal}>
              Cancelar
            </Button>
            <Button onClick={guardar} disabled={saving} icon={Send}>
              {saving ? "Guardando…" : "Guardar convocatoria"}
            </Button>
          </>
        }
      >
        <form onSubmit={guardar} noValidate className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Equipo" required error={errors.equipo}>
              <Select
                value={form.equipo}
                onChange={(event) => cambiarEquipo(event.target.value)}
                required
              >
                <option value="">Selecciona un equipo…</option>
                {equipos.map((equipo) => (
                  <option key={equipo.id} value={equipo.id}>
                    {equipo.nombre} · {equipo.deporte_nombre}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tipo" required error={errors.tipo}>
              <Select
                value={form.tipo}
                onChange={(event) => setValue("tipo", event.target.value)}
              >
                <option value="PARTIDO">Partido</option>
                <option value="ENTRENAMIENTO">Entrenamiento</option>
              </Select>
            </Field>
          </div>

          <Field label="Título" required error={errors.titulo}>
            <Input
              value={form.titulo}
              onChange={(event) => setValue("titulo", event.target.value)}
              placeholder="Ej. Partido vs. Academia Norte"
              required
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Fecha y hora" required error={errors.fecha_hora}>
              <DatePicker
                mode="datetime"
                value={form.fecha_hora}
                onChange={(value) => setValue("fecha_hora", value)}
                placeholder="Selecciona fecha y hora"
              />
            </Field>
            <Field
              label="Fecha límite de respuesta"
              hint="Opcional."
              error={errors.fecha_limite_respuesta}
            >
              <DatePicker
                mode="datetime"
                value={form.fecha_limite_respuesta}
                onChange={(value) => setValue("fecha_limite_respuesta", value)}
                min={form.fecha_hora || undefined}
                placeholder="Sin límite"
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Lugar" error={errors.lugar}>
              <Input
                value={form.lugar}
                onChange={(event) => setValue("lugar", event.target.value)}
                placeholder="Cancha, dirección o sede"
              />
            </Field>
            <Field label="Rival" hint="Solo para partidos." error={errors.rival}>
              <Input
                value={form.rival}
                onChange={(event) => setValue("rival", event.target.value)}
                placeholder="Nombre del rival"
              />
            </Field>
          </div>

          <Field label="Descripción" error={errors.descripcion}>
            <Textarea
              value={form.descripcion}
              onChange={(event) => setValue("descripcion", event.target.value)}
              placeholder="Indicaciones adicionales para los jugadores."
            />
          </Field>

          <Field
            label="Jugadores convocados"
            hint="Puedes guardar el borrador y completar la lista después."
            error={errors.jugadores}
          >
            {loadingPlantilla ? (
              <p className="text-sm text-slate-500">Cargando plantilla…</p>
            ) : plantilla.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {plantilla.map((jugador) => {
                  const seleccionado = form.jugadores.includes(jugador.jugador_id);
                  return (
                    <label
                      key={jugador.jugador_id}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition",
                        seleccionado
                          ? "border-orange-300 bg-orange-50/60"
                          : "border-slate-200 hover:border-orange-200"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={seleccionado}
                        onChange={() => toggleJugador(jugador.jugador_id)}
                        className="h-4 w-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-slate-700">
                          {jugador.nombre}
                        </span>
                        <span className="block text-xs text-slate-400">
                          {jugador.posicion} · {jugador.edad} años
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
                Este equipo no tiene jugadores en su plantilla.
              </p>
            )}
          </Field>
        </form>
      </Modal>
    </div>
  );
}
