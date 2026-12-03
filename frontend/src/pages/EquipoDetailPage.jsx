import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Mail,
  Search,
  Send,
  Shield,
  UserCog,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Loading,
  PageHeader,
  SectionCard,
  Select,
} from "../components/ui.jsx";
import { api } from "../api/client";
import { formatCo } from "../utils/datetime";
import { parseApiErrors } from "../utils/validation.js";

const ESTADO_TONE = {
  PENDIENTE: "amber",
  ACEPTADA: "green",
  RECHAZADA: "red",
  CANCELADA: "neutral",
};

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function EquipoDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [equipo, setEquipo] = useState(null);
  const [plantilla, setPlantilla] = useState({ cantidad: 0, plantilla: [] });
  const [entrenadores, setEntrenadores] = useState([]);
  const [invitaciones, setInvitaciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [busqueda, setBusqueda] = useState("");
  const [libres, setLibres] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [invitando, setInvitando] = useState(null);

  const [coachId, setCoachId] = useState("");
  const [coachError, setCoachError] = useState("");
  const [asignando, setAsignando] = useState(false);

  const [retirando, setRetirando] = useState(null);

  async function loadEquipo() {
    const response = await api.get(`/equipos/equipos/${id}/`);
    setEquipo(response.data);
    return response.data;
  }

  async function loadPlantilla() {
    try {
      const response = await api.get(`/equipos/equipos/${id}/plantilla/`);
      setPlantilla(response.data);
    } catch {
      setPlantilla({ cantidad: 0, plantilla: [] });
    }
  }

  async function loadEntrenadores() {
    try {
      const response = await api.get("/equipos/entrenadores/");
      const todos = unwrap(response.data);
      setEntrenadores(
        todos.filter((coach) => (coach.equipos_ids || []).map(Number).includes(Number(id)))
      );
      return todos;
    } catch {
      setEntrenadores([]);
      return [];
    }
  }

  async function loadInvitaciones() {
    try {
      const response = await api.get("/equipos/invitaciones/");
      const todas = unwrap(response.data);
      setInvitaciones(todas.filter((inv) => Number(inv.equipo) === Number(id)));
    } catch {
      setInvitaciones([]);
    }
  }

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      await loadEquipo();
      await Promise.all([loadPlantilla(), loadEntrenadores(), loadInvitaciones()]);
    } catch (err) {
      setError(err.response?.data?.detail || "No se pudo cargar el equipo.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const pendientes = useMemo(
    () =>
      new Set(
        invitaciones.filter((inv) => inv.estado === "PENDIENTE").map((inv) => Number(inv.jugador))
      ),
    [invitaciones]
  );

  async function buscarLibres(event) {
    event?.preventDefault?.();
    if (!equipo) return;
    setBuscando(true);
    try {
      const params = new URLSearchParams({ deporte: String(equipo.deporte) });
      if (busqueda.trim()) params.set("q", busqueda.trim());
      const response = await api.get(`/equipos/jugadores-libres/?${params.toString()}`);
      setLibres(unwrap(response.data));
    } catch {
      toast.error("No se pudieron buscar jugadores libres.");
    } finally {
      setBuscando(false);
    }
  }

  async function invitar(jugador) {
    setInvitando(jugador.id);
    try {
      await api.post("/equipos/invitaciones/", { equipo: Number(id), jugador: jugador.id });
      toast.success(`Invitación enviada a ${jugador.nombre}.`);
      await loadInvitaciones();
    } catch (err) {
      const message =
        Object.values(err.response?.data || {}).flat().join(" ") || "No se pudo invitar.";
      toast.error(message);
    } finally {
      setInvitando(null);
    }
  }

  async function retirarJugador(item) {
    setRetirando(item.jugador_id);
    try {
      await api.post(`/equipos/jugadores/${item.jugador_id}/retirar_de_equipo/`, {
        equipo_id: Number(id),
      });
      toast.success(`${item.nombre} salió del equipo.`);
      await loadPlantilla();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo retirar al jugador.");
    } finally {
      setRetirando(null);
    }
  }

  async function asignarEntrenador(event) {
    event.preventDefault();
    if (!coachId) {
      setCoachError("Selecciona un entrenador.");
      return;
    }
    setCoachError("");
    setAsignando(true);
    try {
      await api.post(`/equipos/entrenadores/${coachId}/asociar_equipo/`, {
        equipo_id: Number(id),
      });
      toast.success("Entrenador asignado al equipo.");
      setCoachId("");
      await loadEntrenadores();
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "equipo_id",
        "coachId",
      ]);
      setCoachError(fieldErrors.equipo_id || fieldErrors.coachId || "");
      toast.error(general || "No se pudo asignar.");
    } finally {
      setAsignando(false);
    }
  }

  if (loading) return <Loading label="Cargando equipo…" />;

  if (error || !equipo) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Alert tone="danger">{error || "Equipo no encontrado."}</Alert>
        <div className="mt-4">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate("/equipos")}>
            Volver a equipos
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={Shield}
        title={equipo.nombre}
        subtitle={`${equipo.deporte_nombre} · ${equipo.cantidad_jugadores} jugadores en plantilla`}
        actions={
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate("/equipos")}>
            Volver
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="flex items-center gap-3 p-4">
          {equipo.logo ? (
            <img src={equipo.logo} alt={equipo.nombre} className="h-12 w-12 rounded-xl object-cover" />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
              <Shield className="h-6 w-6" />
            </span>
          )}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Deporte</p>
            <p className="font-bold text-slate-900">{equipo.deporte_nombre}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
            <CalendarDays className="h-6 w-6" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Fundación</p>
            <p className="font-bold text-slate-900">
              {equipo.anio_inauguracion || "Sin dato"}
            </p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <Users className="h-6 w-6" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Plantilla</p>
            <p className="font-bold text-slate-900">{plantilla.cantidad} jugadores</p>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard
          title="Plantilla"
          subtitle="Jugadores con pertenencia activa"
          icon={Users}
          actions={<Badge tone="green">{plantilla.cantidad} activos</Badge>}
        >
          {plantilla.plantilla?.length ? (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Jugador</th>
                    <th>Posición</th>
                    <th>Edad</th>
                    <th>Ingreso</th>
                    <th className="text-right">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {plantilla.plantilla.map((item) => (
                    <tr key={item.jugador_id}>
                      <td className="font-semibold text-slate-800">{item.nombre}</td>
                      <td>{item.posicion}</td>
                      <td>{item.edad}</td>
                      <td className="text-slate-500">{item.fecha_ingreso}</td>
                      <td>
                        <div className="flex justify-end">
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={UserMinus}
                            disabled={retirando === item.jugador_id}
                            onClick={() => retirarJugador(item)}
                            className="hover:text-rose-600"
                          >
                            Retirar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-5">
              <EmptyState
                icon={Users}
                title="Plantilla vacía"
                description="Invita jugadores libres del mismo deporte para sumarlos al equipo."
              />
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Entrenadores"
          subtitle="Cuerpo técnico del equipo"
          icon={UserCog}
        >
          <div className="space-y-3 p-4">
            {entrenadores.length ? (
              entrenadores.map((coach) => (
                <div
                  key={coach.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    {coach.foto ? (
                      <img src={coach.foto} alt={coach.nombre} className="h-9 w-9 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-900 text-orange-400">
                        <UserCog className="h-4 w-4" />
                      </span>
                    )}
                    <div>
                      <p className="text-sm font-bold text-slate-800">{coach.nombre}</p>
                      <p className="text-xs text-slate-500">
                        {coach.tipo_entrenamiento} · {coach.email}
                      </p>
                    </div>
                  </div>
                  <Badge tone="blue">{coach.deporte_nombre}</Badge>
                </div>
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-sm text-slate-500">
                Este equipo no tiene entrenadores asignados.
              </p>
            )}

            <form
              onSubmit={asignarEntrenador}
              noValidate
              className="space-y-2 border-t border-slate-100 pt-3"
            >
              <Field label="Asignar entrenador existente" error={coachError}>
                <Select
                  value={coachId}
                  onChange={(event) => {
                    setCoachId(event.target.value);
                    setCoachError("");
                  }}
                >
                  <option value="">Selecciona un entrenador…</option>
                  {entrenadores
                    .filter((coach) => !(coach.equipos_ids || []).map(Number).includes(Number(id)))
                    .map((coach) => (
                      <option key={coach.id} value={coach.id}>
                        {coach.nombre}
                      </option>
                    ))}
                </Select>
              </Field>
              <Button
                type="submit"
                variant="outline"
                icon={UserPlus}
                disabled={!coachId || asignando}
                className="w-full"
              >
                {asignando ? "Asignando…" : "Asignar al equipo"}
              </Button>
              <p className="text-xs text-slate-400">
                Para crear un entrenador nuevo usa la sección Entrenadores.
              </p>
            </form>
          </div>
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <SectionCard
          title="Buscar jugadores libres"
          subtitle="Sin equipo activo en este deporte"
          icon={Search}
        >
          <div className="space-y-3 p-4">
            <form onSubmit={buscarLibres} className="flex gap-2">
              <Input
                placeholder="Nombre o correo…"
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
              />
              <Button type="submit" icon={Search} disabled={buscando}>
                {buscando ? "Buscando…" : "Buscar"}
              </Button>
            </form>

            {libres.length ? (
              <div className="space-y-2">
                {libres.map((jugador) => {
                  const already = pendientes.has(Number(jugador.id));
                  return (
                    <div
                      key={jugador.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-800">{jugador.nombre}</p>
                        <p className="truncate text-xs text-slate-500">
                          {jugador.email} · {jugador.posicion_nombre}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        icon={Send}
                        disabled={already || invitando === jugador.id}
                        onClick={() => invitar(jugador)}
                      >
                        {already ? "Invitado" : invitando === jugador.id ? "Enviando…" : "Invitar"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-sm text-slate-500">
                Busca por nombre o correo para ver jugadores sin equipo.
              </p>
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Invitaciones del equipo"
          subtitle="Respuestas de los jugadores"
          icon={Mail}
          actions={<Badge tone="amber">{invitaciones.filter((inv) => inv.estado === "PENDIENTE").length} pendientes</Badge>}
        >
          {invitaciones.length ? (
            <div className="divide-y divide-slate-100">
              {invitaciones.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{inv.jugador_nombre}</p>
                    <p className="text-xs text-slate-400">{formatCo(inv.created_at)}</p>
                  </div>
                  <Badge tone={ESTADO_TONE[inv.estado] || "neutral"}>{inv.estado}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5">
              <EmptyState
                icon={Mail}
                title="Sin invitaciones"
                description="Cuando invites jugadores libres, verás aquí el estado de cada invitación."
              />
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
