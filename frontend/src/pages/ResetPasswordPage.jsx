import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import AuthShell from "../components/AuthShell.jsx";
import { Alert, Button, Field, Input } from "../components/ui.jsx";
import { api } from "../api/client";
import {
  hasErrors,
  minLength,
  parseApiErrors,
  required,
} from "../utils/validation.js";

export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  function updatePassword(value) {
    setPassword(value);
    setError("");
    setErrors((current) => ({ ...current, password: "", confirm: "" }));
  }

  function updateConfirm(value) {
    setConfirm(value);
    setError("");
    setErrors((current) => ({ ...current, confirm: "" }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    const nextErrors = {
      password:
        required(password, "La contraseña es obligatoria.") ||
        minLength(password, 8, "La contraseña debe tener al menos 8 caracteres."),
      confirm: required(confirm, "Confirma la contraseña."),
    };
    if (!nextErrors.password && !nextErrors.confirm && password !== confirm) {
      nextErrors.confirm = "Las contraseñas no coinciden.";
    }
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      setError("");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await api.post("/auth/password/reset/confirm/", { token, password });
      setOk(true);
      toast.success("Contraseña actualizada.");
      setTimeout(() => navigate("/login"), 1400);
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "password",
      ]);
      setErrors(fieldErrors);
      const message = general || "No se pudo restablecer la contraseña.";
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
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Field
            label="Nueva contraseña"
            hint="Mínimo 8 caracteres."
            required
            error={errors.password}
          >
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="password"
                className="pl-10"
                placeholder="••••••••"
                value={password}
                onChange={(event) => updatePassword(event.target.value)}
                required
                minLength={8}
              />
            </div>
          </Field>
          <Field label="Confirmar contraseña" required error={errors.confirm}>
            <Input
              type="password"
              placeholder="••••••••"
              value={confirm}
              onChange={(event) => updateConfirm(event.target.value)}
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
