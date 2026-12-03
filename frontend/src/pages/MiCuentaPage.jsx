import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  PageHeader,
  SectionCard,
  Select,
} from "../components/ui.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { api } from "../api/client";

export const ROL_LABEL = {
  ADMIN: "Admin",
  ORGANIZADOR: "Organizador",
  DUENO: "Dueño de equipo",
  ENTRENADOR: "Entrenador",
  JUGADOR: "Jugador",
  ARBITRO: "Árbitro",
};

function initials(name = "") {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "A";
}

export default function MiCuentaPage() {
  const { user, rolActivo, switchRole, logout } = useAuth();
  const navigate = useNavigate();
  const [cambiando, setCambiando] = useState(false);
  const [roleError, setRoleError] = useState("");
  const [enviandoReset, setEnviandoReset] = useState(false);
  const [resetEnviado, setResetEnviado] = useState(false);

  async function handleSwitch(event) {
    const rol = event.target.value;
    if (rol === rolActivo) return;
    setRoleError("");
    setCambiando(true);
    try {
      await switchRole(rol);
      toast.success(`Ahora navegas como ${ROL_LABEL[rol] || rol}.`);
      navigate("/");
    } catch (err) {
      const message = err.response?.data?.detail || "No se pudo cambiar de rol.";
      setRoleError(message);
      toast.error(message);
    } finally {
      setCambiando(false);
    }
  }

  async function enviarReset() {
    if (!user?.email) return;
    setEnviandoReset(true);
    try {
      await api.post("/auth/password/reset/", { email: user.email });
      setResetEnviado(true);
      toast.success("Si la cuenta existe, enviamos un enlace de restablecimiento.");
    } catch {
      toast.error("No se pudo solicitar el restablecimiento.");
    } finally {
      setEnviandoReset(false);
    }
  }

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <PageHeader
        icon={UserCircle2}
        title="Mi cuenta"
        subtitle="Datos de tu perfil y rol con el que navegas."
      />

      <Card className="mb-5 overflow-hidden">
        <div className="relative flex items-center gap-4 bg-ink-950 p-6 text-white">
          <div className="absolute inset-0 bg-hero-grid bg-hero-grid opacity-40" />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500 text-xl font-black shadow-glow">
            {initials(user?.nombre)}
          </span>
          <div className="relative">
            <h2 className="text-xl font-black tracking-tight">{user?.nombre}</h2>
            <p className="flex items-center gap-1.5 text-sm text-slate-300">
              <Mail className="h-3.5 w-3.5" /> {user?.email}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(user?.roles || []).map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white ring-1 ring-inset ring-white/15"
                >
                  {ROL_LABEL[role] || role}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-5 sm:grid-cols-2">
        <SectionCard title="Rol activo" subtitle="Cambia cómo navegas la plataforma" icon={ShieldCheck}>
          <div className="space-y-3 p-4">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
              <span className="text-sm font-medium text-slate-600">Navegando como</span>
              <Badge tone="orange">{ROL_LABEL[rolActivo] || rolActivo}</Badge>
            </div>
            <Field label="Cambiar rol" error={roleError}>
              <Select value={rolActivo || ""} onChange={handleSwitch} disabled={cambiando}>
                {(user?.roles || []).map((role) => (
                  <option key={role} value={role}>
                    {ROL_LABEL[role] || role}
                  </option>
                ))}
              </Select>
            </Field>
            <p className="text-xs text-slate-400">
              Al cambiar de rol se emiten nuevos permisos sin cerrar sesión.
            </p>
          </div>
        </SectionCard>

        <SectionCard title="Seguridad" subtitle="Acceso y contraseña" icon={KeyRound}>
          <div className="space-y-3 p-4">
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-700">
              <BadgeCheck className="h-4 w-4" /> Cuenta activa
            </div>
            {resetEnviado ? (
              <Alert tone="success">
                Revisa la bandeja o la consola del servidor: el enlace de restablecimiento se
                imprime allí.
              </Alert>
            ) : null}
            <Button
              variant="outline"
              icon={RefreshCw}
              onClick={enviarReset}
              disabled={enviandoReset}
              className="w-full"
            >
              {enviandoReset ? "Enviando…" : "Enviar enlace de cambio de contraseña"}
            </Button>
            <Button
              variant="ghost"
              icon={LogOut}
              onClick={handleLogout}
              className="w-full hover:text-rose-600"
            >
              Cerrar sesión
            </Button>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
