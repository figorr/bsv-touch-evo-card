import { ALARM_DEFS } from "./entities.js";

/** Device status strings (Spanish from ESPHome, plus English/Catalan fallbacks) -> internal key. */
const STATUS_MAP = {
  produciendo: "producing",
  producing: "producing",
  produint: "producing",
  autolimpieza: "self_cleaning",
  "self-cleaning": "self_cleaning",
  self_cleaning: "self_cleaning",
  autoneteja: "self_cleaning",
  proteccion: "protection",
  protection: "protection",
  proteccio: "protection",
  standby: "standby",
  "en reposo": "idle",
  idle: "idle",
  "en repos": "idle",
  apagado: "off",
  off: "off",
  apagat: "off",
  "sin datos": "no_data",
  "no data": "no_data",
  "sense dades": "no_data",
};

const STATUS_TONES = {
  producing: "green",
  self_cleaning: "cyan",
  protection: "violet",
  standby: "amber",
  idle: "blue",
  off: "grey",
  no_data: "grey",
  unknown: "grey",
};

/** Lowercase, trim and strip accents so "Protección" and "proteccion" compare equal. */
export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** Parse a numeric value, rejecting empty strings, booleans, null and NaN. */
export function toNumber(value) {
  if (value === null || value === undefined || typeof value === "boolean") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Translate the "Estado clorador" text sensor into a status key, a
 * translation key and a colour tone for the header pill.
 */
export function statusInfo(stateValue) {
  const raw = String(stateValue ?? "").trim();
  const key = normalizeText(raw);

  if (!raw || key === "unavailable" || key === "no disponible") {
    return { status: "unknown", labelKey: "status_unavailable", tone: "grey", raw };
  }
  if (key === "unknown" || key === "desconocido" || key === "desconegut") {
    return { status: "unknown", labelKey: "status_unknown", tone: "grey", raw };
  }

  const status = STATUS_MAP[key];
  if (!status) {
    return { status: "unknown", labelKey: "status_unknown", tone: "grey", raw };
  }
  return { status, labelKey: `status_${status}`, tone: STATUS_TONES[status] || "grey", raw };
}

/** True only when the entity state is literally "on". */
export function isOn(stateObj) {
  return stateObj?.state === "on";
}

/** True when the entity exists and reports a usable (non unavailable/unknown) state. */
export function isAvailable(stateObj) {
  if (!stateObj) return false;
  const value = stateObj.state;
  if (value === undefined || value === null || value === "") return false;
  const key = normalizeText(value);
  return key !== "unavailable" && key !== "unknown";
}

/** Decimal places implied by a slider/input_number step (0.1 -> 1, 0.25 -> 2, 1 -> 0). */
export function precisionFromStep(step) {
  const n = toNumber(step);
  if (n === null || n <= 0) return 0;
  if (n >= 1) return 0;
  const text = String(Number(n.toFixed(6)));
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : Math.min(3, text.length - dot - 1);
}

/**
 * Combine the "Estado alarmas" text sensor, the general alarm/warning binary
 * sensors and the individual alarm entities into the banners the card shows.
 */
export function alarmSummary({ estadoAlarmas, alarmaGeneral = false, avisoGeneral = false, active = {} } = {}) {
  const level = normalizeText(estadoAlarmas);
  const errors = [];
  const warnings = [];

  for (const def of ALARM_DEFS) {
    if (!active[def.key]) continue;
    if (def.severity === "error") errors.push(def);
    else warnings.push(def);
  }

  const errorActive = errors.length > 0 || level === "error" || Boolean(alarmaGeneral);
  const warningActive = warnings.length > 0 || level === "aviso" || level === "warning" || Boolean(avisoGeneral);

  return { level, errors, warnings, errorActive, warningActive };
}
