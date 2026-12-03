import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Send } from "lucide-react";
import { toast } from "sonner";
import AuthShell from "../components/AuthShell.jsx";
import { Alert, Button, Field, Input } from "../components/ui.jsx";
import { api } from "../api/client";
import {
  email as emailError,
  hasErrors,
  parseApiErrors,
  required,
} from "../utils/validation.js";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  function updateEmail(value) {
    setEmail(value);
    setError("");
    setErrors((current) => ({ ...current, email: "" }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    const nextErrors = {
      email: required(email, "El correo es obligatorio.") || emailError(email),
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      setError("");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await api.post("/auth/password/reset/", { email });
      setSent(true);
      toast.success("Si la cuenta existe, enviamos el enlace.");
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, ["email"]);
      setErrors(fieldErrors);
      const message = general || "No se pudo enviar el enlace.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Recuperar contraseña"
      subtitle="Te enviaremos un enlace para definir una nueva contraseña."
      footer={
        <Link to="/login" className="font-semibold text-orange-600 hover:underline">
          Volver al login
        </Link>
      }
    >
      {sent ? (
        <Alert tone="success">
          Si el correo está registrado, el enlace aparecerá en la consola del backend
          (modo desarrollo).
        </Alert>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Field label="Correo electrónico" required error={errors.email}>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="email"
                className="pl-10"
                placeholder="tu@correo.com"
                value={email}
                onChange={(event) => updateEmail(event.target.value)}
                required
              />
            </div>
          </Field>
          <Button type="submit" className="w-full" disabled={loading} icon={Send}>
            {loading ? "Enviando…" : "Enviar enlace"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
