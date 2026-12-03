import { useEffect, useMemo, useState } from "react";
import {
  Camera,
  Filter,
  Search,
  ShieldCheck,
  UserCog,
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
  Modal,
  PageHeader,
  Select,
  StatCard,
  cn,
} from "../components/ui.jsx";
import { api } from "../api/client";
import {
  email as emailError,
  hasErrors,
  parseApiErrors,
  required,
  validateImage,
} from "../utils/validation.js";

const TIPOS = [
  { value: "FISICO", label: "Físico" },
  { value: "TECNICO", label: "Técnico" },
  { value: "AMBOS", label: "Ambos" },
];

const EMPTY = {
  nombre: "",
  email: "",
  deporte: "",
  tipo_entrenamiento: "AMBOS",
  foto: null,
  equipo_inicial: "",
};

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function initials(name = "") {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "E";
}

function tipoLabel(value) {
  return TIPOS.find((tipo) => tipo.value === value)?.label || value;
}

export default function EntrenadoresPage() {
  const [entrenadores, setEntrenadores] = useState([]);
  const [deportes, setDeportes] = useState([]);
  const [equipos, setEquipos] = useState([]);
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
      const [entrenadoresResponse, deportesResponse, equiposResponse] = await Promise.all([
        api.get("/equipos/entrenadores/"),
        api.get("/catalogos/deportes/"),
        api.get("/equipos/equipos/"),
      ]);
      setEntrenadores(unwrap(entrenadoresResponse.data));
      setDeportes(unwrap(deportesResponse.data));
      setEquipos(unwrap(equiposResponse.data));
    } catch {
      toast.error("No se pudieron cargar los entrenadores.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const equiposPorId = useMemo(
    () => Object.fromEntries(equipos.map((equipo) => [equipo.id, equipo])),
    [equipos]
  );

  const equiposDeporte = useMemo(
    () => equipos.filter((equipo) => String(equipo.deporte) === String(form.deporte)),
    [equipos, form.deporte]
  );

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return entrenadores.filter((entrenador) => {
      const coincideDeporte =
        !filtroDeporte || String(entrenador.deporte) === String(filtroDeporte);
      const coincideTexto =
        !texto ||
        entrenador.nombre.toLowerCase().includes(texto) ||
        entrenador.email.toLowerCase().includes(texto);
      return coincideDeporte && coincideTexto;
    });
  }, [entrenadores, busqueda, filtroDeporte]);

  const resumen = useMemo(
    () => ({
      total: entrenadores.length,
      fisicos: entrenadores.filter((entrenador) => entrenador.tipo_entrenamiento === "FISICO")
        .length,
      tecnicos: entrenadores.filter((entrenador) => entrenador.tipo_entrenamiento === "TECNICO")
        .length,
      equipos: equipos.length,
    }),
    [entrenadores, equipos]
  );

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
    setForm((current) => ({ ...current, deporte: value, equipo_inicial: "" }));
    setError("");
    setErrors((current) => ({ ...current, deporte: "", equipo_inicial: "" }));
  }

  function validate() {
    return {
      nombre: required(form.nombre, "El nombre del entrenador es obligatorio."),
      email: required(form.email, "El correo es obligatorio.") || emailError(form.email),
      deporte: required(form.deporte, "Selecciona un deporte."),
      tipo_entrenamiento: required(
        form.tipo_entrenamiento,
        "Selecciona un tipo de entrenamiento."
      ),
      foto:
        required(form.foto, "La foto es obligatoria.") ||
        validateImage(form.foto),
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
      const data = new FormData();
      data.append("nombre", form.nombre);
      data.append("email", form.email);
      data.append("deporte", form.deporte);
      data.append("tipo_entrenamiento", form.tipo_entrenamiento);
      data.append("foto", form.foto);
      if (form.equipo_inicial) data.append("equipo_inicial", form.equipo_inicial);

      await api.post("/equipos/entrenadores/", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Entrenador creado. Se generó el enlace de activación.");
      setModalOpen(false);
      setForm(EMPTY);
      load();
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "nombre",
        "email",
        "deporte",
        "tipo_entrenamiento",
        "foto",
        "equipo_inicial",
      ]);
      setErrors(fieldErrors);
      const message = general || "No se pudo crear el entrenador.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={UserCog}
        title="Entrenadores"
        subtitle="Cuerpo técnico asociado a tus equipos."
        actions={
          <Button icon={UserPlus} onClick={abrirAlta}>
            Nuevo entrenador
          </Button>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Entrenadores" value={resumen.total} icon={UserCog} tone="orange" />
        <StatCard label="Físicos" value={resumen.fisicos} icon={ShieldCheck} tone="green" />
        <StatCard label="Técnicos" value={resumen.tecnicos} icon={UserCog} tone="violet" />
        <StatCard label="Equipos" value={resumen.equipos} icon={Users} tone="blue" />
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
          icon={UserCog}
          title={entrenadores.length ? "Sin resultados" : "Aún no hay entrenadores"}
          description={
            entrenadores.length
              ? "Prueba con otro texto o cambia el filtro de deporte."
              : "Da de alta al cuerpo técnico; recibirán un enlace para activar su cuenta."
          }
          action={
            !entrenadores.length ? (
              <Button icon={UserPlus} onClick={abrirAlta}>
                Crear entrenador
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtrados.map((entrenador) => (
            <Card key={entrenador.id} className="overflow-hidden">
              <div className="relative flex h-24 items-center justify-center bg-ink-950">
                <div className="absolute inset-0 bg-hero-grid bg-hero-grid opacity-40" />
                {entrenador.foto ? (
                  <img
                    src={entrenador.foto}
                    alt={entrenador.nombre}
                    className="relative h-20 w-20 rounded-2xl border-2 border-white/20 object-cover shadow-lg"
                  />
                ) : (
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-lg font-black text-orange-400">
                    {initials(entrenador.nombre)}
                  </span>
                )}
                <div className="absolute right-3 top-3">
                  <Badge tone="dark">{tipoLabel(entrenador.tipo_entrenamiento)}</Badge>
                </div>
              </div>
              <div className="p-4">
                <h3 className="truncate text-base font-black tracking-tight text-slate-900">
                  {entrenador.nombre}
                </h3>
                <p className="truncate text-xs text-slate-500">{entrenador.email}</p>
                <div className="mt-2">
                  <Badge tone="blue">{entrenador.deporte_nombre}</Badge>
                </div>
                <div className="mt-3 border-t border-slate-100 pt-3">
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Equipos
                  </p>
                  {(entrenador.equipos_ids || []).length ? (
                    <div className="flex flex-wrap gap-1">
                      {entrenador.equipos_ids.map((equipoId) => (
                        <Badge key={equipoId} tone="green">
                          {equiposPorId[equipoId]?.nombre || `Equipo #${equipoId}`}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Sin equipos asignados</p>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Nuevo entrenador"
        subtitle="Se creará una cuenta inactiva y se enviará el enlace de activación."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="entrenador-form" disabled={saving}>
              {saving ? "Creando…" : "Crear entrenador"}
            </Button>
          </>
        }
      >
        <form id="entrenador-form" onSubmit={onSubmit} noValidate className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Field label="Nombre completo" required error={errors.nombre}>
            <Input
              value={form.nombre}
              onChange={(event) => setValue("nombre", event.target.value)}
              placeholder="Nombre del entrenador"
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
            <Field
              label="Tipo de entrenamiento"
              required
              error={errors.tipo_entrenamiento}
            >
              <Select
                value={form.tipo_entrenamiento}
                onChange={(event) => setValue("tipo_entrenamiento", event.target.value)}
              >
                {TIPOS.map((tipo) => (
                  <option key={tipo.value} value={tipo.value}>
                    {tipo.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field
            label="Equipo inicial"
            hint="Opcional. Puedes asignarlo después."
            error={errors.equipo_inicial}
          >
            <Select
              value={form.equipo_inicial}
              onChange={(event) => setValue("equipo_inicial", event.target.value)}
              disabled={!form.deporte || !equiposDeporte.length}
            >
              <option value="">Sin equipo</option>
              {equiposDeporte.map((equipo) => (
                <option key={equipo.id} value={equipo.id}>
                  {equipo.nombre}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Foto"
            hint="JPG/PNG/WEBP, máx. 5 MB."
            required
            error={errors.foto}
          >
            <label
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 transition hover:border-orange-300 hover:bg-orange-50/40",
                errors.foto && "border-rose-400 bg-rose-50/40 text-rose-700"
              )}
            >
              <Camera className="h-5 w-5 text-slate-400" />
              <span className="truncate">
                {form.foto ? form.foto.name : "Seleccionar imagen…"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setValue("foto", event.target.files?.[0] || null)}
                className="sr-only"
                required
              />
            </label>
          </Field>
        </form>
      </Modal>
    </div>
  );
}
