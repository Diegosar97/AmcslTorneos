import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Send } from "lucide-react";
import { toast } from "sonner";
import AuthShell from "../components/AuthShell.jsx";
import { Alert, Button, Field, Input } from "../components/ui.jsx";
import { api } from "../api/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.post("/auth/password/reset/", { email });
      setSent(true);
      toast.success("Si la cuenta existe, enviamos el enlace.");
    } catch (err) {
      const message = err.response?.data?.detail || "No se pudo enviar el enlace.";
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
        <form onSubmit={onSubmit} className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Field label="Correo electrónico" required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="email"
                className="pl-10"
                placeholder="tu@correo.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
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
