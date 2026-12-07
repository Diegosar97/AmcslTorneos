import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  ClipboardList,
  Mail,
  Shield,
  Sparkles,
  Target,
  Trophy,
  UserCog,
  UserRound,
  Users,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  Loading,
  PageHeader,
  SectionCard,
  StatCard,
} from "./ui.jsx";
import NotificacionesPanel from "./NotificacionesPanel.jsx";
import { api } from "../api/client";
import { formatCo } from "../utils/datetime";

const ESTADO_INVITACION = {
  PENDIENTE: "amber",
  ACEPTADA: "green",
  RECHAZADA: "red",
  CANCELADA: "neutral",
};

function formatDate(value) {
  if (!value) return "—";
  const [year, month, day] = String(value).slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function Fact({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
          {label}
        </p>
        <p className="truncate text-sm font-semibold text-slate-700">{value}</p>
      </div>
    </div>
  );
}

function ProfileRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <Icon className="h-4 w-4 text-slate-400" />
        {label}
      </span>
      <span className="text-right text-sm font-bold text-slate-800">{value}</span>
    </div>
  );
}

export default function JugadorDashboard({ user }) {
  const [profile, setProfile] = useState(null);
  const [convocatorias, setConvocatorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get("/equipos/jugadores/me/")
      .then((response) => {
        if (active) {
          setProfile(response.data);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.detail ||
              "No se pudo cargar tu perfil de jugador."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    api
      .get("/equipos/convocatorias/")
      .then((response) => {
        if (!active) return;
        setConvocatorias(
          Array.isArray(response.data)
            ? response.data
            : response.data?.results || []
        );
      })
      .catch(() => {
        if (active) setConvocatorias([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const nombre = profile?.nombre || user?.nombre || "Jugador";

  if (loading) {
    return (
      <div className="animate-fade-up">
        <PageHeader
          title={`Hola, ${nombre.split(" ")[0] || "campeón"}`}
          subtitle="Cargando tu perfil deportivo…"
          icon={UserRound}
        />
        <Loading label="Cargando tu dashboard…" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="animate-fade-up">
        <PageHeader
          title={`Hola, ${nombre.split(" ")[0] || "campeón"}`}
          subtitle="Tu perfil deportivo, equipos e invitaciones."
          icon={UserRound}
          actions={<Badge tone="orange">Jugador</Badge>}
        />
        <Alert tone="danger">{error || "No se encontró tu perfil de jugador."}</Alert>
      </div>
    );
  }

  const equipos = profile.equipos_activos || [];
  const invitaciones = profile.invitaciones_recientes || [];
  const resumen = profile.resumen || {};
  const primerEquipo = equipos[0];
  const miembroDesde = equipos
    .map((equipo) => equipo.fecha_ingreso)
    .filter(Boolean)
    .sort()[0];
  const estado = resumen.estado === "CON_EQUIPO" ? "Con equipo" : "Agente libre";
  const convocatoriasPendientes = convocatorias.filter(
    (item) =>
      item.estado === "PUBLICADA" &&
      (!item.mi_estado || item.mi_estado === "PENDIENTE")
  ).length;

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={`Hola, ${nombre.split(" ")[0] || "campeón"}`}
        subtitle="Tu perfil deportivo, equipos e invitaciones."
        icon={UserRound}
        actions={<Badge tone="orange">Jugador</Badge>}
      />

      <section className="relative mb-6 overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-glow sm:p-8">
        <div className="absolute inset-0 bg-hero-grid bg-hero-grid opacity-50" />
        <div className="field-lines absolute inset-0" />
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-orange-500/30 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-lime-400/10 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white/10 text-orange-300">
              {primerEquipo?.logo ? (
                <img
                  src={primerEquipo.logo}
                  alt={primerEquipo.nombre}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound className="h-8 w-8" />
              )}
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-orange-300">
                Perfil de jugador
              </p>
              <h2 className="mt-1 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
                {nombre}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <Trophy className="h-4 w-4 text-orange-300" />
                  {profile.deporte_nombre}
                </span>
                <span className="text-slate-500">•</span>
                <span className="inline-flex items-center gap-1">
                  <Target className="h-4 w-4 text-orange-300" />
                  {profile.posicion_nombre}
                </span>
                <span className="text-slate-500">•</span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-4 w-4 text-orange-300" />
                  {profile.edad} años
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={resumen.estado === "CON_EQUIPO" ? "green" : "amber"}>
              {estado}
            </Badge>
            <Link
              to="/invitaciones"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-bold text-white shadow-glow transition hover:bg-orange-600"
            >
              Invitaciones <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/convocatorias"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Convocatorias
            </Link>
            <Link
              to="/cuenta"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Mi cuenta
            </Link>
          </div>
        </div>

        <p className="relative z-10 mt-4 max-w-2xl text-sm leading-relaxed text-slate-300">
          {equipos.length
            ? `Actualmente juegas en ${equipos.map((equipo) => equipo.nombre).join(", ")}.`
            : "Todavía no perteneces a un equipo. Revisa las invitaciones que hayas recibido."}
        </p>
      </section>

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Equipos activos"
          value={resumen.equipos_activos ?? equipos.length}
          icon={Shield}
          tone="orange"
        />
        <StatCard
          label="Compañeros"
          value={resumen.companeros ?? 0}
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Invitaciones"
          value={resumen.invitaciones_pendientes ?? 0}
          icon={Mail}
          tone="violet"
        />
        <StatCard
          label="Equipos históricos"
          value={resumen.equipos_historicos ?? 0}
          icon={Trophy}
          tone="green"
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <SectionCard
            title="Mis equipos"
            subtitle="Equipos en los que juegas actualmente"
            icon={Shield}
            actions={<Badge tone="neutral">{equipos.length}</Badge>}
          >
            {equipos.length ? (
              <div className="space-y-3 p-4">
                {equipos.map((equipo) => (
                  <Card key={equipo.id} className="overflow-hidden">
                    <div className="flex items-start gap-3 p-4">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
                        {equipo.logo ? (
                          <img
                            src={equipo.logo}
                            alt={equipo.nombre}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Shield className="h-6 w-6" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-black tracking-tight text-slate-900">
                            {equipo.nombre}
                          </h3>
                          <Badge tone="green">Activo</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {equipo.deporte_nombre} · {equipo.cantidad_jugadores} jugadores
                          {equipo.anio_inauguracion
                            ? ` · Desde ${equipo.anio_inauguracion}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="grid gap-3 border-t border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-3">
                      <Fact
                        icon={CalendarDays}
                        label="En el equipo desde"
                        value={formatDate(equipo.fecha_ingreso)}
                      />
                      <Fact
                        icon={UserCog}
                        label="Entrenador"
                        value={
                          equipo.entrenadores?.length
                            ? equipo.entrenadores
                                .map((entrenador) => entrenador.nombre)
                                .join(", ")
                            : "Sin asignar"
                        }
                      />
                      <Fact
                        icon={Shield}
                        label="Dueño"
                        value={equipo.dueno_nombre || "—"}
                      />
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="p-5">
                <EmptyState
                  icon={Shield}
                  title="Aún no tienes equipo"
                  description="Cuando aceptes una invitación, tu equipo aparecerá aquí con su deporte, entrenador y plantilla."
                  action={
                    <Link
                      to="/invitaciones"
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-bold text-white shadow-glow transition hover:bg-orange-600"
                    >
                      Ver invitaciones <ArrowRight className="h-4 w-4" />
                    </Link>
                  }
                />
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Invitaciones recientes"
            subtitle="Últimos movimientos de equipos"
            icon={Mail}
            actions={
              <Link
                to="/invitaciones"
                className="text-xs font-bold uppercase tracking-wide text-orange-600 hover:underline"
              >
                Ver todas
              </Link>
            }
          >
            {invitaciones.length ? (
              <div className="divide-y divide-slate-100">
                {invitaciones.map((invitacion) => (
                  <div
                    key={invitacion.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">
                        {invitacion.equipo_nombre}
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatCo(invitacion.created_at)}
                      </p>
                    </div>
                    <Badge
                      tone={ESTADO_INVITACION[invitacion.estado] || "neutral"}
                    >
                      {invitacion.estado}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-4 py-6 text-sm text-slate-500">
                No tienes invitaciones recientes. Cuando un equipo te invite,
                aparecerá aquí.
              </p>
            )}
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard
            title="Perfil deportivo"
            subtitle="Tus datos como jugador"
            icon={UserRound}
          >
            <div className="divide-y divide-slate-100 px-4 py-1">
              <ProfileRow
                icon={Trophy}
                label="Deporte"
                value={profile.deporte_nombre}
              />
              <ProfileRow
                icon={Target}
                label="Posición"
                value={profile.posicion_nombre}
              />
              <ProfileRow
                icon={CalendarDays}
                label="Edad"
                value={`${profile.edad} años`}
              />
              <ProfileRow
                icon={UserRound}
                label="Género"
                value={profile.genero_display}
              />
              <ProfileRow
                icon={CalendarDays}
                label="Nacimiento"
                value={formatDate(profile.fecha_nacimiento)}
              />
              <ProfileRow icon={Mail} label="Correo" value={profile.email} />
            </div>
          </SectionCard>

          <SectionCard
            title="Convocatorias"
            subtitle="Citaciones de tus entrenadores"
            icon={ClipboardList}
          >
            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
                <span className="text-sm font-medium text-slate-600">
                  Por responder
                </span>
                <Badge tone={convocatoriasPendientes ? "amber" : "neutral"}>
                  {convocatoriasPendientes}
                </Badge>
              </div>
              <Link
                to="/convocatorias"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-orange-300 hover:text-orange-600"
              >
                Ver convocatorias <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </SectionCard>

          <SectionCard
            title="Estado de cuenta"
            subtitle="Resumen de tu actividad"
            icon={BadgeCheck}
          >
            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
                <span className="text-sm font-medium text-slate-600">
                  Disponibilidad
                </span>
                <Badge tone={resumen.estado === "CON_EQUIPO" ? "green" : "amber"}>
                  {estado}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
                <span className="text-sm font-medium text-slate-600">
                  Miembro desde
                </span>
                <span className="text-sm font-bold text-slate-800">
                  {miembroDesde ? formatDate(miembroDesde) : "—"}
                </span>
              </div>
              <Link
                to="/cuenta"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-orange-300 hover:text-orange-600"
              >
                <Sparkles className="h-4 w-4" /> Administrar mi cuenta
              </Link>
            </div>
          </SectionCard>
        </div>
      </div>

      <div className="mt-5">
        <NotificacionesPanel />
      </div>
    </div>
  );
}
