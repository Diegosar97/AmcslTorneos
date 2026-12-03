import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Pencil } from "lucide-react";
import { Alert, Button, Loading, PageHeader } from "../components/ui.jsx";
import TorneoForm, { CAMPOS_TORNEO } from "../components/TorneoForm.jsx";
import { api } from "../api/client";
import { parseApiErrors } from "../utils/validation.js";

export default function TorneoEditarPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [torneo, setTorneo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let activo = true;
    api
      .get(`/torneos/torneos/${id}/`)
      .then((response) => {
        if (activo) setTorneo(response.data);
      })
      .catch((err) => {
        if (activo) setError(err.response?.data?.detail || "No se pudo cargar el torneo.");
      })
      .finally(() => {
        if (activo) setLoading(false);
      });
    return () => {
      activo = false;
    };
  }, [id]);

  async function guardar(payload) {
    setError("");
    setFieldErrors({});
    setSaving(true);
    try {
      await api.patch(`/torneos/torneos/${id}/`, payload);
      toast.success("Torneo actualizado.");
      navigate(`/torneos/${id}`);
    } catch (err) {
      const { fieldErrors: errorsByField, general } = parseApiErrors(
        err.response?.data,
        CAMPOS_TORNEO
      );
      setFieldErrors(errorsByField);
      const message = general || "No se pudo actualizar el torneo.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading label="Cargando torneo…" />;

  if (!torneo) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Alert tone="danger">{error || "Torneo no encontrado."}</Alert>
        <div className="mt-4">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate("/torneos")}>
            Volver a torneos
          </Button>
        </div>
      </div>
    );
  }

  if (torneo.estado !== "BORRADOR") {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Alert tone="warning">
          La configuración sólo puede editarse mientras el torneo está en estado Borrador.
          Estado actual: <b>{torneo.estado}</b>.
        </Alert>
        <div className="mt-4">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate(`/torneos/${id}`)}>
            Volver al torneo
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <PageHeader
        icon={Pencil}
        title="Editar torneo"
        subtitle={torneo.nombre}
        actions={
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate(`/torneos/${id}`)}>
            Volver
          </Button>
        }
      />
      <TorneoForm
        initial={torneo}
        onSubmit={guardar}
        onCancel={() => navigate(`/torneos/${id}`)}
        submitLabel="Guardar cambios"
        submitting={saving}
        error={error}
        fieldErrors={fieldErrors}
      />
    </div>
  );
}
