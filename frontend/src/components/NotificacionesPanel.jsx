import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { Badge, Button, SectionCard } from "./ui.jsx";
import { api } from "../api/client";
import { formatCo } from "../utils/datetime";

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function NotificacionesPanel() {
  const navigate = useNavigate();
  const [notificaciones, setNotificaciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [marcando, setMarcando] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const response = await api.get("/auth/notificaciones/");
      setNotificaciones(unwrap(response.data));
    } catch {
      setNotificaciones([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const noLeidas = notificaciones.filter((notificacion) => !notificacion.leida).length;

  async function marcarTodas() {
    setMarcando(true);
    try {
      await api.post("/auth/notificaciones/marcar-todas/");
      await load();
    } finally {
      setMarcando(false);
    }
  }

  async function abrir(notificacion) {
    if (!notificacion.leida) {
      try {
        await api.post(`/auth/notificaciones/${notificacion.id}/marcar-leida/`);
      } catch {
        // Si falla el marcado, igual permitimos navegar.
      }
    }
    navigate(notificacion.url || "/");
  }

  return (
    <SectionCard
      title="Notificaciones"
      subtitle="Invitaciones, solicitudes y respuestas"
      icon={Bell}
      actions={
        <div className="flex items-center gap-2">
          <Badge tone={noLeidas ? "orange" : "neutral"}>
            {noLeidas} sin leer
          </Badge>
          {noLeidas ? (
            <Button
              variant="ghost"
              size="sm"
              icon={CheckCheck}
              onClick={marcarTodas}
              disabled={marcando}
            >
              Marcar leídas
            </Button>
          ) : null}
        </div>
      }
    >
      {loading ? (
        <p className="px-4 py-5 text-sm text-slate-500">Cargando notificaciones…</p>
      ) : notificaciones.length ? (
        <div className="divide-y divide-slate-100">
          {notificaciones.slice(0, 6).map((notificacion) => (
            <Link
              key={notificacion.id}
              to={notificacion.url || "/"}
              onClick={(event) => {
                event.preventDefault();
                abrir(notificacion);
              }}
              className={`flex items-start gap-3 px-4 py-3 transition hover:bg-orange-50/40 ${
                notificacion.leida ? "opacity-70" : ""
              }`}
            >
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                  notificacion.leida ? "bg-slate-300" : "bg-orange-500"
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-800">
                  {notificacion.titulo}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {notificacion.mensaje}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {formatCo(notificacion.created_at)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="px-4 py-6 text-sm text-slate-500">
          No tienes notificaciones por ahora.
        </p>
      )}
    </SectionCard>
  );
}
