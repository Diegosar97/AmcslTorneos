import { Link } from "react-router-dom";
import { ArrowLeft, Compass, Home, Trophy } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-ink-950">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card">
        <div className="relative flex flex-col items-center justify-center bg-ink-950 px-6 py-12 text-center text-white">
          <div className="absolute inset-0 bg-hero-grid bg-hero-grid opacity-40" />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500 shadow-glow">
            <Compass className="h-8 w-8" />
          </span>
          <p className="relative mt-5 text-6xl font-black tracking-tighter">404</p>
          <h1 className="relative mt-2 text-xl font-black tracking-tight">
            Esta jugada no existe
          </h1>
          <p className="relative mt-1 max-w-sm text-sm text-slate-300">
            La página que buscas salió de la cancha o cambió de dirección.
          </p>
        </div>
        <div className="flex flex-col gap-2 p-6 sm:flex-row">
          <Link
            to="/"
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-glow transition hover:bg-orange-600"
          >
            <Home className="h-4 w-4" /> Ir al inicio
          </Link>
          <Link
            to="/login"
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:border-orange-300 hover:text-orange-600"
          >
            <ArrowLeft className="h-4 w-4" /> Iniciar sesión
          </Link>
        </div>
        <div className="flex items-center justify-center gap-2 border-t border-slate-100 py-3 text-xs text-slate-400">
          <Trophy className="h-3.5 w-3.5" /> AMCSL Torneos
        </div>
      </div>
    </div>
  );
}
