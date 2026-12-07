import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  BadgeCheck,
  CalendarDays,
  Mail,
  MapPin,
  Phone,
  Shield,
  Sparkles,
  Trophy,
  UserRound,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  Loading,
  PageHeader,
  SectionCard,
} from "../components/ui.jsx";
import { api } from "../api/client";

export default function EntrenadorPublicoPage() {
  const { id } = useParams();
  const [perfil, setPerfil] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    api
      .get(`/equipos/entrenadores/${id}/publico/`)
      .then((response) => {
        if (activo) setPerfil(response.data);
      })
      .catch((err) => {
        if (activo) {
          setError(
            err.response?.data?.detail ||
              "No se pudo cargar el perfil del entrenador."
          );
        }
      })
      .finally(() => {
        if (activo) setLoading(false);
      });
    return () => {
      activo = false;
    };
  }, [id]);

  if (loading) return <Loading label="Cargando perfil…" />;

  if (error || !perfil) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10">
        <Alert tone="danger">{error || "Perfil no encontrado."}</Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-white/10 bg-ink-900 text-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500">
              <Trophy className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-black uppercase tracking-[0.2em]">
                AMCSL
              </span>
              <span className="block text-[11px] text-slate-400">Torneos</span>
            </span>
          </Link>
          <Link
            to="/login"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Iniciar sesión
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <PageHeader
          icon={UserRound}
          title={perfil.nombre}
          subtitle="Perfil público de entrenador"
          actions={
            <Badge tone={perfil.perfil_completo ? "green" : "amber"}>
              {perfil.porcentaje_perfil}% completado
            </Badge>
          }
        />

        <Card className="mb-5 overflow-hidden">
          <div className="relative flex flex-col gap-5 bg-ink-950 p-6 text-white sm:flex-row sm:items-center">
            <div className="absolute inset-0 bg-hero-grid bg-hero-grid opacity-50" />
            <div className="relative z-10 flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-3xl border border-white/20 bg-white/10">
              {perfil.foto ? (
                <img
                  src={perfil.foto}
                  alt={perfil.nombre}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound className="h-12 w-12 text-orange-300" />
              )}
            </div>
            <div className="relative z-10">
              <h1 className="text-3xl font-black tracking-tight">
                {perfil.nombre}
              </h1>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(perfil.deportes || []).map((deporte) => (
                  <Badge key={deporte.id} tone="orange">
                    {deporte.nombre}
                  </Badge>
                ))}
                {(perfil.tipos_entrenamiento || []).map((tipo) => (
                  <Badge key={tipo.id} tone="blue">
                    {tipo.nombre}
                  </Badge>
                ))}
              </div>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
                {perfil.acerca_de ||
                  "Este entrenador todavía no ha agregado una descripción."}
              </p>
            </div>
          </div>
        </Card>

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <SectionCard title="Experiencia y logros" icon={Sparkles}>
              <div className="space-y-4 p-5">
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
                  <CalendarDays className="h-5 w-5 text-orange-500" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                      Experiencia
                    </p>
                    <p className="text-sm font-bold text-slate-800">
                      {perfil.experiencia_anios != null
                        ? `${perfil.experiencia_anios} años`
                        : "Sin definir"}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                    Logros
                  </p>
                  <p className="whitespace-pre-line text-sm text-slate-600">
                    {perfil.logros || "Sin logros registrados."}
                  </p>
                </div>
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                    Filosofía de entrenamiento
                  </p>
                  <p className="whitespace-pre-line text-sm text-slate-600">
                    {perfil.filosofia || "Sin información registrada."}
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Equipos actuales" icon={Shield}>
              <div className="p-5">
                {perfil.equipos_actuales?.length ? (
                  <div className="flex flex-wrap gap-2">
                    {perfil.equipos_actuales.map((nombre) => (
                      <Badge key={nombre} tone="green">
                        {nombre}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    Actualmente no dirige ningún equipo.
                  </p>
                )}
              </div>
            </SectionCard>
          </div>

          <div className="space-y-5">
            <SectionCard title="Especialidades" icon={BadgeCheck}>
              <div className="space-y-3 p-5">
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                    Deportes
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(perfil.deportes || []).map((deporte) => (
                      <Badge key={deporte.id} tone="orange">
                        {deporte.nombre}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                    Tipos de entrenamiento
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(perfil.tipos_entrenamiento || []).map((tipo) => (
                      <Badge key={tipo.id} tone="blue">
                        {tipo.nombre}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                    Categorías de edad
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(perfil.categorias_edad || []).length ? (
                      perfil.categorias_edad.map((rango) => (
                        <Badge key={rango.id} tone="neutral">
                          {rango.nombre}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-sm text-slate-500">Sin definir</span>
                    )}
                  </div>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Contacto" icon={Mail}>
              <div className="space-y-3 p-5 text-sm">
                <p className="flex items-center gap-2 text-slate-600">
                  <Mail className="h-4 w-4 text-slate-400" />
                  {perfil.email}
                </p>
                {perfil.telefono ? (
                  <p className="flex items-center gap-2 text-slate-600">
                    <Phone className="h-4 w-4 text-slate-400" />
                    {perfil.telefono}
                  </p>
                ) : null}
                {perfil.ciudad ? (
                  <p className="flex items-center gap-2 text-slate-600">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    {perfil.ciudad}
                  </p>
                ) : null}
                {perfil.idiomas ? (
                  <p className="text-slate-600">
                    <span className="font-semibold">Idiomas:</span>{" "}
                    {perfil.idiomas}
                  </p>
                ) : null}
                {perfil.disponibilidad_display ? (
                  <p className="text-slate-600">
                    <span className="font-semibold">Disponibilidad:</span>{" "}
                    {perfil.disponibilidad_display}
                  </p>
                ) : null}
              </div>
            </SectionCard>
          </div>
        </div>
      </main>
    </div>
  );
}
