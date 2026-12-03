import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ListOrdered,
  Medal,
  Pencil,
  Plus,
  Settings2,
  Shield,
  Trash2,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  Input,
  Loading,
  Modal,
  PageHeader,
  SectionCard,
  Select,
} from "../components/ui.jsx";
import { api } from "../api/client";
import { formatCo } from "../utils/datetime";
import { FORMATOS } from "../components/TorneoForm.jsx";
import TorneoInscripciones from "../components/TorneoInscripciones.jsx";
import {
  hasErrors,
  numberInteger,
  numberMin,
  parseApiErrors,
  required,
} from "../utils/validation.js";

const ESTADOS = [
  { value: "BORRADOR", label: "Borrador", short: "Borrador", tone: "neutral" },
  { value: "INSCRIPCION_ABIERTA", label: "Inscripción abierta", short: "Insc.", tone: "green" },
  { value: "INSCRIPCION_CERRADA", label: "Inscripción cerrada", short: "Cierre", tone: "amber" },
  { value: "SORTEO_REALIZADO", label: "Sorteo realizado", short: "Sorteo", tone: "violet" },
  { value: "EN_JUEGO", label: "En juego", short: "Juego", tone: "orange" },
  { value: "FINALIZADO", label: "Finalizado", short: "Final", tone: "blue" },
  { value: "ARCHIVADO", label: "Archivado", short: "Archivo", tone: "dark" },
];

const SIGUIENTE = {
  BORRADOR: "INSCRIPCION_ABIERTA",
  INSCRIPCION_ABIERTA: "INSCRIPCION_CERRADA",
  INSCRIPCION_CERRADA: "SORTEO_REALIZADO",
  SORTEO_REALIZADO: "EN_JUEGO",
  EN_JUEGO: "FINALIZADO",
  FINALIZADO: "ARCHIVADO",
};

const TIPOS_DATO = [
  { value: "entero", label: "Entero ≥ 0" },
  { value: "decimal", label: "Decimal" },
  { value: "escala_1_5", label: "Escala 1-5" },
  { value: "escala_1_10", label: "Escala 1-10" },
  { value: "booleano", label: "Booleano" },
  { value: "tiempo", label: "Tiempo" },
];

const TIPOS_REGLA = [
  { value: "PUNTOS", label: "Puntos" },
  { value: "DIFERENCIA", label: "Diferencia (X − Y)" },
  { value: "ENFRENTAMIENTO_DIRECTO", label: "Enfrentamiento directo" },
  { value: "FAIR_PLAY", label: "Estadística de fair play" },
  { value: "SORTEO", label: "Sorteo" },
];

const EMPTY_STAT = { nombre: "", tipo_dato: "entero", ambito: "JUGADOR" };

function estadoInfo(codigo) {
  return ESTADOS.find((estado) => estado.value === codigo) || { label: codigo, tone: "neutral" };
}

function tipoDatoLabel(value) {
  return TIPOS_DATO.find((tipo) => tipo.value === value)?.label || value;
}

function tipoReglaLabel(value) {
  return TIPOS_REGLA.find((tipo) => tipo.value === value)?.label || value;
}

export default function TorneoDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [torneo, setTorneo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [statModal, setStatModal] = useState({ open: false, editing: null, ...EMPTY_STAT });
  const [statSaving, setStatSaving] = useState(false);
  const [statErrors, setStatErrors] = useState({});
  const [statError, setStatError] = useState("");

  const [reglaForm, setReglaForm] = useState({
    tipo: "PUNTOS",
    orden: 1,
    estadistica_x: "",
    estadistica_y: "",
  });
  const [reglaSaving, setReglaSaving] = useState(false);
  const [reglaErrors, setReglaErrors] = useState({});
  const [reconocimientoErrors, setReconocimientoErrors] = useState({});

  const [deleteInfo, setDeleteInfo] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [transitionOpen, setTransitionOpen] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  async function load() {
    try {
      const response = await api.get(`/torneos/torneos/${id}/`);
      setTorneo(response.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.detail || "No se pudo cargar el torneo.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!torneo) return;
    setReglaForm((current) => ({
      ...current,
      orden: (torneo.reglas_desempate?.length || 0) + 1,
    }));
  }, [torneo]);

  const estadoIdx = useMemo(
    () => ESTADOS.findIndex((estado) => estado.value === torneo?.estado),
    [torneo?.estado]
  );
  const siguiente = torneo ? SIGUIENTE[torneo.estado] : null;
  const enBorrador = torneo?.estado === "BORRADOR";

  const estadisticas = torneo?.estadisticas || [];
  const reglas = [...(torneo?.reglas_desempate || [])].sort((a, b) => a.orden - b.orden);
  const estadisticasPorId = useMemo(
    () => Object.fromEntries(estadisticas.map((est) => [est.id, est])),
    [estadisticas]
  );

  function abrirNuevaStat() {
    setStatModal({ open: true, editing: null, ...EMPTY_STAT });
    setStatErrors({});
    setStatError("");
  }

  function cerrarStat() {
    setStatModal({ open: false, editing: null, ...EMPTY_STAT });
    setStatErrors({});
    setStatError("");
  }

  function abrirEditarStat(estadistica) {
    setStatModal({
      open: true,
      editing: estadistica.id,
      nombre: estadistica.nombre,
      tipo_dato: estadistica.tipo_dato,
      ambito: estadistica.ambito,
    });
    setStatErrors({});
    setStatError("");
  }

  function setStatValue(field, value) {
    setStatModal((current) => ({ ...current, [field]: value }));
    setStatErrors((current) => ({ ...current, [field]: "" }));
    setStatError("");
  }

  async function guardarStat(event) {
    event.preventDefault();
    const nextErrors = {
      nombre: required(statModal.nombre, "El nombre de la estadística es obligatorio."),
      tipo_dato: required(statModal.tipo_dato, "Selecciona un tipo de dato."),
      ambito: required(statModal.ambito, "Selecciona un ámbito."),
    };
    setStatErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      setStatError("");
      return;
    }
    setStatError("");
    setStatSaving(true);
    const payload = {
      nombre: statModal.nombre,
      tipo_dato: statModal.tipo_dato,
      ambito: statModal.ambito,
    };
    try {
      if (statModal.editing) {
        await api.patch(`/torneos/torneos/${id}/estadisticas/${statModal.editing}/`, payload);
        toast.success("Estadística actualizada.");
      } else {
        await api.post(`/torneos/torneos/${id}/estadisticas/`, payload);
        toast.success("Estadística agregada.");
      }
      setStatModal({ open: false, editing: null, ...EMPTY_STAT });
      setStatErrors({});
      await load();
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "nombre",
        "tipo_dato",
        "ambito",
      ]);
      setStatErrors(fieldErrors);
      const message = general || "No se pudo guardar la estadística.";
      setStatError(message);
      toast.error(message);
    } finally {
      setStatSaving(false);
    }
  }

  async function agregarRegla(event) {
    event.preventDefault();
    const nextErrors = {
      orden:
        required(reglaForm.orden, "El orden es obligatorio.") ||
        numberInteger(reglaForm.orden, "Ingresa un número entero.") ||
        numberMin(reglaForm.orden, 1, "El orden debe ser al menos 1."),
    };
    if (reglaForm.tipo === "DIFERENCIA" || reglaForm.tipo === "FAIR_PLAY") {
      nextErrors.estadistica_x = required(
        reglaForm.estadistica_x,
        "Selecciona la estadística requerida para esta regla."
      );
    }
    if (reglaForm.tipo === "DIFERENCIA") {
      nextErrors.estadistica_y = required(
        reglaForm.estadistica_y,
        "La diferencia requiere dos estadísticas (X e Y)."
      );
    }
    setReglaErrors(nextErrors);
    if (hasErrors(nextErrors)) return;

    setReglaSaving(true);
    const payload = { tipo: reglaForm.tipo, orden: Number(reglaForm.orden) };
    if (reglaForm.tipo === "DIFERENCIA" || reglaForm.tipo === "FAIR_PLAY") {
      payload.estadistica_x = Number(reglaForm.estadistica_x);
    }
    if (reglaForm.tipo === "DIFERENCIA") {
      payload.estadistica_y = Number(reglaForm.estadistica_y);
    }
    try {
      await api.post(`/torneos/torneos/${id}/reglas-desempate/`, payload);
      toast.success("Regla de desempate agregada.");
      setReglaForm({ tipo: "PUNTOS", orden: reglas.length + 2, estadistica_x: "", estadistica_y: "" });
      setReglaErrors({});
      await load();
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "tipo",
        "orden",
        "estadistica_x",
        "estadistica_y",
      ]);
      setReglaErrors(fieldErrors);
      const message = general || "No se pudo agregar la regla.";
      toast.error(message);
    } finally {
      setReglaSaving(false);
    }
  }

  async function moverRegla(index, delta) {
    const destino = index + delta;
    if (destino < 0 || destino >= reglas.length) return;
    const ids = reglas.map((regla) => regla.id);
    [ids[index], ids[destino]] = [ids[destino], ids[index]];
    try {
      await api.post(`/torneos/torneos/${id}/reglas-desempate/reordenar/`, { orden: ids });
      await load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo reordenar las reglas.");
    }
  }

  async function confirmarEliminar() {
    if (!deleteInfo) return;
    setDeleting(true);
    try {
      if (deleteInfo.tipo === "estadistica") {
        await api.delete(`/torneos/torneos/${id}/estadisticas/${deleteInfo.item.id}/`);
        toast.success("Estadística eliminada.");
      } else {
        await api.delete(`/torneos/torneos/${id}/reglas-desempate/${deleteInfo.item.id}/`);
        toast.success("Regla eliminada.");
      }
      setDeleteInfo(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo eliminar.");
    } finally {
      setDeleting(false);
    }
  }

  async function guardarReconocimiento(field, value) {
    setReconocimientoErrors((current) => ({ ...current, [field]: "" }));
    try {
      await api.patch(`/torneos/torneos/${id}/`, {
        [field]: value === "" ? null : Number(value),
      });
      toast.success("Reconocimiento actualizado.");
      await load();
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        field,
      ]);
      setReconocimientoErrors((current) => ({
        ...current,
        [field]: fieldErrors[field] || "",
      }));
      toast.error(general || "No se pudo actualizar el reconocimiento.");
    }
  }

  async function transitar() {
    if (!siguiente) return;
    setTransitioning(true);
    try {
      await api.post(`/torneos/torneos/${id}/transitar/`, { nuevo_estado: siguiente });
      toast.success(`El torneo pasó a ${estadoInfo(siguiente).label}.`);
      setTransitionOpen(false);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo cambiar el estado.");
    } finally {
      setTransitioning(false);
    }
  }

  if (loading) return <Loading label="Cargando torneo…" />;

  if (!torneo) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Alert tone="danger">{error || "Torneo no encontrado."}</Alert>
        <div className="mt-4">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate("/torneos")}>
            Volver a torneos
          </Button>
        </div>
      </div>
    );
  }

  const estado = estadoInfo(torneo.estado);
  const formato = FORMATOS.find((item) => item.value === torneo.formato)?.label || torneo.formato;
  const siguienteInfo = siguiente ? estadoInfo(siguiente) : null;

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={Trophy}
        title={torneo.nombre}
        subtitle={`${torneo.deporte_nombre} · ${formato} · ${torneo.categoria_genero_nombre} · ${torneo.rango_edad_nombre}`}
        actions={
          <>
            {enBorrador ? (
              <Button
                variant="outline"
                icon={Pencil}
                onClick={() => navigate(`/torneos/${id}/editar`)}
              >
                Editar
              </Button>
            ) : null}
            <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate("/torneos")}>
              Volver
            </Button>
          </>
        }
      />

      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={estado.tone}>{estado.label}</Badge>
            {torneo.restringir_genero ? <Badge tone="violet">Género restringido</Badge> : null}
            {!enBorrador ? <Badge tone="neutral">Configuración bloqueada</Badge> : null}
          </div>
          <p className="text-xs text-slate-400">
            {torneo.cierre_plantilla_dias} días de cierre antes del inicio
          </p>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Fact icon={CalendarDays} label="Inicio" value={formatCo(torneo.fecha_inicio)} />
          <Fact icon={Clock} label="Fin" value={formatCo(torneo.fecha_fin)} />
          <Fact
            icon={Users}
            label="Cupos"
            value={`${torneo.inscripciones_aceptadas}/${torneo.maximo_equipos} equipos`}
          />
          <Fact
            icon={Wallet}
            label="Inscripción"
            value={Number(torneo.valor_inscripcion).toLocaleString("es-CO", {
              style: "currency",
              currency: "COP",
              maximumFractionDigits: 0,
            })}
          />
        </div>

        <div className="scrollbar-thin overflow-x-auto border-t border-slate-100 px-5 py-4">
          <div className="flex min-w-[640px] items-center">
            {ESTADOS.map((item, index) => {
              const completado = index < estadoIdx;
              const actual = index === estadoIdx;
              return (
                <div key={item.value} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      className={
                        actual
                          ? "flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-[11px] font-black text-white shadow-glow"
                          : completado
                            ? "flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white"
                            : "flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-400"
                      }
                    >
                      {completado ? <Check className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    <span
                      className={
                        actual
                          ? "text-[10px] font-bold uppercase tracking-wide text-orange-600"
                          : "text-[10px] font-semibold uppercase tracking-wide text-slate-400"
                      }
                    >
                      {item.short}
                    </span>
                  </div>
                  {index < ESTADOS.length - 1 ? (
                    <div
                      className={
                        completado
                          ? "mx-2 h-0.5 flex-1 rounded-full bg-emerald-400"
                          : "mx-2 h-0.5 flex-1 rounded-full bg-slate-200"
                      }
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {siguienteInfo ? (
        <Card className="mb-5 flex flex-col gap-3 border-orange-100 bg-gradient-to-r from-orange-50 to-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
              Siguiente paso
            </p>
            <p className="mt-0.5 text-sm text-slate-600">
              Cuando estés listo, avanza de <b>{estado.label}</b> a <b>{siguienteInfo.label}</b>.
            </p>
          </div>
          <Button icon={ArrowRight} onClick={() => setTransitionOpen(true)}>
            Pasar a {siguienteInfo.label}
          </Button>
        </Card>
      ) : (
        <div className="mb-5">
          <Alert tone="info">
            El torneo está en estado <b>{estado.label}</b>. No hay más transiciones disponibles.
          </Alert>
        </div>
      )}

      <div className="mb-5">
        <TorneoInscripciones torneo={torneo} onChanged={load} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard
          title="Estadísticas del torneo"
          subtitle="Datos que se registrarán en las actas"
          icon={Settings2}
          actions={
            <>
              <Badge tone="neutral">{estadisticas.length}</Badge>
              {enBorrador ? (
                <Button size="sm" icon={Plus} onClick={abrirNuevaStat}>
                  Agregar
                </Button>
              ) : null}
            </>
          }
        >
          {estadisticas.length ? (
            <div className="divide-y divide-slate-100">
              {estadisticas.map((estadistica) => (
                <div key={estadistica.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-800">{estadistica.nombre}</p>
                    <p className="text-xs text-slate-500">
                      {tipoDatoLabel(estadistica.tipo_dato)} ·{" "}
                      {estadistica.ambito === "JUGADOR" ? "Jugador" : "Equipo"}
                    </p>
                  </div>
                  {enBorrador ? (
                    <div className="flex gap-1">
                      <IconButton
                        icon={Pencil}
                        label="Editar estadística"
                        onClick={() => abrirEditarStat(estadistica)}
                      />
                      <IconButton
                        icon={Trash2}
                        label="Eliminar estadística"
                        onClick={() => setDeleteInfo({ tipo: "estadistica", item: estadistica })}
                        className="hover:text-rose-600"
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5">
              <EmptyState
                icon={Settings2}
                title="Sin estadísticas"
                description="Agrega las estadísticas que se registrarán para jugadores o equipos."
                action={
                  enBorrador ? (
                    <Button icon={Plus} onClick={abrirNuevaStat}>
                      Agregar estadística
                    </Button>
                  ) : null
                }
              />
            </div>
          )}

          {enBorrador ? (
            <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-4">
              <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Medal className="h-3.5 w-3.5" /> Reconocimientos
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Estadística MVP"
                  error={reconocimientoErrors.estadistica_mvp}
                >
                  <Select
                    value={torneo.estadistica_mvp ?? ""}
                    onChange={(event) => guardarReconocimiento("estadistica_mvp", event.target.value)}
                    disabled={!estadisticas.length}
                  >
                    <option value="">Sin definir</option>
                    {estadisticas.map((estadistica) => (
                      <option key={estadistica.id} value={estadistica.id}>
                        {estadistica.nombre}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="Estadística Fair Play"
                  error={reconocimientoErrors.estadistica_fair_play}
                >
                  <Select
                    value={torneo.estadistica_fair_play ?? ""}
                    onChange={(event) =>
                      guardarReconocimiento("estadistica_fair_play", event.target.value)
                    }
                    disabled={!estadisticas.length}
                  >
                    <option value="">Sin definir</option>
                    {estadisticas.map((estadistica) => (
                      <option key={estadistica.id} value={estadistica.id}>
                        {estadistica.nombre}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard
          title="Reglas de desempate"
          subtitle="Se aplican en el orden mostrado"
          icon={ListOrdered}
          actions={<Badge tone="neutral">{reglas.length}</Badge>}
        >
          {reglas.length ? (
            <div className="divide-y divide-slate-100">
              {reglas.map((regla, index) => (
                <div key={regla.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink-900 text-xs font-black text-orange-400">
                      {regla.orden}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-800">{tipoReglaLabel(regla.tipo)}</p>
                      <p className="text-xs text-slate-500">
                        {regla.tipo === "DIFERENCIA"
                          ? `${estadisticasPorId[regla.estadistica_x]?.nombre || "?"} − ${
                              estadisticasPorId[regla.estadistica_y]?.nombre || "?"
                            }`
                          : regla.tipo === "FAIR_PLAY"
                            ? estadisticasPorId[regla.estadistica_x]?.nombre || "Estadística no definida"
                            : "Sin estadísticas asociadas"}
                      </p>
                    </div>
                  </div>
                  {enBorrador ? (
                    <div className="flex gap-0.5">
                      <IconButton
                        icon={ChevronUp}
                        label="Subir"
                        onClick={() => moverRegla(index, -1)}
                        disabled={index === 0}
                      />
                      <IconButton
                        icon={ChevronDown}
                        label="Bajar"
                        onClick={() => moverRegla(index, 1)}
                        disabled={index === reglas.length - 1}
                      />
                      <IconButton
                        icon={Trash2}
                        label="Eliminar regla"
                        onClick={() => setDeleteInfo({ tipo: "regla", item: regla })}
                        className="hover:text-rose-600"
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5">
              <EmptyState
                icon={ListOrdered}
                title="Sin reglas de desempate"
                description="Define el orden de criterios para resolver empates en la tabla."
              />
            </div>
          )}

          {enBorrador ? (
            <form
              onSubmit={agregarRegla}
              noValidate
              className="space-y-3 border-t border-slate-100 bg-slate-50/60 p-4"
            >
              <div className="grid gap-3 sm:grid-cols-[1fr_90px]">
                <Field label="Tipo de regla">
                  <Select
                    value={reglaForm.tipo}
                    onChange={(event) => {
                      setReglaForm({
                        ...reglaForm,
                        tipo: event.target.value,
                        estadistica_x: "",
                        estadistica_y: "",
                      });
                      setReglaErrors((current) => ({
                        ...current,
                        tipo: "",
                        estadistica_x: "",
                        estadistica_y: "",
                      }));
                    }}
                  >
                    {TIPOS_REGLA.map((tipo) => (
                      <option key={tipo.value} value={tipo.value}>
                        {tipo.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Orden" error={reglaErrors.orden}>
                  <Input
                    type="number"
                    min={1}
                    value={reglaForm.orden}
                    onChange={(event) => {
                      setReglaForm({ ...reglaForm, orden: event.target.value });
                      setReglaErrors((current) => ({ ...current, orden: "" }));
                    }}
                    required
                  />
                </Field>
              </div>

              {reglaForm.tipo === "DIFERENCIA" || reglaForm.tipo === "FAIR_PLAY" ? (
                <Field
                  label={reglaForm.tipo === "DIFERENCIA" ? "Estadística X" : "Estadística"}
                  required
                  error={reglaErrors.estadistica_x}
                >
                  <Select
                    value={reglaForm.estadistica_x}
                    onChange={(event) => {
                      setReglaForm({ ...reglaForm, estadistica_x: event.target.value });
                      setReglaErrors((current) => ({ ...current, estadistica_x: "" }));
                    }}
                    disabled={!estadisticas.length}
                    required
                  >
                    <option value="">Selecciona una estadística…</option>
                    {estadisticas.map((estadistica) => (
                      <option key={estadistica.id} value={estadistica.id}>
                        {estadistica.nombre}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}

              {reglaForm.tipo === "DIFERENCIA" ? (
                <Field label="Estadística Y" required error={reglaErrors.estadistica_y}>
                  <Select
                    value={reglaForm.estadistica_y}
                    onChange={(event) => {
                      setReglaForm({ ...reglaForm, estadistica_y: event.target.value });
                      setReglaErrors((current) => ({ ...current, estadistica_y: "" }));
                    }}
                    disabled={!estadisticas.length}
                    required
                  >
                    <option value="">Selecciona una estadística…</option>
                    {estadisticas.map((estadistica) => (
                      <option key={estadistica.id} value={estadistica.id}>
                        {estadistica.nombre}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}

              {!estadisticas.length &&
              (reglaForm.tipo === "DIFERENCIA" || reglaForm.tipo === "FAIR_PLAY") ? (
                <Alert tone="warning">
                  Primero agrega las estadísticas que usarán estas reglas.
                </Alert>
              ) : null}

              <Button type="submit" icon={Plus} disabled={reglaSaving} className="w-full">
                {reglaSaving ? "Agregando…" : "Agregar regla"}
              </Button>
            </form>
          ) : null}
        </SectionCard>
      </div>

      <Modal
        open={statModal.open}
        onClose={cerrarStat}
        title={statModal.editing ? "Editar estadística" : "Nueva estadística"}
        subtitle="Se registrará en las actas del torneo."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={cerrarStat}
            >
              Cancelar
            </Button>
            <Button type="submit" form="stat-form" disabled={statSaving}>
              {statSaving ? "Guardando…" : "Guardar estadística"}
            </Button>
          </>
        }
      >
        <form id="stat-form" onSubmit={guardarStat} noValidate className="space-y-4">
          {statError ? <Alert tone="danger">{statError}</Alert> : null}
          <Field label="Nombre" required error={statErrors.nombre}>
            <Input
              value={statModal.nombre}
              onChange={(event) => setStatValue("nombre", event.target.value)}
              placeholder="Ej. Goles, Tarjetas amarillas…"
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tipo de dato" required error={statErrors.tipo_dato}>
              <Select
                value={statModal.tipo_dato}
                onChange={(event) => setStatValue("tipo_dato", event.target.value)}
              >
                {TIPOS_DATO.map((tipo) => (
                  <option key={tipo.value} value={tipo.value}>
                    {tipo.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Ámbito" required error={statErrors.ambito}>
              <Select
                value={statModal.ambito}
                onChange={(event) => setStatValue("ambito", event.target.value)}
              >
                <option value="JUGADOR">Jugador</option>
                <option value="EQUIPO">Equipo</option>
              </Select>
            </Field>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteInfo)}
        onClose={() => setDeleteInfo(null)}
        title={deleteInfo?.tipo === "regla" ? "Eliminar regla" : "Eliminar estadística"}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteInfo(null)}>
              Cancelar
            </Button>
            <Button variant="danger" icon={Trash2} onClick={confirmarEliminar} disabled={deleting}>
              {deleting ? "Eliminando…" : "Eliminar"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {deleteInfo?.tipo === "regla"
            ? `¿Eliminar la regla "${tipoReglaLabel(deleteInfo?.item.tipo)}" del orden de desempate?`
            : `¿Eliminar la estadística "${deleteInfo?.item.nombre}"? Las reglas que la usen podrían quedar sin referencia.`}
        </p>
      </Modal>

      <Modal
        open={transitionOpen}
        onClose={() => setTransitionOpen(false)}
        title="Cambiar estado del torneo"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTransitionOpen(false)}>
              Cancelar
            </Button>
            <Button icon={ArrowRight} onClick={transitar} disabled={transitioning}>
              {transitioning ? "Cambiando…" : `Pasar a ${siguienteInfo?.label}`}
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
            <Shield className="h-5 w-5" />
          </span>
          <p className="text-sm text-slate-600">
            El torneo pasará de <b>{estado.label}</b> a <b>{siguienteInfo?.label}</b>. Las
            transiciones son secuenciales y no se pueden revertir desde la interfaz.
          </p>
        </div>
      </Modal>
    </div>
  );
}

function Fact({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-orange-500 shadow-sm">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="truncate text-sm font-bold text-slate-800">{value}</p>
      </div>
    </div>
  );
}
