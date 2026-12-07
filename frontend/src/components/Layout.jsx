import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ClipboardList,
  Home,
  LogOut,
  Mail,
  Menu,
  Settings2,
  ShieldCheck,
  Trophy,
  UserCircle2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { cn } from "./ui.jsx";
import InactivityGuard from "./InactivityGuard.jsx";

const ROL_LABEL = {
  ADMIN: "Admin",
  ORGANIZADOR: "Organizador",
  DUENO: "Dueño de equipo",
  ENTRENADOR: "Entrenador",
  JUGADOR: "Jugador",
  ARBITRO: "Árbitro",
};

const NAV_BY_ROLE = {
  ADMIN: [
    { to: "/catalogos", label: "Catálogos", icon: ClipboardList },
    { to: "/configuracion", label: "Configuración", icon: Settings2 },
  ],
  ORGANIZADOR: [{ to: "/torneos", label: "Torneos", icon: Trophy }],
  DUENO: [
    { to: "/equipos", label: "Equipos", icon: ShieldCheck },
    { to: "/jugadores", label: "Jugadores", icon: Users },
    { to: "/entrenadores", label: "Entrenadores", icon: UserCog },
    { to: "/inscripciones", label: "Inscripciones", icon: ClipboardList },
  ],
  ENTRENADOR: [
    { to: "/jugadores", label: "Jugadores", icon: Users },
    { to: "/convocatorias", label: "Convocatorias", icon: ClipboardList },
    { to: "/invitaciones-entrenador", label: "Invitaciones", icon: Mail },
    { to: "/perfil-entrenador", label: "Mi perfil", icon: UserCog },
  ],
  JUGADOR: [
    { to: "/invitaciones", label: "Invitaciones", icon: ClipboardList },
    { to: "/convocatorias", label: "Convocatorias", icon: ClipboardList },
  ],
  ARBITRO: [],
};

function initials(name = "") {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "A";
}

export default function Layout({ children }) {
  const { user, rolActivo, switchRole, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const links = [{ to: "/", label: "Inicio", icon: Home }, ...(NAV_BY_ROLE[rolActivo] || [])];

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [rolActivo]);

  function handleLogout() {
    logout();
    navigate("/login");
  }

  async function handleSwitch(event) {
    try {
      await switchRole(event.target.value);
    } catch {
      // El interceptor ya maneja la sesión; no hacemos nada extra.
    }
  }

  const navLinkClass = ({ isActive }) =>
    cn(
      "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition",
      isActive
        ? "bg-white/10 text-white shadow-inner"
        : "text-slate-300 hover:bg-white/5 hover:text-white"
    );

  return (
    <div className="flex min-h-screen flex-col">
      <div className="h-1 w-full bg-gradient-to-r from-orange-500 via-lime-400 to-sky-400" />
      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink-900/95 text-white backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 shadow-glow">
              <Trophy className="h-5 w-5 text-white" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-black uppercase tracking-[0.2em] text-white">
                AMCSL
              </span>
              <span className="block text-[11px] font-medium text-slate-400">Torneos</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={navLinkClass} end={to === "/"}>
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 text-left transition hover:bg-white/10"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-xs font-black text-white">
                    {initials(user.nombre)}
                  </span>
                  <span className="hidden lg:block">
                    <span className="block max-w-[150px] truncate text-xs font-bold text-white">
                      {user.nombre}
                    </span>
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-orange-300">
                      {ROL_LABEL[rolActivo] || rolActivo}
                    </span>
                  </span>
                </button>

                {menuOpen ? (
                  <>
                    {createPortal(
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setMenuOpen(false)}
                        aria-hidden="true"
                      />,
                      document.body
                    )}
                    <div className="absolute right-0 z-50 mt-2 w-64 animate-pop-in rounded-2xl border border-slate-200 bg-white p-2 text-slate-800 shadow-2xl">
                      <div className="border-b border-slate-100 px-3 py-2">
                        <p className="truncate text-sm font-bold">{user.nombre}</p>
                        <p className="truncate text-xs text-slate-500">{user.email}</p>
                      </div>
                      {user.roles?.length > 1 ? (
                        <div className="px-3 py-2">
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Rol activo
                          </p>
                          <select
                            value={rolActivo || ""}
                            onChange={handleSwitch}
                            className="input-base h-9 py-0 text-xs"
                          >
                            {user.roles.map((role) => (
                              <option key={role} value={role}>
                                {ROL_LABEL[role] || role}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : null}
                      <Link
                        to="/cuenta"
                        onClick={() => setMenuOpen(false)}
                        className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100"
                      >
                        <UserCircle2 className="h-4 w-4 text-slate-400" /> Mi cuenta
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" /> Cerrar sesión
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white md:hidden"
              aria-label="Abrir menú"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <div className="border-t border-white/10 bg-ink-900 px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {links.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={navLinkClass} end={to === "/"}>
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
              <NavLink to="/cuenta" className={navLinkClass}>
                <UserCircle2 className="h-4 w-4" /> Mi cuenta
              </NavLink>
            </div>

            {user ? (
              <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-500 text-xs font-black text-white">
                    {initials(user.nombre)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{user.nombre}</p>
                    <p className="truncate text-xs text-slate-400">{user.email}</p>
                  </div>
                </div>
                {user.roles?.length > 1 ? (
                  <select
                    value={rolActivo || ""}
                    onChange={handleSwitch}
                    className="w-full rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm text-white"
                  >
                    {user.roles.map((role) => (
                      <option key={role} value={role}>
                        {ROL_LABEL[role] || role}
                      </option>
                    ))}
                  </select>
                ) : null}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white"
                >
                  <LogOut className="h-4 w-4" /> Cerrar sesión
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:py-8">{children}</main>

      <footer className="border-t border-slate-200/70 bg-white/70">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row">
          <span className="font-semibold text-slate-600">AMCSL Torneos · MVP</span>
          <span>Horas en zona Colombia (UTC−5)</span>
        </div>
      </footer>

      <InactivityGuard />
    </div>
  );
}
