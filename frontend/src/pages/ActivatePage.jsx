import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BadgeCheck, KeyRound } from "lucide-react";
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

export default function ActivatePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  function updatePassword(value) {
    setPassword(value);
    setError("");
    setErrors((current) => ({ ...current, password: "" }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    const nextErrors = {
      password:
        required(password, "La contraseña es obligatoria.") ||
        minLength(password, 8, "La contraseña debe tener al menos 8 caracteres."),
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      setError("");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await api.post("/auth/activate/", { token, password });
      setOk(true);
      toast.success("Cuenta activada. Ya puedes iniciar sesión.");
      setTimeout(() => navigate("/login"), 1400);
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "password",
      ]);
      setErrors(fieldErrors);
      const message = general || "No se pudo activar la cuenta.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Activar cuenta"
      subtitle="Define tu contraseña para activar la cuenta que crearon para ti."
      footer={
        <Link to="/login" className="font-semibold text-orange-600 hover:underline">
          Volver al login
        </Link>
      }
    >
      {error ? (
        <div className="mb-4">
          <Alert tone="danger">{error}</Alert>
        </div>
      ) : null}
      {ok ? (
        <div className="mb-4">
          <Alert tone="success">Cuenta activada. Redirigiendo al login…</Alert>
        </div>
      ) : null}

      <form onSubmit={onSubmit} noValidate className="space-y-4">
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

        <Button type="submit" className="w-full" disabled={loading || ok} icon={BadgeCheck}>
          {loading ? "Activando…" : "Activar cuenta"}
        </Button>
      </form>
    </AuthShell>
  );
}
