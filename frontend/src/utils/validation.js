const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const REQUIRED_MESSAGE = "Este campo es obligatorio.";

export function isBlank(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function required(value, message = REQUIRED_MESSAGE) {
  return isBlank(value) ? message : "";
}

export function email(value, message = "Ingresa un correo electrónico válido.") {
  if (isBlank(value)) return "";
  return EMAIL_RE.test(String(value).trim()) ? "" : message;
}

export function minLength(
  value,
  min,
  message = `Debe tener al menos ${min} caracteres.`
) {
  if (isBlank(value)) return "";
  return String(value).length < min ? message : "";
}

export function numberMin(value, min, message = `Debe ser mayor o igual a ${min}.`) {
  if (isBlank(value)) return "";
  const number = Number(value);
  if (Number.isNaN(number)) return "Ingresa un número válido.";
  return number < min ? message : "";
}

export function numberInteger(value, message = "Ingresa un número entero válido.") {
  if (isBlank(value)) return "";
  const number = Number(value);
  if (!Number.isFinite(number) || !Number.isInteger(number)) return message;
  return "";
}

export function datePast(value, message = "Debe ser una fecha pasada.") {
  if (isBlank(value)) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "Ingresa una fecha válida.";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date >= today ? message : "";
}

export function validateImage(
  file,
  {
    allowedTypes = ["image/jpeg", "image/png", "image/webp"],
    maxSizeMB = 5,
    typeMessage = "El archivo debe ser JPG, PNG o WEBP.",
    sizeMessage = `La imagen no puede superar ${maxSizeMB} MB.`,
  } = {}
) {
  if (!file) return "";
  if (file.type && !allowedTypes.includes(file.type)) return typeMessage;
  if (file.size && file.size > maxSizeMB * 1024 * 1024) return sizeMessage;
  return "";
}

export function hasErrors(errors) {
  return Object.values(errors || {}).some(Boolean);
}

function normalizeMessage(value) {
  if (Array.isArray(value)) {
    return value.map(normalizeMessage).filter(Boolean).join(" ");
  }
  if (value && typeof value === "object") {
    return Object.values(value).map(normalizeMessage).filter(Boolean).join(" ");
  }
  if (value === null || value === undefined) return "";
  return String(value);
}

/**
 * Convierte la respuesta de error de DRF en errores por campo y un mensaje
 * general. Si se pasa `allowedFields`, cualquier clave desconocida se mueve
 * al mensaje general para no perder información.
 */
export function parseApiErrors(data, allowedFields = null) {
  const fieldErrors = {};
  const general = [];

  if (data) {
    if (typeof data === "string" || Array.isArray(data)) {
      general.push(normalizeMessage(data));
    } else {
      Object.entries(data).forEach(([key, value]) => {
        const message = normalizeMessage(value);
        if (!message) return;
        if (key === "detail" || key === "non_field_errors" || key === "error") {
          general.push(message);
        } else if (allowedFields && !allowedFields.includes(key)) {
          general.push(message);
        } else {
          fieldErrors[key] = fieldErrors[key]
            ? `${fieldErrors[key]} ${message}`
            : message;
        }
      });
    }
  }

  return {
    fieldErrors,
    general: general.filter(Boolean).join(" "),
  };
}
