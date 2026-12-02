import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import AuthShell from "../components/AuthShell.jsx";
import { Alert, Button, Field, Input } from "../components/ui.jsx";
import { api } from "../api/client";

export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/password/reset/confirm/", { token, password });
      setOk(true);
      toast.success("Contraseña actualizada.");
      setTimeout(() => navigate("/login"), 1400);
    } catch (err) {
      const message = err.response?.data?.detail || "No se pudo restablecer la contraseña.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Nueva contraseña"
      subtitle="Define una contraseña nueva para tu cuenta."
      footer={
        <Link to="/login" className="font-semibold text-orange-600 hover:underline">
          Volver al login
        </Link>
      }
    >
      {ok ? (
        <Alert tone="success">Contraseña actualizada. Redirigiendo al login…</Alert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Field label="Nueva contraseña" hint="Mínimo 8 caracteres." required>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="password"
                className="pl-10"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={8}
              />
            </div>
          </Field>
          <Field label="Confirmar contraseña" required>
            <Input
              type="password"
              placeholder="••••••••"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              required
              minLength={8}
            />
          </Field>
          <Button type="submit" className="w-full" disabled={loading} icon={ShieldCheck}>
            {loading ? "Guardando…" : "Guardar contraseña"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
