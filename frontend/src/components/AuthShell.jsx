import { Link } from "react-router-dom";
import { Trophy } from "lucide-react";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink-950 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-hero-grid bg-hero-grid opacity-60" />
        <div className="absolute -left-24 top-16 h-72 w-72 rounded-full bg-orange-500/30 blur-3xl" />
        <div className="absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="field-lines absolute inset-0" />

        <div className="relative z-10 p-10">
          <Link to="/" className="inline-flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 shadow-glow">
              <Trophy className="h-6 w-6 text-white" />
            </span>
            <span>
              <span className="block text-lg font-black uppercase tracking-[0.25em] text-white">
                AMCSL
              </span>
              <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-orange-300">
                Torneos
              </span>
            </span>
          </Link>
        </div>

        <div className="relative z-10 max-w-lg px-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-lime-400/30 bg-lime-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-lime-300">
            Juego limpio · Competencia real
          </span>
          <h2 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight text-white">
            Organiza torneos.
            <br />
            <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-lime-300 bg-clip-text text-transparent">
              Gestiona equipos.
            </span>
            <br />
            Juega en serio.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
            Una plataforma para organizadores, dueños de equipo, entrenadores y jugadores:
            torneos con reglas claras, plantillas coherentes y roles bien definidos.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              { value: "Bloques 1–5", label: "del torneo" },
              { value: "UTC → CO", label: "hora Colombia" },
              { value: "Roles", label: "con permisos" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 backdrop-blur"
              >
                <p className="text-sm font-black text-white">{item.value}</p>
                <p className="text-[11px] font-medium text-slate-400">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 p-10 text-xs text-slate-500">
          AMCSL Torneos · MVP
        </div>
      </aside>

      <main className="flex items-center justify-center bg-slate-100 px-4 py-10">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 inline-flex items-center gap-2 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600">
              <Trophy className="h-5 w-5 text-white" />
            </span>
            <span className="text-sm font-black uppercase tracking-[0.2em] text-slate-900">
              AMCSL
            </span>
          </Link>

          <div className="animate-fade-up rounded-3xl border border-slate-200/80 bg-white p-7 shadow-card sm:p-9">
            <h1 className="text-2xl font-black tracking-tight text-slate-900">{title}</h1>
            {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
            <div className="mt-6">{children}</div>
          </div>
          {footer ? <div className="mt-6 text-center text-sm text-slate-500">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
