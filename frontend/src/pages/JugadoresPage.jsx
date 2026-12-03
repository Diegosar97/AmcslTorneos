import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Filter,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  Badge,
  Button,
  Card,
  DatePicker,
  EmptyState,
  Field,
  Input,
  Loading,
  Modal,
  PageHeader,
  Select,
  StatCard,
} from "../components/ui.jsx";
import { api } from "../api/client";
import {
  datePast,
  email as emailError,
  hasErrors,
  parseApiErrors,
  required,
} from "../utils/validation.js";

const EMPTY = {
  nombre: "",
  email: "",
  deporte: "",
  fecha_nacimiento: "",
  posicion: "",
  genero: "MASCULINO",
  equipo_inicial: "",
};

const GENEROS = [
  { value: "MASCULINO", label: "Masculino" },
  { value: "FEMENINO", label: "Femenino" },
  { value: "OTRO", label: "Otro" },
];

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function initials(name = "") {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "J";
}

export default function JugadoresPage() {
  const [jugadores, setJugadores] = useState([]);
  const [deportes, setDeportes] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [posiciones, setPosiciones] = useState([]);
  const [loading, setLoading] = useState(true);

  const [busqueda, setBusqueda] = useState("");
  const [filtroDeporte, setFiltroDeporte] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});

  async function load() {
    setLoading(true);
    try {
      const [jugadoresResponse, deportesResponse, equiposResponse] = await Promise.all([
        api.get("/equipos/jugadores/"),
        api.get("/catalogos/deportes/"),
        api.get("/equipos/equipos/"),
      ]);
      setJugadores(unwrap(jugadoresResponse.data));
      setDeportes(unwrap(deportesResponse.data));
      setEquipos(unwrap(equiposResponse.data));
    } catch {
      toast.error("No se pudieron cargar los jugadores.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!form.deporte) {
      setPosiciones([]);
      return;
    }
    let activo = true;
    api
      .get(`/catalogos/posiciones/?deporte=${form.deporte}`)
      .then((response) => {
        if (activo) setPosiciones(unwrap(response.data));
      })
      .catch(() => {
        if (activo) setPosiciones([]);
      });
    return () => {
      activo = false;
    };
  }, [form.deporte]);

  const equiposDeporte = useMemo(
    () => equipos.filter((equipo) => String(equipo.deporte) === String(form.deporte)),
    [equipos, form.deporte]
  );

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return jugadores.filter((jugador) => {
      const coincideDeporte = !filtroDeporte || String(jugador.deporte) === String(filtroDeporte);
      const coincideTexto =
        !texto ||
        jugador.nombre.toLowerCase().includes(texto) ||
        jugador.email.toLowerCase().includes(texto);
      return coincideDeporte && coincideTexto;
    });
  }, [jugadores, busqueda, filtroDeporte]);

  const resumen = useMemo(() => {
    const conEquipo = jugadores.filter((jugador) => (jugador.equipos_activos || []).length > 0);
    return {
      total: jugadores.length,
      conEquipo: conEquipo.length,
      sinEquipo: jugadores.length - conEquipo.length,
      equipos: equipos.length,
    };
  }, [jugadores, equipos]);

  function abrirAlta() {
    setForm(EMPTY);
    setError("");
    setErrors({});
    setModalOpen(true);
  }

  function setValue(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  function cambiarDeporte(value) {
    setForm((current) => ({
      ...current,
      deporte: value,
      posicion: "",
      equipo_inicial: "",
    }));
    setError("");
    setErrors((current) => ({ ...current, deporte: "", posicion: "", equipo_inicial: "" }));
  }

  function validate() {
    return {
      nombre: required(form.nombre, "El nombre del jugador es obligatorio."),
      email: required(form.email, "El correo es obligatorio.") || emailError(form.email),
      deporte: required(form.deporte, "Selecciona un deporte."),
      fecha_nacimiento:
        required(form.fecha_nacimiento, "La fecha de nacimiento es obligatoria.") ||
        datePast(form.fecha_nacimiento),
      posicion: required(form.posicion, "Selecciona una posición."),
      genero: required(form.genero, "Selecciona un género."),
      equipo_inicial: required(form.equipo_inicial, "Selecciona un equipo inicial."),
    };
  }

  async function onSubmit(event) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      setError("");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await api.post("/equipos/jugadores/", form);
      toast.success("Jugador creado. Se generó el enlace de activación.");
      setModalOpen(false);
      setForm(EMPTY);
      load();
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "nombre",
        "email",
        "deporte",
        "fecha_nacimiento",
        "posicion",
        "genero",
        "equipo_inicial",
      ]);
      setErrors(fieldErrors);
      const message = general || "No se pudo crear el jugador.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const maxFecha = new Date().toISOString().slice(0, 10);

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={Users}
        title="Jugadores"
        subtitle="Gestiona los jugadores vinculados a tus equipos."
        actions={
          <Button icon={UserPlus} onClick={abrirAlta}>
            Nuevo jugador
          </Button>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Jugadores" value={resumen.total} icon={UserRound} tone="orange" />
        <StatCard label="Con equipo" value={resumen.conEquipo} icon={UserCheck} tone="green" />
        <StatCard label="Sin equipo" value={resumen.sinEquipo} icon={UserX} tone="violet" />
        <StatCard label="Equipos" value={resumen.equipos} icon={ShieldCheck} tone="blue" />
      </div>

      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Buscar por nombre o correo…"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <Select value={filtroDeporte} onChange={(event) => setFiltroDeporte(event.target.value)}>
            <option value="">Todos los deportes</option>
            {deportes.map((deporte) => (
              <option key={deporte.id} value={deporte.id}>
                {deporte.nombre}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {loading ? (
        <Loading />
      ) : filtrados.length === 0 ? (
        <EmptyState
          icon={Users}
          title={jugadores.length ? "Sin resultados" : "Aún no hay jugadores"}
          description={
            jugadores.length
              ? "Prueba con otro texto o cambia el filtro de deporte."
              : "Crea el primer jugador; se enviará un enlace para activar su cuenta."
          }
          action={
            !jugadores.length ? (
              <Button icon={UserPlus} onClick={abrirAlta}>
                Crear jugador
              </Button>
            ) : null
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Jugador</th>
                  <th>Deporte</th>
                  <th>Posición</th>
                  <th>Edad</th>
                  <th>Equipo(s)</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((jugador) => (
                  <tr key={jugador.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-900 text-xs font-black text-orange-400">
                          {initials(jugador.nombre)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">{jugador.nombre}</p>
                          <p className="truncate text-xs text-slate-500">{jugador.email}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge tone="blue">{jugador.deporte_nombre}</Badge>
                    </td>
                    <td>{jugador.posicion_nombre}</td>
                    <td>
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <CalendarDays className="h-3.5 w-3.5 text-slate-400" /> {jugador.edad}
                      </span>
                    </td>
                    <td>
                      {(jugador.equipos_activos || []).length ? (
                        <div className="flex flex-wrap gap-1">
                          {jugador.equipos_activos.map((equipo) => (
                            <Badge key={equipo.id} tone="green">
                              {equipo.nombre}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Sin equipo</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Nuevo jugador"
        subtitle="Se creará una cuenta inactiva y se enviará el enlace de activación."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="jugador-form" disabled={saving}>
              {saving ? "Creando…" : "Crear jugador"}
            </Button>
          </>
        }
      >
        <form id="jugador-form" onSubmit={onSubmit} noValidate className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Field label="Nombre completo" required error={errors.nombre}>
            <Input
              value={form.nombre}
              onChange={(event) => setValue("nombre", event.target.value)}
              placeholder="Nombre del jugador"
              required
            />
          </Field>
          <Field label="Correo electrónico" required error={errors.email}>
            <Input
              type="email"
              value={form.email}
              onChange={(event) => setValue("email", event.target.value)}
              placeholder="correo@ejemplo.com"
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Deporte" required error={errors.deporte}>
              <Select
                value={form.deporte}
                onChange={(event) => cambiarDeporte(event.target.value)}
                required
              >
                <option value="">Selecciona un deporte…</option>
                {deportes.map((deporte) => (
                  <option key={deporte.id} value={deporte.id}>
                    {deporte.nombre}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Fecha de nacimiento" required error={errors.fecha_nacimiento}>
              <DatePicker
                value={form.fecha_nacimiento}
                onChange={(value) => setValue("fecha_nacimiento", value)}
                max={maxFecha}
                placeholder="Selecciona una fecha"
              />
            </Field>
            <Field label="Posición" required error={errors.posicion}>
              <Select
                value={form.posicion}
                onChange={(event) => setValue("posicion", event.target.value)}
                disabled={!form.deporte}
                required
              >
                <option value="">Selecciona una posición…</option>
                {posiciones.map((posicion) => (
                  <option key={posicion.id} value={posicion.id}>
                    {posicion.nombre}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Género" required error={errors.genero}>
              <Select
                value={form.genero}
                onChange={(event) => setValue("genero", event.target.value)}
              >
                {GENEROS.map((genero) => (
                  <option key={genero.value} value={genero.value}>
                    {genero.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field
            label="Equipo inicial"
            hint="El jugador quedará vinculado activamente a este equipo."
            required
            error={errors.equipo_inicial}
          >
            <Select
              value={form.equipo_inicial}
              onChange={(event) => setValue("equipo_inicial", event.target.value)}
              disabled={!form.deporte || !equiposDeporte.length}
              required
            >
              <option value="">Selecciona un equipo…</option>
              {equiposDeporte.map((equipo) => (
                <option key={equipo.id} value={equipo.id}>
                  {equipo.nombre}
                </option>
              ))}
            </Select>
          </Field>
          {form.deporte && !equiposDeporte.length ? (
            <Alert tone="warning">
              No tienes equipos de este deporte. Crea uno antes de dar de alta al jugador.
            </Alert>
          ) : null}
        </form>
      </Modal>
    </div>
  );
}
