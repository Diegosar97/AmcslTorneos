import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock } from "lucide-react";
import { Button, Modal } from "./ui.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import axios from "axios";
import { API_URL } from "../api/client";

const ACTIVITY_KEY = "amcsl_last_activity";
const HOLD_MS = 5000;

export default function InactivityGuard() {
  const { user, logout, tiempoInactividad, segundosAvisoInactividad } = useAuth();
  const navigate = useNavigate();
  const [warning, setWarning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [holdSeconds, setHoldSeconds] = useState(0);
  const lastActivityRef = useRef(Date.now());
  const lastWriteRef = useRef(0);
  const lastHeartbeatRef = useRef(0);
  const loggedOutRef = useRef(false);
  const warningRef = useRef(false);
  const holdUntilRef = useRef(0);

  const minutos = Number(tiempoInactividad) || 0;
  const timeoutMs = minutos * 60 * 1000;
  const warningMs =
    Math.min(Math.max(Number(segundosAvisoInactividad) || 30, 1), 50) * 1000;
  const heartbeatMs = Math.max(10000, Math.min(60000, timeoutMs / 2));

  function actualizarWarning(value) {
    warningRef.current = value;
    setWarning(value);
    if (!value) {
      holdUntilRef.current = 0;
      setHoldSeconds(0);
    }
  }

  function enviarLatido(now) {
    if (now - lastHeartbeatRef.current < heartbeatMs) return;
    lastHeartbeatRef.current = now;
    const refresh = localStorage.getItem("amcsl_refresh");
    if (!refresh) return;
    axios
      .post(`${API_URL}/auth/extender-sesion/`, { refresh })
      .catch(() => {});
  }

  function registrarActividad() {
    const now = Date.now();
    lastActivityRef.current = now;
    if (now - lastWriteRef.current > 2000) {
      localStorage.setItem(ACTIVITY_KEY, String(now));
      lastWriteRef.current = now;
    }
    if (warningRef.current) {
      holdUntilRef.current = now + HOLD_MS;
      setHoldSeconds(Math.ceil(HOLD_MS / 1000));
    }
    enviarLatido(now);
  }

  function cerrarPorInactividad() {
    if (loggedOutRef.current) return;
    loggedOutRef.current = true;
    logout();
    navigate("/login?motivo=inactividad", { replace: true });
  }

  useEffect(() => {
    if (!user || timeoutMs <= 0) return undefined;

    const guardado = Number(localStorage.getItem(ACTIVITY_KEY));
    const ahora = Date.now();
    if (guardado && ahora - guardado >= timeoutMs) {
      cerrarPorInactividad();
      return undefined;
    }
    if (guardado && ahora - guardado < timeoutMs) {
      lastActivityRef.current = guardado;
    } else {
      lastActivityRef.current = ahora;
      localStorage.setItem(ACTIVITY_KEY, String(ahora));
    }
    lastWriteRef.current = ahora;
    lastHeartbeatRef.current = ahora;

    const eventos = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];
    eventos.forEach((evento) =>
      window.addEventListener(evento, registrarActividad, true)
    );
    window.addEventListener("amcsl:activity", registrarActividad);

    function onStorage(event) {
      if (event.key === ACTIVITY_KEY && event.newValue) {
        lastActivityRef.current = Number(event.newValue);
        actualizarWarning(false);
      }
      if (event.key === "amcsl_access" && !event.newValue) {
        logout();
        navigate("/login", { replace: true });
      }
    }
    window.addEventListener("storage", onStorage);

    const interval = window.setInterval(() => {
      const ahoraTick = Date.now();
      const restante = timeoutMs - (ahoraTick - lastActivityRef.current);

      // Si el aviso está visible y hubo actividad, mantenerlo 5 segundos.
      if (warningRef.current && holdUntilRef.current > ahoraTick) {
        setHoldSeconds(Math.ceil((holdUntilRef.current - ahoraTick) / 1000));
        return;
      }
      if (warningRef.current && holdUntilRef.current) {
        actualizarWarning(false);
      }

      if (restante <= 0) {
        window.clearInterval(interval);
        cerrarPorInactividad();
        return;
      }
      if (restante <= warningMs) {
        actualizarWarning(true);
        setSeconds(Math.ceil(restante / 1000));
      } else {
        actualizarWarning(false);
      }
    }, 1000);

    return () => {
      window.clearInterval(interval);
      eventos.forEach((evento) =>
        window.removeEventListener(evento, registrarActividad, true)
      );
      window.removeEventListener("amcsl:activity", registrarActividad);
      window.removeEventListener("storage", onStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, timeoutMs, warningMs, heartbeatMs]);

  function extenderSesion() {
    const now = Date.now();
    lastActivityRef.current = now;
    lastWriteRef.current = now;
    lastHeartbeatRef.current = now;
    localStorage.setItem(ACTIVITY_KEY, String(now));
    actualizarWarning(false);

    const refresh = localStorage.getItem("amcsl_refresh");
    if (!refresh) {
      cerrarPorInactividad();
      return;
    }
    axios
      .post(`${API_URL}/auth/extender-sesion/`, { refresh })
      .catch(() => {
        cerrarPorInactividad();
      });
  }

  function salirAhora() {
    logout();
    navigate("/login", { replace: true });
  }

  if (!user || timeoutMs <= 0) return null;

  return (
    <Modal
      open={warning}
      onClose={extenderSesion}
      title={holdSeconds > 0 ? "Sesión extendida" : "Sesión por expirar"}
      subtitle={
        holdSeconds > 0
          ? "Detectamos actividad en tu cuenta."
          : "Detectamos inactividad en tu cuenta."
      }
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={salirAhora}>
            Cerrar sesión
          </Button>
          <Button onClick={extenderSesion}>Seguir conectado</Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
          <Clock className="h-5 w-5" />
        </span>
        {holdSeconds > 0 ? (
          <p className="text-sm text-slate-600">
            Tu sesión se extendió. Este aviso se cerrará en{" "}
            <b className="text-slate-900">{holdSeconds} segundos</b>.
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            Tu sesión se cerrará por inactividad en{" "}
            <b className="text-slate-900">{seconds} segundos</b>. Puedes seguir
            conectado si lo necesitas.
          </p>
        )}
      </div>
    </Modal>
  );
}
