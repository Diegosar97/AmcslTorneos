import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Trophy } from "lucide-react";
import { PageHeader } from "../components/ui.jsx";
import TorneoForm from "../components/TorneoForm.jsx";
import { api } from "../api/client";

export default function TorneoNuevoPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function crear(payload) {
    setError("");
    setSaving(true);
    try {
      const response = await api.post("/torneos/torneos/", payload);
      toast.success("Torneo creado en borrador.");
      navigate(`/torneos/${response.data.id}`);
    } catch (err) {
      const message =
        Object.values(err.response?.data || {}).flat().join(" ") ||
        "No se pudo crear el torneo.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <PageHeader
        icon={Trophy}
        title="Nuevo torneo"
        subtitle="Configura las bases del torneo. Se creará en estado Borrador."
      />
      <TorneoForm
        onSubmit={crear}
        onCancel={() => navigate("/torneos")}
        submitting={saving}
        error={error}
      />
    </div>
  );
}
