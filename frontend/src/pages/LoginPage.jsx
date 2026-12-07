import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import AuthShell from "../components/AuthShell.jsx";
import { Alert, Button, Field, Input } from "../components/ui.jsx";
import { useAuth } from "../contexts/AuthContext";
import {
  email as emailError,
  hasErrors,
  parseApiErrors,
  required,
} from "../utils/validation.js";

const ROL_LABEL = {
  ADMIN: "Admin",
  ORGANIZADOR: "Organizador",
  DUENO: "Dueño de equipo",
  ENTRENADOR: "Entrenador",
  JUGADOR: "Jugador",
  ARBITRO: "Árbitro",
};

export default function LoginPage() {
  const { login, selectRole } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const motivo = searchParams.get("motivo");
  const [step, setStep] = useState("creds");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roles, setRoles] = useState([]);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  function updateEmail(value) {
    setEmail(value);
    setError("");
    setErrors((current) => ({ ...current, email: "" }));
  }

  function updatePassword(value) {
    setPassword(value);
    setError("");
    setErrors((current) => ({ ...current, password: "" }));
  }

  function validate() {
    return {
      email: required(email, "El correo es obligatorio.") || emailError(email),
      password: required(password, "La contraseña es obligatoria."),
    };
  }

  async function onSubmitCreds(event) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      setError("");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const data = await login(email, password);
      if (!data.roles?.length) {
        setError("Tu cuenta no tiene roles asignados. Contacta a un administrador.");
      } else if (data.roles.length === 1) {
        await selectRole(email, password, data.roles[0]);
        toast.success(`Bienvenido como ${ROL_LABEL[data.roles[0]] || data.roles[0]}`);
        navigate("/");
      } else {
        setRoles(data.roles);
        setStep("role");
      }
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "email",
        "password",
      ]);
      setErrors(fieldErrors);
      setError(general || "Credenciales inválidas.");
    } finally {
      setLoading(false);
    }
  }

  async function onPickRole(rol) {
    setLoading(true);
    setError("");
    setErrors({});
    try {
      await selectRole(email, password, rol);
      toast.success(`Sesión iniciada como ${ROL_LABEL[rol] || rol}`);
      navigate("/");
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "email",
        "password",
      ]);
      setErrors(fieldErrors);
      setError(general || "No se pudo iniciar sesión.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={step === "creds" ? "Inicia sesión" : "Elige tu rol"}
      subtitle={
        step === "creds"
          ? "Accede con tu correo y contraseña."
          : "Tu cuenta tiene varios roles. ¿Con cuál quieres operar?"
      }
      footer={
        step === "creds" ? (
          <>
            ¿No tienes cuenta?{" "}
            <Link to="/register" className="font-semibold text-orange-600 hover:underline">
              Crear una cuenta
            </Link>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setStep("creds");
              setError("");
              setErrors({});
            }}
            className="font-semibold text-orange-600 hover:underline"
          >
            Volver a credenciales
          </button>
        )
      }
    >
      {motivo === "inactividad" ? (
        <div className="mb-4">
          <Alert tone="info">
            Tu sesión se cerró por inactividad. Vuelve a iniciar sesión.
          </Alert>
        </div>
      ) : null}

      {error ? (
        <div className="mb-4">
          <Alert tone="danger">{error}</Alert>
        </div>
      ) : null}

      {step === "creds" ? (
        <form onSubmit={onSubmitCreds} noValidate className="space-y-4">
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
                autoComplete="email"
              />
            </div>
          </Field>

          <Field label="Contraseña" required error={errors.password}>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="password"
                className="pl-10"
                placeholder="••••••••"
                value={password}
                onChange={(event) => updatePassword(event.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
          </Field>

          <div className="flex items-center justify-between text-sm">
            <Link to="/recuperar" className="font-semibold text-slate-600 hover:text-orange-600">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>

          <Button type="submit" className="w-full" disabled={loading} icon={ArrowRight}>
            {loading ? "Entrando…" : "Entrar"}
          </Button>
        </form>
      ) : (
        <div className="space-y-2">
          {roles.map((rol) => (
            <button
              key={rol}
              type="button"
              onClick={() => onPickRole(rol)}
              disabled={loading}
              className="group flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-orange-300 hover:bg-orange-50/50 disabled:opacity-50"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-900 text-orange-400">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span className="font-semibold text-slate-800">{ROL_LABEL[rol] || rol}</span>
              </span>
              <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:text-orange-500" />
            </button>
          ))}
        </div>
      )}
    </AuthShell>
  );
}
