import { useEffect, useState } from "react";
import {
  Activity,
  CalendarDays,
  Clock,
  ListOrdered,
  Shield,
  Trophy,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { Alert, Badge, Button, Modal } from "./ui.jsx";
import { api } from "../api/client";
import { formatCo } from "../utils/datetime";

const TIPO_DATO_LABEL = {
  entero: "Entero",
  decimal: "Decimal",
  escala_1_5: "Escala 1-5",
  escala_1_10: "Escala 1-10",
  booleano: "Booleano",
  tiempo: "Tiempo",
};

const TIPO_REGLA_LABEL = {
  PUNTOS: "Puntos",
  DIFERENCIA: "Diferencia",
  ENFRENTAMIENTO_DIRECTO: "Enfrentamiento directo",
  FAIR_PLAY: "Fair Play",
  SORTEO: "Sorteo",
};

const FORMATO_LABEL = {
  ELIMINACION_SIMPLE: "Eliminación simple",
  ELIMINACION_DOBLE: "Eliminación doble",
  LIGA: "Liga todos contra todos",
  GRUPOS_ELIM: "Grupos + eliminatoria",
  SUIZO: "Suizo",
};

const ESTADO_LABEL = {
  BORRADOR: "Borrador",
  INSCRIPCION_ABIERTA: "Inscripción abierta",
  INSCRIPCION_CERRADA: "Inscripción cerrada",
  SORTEO_REALIZADO: "Sorteo realizado",
  EN_JUEGO: "En juego",
  FINALIZADO: "Finalizado",
  ARCHIVADO: "Archivado",
};

function Fact({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-slate-800">{value}</p>
    </div>
  );
}

export default function TorneoDetalleModal({
  open,
  torneoId,
  onClose,
  footer,
}) {
  const [torneo, setTorneo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !torneoId) return undefined;
    let active = true;
    setLoading(true);
    setError("");
    api
      .get(`/torneos/torneos/${torneoId}/detalle/`)
      .then((response) => {
        if (active) setTorneo(response.data);
      })
      .catch((err) => {
        if (active) {
          setTorneo(null);
          setError(
            err.response?.data?.detail ||
              "No se pudo cargar el detalle del torneo."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, torneoId]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={torneo?.nombre || "Detalle del torneo"}
      subtitle={
        torneo
          ? `${torneo.deporte_nombre} · ${
              FORMATO_LABEL[torneo.formato] || torneo.formato
            } · ${torneo.categoria_genero_nombre}`
          : "Información del torneo"
      }
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
          {footer}
        </>
      }
    >
      {loading ? (
        <p className="py-6 text-sm text-slate-500">Cargando detalle…</p>
      ) : error ? (
        <Alert tone="danger">{error}</Alert>
      ) : torneo ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={torneo.estado === "INSCRIPCION_ABIERTA" ? "green" : "neutral"}>
              {ESTADO_LABEL[torneo.estado] || torneo.estado}
            </Badge>
            <Badge tone={torneo.cupos_disponibles ? "orange" : "red"}>
              {torneo.inscripciones_aceptadas}/{torneo.maximo_equipos} equipos
            </Badge>
            {torneo.restringir_genero ? (
              <Badge tone="violet">Género restringido</Badge>
            ) : null}
          </div>

          {torneo.descripcion ? (
            <p className="text-sm leading-relaxed text-slate-600">
              {torneo.descripcion}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Fact
              icon={CalendarDays}
              label="Inicio"
              value={formatCo(torneo.fecha_inicio)}
            />
            <Fact icon={Clock} label="Fin" value={formatCo(torneo.fecha_fin)} />
            <Fact
              icon={Wallet}
              label="Inscripción"
              value={Number(torneo.valor_inscripcion).toLocaleString("es-CO", {
                style: "currency",
                currency: "COP",
                maximumFractionDigits: 0,
              })}
            />
            <Fact
              icon={Users}
              label="Cupos disponibles"
              value={`${torneo.cupos_disponibles} de ${torneo.maximo_equipos}`}
            />
            <Fact
              icon={UserCog}
              label="Mínimo por equipo"
              value={
                torneo.minimo_jugadores_por_equipo
                  ? `${torneo.minimo_jugadores_por_equipo} jugadores`
                  : "Sin mínimo"
              }
            />
            <Fact
              icon={Clock}
              label="Cierre de plantilla"
              value={`${torneo.cierre_plantilla_dias} días antes`}
            />
          </div>

          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <Shield className="h-4 w-4 text-orange-500" /> Equipos aceptados
              <Badge tone="neutral">{torneo.equipos_aceptados?.length || 0}</Badge>
            </p>
            {torneo.equipos_aceptados?.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {torneo.equipos_aceptados.map((equipo) => (
                  <div
                    key={equipo.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
                      {equipo.logo ? (
                        <img
                          src={equipo.logo}
                          alt={equipo.nombre}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Shield className="h-5 w-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">
                        {equipo.nombre}
                      </p>
                      <p className="text-xs text-slate-400">
                        {equipo.deporte_nombre} · {equipo.cantidad_jugadores} jugadores
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
                Aún no hay equipos aceptados en este torneo.
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                <Activity className="h-4 w-4 text-orange-500" /> Estadísticas
              </p>
              {torneo.estadisticas?.length ? (
                <div className="space-y-1.5">
                  {torneo.estadisticas.map((estadistica) => (
                    <div
                      key={estadistica.id}
                      className="rounded-xl border border-slate-100 px-3 py-2"
                    >
                      <p className="text-sm font-semibold text-slate-700">
                        {estadistica.nombre}
                      </p>
                      <p className="text-xs text-slate-400">
                        {TIPO_DATO_LABEL[estadistica.tipo_dato] ||
                          estadistica.tipo_dato}{" "}
                        · {estadistica.ambito}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-500">
                  Sin estadísticas configuradas.
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                <ListOrdered className="h-4 w-4 text-orange-500" /> Reglas de desempate
              </p>
              {torneo.reglas_desempate?.length ? (
                <ol className="space-y-1.5">
                  {[...torneo.reglas_desempate]
                    .sort((a, b) => a.orden - b.orden)
                    .map((regla) => (
                      <li
                        key={regla.id}
                        className="flex items-center gap-2 rounded-xl border border-slate-100 px-3 py-2 text-sm text-slate-700"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-900 text-[10px] font-black text-orange-400">
                          {regla.orden}
                        </span>
                        {TIPO_REGLA_LABEL[regla.tipo] || regla.tipo}
                      </li>
                    ))}
                </ol>
              ) : (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-500">
                  Sin reglas de desempate configuradas.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-400">
            <Trophy className="h-4 w-4 text-orange-500" />
            Organizado por{" "}
            <b className="text-slate-600">{torneo.organizador_nombre || "el organizador"}</b>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
