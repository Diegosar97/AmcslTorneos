import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ImagePlus,
  Pencil,
  Plus,
  Shield,
  ShieldAlert,
  Trash2,
  Trophy,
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
  FileInput,
  IconButton,
  Input,
  Loading,
  Modal,
  PageHeader,
  Select,
} from "../components/ui.jsx";
import { api } from "../api/client";
import {
  hasErrors,
  numberInteger,
  numberMin,
  parseApiErrors,
  required,
  validateImage,
} from "../utils/validation.js";

const EMPTY = { nombre: "", deporte: "", anio_inauguracion: "", logo: null };

export default function EquiposPage() {
  const [equipos, setEquipos] = useState([]);
  const [deportes, setDeportes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [equiposResponse, deportesResponse] = await Promise.all([
        api.get("/equipos/equipos/"),
        api.get("/catalogos/deportes/"),
      ]);
      setEquipos(Array.isArray(equiposResponse.data) ? equiposResponse.data : equiposResponse.data.results || []);
      setDeportes(Array.isArray(deportesResponse.data) ? deportesResponse.data : deportesResponse.data.results || []);
    } catch {
      toast.error("No se pudieron cargar los equipos.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY);
    setError("");
    setErrors({});
    setModalOpen(true);
  }

  function openEdit(equipo) {
    setEditing(equipo);
    setForm({
      nombre: equipo.nombre,
      deporte: equipo.deporte,
      anio_inauguracion: equipo.anio_inauguracion ?? "",
      logo: null,
    });
    setError("");
    setErrors({});
    setModalOpen(true);
  }

  function setValue(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  function validate() {
    return {
      nombre: required(form.nombre, "El nombre del equipo es obligatorio."),
      deporte: required(form.deporte, "Selecciona un deporte."),
      anio_inauguracion:
        numberInteger(form.anio_inauguracion, "Ingresa un año válido.") ||
        numberMin(form.anio_inauguracion, 0, "El año no puede ser negativo."),
      logo: editing
        ? validateImage(form.logo)
        : required(form.logo, "El logo es obligatorio.") || validateImage(form.logo),
    };
  }

  async function onSubmit(event) {
    event?.preventDefault?.();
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
      data.append("deporte", form.deporte);
      if (form.anio_inauguracion !== "") {
        data.append("anio_inauguracion", form.anio_inauguracion);
      }
      if (form.logo) data.append("logo", form.logo);

      if (editing) {
        await api.patch(`/equipos/equipos/${editing.id}/`, data, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success("Equipo actualizado.");
      } else {
        await api.post("/equipos/equipos/", data, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success("Equipo creado.");
      }
      setModalOpen(false);
      load();
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(err.response?.data, [
        "nombre",
        "deporte",
        "anio_inauguracion",
        "logo",
      ]);
      setErrors(fieldErrors);
      const message = general || "No se pudo guardar el equipo.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/equipos/equipos/${deleteTarget.id}/`);
      toast.success("Equipo eliminado.");
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || "No se pudo eliminar el equipo.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={Shield}
        title="Mis equipos"
        subtitle="Equipos que administras como dueño."
        actions={
          <Button icon={Plus} onClick={openCreate}>
            Nuevo equipo
          </Button>
        }
      />

      {loading ? (
        <Loading />
      ) : equipos.length === 0 ? (
        <EmptyState
          icon={Shield}
          title="Aún no tienes equipos"
          description="Crea tu primer equipo, define su deporte y sube un logo para identificarlo."
          action={
            <Button icon={Plus} onClick={openCreate}>
              Crear equipo
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {equipos.map((equipo) => (
            <Card key={equipo.id} className="group overflow-hidden">
              <div className="relative flex h-24 items-center justify-center bg-ink-950">
                <div className="absolute inset-0 bg-hero-grid bg-hero-grid opacity-40" />
                {equipo.logo ? (
                  <img
                    src={equipo.logo}
                    alt={equipo.nombre}
                    className="relative h-16 w-16 rounded-2xl border border-white/10 bg-white object-cover shadow-lg"
                  />
                ) : (
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-orange-400">
                    <Shield className="h-8 w-8" />
                  </span>
                )}
                <div className="absolute right-3 top-3">
                  <Badge tone="dark">{equipo.deporte_nombre}</Badge>
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-black tracking-tight text-slate-900">
                      {equipo.nombre}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                      <Trophy className="h-3.5 w-3.5" />
                      {equipo.anio_inauguracion ? `Desde ${equipo.anio_inauguracion}` : "Sin año de fundación"}
                    </p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                    <Users className="h-3.5 w-3.5" /> {equipo.cantidad_jugadores}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <Link
                    to={`/equipos/${equipo.id}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink-900 px-3 text-xs font-bold text-white transition hover:bg-ink-800"
                  >
                    Ver plantilla
                  </Link>
                  <div className="flex gap-1">
                    <IconButton icon={Pencil} label="Editar" onClick={() => openEdit(equipo)} />
                    <IconButton
                      icon={Trash2}
                      label="Eliminar"
                      onClick={() => setDeleteTarget(equipo)}
                      className="hover:text-rose-600"
                    />
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar equipo" : "Nuevo equipo"}
        subtitle="El logo es obligatorio y se redimensiona automáticamente."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={onSubmit} disabled={saving} icon={ImagePlus}>
              {saving ? "Guardando…" : "Guardar equipo"}
            </Button>
          </>
        }
      >
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Field label="Nombre" required error={errors.nombre}>
            <Input
              value={form.nombre}
              onChange={(event) => setValue("nombre", event.target.value)}
              placeholder="Nombre del equipo"
              required
            />
          </Field>
          <Field label="Deporte" required error={errors.deporte}>
            <Select
              value={form.deporte}
              onChange={(event) => setValue("deporte", event.target.value)}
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
            label="Año de inauguración"
            hint="Opcional."
            error={errors.anio_inauguracion}
          >
            <Input
              type="number"
              value={form.anio_inauguracion}
              onChange={(event) => setValue("anio_inauguracion", event.target.value)}
              placeholder="2010"
            />
          </Field>
          <Field
            label="Logo"
            hint={editing ? "Déjalo vacío para conservar el actual. JPG/PNG/WEBP, máx. 5 MB." : "JPG/PNG/WEBP, máx. 5 MB."}
            required={!editing}
            error={errors.logo}
          >
            <FileInput
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setValue("logo", event.target.files?.[0] || null)}
            />
          </Field>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar equipo"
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
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <p className="text-sm text-slate-600">
            ¿Eliminar <b>{deleteTarget?.nombre}</b>? El equipo dejará de aparecer en tus listados
            (borrado lógico).
          </p>
        </div>
      </Modal>
    </div>
  );
}
