import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Filter,
  Pencil,
  Plus,
  Search,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  Input,
  Loading,
  Modal,
  PageHeader,
  Select,
  StatCard,
} from "../components/ui.jsx";
import { api } from "../api/client";
import { formatCo } from "../utils/datetime";

const ESTADOS = [
  { value: "BORRADOR", label: "Borrador", tone: "neutral" },
  { value: "INSCRIPCION_ABIERTA", label: "Inscripción abierta", tone: "green" },
  { value: "INSCRIPCION_CERRADA", label: "Inscripción cerrada", tone: "amber" },
  { value: "SORTEO_REALIZADO", label: "Sorteo realizado", tone: "violet" },
  { value: "EN_JUEGO", label: "En juego", tone: "orange" },
  { value: "FINALIZADO", label: "Finalizado", tone: "blue" },
  { value: "ARCHIVADO", label: "Archivado", tone: "dark" },
];

const FORMATO_LABEL = {
  ELIMINACION_SIMPLE: "Eliminación simple",
  ELIMINACION_DOBLE: "Eliminación doble",
  LIGA: "Liga todos contra todos",
  GRUPOS_ELIM: "Grupos + eliminatoria",
  SUIZO: "Suizo",
};

function estadoInfo(codigo) {
  return ESTADOS.find((estado) => estado.value === codigo) || { label: codigo, tone: "neutral" };
}

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function TorneosPage() {
  const navigate = useNavigate();
  const [torneos, setTorneos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const response = await api.get("/torneos/torneos/");
      setTorneos(unwrap(response.data));
    } catch {
      toast.error("No se pudieron cargar los torneos.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return torneos.filter((torneo) => {
      const coincideEstado = !filtroEstado || torneo.estado === filtroEstado;
      const coincideTexto =
        !texto ||
        torneo.nombre.toLowerCase().includes(texto) ||
        (torneo.deporte_nombre || "").toLowerCase().includes(texto);
      return coincideEstado && coincideTexto;
    });
  }, [torneos, busqueda, filtroEstado]);

  const resumen = useMemo(
    () => ({
      total: torneos.length,
      borradores: torneos.filter((torneo) => torneo.estado === "BORRADOR").length,
      activos: torneos.filter((torneo) =>
        ["INSCRIPCION_ABIERTA", "SORTEO_REALIZADO", "EN_JUEGO"].includes(torneo.estado)
      ).length,
      finalizados: torneos.filter((torneo) =>
        ["FINALIZADO", "ARCHIVADO"].includes(torneo.estado)
      ).length,
    }),
    [torneos]
  );

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/torneos/torneos/${deleteTarget.id}/`);
      toast.success("Torneo eliminado.");
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo eliminar el torneo.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={Trophy}
        title="Mis torneos"
        subtitle="Organiza, publica y sigue el estado de tus competencias."
        actions={
          <Button icon={Plus} onClick={() => navigate("/torneos/nuevo")}>
            Nuevo torneo
          </Button>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Torneos" value={resumen.total} icon={Trophy} tone="orange" />
        <StatCard label="Borradores" value={resumen.borradores} icon={Pencil} tone="violet" />
        <StatCard label="En curso" value={resumen.activos} icon={Users} tone="green" />
        <StatCard label="Finalizados" value={resumen.finalizados} icon={CalendarDays} tone="blue" />
      </div>

      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Buscar por nombre o deporte…"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <Select value={filtroEstado} onChange={(event) => setFiltroEstado(event.target.value)}>
            <option value="">Todos los estados</option>
            {ESTADOS.map((estado) => (
              <option key={estado.value} value={estado.value}>
                {estado.label}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {loading ? (
        <Loading />
      ) : filtrados.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title={torneos.length ? "Sin resultados" : "Aún no tienes torneos"}
          description={
            torneos.length
              ? "Prueba con otro texto o cambia el filtro de estado."
              : "Crea tu primer torneo, configura sus estadísticas y publícalo."
          }
          action={
            !torneos.length ? (
              <Button icon={Plus} onClick={() => navigate("/torneos/nuevo")}>
                Crear torneo
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtrados.map((torneo) => {
            const estado = estadoInfo(torneo.estado);
            return (
              <Card key={torneo.id} className="group overflow-hidden">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink-950 text-orange-400">
                      <Trophy className="h-6 w-6" />
                    </span>
                    <div>
                      <Link
                        to={`/torneos/${torneo.id}`}
                        className="text-lg font-black tracking-tight text-slate-900 hover:text-orange-600"
                      >
                        {torneo.nombre}
                      </Link>
                      <p className="mt-0.5 text-sm text-slate-500">
                        {torneo.deporte_nombre} · {FORMATO_LABEL[torneo.formato] || torneo.formato}
                      </p>
                      <p className="text-xs text-slate-400">
                        {torneo.categoria_genero_nombre} · {torneo.rango_edad_nombre}
                      </p>
                    </div>
                  </div>
                  <Badge tone={estado.tone}>{estado.label}</Badge>
                </div>

                <div className="grid gap-2 p-5 text-sm text-slate-600 sm:grid-cols-2">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-slate-400" />
                    <span className="truncate">{formatCo(torneo.fecha_inicio)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-slate-400" />
                    Máx. {torneo.maximo_equipos} equipos
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                  <Link
                    to={`/torneos/${torneo.id}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink-900 px-3 text-xs font-bold text-white transition hover:bg-ink-800"
                  >
                    Ver detalle
                  </Link>
                  <div className="flex gap-1">
                    {torneo.estado === "BORRADOR" ? (
                      <IconButton
                        icon={Pencil}
                        label="Editar configuración"
                        onClick={() => navigate(`/torneos/${torneo.id}/editar`)}
                      />
                    ) : null}
                    <IconButton
                      icon={Trash2}
                      label="Eliminar torneo"
                      onClick={() => setDeleteTarget(torneo)}
                      className="hover:text-rose-600"
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar torneo"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button variant="danger" icon={Trash2} onClick={confirmDelete} disabled={deleting}>
              {deleting ? "Eliminando…" : "Eliminar"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          ¿Eliminar <b>{deleteTarget?.nombre}</b>? El torneo dejará de aparecer en tus listados
          (borrado lógico). Esta acción no se puede deshacer desde la interfaz.
        </p>
      </Modal>
    </div>
  );
}
