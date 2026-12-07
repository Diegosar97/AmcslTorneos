import { useEffect, useState } from "react";
import { Save, Settings2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Loading,
  PageHeader,
} from "../components/ui.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { api } from "../api/client";
import { formatCo } from "../utils/datetime";

export default function ConfiguracionPage() {
  const { recargarConfiguracion } = useAuth();
  const [config, setConfig] = useState(null);
  const [minutos, setMinutos] = useState("30");
  const [segundosAviso, setSegundosAviso] = useState("30");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    try {
      const response = await api.get("/auth/configuracion/");
      setConfig(response.data);
      setMinutos(String(response.data.tiempo_inactividad_minutos ?? 30));
      setSegundosAviso(String(response.data.segundos_aviso_inactividad ?? 30));
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "No se pudo cargar la configuración del sistema."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function guardar(event) {
    event.preventDefault();
    const valor = Number(minutos);
    const aviso = Number(segundosAviso);
    if (!Number.isInteger(valor) || valor < 0 || valor > 1440) {
      setError("Ingresa un número entero entre 0 y 1440 minutos.");
      return;
    }
    if (!Number.isInteger(aviso) || aviso < 1 || aviso > 50) {
      setError("El aviso debe estar entre 1 y 50 segundos.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await api.patch("/auth/configuracion/", {
        tiempo_inactividad_minutos: valor,
        segundos_aviso_inactividad: aviso,
      });
      setConfig(response.data);
      setMinutos(String(response.data.tiempo_inactividad_minutos));
      setSegundosAviso(String(response.data.segundos_aviso_inactividad));
      toast.success("Configuración actualizada.");
      recargarConfiguracion?.();
    } catch (err) {
      const message =
        err.response?.data?.tiempo_inactividad_minutos?.[0] ||
        err.response?.data?.segundos_aviso_inactividad?.[0] ||
        err.response?.data?.detail ||
        "No se pudo guardar la configuración.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading label="Cargando configuración…" />;

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <PageHeader
        icon={Settings2}
        title="Configuración"
        subtitle="Parámetros generales del sistema."
      />

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Card className="mt-5 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-orange-500" />
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                Cierre por inactividad
              </h2>
              <p className="text-xs text-slate-400">
                Tiempo sin actividad antes de cerrar la sesión de los usuarios.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={guardar} noValidate className="space-y-4 p-5">
          <Field
            label="Minutos de inactividad"
            hint="0 desactiva el cierre automático. Máximo 1440 minutos (24 horas)."
            required
          >
            <Input
              type="number"
              min={0}
              max={1440}
              value={minutos}
              onChange={(event) => setMinutos(event.target.value)}
              required
            />
          </Field>

          <Field
            label="Segundos de aviso previo"
            hint="Tiempo antes del cierre para mostrar el modal con cuenta regresiva. Máximo 50 segundos."
            required
          >
            <Input
              type="number"
              min={1}
              max={50}
              value={segundosAviso}
              onChange={(event) => setSegundosAviso(event.target.value)}
              required
            />
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                Estado actual
              </p>
              <p className="text-sm font-semibold text-slate-700">
                {config?.tiempo_inactividad_minutos
                  ? `Cerrar sesión tras ${config.tiempo_inactividad_minutos} minutos, avisando ${config.segundos_aviso_inactividad} segundos antes`
                  : "Cierre automático desactivado"}
              </p>
            </div>
            <Badge
              tone={config?.tiempo_inactividad_minutos ? "green" : "neutral"}
            >
              {config?.tiempo_inactividad_minutos ? "Activo" : "Desactivado"}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              Última actualización:{" "}
              {config?.actualizado_en ? formatCo(config.actualizado_en) : "—"}
            </p>
            <Button type="submit" icon={Save} disabled={saving}>
              {saving ? "Guardando…" : "Guardar configuración"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
