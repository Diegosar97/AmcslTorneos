import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  Mail,
  Shield,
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
  Modal,
  PageHeader,
  StatCard,
  Textarea,
} from "../components/ui.jsx";
import { api } from "../api/client";
import { formatCo } from "../utils/datetime";

const ESTADO_TONE = {
  PENDIENTE: "amber",
  ACEPTADA: "green",
  RECHAZADA: "red",
  CANCELADA: "neutral",
};

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function InvitacionesEntrenadorPage() {
  const [invitaciones, setInvitaciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [motivo, setMotivo] = useState("");
  const [motivoError, setMotivoError] = useState("");
  const [rejecting, setRejecting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const response = await api.get("/equipos/invitaciones-entrenador/");
      setInvitaciones(unwrap(response.data));
    } catch {
      toast.error("No se pudieron cargar tus invitaciones.");
      setInvitaciones([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const pendientes = useMemo(
    () => invitaciones.filter((item) => item.estado === "PENDIENTE"),
    [invitaciones]
  );
  const aceptadas = useMemo(
    () => invitaciones.filter((item) => item.estado === "ACEPTADA"),
    [invitaciones]
  );
  const rechazadas = useMemo(
    () => invitaciones.filter((item) => item.estado === "RECHAZADA"),
    [invitaciones]
  );
  const historial = useMemo(
    () => invitaciones.filter((item) => item.estado !== "PENDIENTE"),
    [invitaciones]
  );

  async function aceptar(invitacion) {
    setWorking(invitacion.id);
    try {
      await api.post(
        `/equipos/invitaciones-entrenador/${invitacion.id}/aceptar/`
      );
      toast.success(`Ahora diriges ${invitacion.equipo_nombre}.`);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo aceptar.");
    } finally {
      setWorking(null);
    }
  }

  function abrirRechazo(invitacion) {
    setRejectTarget(invitacion);
    setMotivo("");
    setMotivoError("");
  }

  function cerrarRechazo() {
    setRejectTarget(null);
    setMotivo("");
    setMotivoError("");
  }

  async function confirmarRechazo() {
    if (!rejectTarget) return;
    if (!motivo.trim()) {
      setMotivoError("Debes indicar el motivo del rechazo.");
      return;
    }
    setRejecting(true);
    try {
      await api.post(
        `/equipos/invitaciones-entrenador/${rejectTarget.id}/rechazar/`,
        { motivo }
      );
      toast.success("Invitación rechazada.");
      cerrarRechazo();
      await load();
    } catch (err) {
      const message =
        err.response?.data?.motivo?.[0] ||
        err.response?.data?.detail ||
        "No se pudo rechazar la invitación.";
      setMotivoError(message);
      toast.error(message);
    } finally {
      setRejecting(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={Mail}
        title="Invitaciones de equipo"
        subtitle="Revisa las invitaciones de dueños para unirte a sus equipos."
        actions={
          <Button variant="outline" onClick={load}>
            Actualizar
          </Button>
        }
      />

      {loading ? (
        <Loading label="Cargando invitaciones…" />
      ) : invitaciones.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No tienes invitaciones"
          description="Cuando un dueño de equipo te invite a su cuerpo técnico, aparecerá aquí."
        />
      ) : (
        <>
          <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard
              label="Pendientes"
              value={pendientes.length}
              icon={Mail}
              tone="orange"
            />
            <StatCard
              label="Aceptadas"
              value={aceptadas.length}
              icon={Check}
              tone="green"
            />
            <StatCard
              label="Rechazadas"
              value={rechazadas.length}
              icon={X}
              tone="violet"
            />
          </section>

          {pendientes.length ? (
            <div className="mb-5 space-y-3">
              {pendientes.map((invitacion) => (
                <Card key={invitacion.id} className="overflow-hidden">
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
                        {invitacion.equipo_logo ? (
                          <img
                            src={invitacion.equipo_logo}
                            alt={invitacion.equipo_nombre}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Shield className="h-6 w-6" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-black tracking-tight text-slate-900">
                            {invitacion.equipo_nombre}
                          </h3>
                          <Badge tone="amber">Pendiente</Badge>
                        </div>
                        <p className="mt-0.5 text-sm text-slate-500">
                          {invitacion.equipo_deporte_nombre} · Dueño:{" "}
                          {invitacion.dueno_nombre}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {invitacion.equipo_cantidad_jugadores} jugadores
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3.5 w-3.5" />
                            {formatCo(invitacion.created_at)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        icon={Check}
                        onClick={() => aceptar(invitacion)}
                        disabled={working === invitacion.id}
                      >
                        Aceptar
                      </Button>
                      <Button
                        variant="outline"
                        icon={X}
                        onClick={() => abrirRechazo(invitacion)}
                        disabled={working === invitacion.id}
                      >
                        Rechazar
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <p className="mb-5 rounded-xl border border-dashed border-slate-200 bg-white/60 px-4 py-6 text-sm text-slate-500">
              No tienes invitaciones pendientes.
            </p>
          )}

          {historial.length ? (
            <Card className="overflow-hidden">
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Historial
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {historial.map((invitacion) => (
                  <div
                    key={invitacion.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">
                        {invitacion.equipo_nombre}
                      </p>
                      <p className="text-xs text-slate-400">
                        {invitacion.equipo_deporte_nombre} ·{" "}
                        {invitacion.dueno_nombre}
                      </p>
                      {invitacion.motivo ? (
                        <p className="mt-1 text-xs text-slate-500">
                          Motivo: {invitacion.motivo}
                        </p>
                      ) : null}
                    </div>
                    <Badge tone={ESTADO_TONE[invitacion.estado] || "neutral"}>
                      {invitacion.estado}
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </>
      )}

      <Modal
        open={Boolean(rejectTarget)}
        onClose={cerrarRechazo}
        title="Rechazar invitación"
        subtitle={rejectTarget?.equipo_nombre}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={cerrarRechazo}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              icon={X}
              onClick={confirmarRechazo}
              disabled={rejecting}
            >
              {rejecting ? "Rechazando…" : "Rechazar invitación"}
            </Button>
          </>
        }
      >
        <Field label="Motivo del rechazo" required error={motivoError}>
          <Textarea
            value={motivo}
            onChange={(event) => {
              setMotivo(event.target.value);
              setMotivoError("");
            }}
            placeholder="Explica por qué no puedes unirte al equipo."
            required
          />
        </Field>
      </Modal>
    </div>
  );
}
