import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Mail,
  Settings2,
  Sparkles,
  Trophy,
  UserCog,
  UserRound,
  Users,
  Whistle,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { Badge, Card, PageHeader, StatCard } from "../components/ui.jsx";
import JugadorDashboard from "../components/JugadorDashboard.jsx";
import NotificacionesPanel from "../components/NotificacionesPanel.jsx";
import { api } from "../api/client";

const ROL_LABEL = {
  ADMIN: "Admin",
  ORGANIZADOR: "Organizador",
  DUENO: "Dueño de equipo",
  ENTRENADOR: "Entrenador",
  JUGADOR: "Jugador",
  ARBITRO: "Árbitro",
};

const ACTIONS = {
  ADMIN: [
    {
      to: "/catalogos",
      title: "Catálogos",
      desc: "Deportes, posiciones, estadísticas, rangos y tipos de sesión.",
      icon: ClipboardList,
    },
    {
      to: "/configuracion",
      title: "Configuración",
      desc: "Ajusta el tiempo de inactividad y parámetros generales.",
      icon: Settings2,
    },
    {
      to: "/cuenta",
      title: "Mi cuenta",
      desc: "Consulta tu perfil, roles y datos de acceso.",
      icon: UserRound,
    },
  ],
  ORGANIZADOR: [
    {
      to: "/torneos/nuevo",
      title: "Crear torneo",
      desc: "Configura formato, fechas, estadísticas y reglas de desempate.",
      icon: Trophy,
    },
    {
      to: "/torneos",
      title: "Mis torneos",
      desc: "Revisa el estado y avanza la máquina de estados.",
      icon: CalendarDays,
    },
    {
      to: "/cuenta",
      title: "Mi cuenta",
      desc: "Consulta tu perfil, roles y datos de acceso.",
      icon: UserRound,
    },
  ],
  DUENO: [
    {
      to: "/equipos",
      title: "Equipos",
      desc: "Crea equipos, revisa plantillas y gestiona invitaciones.",
      icon: Users,
    },
    {
      to: "/inscripciones",
      title: "Inscripciones",
      desc: "Responde invitaciones y solicita cupo en torneos abiertos.",
      icon: ClipboardList,
    },
    {
      to: "/jugadores",
      title: "Jugadores",
      desc: "Da de alta jugadores y consulta sus equipos activos.",
      icon: UserRound,
    },
    {
      to: "/entrenadores",
      title: "Entrenadores",
      desc: "Crea entrenadores y asígnalos a tus equipos.",
      icon: UserCog,
    },
  ],
  ENTRENADOR: [
    {
      to: "/jugadores",
      title: "Mis jugadores",
      desc: "Jugadores de los equipos que diriges.",
      icon: Users,
    },
    {
      to: "/convocatorias",
      title: "Convocatorias",
      desc: "Convoca jugadores para partidos y entrenamientos.",
      icon: ClipboardList,
    },
    {
      to: "/invitaciones-entrenador",
      title: "Invitaciones de equipo",
      desc: "Acepta o rechaza invitaciones para unirte al cuerpo técnico.",
      icon: Mail,
    },
    {
      to: "/perfil-entrenador",
      title: "Mi perfil de entrenador",
      desc: "Completa tus deportes, especialidades y experiencia.",
      icon: UserCog,
    },
    {
      to: "/cuenta",
      title: "Mi cuenta",
      desc: "Consulta tu perfil y roles.",
      icon: UserRound,
    },
  ],
  JUGADOR: [
    {
      to: "/invitaciones",
      title: "Invitaciones",
      desc: "Acepta o rechaza invitaciones para unirte a un equipo.",
      icon: Mail,
    },
    {
      to: "/cuenta",
      title: "Mi cuenta",
      desc: "Consulta tu perfil y roles.",
      icon: UserRound,
    },
  ],
  ARBITRO: [
    {
      to: "/cuenta",
      title: "Mi cuenta",
      desc: "Consulta tu perfil y roles.",
      icon: UserRound,
    },
  ],
};

function countOf(data) {
  if (Array.isArray(data)) return data.length;
  return data?.count ?? 0;
}

async function getCount(url) {
  try {
    const response = await api.get(url);
    return countOf(response.data);
  } catch {
    return null;
  }
}

export default function HomePage() {
  const { user, rolActivo } = useAuth();
  const [stats, setStats] = useState({});

  useEffect(() => {
    let active = true;
    async function load() {
      const next = {};
      if (rolActivo === "ORGANIZADOR") {
        next.torneos = await getCount("/torneos/torneos/");
      } else if (rolActivo === "DUENO") {
        const [equipos, jugadores, entrenadores] = await Promise.all([
          getCount("/equipos/equipos/"),
          getCount("/equipos/jugadores/"),
          getCount("/equipos/entrenadores/"),
        ]);
        next.equipos = equipos;
        next.jugadores = jugadores;
        next.entrenadores = entrenadores;
      } else if (rolActivo === "ENTRENADOR") {
        const [equipos, jugadores] = await Promise.all([
          getCount("/equipos/equipos/"),
          getCount("/equipos/jugadores/"),
        ]);
        next.equipos = equipos;
        next.jugadores = jugadores;
      }
      if (active) setStats(next);
    }
    load();
    return () => {
      active = false;
    };
  }, [rolActivo]);

  if (rolActivo === "JUGADOR") {
    return <JugadorDashboard user={user} />;
  }

  const actions = ACTIONS[rolActivo] || [];
  const primary = actions[0];
  const statsList = [];
  if (stats.torneos != null) statsList.push({ label: "Torneos", value: stats.torneos, icon: Trophy, tone: "orange" });
  if (stats.equipos != null) statsList.push({ label: "Equipos", value: stats.equipos, icon: Users, tone: "blue" });
  if (stats.jugadores != null) statsList.push({ label: "Jugadores", value: stats.jugadores, icon: UserRound, tone: "green" });
  if (stats.entrenadores != null) statsList.push({ label: "Entrenadores", value: stats.entrenadores, icon: UserCog, tone: "violet" });

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={`Hola, ${user?.nombre?.split(" ")[0] || "campeón"}`}
        subtitle="Este es tu panel de trabajo según el rol activo."
        icon={Sparkles}
        actions={<Badge tone="orange">{ROL_LABEL[rolActivo] || rolActivo}</Badge>}
      />

      <section className="relative mb-6 overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-glow sm:p-8">
        <div className="absolute inset-0 bg-hero-grid bg-hero-grid opacity-50" />
        <div className="field-lines absolute inset-0" />
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-orange-500/30 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-lime-400/10 blur-3xl" />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-orange-300">
              Panel {ROL_LABEL[rolActivo] || rolActivo}
            </p>
            <h2 className="mt-2 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
              Todo listo para competir.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {rolActivo === "ORGANIZADOR"
                ? "Crea torneos, define reglas y avanza el estado cuando todo esté listo."
                : rolActivo === "DUENO"
                ? "Administra tus equipos, plantillas y entrenadores desde un solo lugar."
                : rolActivo === "ENTRENADOR"
                ? "Consulta los jugadores de los equipos que diriges."
                : rolActivo === "JUGADOR"
                ? "Revisa las invitaciones de equipos y responde desde aquí."
                : "Administra los catálogos que usa toda la plataforma."}
            </p>
          </div>
          {primary ? (
            <div className="flex flex-wrap gap-2">
              <Link
                to={primary.to}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-bold text-white shadow-glow transition hover:bg-orange-600"
              >
                {primary.title} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/cuenta"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Mi cuenta
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      {statsList.length ? (
        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {statsList.map((item) => (
            <StatCard key={item.label} {...item} />
          ))}
        </section>
      ) : null}

      {["DUENO", "ORGANIZADOR", "ENTRENADOR"].includes(rolActivo) ? (
        <div className="mb-6">
          <NotificacionesPanel />
        </div>
      ) : null}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Accesos rápidos
          </h2>
          <span className="text-xs text-slate-400">{actions.length} disponibles</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {actions.map(({ to, title, desc, icon: Icon }) => (
            <Link key={to} to={to} className="group">
              <Card className="h-full p-5 transition group-hover:-translate-y-0.5 group-hover:border-orange-200 group-hover:shadow-glow">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600 transition group-hover:bg-orange-500 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="font-bold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{desc}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-orange-600">
                  Abrir <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {rolActivo === "ARBITRO" ? (
        <div className="mt-6">
          <Card className="flex items-center gap-3 p-4 text-sm text-slate-500">
            <Whistle className="h-5 w-5 text-slate-400" />
            El módulo de arbitraje todavía no está implementado en esta versión.
          </Card>
        </div>
      ) : null}
    </div>
  );
}
