// Formatea fechas/horas siempre en America/Bogota (Bloque 18 de la spec).
const COLOMBIA_TZ = "America/Bogota";
const COLOMBIA_OFFSET = "-05:00";

export function formatCo(isoDate, opts = {}) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  const text = d.toLocaleString("es-CO", {
    timeZone: COLOMBIA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...opts,
  });
  return `${text} (hora Colombia)`;
}

export function dateOnlyCo(isoDate) {
  if (!isoDate) return "";
  return new Date(isoDate).toLocaleDateString("es-CO", { timeZone: COLOMBIA_TZ });
}

// Convierte un valor de <input type="datetime-local"> (hora Colombia) a ISO UTC.
export function colombiaLocalToIso(value) {
  if (!value) return null;
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  return new Date(`${withSeconds}${COLOMBIA_OFFSET}`).toISOString();
}

// Convierte un ISO UTC a un valor para <input type="datetime-local"> en hora Colombia.
export function isoToColombiaLocal(isoDate) {
  if (!isoDate) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: COLOMBIA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(isoDate));
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
