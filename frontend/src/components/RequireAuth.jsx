import { Link, Navigate, useLocation } from "react-router-dom";
import { Lock, ShieldAlert } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { Button, Card, Loading } from "./ui.jsx";

const ROL_LABEL = {
  ADMIN: "Admin",
  ORGANIZADOR: "Organizador",
  DUENO: "Dueño de equipo",
  ENTRENADOR: "Entrenador",
  JUGADOR: "Jugador",
  ARBITRO: "Árbitro",
};

export default function RequireAuth({ children, anyRole, role }) {
  const { user, rolActivo, loading, switchRole } = useAuth();
  const location = useLocation();

  if (loading) return <Loading label="Verificando sesión…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const allowed = role ? rolActivo === role : true;
  const allowedAny = anyRole ? anyRole.includes(rolActivo) : true;

  if (!allowed || !allowedAny) {
    const required = role ? ROL_LABEL[role] || role : anyRole.map((r) => ROL_LABEL[r] || r).join(" o ");
    const available = (user.roles || []).filter((r) => r !== rolActivo);
    return (
      <div className="mx-auto max-w-xl py-10">
        <Card className="p-8 text-center">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <Lock className="h-7 w-7" />
          </span>
          <h1 className="text-xl font-black tracking-tight text-slate-900">Sección restringida</h1>
          <p className="mt-2 text-sm text-slate-500">
            Necesitas el rol <b>{required}</b> activo para entrar aquí. Estás operando como{" "}
            <b>{ROL_LABEL[rolActivo] || rolActivo}</b>.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {available.map((r) => (
              <Button key={r} variant="outline" onClick={() => switchRole(r)}>
                <ShieldAlert className="h-4 w-4" /> Cambiar a {ROL_LABEL[r] || r}
              </Button>
            ))}
            <Link
              to="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink-900 px-4 text-sm font-semibold text-white transition hover:bg-ink-800"
            >
              Volver al inicio
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return children;
}
