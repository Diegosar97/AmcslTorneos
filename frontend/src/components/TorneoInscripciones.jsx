import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  Mail,
  Shield,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Field,
  Modal,
  SectionCard,
  Select,
} from "./ui.jsx";
import { api } from "../api/client";
import { formatCo } from "../utils/datetime";

const ESTADO_TONE = {
  PENDIENTE: "amber",
  ACEPTADA: "green",
  RECHAZADA: "red",
  CANCELADA: "neutral",
};

const ORIGEN_LABEL = {
  INVITACION: "Invitación enviada",
  SOLICITUD: "Solicitud recibida",
};

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function EquipoLine({ inscripcion }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
        {inscripcion.equipo_logo ? (
          <img
            src={inscripcion.equipo_logo}
            alt={inscripcion.equipo_nombre}
            className="h-full w-full object-cover"
          />
        ) : (
          <Shield className="h-5 w-5" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-black text-slate-900">
          {inscripcion.equipo_nombre}
        </p>
        <p className="mt-0.5 text-xs text-slate-400">
          {inscripcion.dueno_nombre} · {inscripcion.cantidad_jugadores} jugadores ·{" "}
          {inscripcion.equipo_deporte_nombre}
        </p>
      </div>
    </div>
  );
}

export default function TorneoInscripciones({ torneo, onChanged }) {
  const [inscripciones, setInscripciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [equipos, setEquipos] = useState([]);
  const [equipoId, setEquipoId] = useState("");
  const [loadingEquipos, setLoadingEquipos] = useState(false);
  const [working, setWorking] = useState(null);

  async function loadInscripciones() {
    setLoading(true);
    try {
      const response = await api.get(
        `/torneos/inscripciones/?torneo=${torneo.id}`
      );
      setInscripciones(unwrap(response.data));
    } catch {
      toast.error("No se pudieron cargar las inscripciones del torneo.");
      setInscripciones([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInscripciones();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [torneo.id]);

  const aceptadas = useMemo(
    () => inscripciones.filter((item) => item.estado === "ACEPTADA"),
    [inscripciones]
  );
  const solicitudes = useMemo(
    () =>
      inscripciones.filter(
        (item) => item.estado === "PENDIENTE" && item.origen === "SOLICITUD"
      ),
    [inscripciones]
  );
  const invitaciones = useMemo(
    () =>
      inscripciones.filter(
        (item) => item.estado === "PENDIENTE" && item.origen === "INVITACION"
      ),
    [inscripciones]
  );
  const historial = useMemo(
    () =>
      inscripciones.filter(
        (item) => !["PENDIENTE", "ACEPTADA"].includes(item.estado)
      ),
    [inscripciones]
  );

  const cupos = Math.max(torneo.maximo_equipos - aceptadas.length, 0);
  const puedeInvitar =
    torneo.estado === "INSCRIPCION_ABIERTA" && cupos > 0;

  async function cargarEquipos() {
    setLoadingEquipos(true);
    try {
      const response = await api.get(
        `/equipos/equipos/disponibles/?deporte=${torneo.deporte}&torneo=${torneo.id}`
      );
      const data = unwrap(response.data);
      const minimo = torneo.minimo_jugadores_por_equipo || 0;
      const elegibles = data.filter(
        (equipo) => equipo.cantidad_jugadores >= minimo
      );
      setEquipos(elegibles);
      setEquipoId(elegibles.length ? String(elegibles[0].id) : "");
    } catch {
      toast.error("No se pudieron cargar los equipos disponibles.");
      setEquipos([]);
    } finally {
      setLoadingEquipos(false);
    }
  }

  function abrirModal() {
    setModalOpen(true);
    cargarEquipos();
  }

  async function refrescar() {
    await loadInscripciones();
    onChanged?.();
  }

  async function invitar() {
    if (!equipoId) {
      toast.error("Selecciona un equipo.");
      return;
    }
    setWorking("invitar");
    try {
      await api.post("/torneos/inscripciones/invitar/", {
        torneo: torneo.id,
        equipo: Number(equipoId),
      });
      toast.success("Invitación enviada al dueño del equipo.");
      setModalOpen(false);
      await refrescar();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo enviar la invitación.");
    } finally {
      setWorking(null);
    }
  }

  async function responder(inscripcion, accion) {
    setWorking(inscripcion.id);
    try {
      await api.post(`/torneos/inscripciones/${inscripcion.id}/${accion}/`);
      toast.success(
        accion === "aceptar"
          ? "Solicitud aceptada."
          : "Solicitud rechazada."
      );
      await refrescar();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo responder.");
    } finally {
      setWorking(null);
    }
  }

  async function cancelar(inscripcion) {
    setWorking(inscripcion.id);
    try {
      await api.post(`/torneos/inscripciones/${inscripcion.id}/cancelar/`);
      toast.success("Inscripción cancelada. El cupo quedó disponible.");
      await refrescar();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo cancelar.");
    } finally {
      setWorking(null);
    }
  }

  return (
    <>
      <SectionCard
        title="Equipos del torneo"
        subtitle="Invitaciones, solicitudes y equipos aceptados"
        icon={Users}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={cupos ? "green" : "red"}>
              {aceptadas.length}/{torneo.maximo_equipos} cupos
            </Badge>
            <Button
              size="sm"
              icon={UserPlus}
              onClick={abrirModal}
              disabled={!puedeInvitar}
            >
              Invitar equipo
            </Button>
          </div>
        }
      >
        {loading ? (
          <p className="px-4 py-5 text-sm text-slate-500">
            Cargando inscripciones…
          </p>
        ) : (
          <div className="space-y-4 p-4">
            {torneo.estado !== "INSCRIPCION_ABIERTA" ? (
              <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                Las inscripciones solo se gestionan cuando el torneo está en
                “Inscripción abierta”.
              </p>
            ) : null}

            {torneo.minimo_jugadores_por_equipo ? (
              <p className="text-xs text-slate-500">
                Mínimo de jugadores por equipo:{" "}
                <b className="text-slate-700">
                  {torneo.minimo_jugadores_por_equipo}
                </b>
                .
              </p>
            ) : null}

            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                <Mail className="h-3.5 w-3.5" /> Solicitudes pendientes
                <Badge tone="amber">{solicitudes.length}</Badge>
              </p>
              {solicitudes.length ? (
                <div className="space-y-2">
                  {solicitudes.map((inscripcion) => (
                    <div
                      key={inscripcion.id}
                      className="rounded-xl border border-slate-100 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <EquipoLine inscripcion={inscripcion} />
                        <Badge tone="amber">Pendiente</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          icon={Check}
                          onClick={() => responder(inscripcion, "aceptar")}
                          disabled={working === inscripcion.id || cupos === 0}
                        >
                          Aceptar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          icon={X}
                          onClick={() => responder(inscripcion, "rechazar")}
                          disabled={working === inscripcion.id}
                        >
                          Rechazar
                        </Button>
                        {cupos === 0 ? (
                          <span className="text-xs font-medium text-rose-600">
                            Sin cupos disponibles
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  No hay solicitudes pendientes.
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                <UserPlus className="h-3.5 w-3.5" /> Invitaciones enviadas
                <Badge tone="violet">{invitaciones.length}</Badge>
              </p>
              {invitaciones.length ? (
                <div className="space-y-2">
                  {invitaciones.map((inscripcion) => (
                    <div
                      key={inscripcion.id}
                      className="rounded-xl border border-slate-100 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <EquipoLine inscripcion={inscripcion} />
                        <Badge tone="violet">Esperando respuesta</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="text-xs text-slate-400">
                          Enviada el {formatCo(inscripcion.created_at)}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => cancelar(inscripcion)}
                          disabled={working === inscripcion.id}
                        >
                          Cancelar invitación
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  No hay invitaciones pendientes de respuesta.
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                <Shield className="h-3.5 w-3.5" /> Equipos aceptados
                <Badge tone="green">{aceptadas.length}</Badge>
              </p>
              {aceptadas.length ? (
                <div className="space-y-2">
                  {aceptadas.map((inscripcion) => (
                    <div
                      key={inscripcion.id}
                      className="rounded-xl border border-slate-100 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <EquipoLine inscripcion={inscripcion} />
                        <Badge tone="green">Inscrito</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <CalendarDays className="h-3.5 w-3.5" />
                          Inscrito el {formatCo(inscripcion.respondida_en)}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => cancelar(inscripcion)}
                          disabled={working === inscripcion.id}
                        >
                          Cancelar inscripción
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  Aún no hay equipos aceptados en este torneo.
                </p>
              )}
            </div>

            {historial.length ? (
              <details className="rounded-xl border border-slate-100 p-3">
                <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide text-slate-500">
                  Historial ({historial.length})
                </summary>
                <div className="mt-2 divide-y divide-slate-100">
                  {historial.map((inscripcion) => (
                    <div
                      key={inscripcion.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-700">
                          {inscripcion.equipo_nombre}
                        </p>
                        <p className="text-xs text-slate-400">
                          {ORIGEN_LABEL[inscripcion.origen]} ·{" "}
                          {formatCo(inscripcion.respondida_en || inscripcion.created_at)}
                        </p>
                      </div>
                      <Badge tone={ESTADO_TONE[inscripcion.estado] || "neutral"}>
                        {inscripcion.estado}
                      </Badge>
                    </div>
                  ))}
                </div>
              </details>
            ) : null}
          </div>
        )}
      </SectionCard>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Invitar equipo"
        subtitle={`Equipos de ${torneo.deporte_nombre || "este deporte"} que aún no están inscritos.`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              icon={UserPlus}
              onClick={invitar}
              disabled={!equipoId || working === "invitar" || loadingEquipos}
            >
              {working === "invitar" ? "Enviando…" : "Enviar invitación"}
            </Button>
          </>
        }
      >
        {loadingEquipos ? (
          <p className="text-sm text-slate-500">Cargando equipos…</p>
        ) : equipos.length ? (
          <div className="space-y-4">
            <Field label="Equipo" required>
              <Select
                value={equipoId}
                onChange={(event) => setEquipoId(event.target.value)}
              >
                {equipos.map((equipo) => (
                  <option key={equipo.id} value={equipo.id}>
                    {equipo.nombre} · {equipo.dueno_nombre} ·{" "}
                    {equipo.cantidad_jugadores} jugadores
                  </option>
                ))}
              </Select>
            </Field>
            {torneo.minimo_jugadores_por_equipo ? (
              <p className="text-xs text-slate-500">
                El torneo exige al menos{" "}
                <b>{torneo.minimo_jugadores_por_equipo}</b> jugadores por equipo.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            No hay equipos disponibles de este deporte para invitar.
          </p>
        )}
      </Modal>
    </>
  );
}
