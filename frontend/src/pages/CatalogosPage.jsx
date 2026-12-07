import { useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  Input,
  Loading,
  Modal,
  PageHeader,
  Select,
  Textarea,
  cn,
} from "../components/ui.jsx";
import { api } from "../api/client";
import {
  hasErrors,
  numberInteger,
  numberMin,
  parseApiErrors,
  required,
} from "../utils/validation.js";

const TIPOS_DATO = [
  { value: "entero", label: "Entero ≥ 0" },
  { value: "decimal", label: "Decimal" },
  { value: "escala_1_5", label: "Escala 1-5" },
  { value: "escala_1_10", label: "Escala 1-10" },
  { value: "booleano", label: "Booleano" },
  { value: "tiempo", label: "Tiempo" },
];

const CODIGOS_GENERO = [
  { value: "MASCULINO", label: "Masculino" },
  { value: "FEMENINO", label: "Femenino" },
  { value: "MIXTO", label: "Mixto" },
  { value: "INDIVIDUAL", label: "Individual" },
];

const CATALOGOS = {
  deportes: {
    label: "Deportes",
    endpoint: "/catalogos/deportes/",
    titleKey: "nombre",
    columns: [
      { key: "nombre", label: "Nombre" },
      { key: "descripcion", label: "Descripción", muted: true },
    ],
    fields: [
      { name: "nombre", label: "Nombre", required: true },
      { name: "descripcion", label: "Descripción", type: "textarea" },
    ],
    defaults: { nombre: "", descripcion: "" },
  },
  posiciones: {
    label: "Posiciones",
    endpoint: "/catalogos/posiciones/",
    titleKey: "nombre",
    columns: [
      { key: "nombre", label: "Posición" },
      { key: "deporte_nombre", label: "Deporte" },
      { key: "descripcion", label: "Descripción", muted: true },
    ],
    fields: [
      { name: "deporte", label: "Deporte", type: "deporte", required: true },
      { name: "nombre", label: "Nombre", required: true },
      { name: "descripcion", label: "Descripción", type: "textarea" },
    ],
    defaults: { deporte: "", nombre: "", descripcion: "" },
  },
  estadisticas: {
    label: "Estadísticas",
    endpoint: "/catalogos/estadisticas-perfil/",
    titleKey: "nombre",
    columns: [
      { key: "nombre", label: "Estadística" },
      { key: "deporte_nombre", label: "Deporte" },
      { key: "tipo_dato", label: "Tipo" },
      { key: "descripcion", label: "Descripción", muted: true },
    ],
    fields: [
      { name: "deporte", label: "Deporte", type: "deporte", required: true },
      { name: "nombre", label: "Nombre", required: true },
      { name: "tipo_dato", label: "Tipo de dato", type: "tipo_dato", required: true },
      { name: "descripcion", label: "Descripción", type: "textarea" },
    ],
    defaults: { deporte: "", nombre: "", tipo_dato: "entero", descripcion: "" },
  },
  generos: {
    label: "Categorías de género",
    endpoint: "/catalogos/categorias-genero/",
    titleKey: "nombre",
    columns: [
      { key: "nombre", label: "Nombre" },
      { key: "codigo", label: "Código" },
    ],
    fields: [
      { name: "codigo", label: "Código", type: "codigo", required: true },
      { name: "nombre", label: "Nombre", required: true },
    ],
    defaults: { codigo: "MASCULINO", nombre: "" },
  },
  edades: {
    label: "Rangos de edad",
    endpoint: "/catalogos/rangos-edad/",
    titleKey: "nombre",
    columns: [
      { key: "nombre", label: "Rango" },
      { key: "edad_min", label: "Edad mín." },
      { key: "edad_max", label: "Edad máx." },
    ],
    fields: [
      { name: "nombre", label: "Nombre", required: true },
      { name: "edad_min", label: "Edad mínima", type: "number" },
      { name: "edad_max", label: "Edad máxima", type: "number" },
    ],
    defaults: { nombre: "", edad_min: "", edad_max: "" },
  },
  sesiones: {
    label: "Tipos de sesión",
    endpoint: "/catalogos/tipos-sesion/",
    titleKey: "nombre",
    columns: [
      { key: "nombre", label: "Nombre" },
      { key: "descripcion", label: "Descripción", muted: true },
    ],
    fields: [
      { name: "nombre", label: "Nombre", required: true },
      { name: "descripcion", label: "Descripción", type: "textarea" },
    ],
    defaults: { nombre: "", descripcion: "" },
  },
  tiposEntrenamiento: {
    label: "Tipos de entrenamiento",
    endpoint: "/catalogos/tipos-entrenamiento/",
    titleKey: "nombre",
    columns: [
      { key: "nombre", label: "Nombre" },
      { key: "descripcion", label: "Descripción", muted: true },
    ],
    fields: [
      { name: "nombre", label: "Nombre", required: true },
      { name: "descripcion", label: "Descripción", type: "textarea" },
    ],
    defaults: { nombre: "", descripcion: "" },
  },
};

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export default function CatalogosPage() {
  const [activeKey, setActiveKey] = useState("deportes");
  const [items, setItems] = useState([]);
  const [deportes, setDeportes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(CATALOGOS.deportes.defaults);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});

  const config = CATALOGOS[activeKey];

  async function loadDeportes() {
    try {
      const response = await api.get("/catalogos/deportes/");
      setDeportes(unwrap(response.data));
    } catch {
      setDeportes([]);
    }
  }

  async function loadItems(key = activeKey) {
    setLoading(true);
    try {
      const response = await api.get(CATALOGOS[key].endpoint);
      setItems(unwrap(response.data));
    } catch {
      toast.error("No se pudo cargar el catálogo.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDeportes();
  }, []);

  useEffect(() => {
    setSearch("");
    loadItems(activeKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) =>
      JSON.stringify(item).toLowerCase().includes(term)
    );
  }, [items, search]);

  function openCreate() {
    setEditing(null);
    setForm({ ...config.defaults });
    setError("");
    setErrors({});
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    const next = { ...config.defaults };
    config.fields.forEach((field) => {
      next[field.name] = item[field.name] ?? "";
    });
    setForm(next);
    setError("");
    setErrors({});
    setModalOpen(true);
  }

  function setValue(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
    setErrors((current) => ({ ...current, [name]: "" }));
  }

  function validate() {
    const nextErrors = {};
    config.fields.forEach((field) => {
      const value = form[field.name];
      if (field.required) {
        nextErrors[field.name] = required(value, `El campo "${field.label}" es obligatorio.`);
      }
      if (field.type === "number") {
        const numberMessage =
          numberInteger(value, "Ingresa un número entero válido.") ||
          numberMin(value, 0, "El valor no puede ser negativo.");
        if (!nextErrors[field.name]) nextErrors[field.name] = numberMessage;
      }
    });
    if (
      activeKey === "edades" &&
      !nextErrors.edad_min &&
      !nextErrors.edad_max &&
      form.edad_min !== "" &&
      form.edad_max !== "" &&
      Number(form.edad_min) > Number(form.edad_max)
    ) {
      nextErrors.edad_max = "La edad máxima debe ser mayor o igual a la mínima.";
    }
    return nextErrors;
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
      const payload = {};
      config.fields.forEach((field) => {
        let value = form[field.name];
        if (field.type === "number") {
          value = value === "" || value === null ? null : Number(value);
        }
        payload[field.name] = value;
      });
      if (editing) {
        await api.patch(`${config.endpoint}${editing.id}/`, payload);
        toast.success("Registro actualizado.");
      } else {
        await api.post(config.endpoint, payload);
        toast.success("Registro creado.");
      }
      setModalOpen(false);
      loadItems();
    } catch (err) {
      const { fieldErrors, general } = parseApiErrors(
        err.response?.data,
        config.fields.map((field) => field.name)
      );
      setErrors(fieldErrors);
      const message = general || "No se pudo guardar.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item) {
    const action = item.is_active ? "desactivar" : "activar";
    try {
      await api.post(`${config.endpoint}${item.id}/${action}/`);
      toast.success(`Registro ${action === "activar" ? "activado" : "desactivado"}.`);
      loadItems();
    } catch {
      toast.error("No se pudo cambiar el estado.");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`${config.endpoint}${deleteTarget.id}/`);
      toast.success("Registro eliminado.");
      setDeleteTarget(null);
      loadItems();
    } catch (err) {
      const data = err.response?.data || {};
      toast.error(data.detail || "No se pudo eliminar.", {
        description: data.sugerencia,
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        icon={ClipboardList}
        title="Catálogos"
        subtitle="Datos paramétricos que alimentan equipos y torneos."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={() => loadItems()}>
              Actualizar
            </Button>
            <Button icon={Plus} onClick={openCreate}>
              Nuevo
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="h-fit p-2">
          <nav className="flex gap-1 overflow-x-auto lg:flex-col">
            {Object.entries(CATALOGOS).map(([key, item]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveKey(key)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition",
                  key === activeKey
                    ? "bg-ink-900 text-white shadow"
                    : "text-slate-600 hover:bg-slate-100"
                )}
              >
                <Sparkles
                  className={cn("h-4 w-4", key === activeKey ? "text-orange-400" : "text-slate-400")}
                />
                {item.label}
              </button>
            ))}
          </nav>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                {config.label}
              </h2>
              <p className="text-xs text-slate-400">{items.length} registros</p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                className="pl-10"
                placeholder="Buscar…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <Loading />
          ) : filtered.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={ClipboardList}
                title="Sin registros"
                description={
                  search
                    ? "No hay coincidencias con tu búsqueda."
                    : "Crea el primer registro de este catálogo."
                }
                action={
                  !search ? (
                    <Button icon={Plus} onClick={openCreate}>
                      Nuevo registro
                    </Button>
                  ) : null
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    {config.columns.map((column) => (
                      <th key={column.key}>{column.label}</th>
                    ))}
                    <th>Estado</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => (
                    <tr key={item.id}>
                      {config.columns.map((column) => (
                        <td
                          key={column.key}
                          className={cn(column.muted && "max-w-[260px] truncate text-slate-500")}
                        >
                          {item[column.key] === null || item[column.key] === ""
                            ? "—"
                            : item[column.key]}
                        </td>
                      ))}
                      <td>
                        <Badge tone={item.is_active ? "green" : "neutral"}>
                          {item.is_active ? "Activo" : "Inactivo"}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <IconButton icon={Pencil} label="Editar" onClick={() => openEdit(item)} />
                          <IconButton
                            icon={Power}
                            label={item.is_active ? "Desactivar" : "Activar"}
                            onClick={() => toggleActive(item)}
                            className={item.is_active ? "hover:text-amber-600" : "hover:text-emerald-600"}
                          />
                          <IconButton
                            icon={Trash2}
                            label="Eliminar"
                            onClick={() => setDeleteTarget(item)}
                            className="hover:text-rose-600"
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Editar ${config.label.toLowerCase()}` : `Nuevo registro`}
        subtitle={config.label}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={onSubmit} disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </Button>
          </>
        }
      >
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          {config.fields.map((field) => {
            if (field.type === "textarea") {
              return (
                <Field key={field.name} label={field.label} error={errors[field.name]}>
                  <Textarea
                    value={form[field.name] ?? ""}
                    onChange={(event) => setValue(field.name, event.target.value)}
                  />
                </Field>
              );
            }
            if (field.type === "deporte") {
              return (
                <Field
                  key={field.name}
                  label={field.label}
                  required={field.required}
                  error={errors[field.name]}
                >
                  <Select
                    value={form[field.name] ?? ""}
                    onChange={(event) => setValue(field.name, event.target.value)}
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
              );
            }
            if (field.type === "tipo_dato") {
              return (
                <Field
                  key={field.name}
                  label={field.label}
                  required={field.required}
                  error={errors[field.name]}
                >
                  <Select
                    value={form[field.name] ?? ""}
                    onChange={(event) => setValue(field.name, event.target.value)}
                    required
                  >
                    {TIPOS_DATO.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              );
            }
            if (field.type === "codigo") {
              return (
                <Field
                  key={field.name}
                  label={field.label}
                  required={field.required}
                  error={errors[field.name]}
                >
                  <Select
                    value={form[field.name] ?? ""}
                    onChange={(event) => setValue(field.name, event.target.value)}
                    required
                  >
                    {CODIGOS_GENERO.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              );
            }
            return (
              <Field
                key={field.name}
                label={field.label}
                required={field.required}
                error={errors[field.name]}
              >
                <Input
                  type={field.type === "number" ? "number" : "text"}
                  value={form[field.name] ?? ""}
                  onChange={(event) => setValue(field.name, event.target.value)}
                  required={field.required}
                />
              </Field>
            );
          })}
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar registro"
        subtitle="Esta acción es un borrado lógico."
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
            ¿Seguro que quieres eliminar{" "}
            <b>{deleteTarget?.[config.titleKey]}</b>? Si tiene datos asociados, el sistema
            pedirá desactivarlo en su lugar.
          </p>
        </div>
      </Modal>
    </div>
  );
}
