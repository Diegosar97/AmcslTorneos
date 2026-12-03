import { useEffect, useState } from "react";
import { Check, Mail, RefreshCw, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Loading,
  PageHeader,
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

export default function InvitacionesPage() {
  const [invitaciones, setInvitaciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const response = await api.get("/equipos/invitaciones/");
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

  async function responder(invitacion, accion) {
    setWorking(invitacion.id);
    try {
      await api.post(`/equipos/invitaciones/${invitacion.id}/${accion}/`);
      toast.success(
        accion === "aceptar"
          ? `Te uniste a ${invitacion.equipo_nombre}.`
          : "Invitación rechazada."
      );
      load();
    } catch (err) {
      const message =
        err.response?.data?.detail ||
        Object.values(err.response?.data || {}).flat().join(" ") ||
        "No se pudo responder la invitación.";
      toast.error(message);
    } finally {
      setWorking(null);
    }
  }

  const pendientes = invitaciones.filter((inv) => inv.estado === "PENDIENTE");

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={Mail}
        title="Mis invitaciones"
        subtitle="Invitaciones de equipos para unirte a su plantilla."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={load}>
            Actualizar
          </Button>
        }
      />

      {loading ? (
        <Loading />
      ) : invitaciones.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No tienes invitaciones"
          description="Cuando un dueño de equipo te invite, aparecerá aquí para que puedas aceptar o rechazar."
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge tone="amber">{pendientes.length} pendientes</Badge>
            <Badge tone="neutral">{invitaciones.length} en total</Badge>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            {invitaciones.map((invitacion) => (
              <Card key={invitacion.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-950 text-orange-400">
                      <Trophy className="h-6 w-6" />
                    </span>
                    <div>
                      <h3 className="font-black tracking-tight text-slate-900">
                        {invitacion.equipo_nombre}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Invitación recibida el {formatCo(invitacion.created_at)}
                      </p>
                    </div>
                  </div>
                  <Badge tone={ESTADO_TONE[invitacion.estado] || "neutral"}>
                    {invitacion.estado}
                  </Badge>
                </div>

                {invitacion.estado === "PENDIENTE" ? (
                  <div className="mt-4 flex gap-2">
                    <Button
                      icon={Check}
                      onClick={() => responder(invitacion, "aceptar")}
                      disabled={working === invitacion.id}
                      className="flex-1"
                    >
                      {working === invitacion.id ? "Procesando…" : "Aceptar"}
                    </Button>
                    <Button
                      variant="outline"
                      icon={X}
                      onClick={() => responder(invitacion, "rechazar")}
                      disabled={working === invitacion.id}
                      className="flex-1"
                    >
                      Rechazar
                    </Button>
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                    {invitacion.respondida_en
                      ? `Respondida el ${formatCo(invitacion.respondida_en)}`
                      : "Invitación cerrada."}
                  </p>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
