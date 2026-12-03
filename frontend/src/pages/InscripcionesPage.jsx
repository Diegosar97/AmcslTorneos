import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardList,
  Eye,
  Mail,
  RefreshCw,
  Send,
  Shield,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Loading,
  PageHeader,
  SectionCard,
  Select,
  StatCard,
} from "../components/ui.jsx";
import TorneoDetalleModal from "../components/TorneoDetalleModal.jsx";
import { api } from "../api/client";
import { dateOnlyCo, formatCo } from "../utils/datetime";

const ESTADO_TONE = {
  PENDIENTE: "amber",
  ACEPTADA: "green",
  RECHAZADA: "red",
  CANCELADA: "neutral",
};

const ORIGEN_LABEL = {
  INVITACION: "Invitación del organizador",
  SOLICITUD: "Solicitud enviada",
};

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function InscripcionesPage() {
  const [equipos, setEquipos] = useState([]);
  const [equipoId, setEquipoId] = useState("");
  const [inscripciones, setInscripciones] = useState([]);
  const [torneos, setTorneos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingTorneos, setLoadingTorneos] = useState(false);
  const [working, setWorking] = useState(null);
  const [detalleTorneoId, setDetalleTorneoId] = useState(null);
  const [detalleInscripcion, setDetalleInscripcion] = useState(null);

  const equipo = useMemo(
    () => equipos.find((item) => String(item.id) === String(equipoId)) || null,
    [equipos, equipoId]
  );

  async function loadEquipos() {
    setLoading(true);
    try {
      const response = await api.get("/equipos/equipos/");
      const data = unwrap(response.data);
      setEquipos(data);
      if (data.length) setEquipoId(String(data[0].id));
    } catch {
      toast.error("No se pudieron cargar tus equipos.");
      setEquipos([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEquipos();
  }, []);

  async function loadInscripciones() {
    if (!equipoId) {
      setInscripciones([]);
      return;
    }
    try {
      const response = await api.get(`/torneos/inscripciones/?equipo=${equipoId}`);
      setInscripciones(unwrap(response.data));
    } catch {
      toast.error("No se pudieron cargar tus inscripciones.");
      setInscripciones([]);
    }
  }

  async function loadTorneos() {
    if (!equipo) {
      setTorneos([]);
      return;
    }
    setLoadingTorneos(true);
    try {
      const response = await api.get(
        `/torneos/torneos/disponibles/?deporte=${equipo.deporte}`
      );
      setTorneos(unwrap(response.data));
    } catch {
      toast.error("No se pudieron cargar los torneos disponibles.");
      setTorneos([]);
    } finally {
      setLoadingTorneos(false);
    }
  }

  useEffect(() => {
    loadInscripciones();
    loadTorneos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [equipoId]);

  async function recargar() {
    await Promise.all([loadInscripciones(), loadTorneos()]);
  }

  async function responder(inscripcion, accion) {
    setWorking(inscripcion.id);
    try {
      await api.post(`/torneos/inscripciones/${inscripcion.id}/${accion}/`);
      toast.success(
        accion === "aceptar"
          ? `Te inscribiste en ${inscripcion.torneo_nombre}.`
          : "Invitación rechazada."
      );
      await recargar();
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
      toast.success("Inscripción cancelada.");
      await recargar();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo cancelar.");
    } finally {
      setWorking(null);
    }
  }

  async function solicitar(torneo) {
    if (!equipo) return;
    setWorking(`torneo-${torneo.id}`);
    try {
      await api.post("/torneos/inscripciones/solicitar/", {
        torneo: torneo.id,
        equipo: equipo.id,
      });
      toast.success(`Solicitud enviada para ${torneo.nombre}.`);
      await recargar();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo enviar la solicitud.");
    } finally {
      setWorking(null);
    }
  }

  function abrirDetalle(torneoId, inscripcion = null) {
    setDetalleTorneoId(torneoId);
    setDetalleInscripcion(inscripcion);
  }

  function cerrarDetalle() {
    setDetalleTorneoId(null);
    setDetalleInscripcion(null);
  }

  async function responderDetalle(accion) {
    if (!detalleInscripcion) return;
    await responder(detalleInscripcion, accion);
    cerrarDetalle();
  }

  async function cancelarDetalle() {
    if (!detalleInscripcion) return;
    await cancelar(detalleInscripcion);
    cerrarDetalle();
  }

  const porTorneo = useMemo(() => {
    const map = {};
    inscripciones.forEach((item) => {
      if (
        ["PENDIENTE", "ACEPTADA"].includes(item.estado) &&
        !map[item.torneo]
      ) {
        map[item.torneo] = item;
      }
    });
    return map;
  }, [inscripciones]);

  const pendientes = inscripciones.filter((item) => item.estado === "PENDIENTE");
  const aceptadas = inscripciones.filter((item) => item.estado === "ACEPTADA");
  const activas = useMemo(
    () =>
      inscripciones.filter((item) =>
        ["PENDIENTE", "ACEPTADA"].includes(item.estado)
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

  if (loading) {
    return (
      <div className="animate-fade-up">
        <PageHeader
          icon={ClipboardList}
          title="Inscripciones"
          subtitle="Gestiona tus invitaciones y solicitudes de torneos."
        />
        <Loading label="Cargando tus equipos…" />
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={ClipboardList}
        title="Inscripciones"
        subtitle="Responde invitaciones y solicita cupo en torneos abiertos."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={recargar}>
            Actualizar
          </Button>
        }
      />

      {!equipos.length ? (
        <EmptyState
          icon={Shield}
          title="Aún no tienes equipos"
          description="Crea un equipo para poder inscribirlo en torneos."
          action={
            <Link
              to="/equipos"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white shadow-glow transition hover:bg-orange-600"
            >
              Ir a mis equipos <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      ) : (
        <>
          <Card className="mb-5 p-4">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <Field label="Equipo">
                <Select
                  value={equipoId}
                  onChange={(event) => setEquipoId(event.target.value)}
                >
                  {equipos.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nombre} · {item.deporte_nombre}
                    </option>
                  ))}
                </Select>
              </Field>
              {equipo ? (
                <Badge tone="orange">
                  {equipo.deporte_nombre} · {equipo.cantidad_jugadores} jugadores
                </Badge>
              ) : null}
            </div>
          </Card>

          <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard
              label="Invitaciones pendientes"
              value={pendientes.filter((item) => item.origen === "INVITACION").length}
              icon={Mail}
              tone="violet"
            />
            <StatCard
              label="Inscripciones aceptadas"
              value={aceptadas.length}
              icon={Check}
              tone="green"
            />
            <StatCard
              label="Torneos disponibles"
              value={torneos.length}
              icon={Trophy}
              tone="orange"
            />
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <SectionCard
              title="Mis invitaciones y solicitudes"
              subtitle="Invitaciones y solicitudes activas"
              icon={Mail}
              actions={<Badge tone="neutral">{activas.length}</Badge>}
            >
              {activas.length ? (
                <div className="divide-y divide-slate-100">
                  {activas.map((inscripcion) => (
                    <div key={inscripcion.id} className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-black text-slate-900">
                            {inscripcion.torneo_nombre}
                          </p>
                          <p className="text-xs text-slate-400">
                            {ORIGEN_LABEL[inscripcion.origen]} ·{" "}
                            {formatCo(inscripcion.created_at)}
                          </p>
                        </div>
                        <Badge tone={ESTADO_TONE[inscripcion.estado] || "neutral"}>
                          {inscripcion.estado}
                        </Badge>
                      </div>

                      {inscripcion.estado === "PENDIENTE" ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {inscripcion.origen === "INVITACION" ? (
                            <>
                              <Button
                                icon={Check}
                                size="sm"
                                onClick={() => responder(inscripcion, "aceptar")}
                                disabled={working === inscripcion.id}
                              >
                                Aceptar
                              </Button>
                              <Button
                                icon={X}
                                size="sm"
                                variant="outline"
                                onClick={() => responder(inscripcion, "rechazar")}
                                disabled={working === inscripcion.id}
                              >
                                Rechazar
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => cancelar(inscripcion)}
                              disabled={working === inscripcion.id}
                            >
                              Cancelar solicitud
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={Eye}
                            onClick={() =>
                              abrirDetalle(inscripcion.torneo, inscripcion)
                            }
                          >
                            Ver detalle
                          </Button>
                        </div>
                      ) : null}

                      {inscripcion.estado === "ACEPTADA" ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Badge tone="green">Equipo inscrito</Badge>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => cancelar(inscripcion)}
                            disabled={working === inscripcion.id}
                          >
                            Retirar equipo
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={Eye}
                            onClick={() =>
                              abrirDetalle(inscripcion.torneo, inscripcion)
                            }
                          >
                            Ver detalle
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="px-4 py-6 text-sm text-slate-500">
                  Este equipo no tiene invitaciones ni solicitudes activas.
                </p>
              )}
              {historial.length ? (
                <details className="border-t border-slate-100 px-4 py-3">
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
                            {inscripcion.torneo_nombre}
                          </p>
                          <p className="text-xs text-slate-400">
                            {ORIGEN_LABEL[inscripcion.origen]} ·{" "}
                            {formatCo(inscripcion.created_at)}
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
            </SectionCard>

            <SectionCard
              title="Torneos disponibles"
              subtitle={`Abiertos para ${equipo?.deporte_nombre || "tu deporte"}`}
              icon={Trophy}
              actions={<Badge tone="orange">{torneos.length}</Badge>}
            >
              {loadingTorneos ? (
                <Loading label="Buscando torneos…" />
              ) : torneos.length ? (
                <div className="divide-y divide-slate-100">
                  {torneos.map((torneo) => {
                    const inscripcion = porTorneo[torneo.id];
                    const sinCupos = torneo.cupos_disponibles === 0;
                    const cumpleMinimo =
                      !torneo.minimo_jugadores_por_equipo ||
                      (equipo?.cantidad_jugadores || 0) >=
                        torneo.minimo_jugadores_por_equipo;
                    return (
                      <div key={torneo.id} className="p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-black text-slate-900">
                              {torneo.nombre}
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="h-3.5 w-3.5" />
                                {dateOnlyCo(torneo.fecha_inicio)} –{" "}
                                {dateOnlyCo(torneo.fecha_fin)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3.5 w-3.5" />
                                {torneo.inscripciones_aceptadas}/{torneo.maximo_equipos}
                              </span>
                              {torneo.minimo_jugadores_por_equipo ? (
                                <span className="inline-flex items-center gap-1">
                                  Mín. {torneo.minimo_jugadores_por_equipo} jugadores
                                </span>
                              ) : null}
                            </p>
                          </div>
                          {inscripcion ? (
                            <Badge
                              tone={ESTADO_TONE[inscripcion.estado] || "neutral"}
                            >
                              {inscripcion.estado}
                            </Badge>
                          ) : sinCupos ? (
                            <Badge tone="red">Sin cupos</Badge>
                          ) : !cumpleMinimo ? (
                            <Badge tone="amber">Plantilla insuficiente</Badge>
                          ) : (
                            <Badge tone="green">
                              {torneo.cupos_disponibles} cupos
                            </Badge>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {!inscripcion && !sinCupos && cumpleMinimo ? (
                            <Button
                              size="sm"
                              icon={Send}
                              onClick={() => solicitar(torneo)}
                              disabled={working === `torneo-${torneo.id}`}
                            >
                              Solicitar inscripción
                            </Button>
                          ) : null}
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={Eye}
                            onClick={() => abrirDetalle(torneo.id)}
                          >
                            Ver detalle
                          </Button>
                        </div>
                        {!inscripcion && !sinCupos && !cumpleMinimo ? (
                          <p className="mt-2 text-xs font-medium text-amber-700">
                            Tu equipo tiene {equipo?.cantidad_jugadores || 0} jugadores
                            y el torneo exige al menos{" "}
                            {torneo.minimo_jugadores_por_equipo}.
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="px-4 py-6 text-sm text-slate-500">
                  No hay torneos abiertos de {equipo?.deporte_nombre || "este deporte"}.
                </p>
              )}
            </SectionCard>
          </div>
        </>
      )}

      <TorneoDetalleModal
        open={Boolean(detalleTorneoId)}
        torneoId={detalleTorneoId}
        onClose={cerrarDetalle}
        footer={
          detalleInscripcion?.estado === "PENDIENTE" &&
          detalleInscripcion?.origen === "INVITACION" ? (
            <>
              <Button
                variant="ghost"
                icon={X}
                onClick={() => responderDetalle("rechazar")}
                disabled={working === detalleInscripcion.id}
              >
                Rechazar
              </Button>
              <Button
                icon={Check}
                onClick={() => responderDetalle("aceptar")}
                disabled={working === detalleInscripcion.id}
              >
                Aceptar invitación
              </Button>
            </>
          ) : detalleInscripcion?.estado === "PENDIENTE" ? (
            <Button
              variant="outline"
              onClick={cancelarDetalle}
              disabled={working === detalleInscripcion.id}
            >
              Cancelar solicitud
            </Button>
          ) : detalleInscripcion?.estado === "ACEPTADA" ? (
            <Button
              variant="outline"
              onClick={cancelarDetalle}
              disabled={working === detalleInscripcion.id}
            >
              Retirar equipo
            </Button>
          ) : null
        }
      />
    </div>
  );
}
