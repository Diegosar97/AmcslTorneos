import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { KeyRound, Mail, UserRound, UserRoundPlus } from "lucide-react";
import { toast } from "sonner";
import AuthShell from "../components/AuthShell.jsx";
import { Alert, Button, Field, Input, Select } from "../components/ui.jsx";
import { api } from "../api/client";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    nombre: "",
    email: "",
    password: "",
    rol: "DUENO",
  });
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.post("/auth/register/", form);
      setOk(true);
      toast.success("Cuenta creada. Ya puedes iniciar sesión.");
      setTimeout(() => navigate("/login"), 1400);
    } catch (err) {
      const data = err.response?.data || {};
      const message =
        Object.values(data).flat().join(" ") || "No se pudo crear la cuenta.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Crear cuenta"
      subtitle="Solo Organizador y Dueño de equipo pueden autoregistrarse."
      footer={
        <>
          ¿Ya tienes cuenta?{" "}
          <Link to="/login" className="font-semibold text-orange-600 hover:underline">
            Inicia sesión
          </Link>
        </>
      }
    >
      {error ? (
        <div className="mb-4">
          <Alert tone="danger">{error}</Alert>
        </div>
      ) : null}
      {ok ? (
        <div className="mb-4">
          <Alert tone="success">Cuenta creada. Redirigiendo al login…</Alert>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Nombre" required>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-10"
              placeholder="Tu nombre"
              value={form.nombre}
              onChange={(event) => update("nombre", event.target.value)}
              required
            />
          </div>
        </Field>

        <Field label="Correo electrónico" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="email"
              className="pl-10"
              placeholder="tu@correo.com"
              value={form.email}
              onChange={(event) => update("email", event.target.value)}
              required
            />
          </div>
        </Field>

        <Field label="Contraseña" hint="Mínimo 8 caracteres." required>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="password"
              className="pl-10"
              placeholder="••••••••"
              value={form.password}
              onChange={(event) => update("password", event.target.value)}
              required
              minLength={8}
            />
          </div>
        </Field>

        <Field label="Tipo de cuenta" required>
          <Select value={form.rol} onChange={(event) => update("rol", event.target.value)}>
            <option value="DUENO">Dueño de equipo</option>
            <option value="ORGANIZADOR">Organizador</option>
          </Select>
        </Field>

        <Button type="submit" className="w-full" disabled={loading || ok} icon={UserRoundPlus}>
          {loading ? "Creando…" : "Crear cuenta"}
        </Button>
      </form>
    </AuthShell>
  );
}
