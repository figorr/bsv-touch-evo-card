import "./bsv-touch-evo-card-editor.js";
import { resolveLanguage, t } from "./translations.js";
import { ALARM_DEFS, resolveEntities } from "./entities.js";
import {
  alarmSummary,
  clamp,
  isAvailable,
  isOn,
  normalizeText,
  precisionFromStep,
  statusInfo,
  toNumber,
} from "./logic.js";

const VERSION = "0.1.0";

const GAUGE_RADIUS = 54;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

const PENDING_TIMEOUT_MS = 8000;
const ERROR_TIMEOUT_MS = 9000;

/** Water readings shown in the hero grid. `targetKey` adds an "Objetivo …" line. */
const WATER_METRICS = [
  { key: "ph", icon: "mdi:test-tube", labelKey: "ph", digits: 1, fallbackUnit: "", targetKey: "ph_objetivo" },
  { key: "orp", icon: "mdi:water-plus", labelKey: "orp", digits: 0, fallbackUnit: "mV", targetKey: "orp_objetivo" },
  { key: "salinidad", icon: "mdi:shaker-outline", labelKey: "salinity", digits: 1, fallbackUnit: "g/L" },
  { key: "temperatura", icon: "mdi:thermometer", labelKey: "temperature", digits: 1, fallbackUnit: "°C" },
];

/** Editable input_number helpers. min/max/step/unit fall back to these when the helper has no attributes. */
const SLIDERS = [
  { key: "produccion_objetivo", icon: "mdi:percent", labelKey: "production_target", min: 0, max: 100, step: 1, unit: "%" },
  { key: "ph_objetivo", icon: "mdi:test-tube", labelKey: "ph_target", min: 7.0, max: 7.8, step: 0.1, unit: "" },
  { key: "orp_objetivo", icon: "mdi:water-plus", labelKey: "orp_target", min: 500, max: 900, step: 10, unit: "mV" },
  { key: "ciclo_limpieza", icon: "mdi:timer-sync-outline", labelKey: "cleaning_cycle", min: 1, max: 8, step: 1, unit: "h" },
];

/** Optimistic switch tiles. */
const TOGGLES = [
  { key: "standby", icon: "mdi:power-standby", labelKey: "standby", descKey: "standby_desc", tone: "amber" },
  { key: "proteccion", icon: "mdi:shield-check-outline", labelKey: "cell_protection", descKey: "cell_protection_desc", tone: "violet" },
];

/** Electrolytic cell readings. */
const CELL_METRICS = [
  { key: "corriente", labelKey: "cell_current", digits: 1, fallbackUnit: "A" },
  { key: "voltaje", labelKey: "cell_voltage", digits: 1, fallbackUnit: "V" },
  { key: "horas_celula", labelKey: "cell_hours", digits: 0, fallbackUnit: "h" },
  { key: "ciclos_limpieza", labelKey: "cell_cycles", digits: 0, fallbackUnit: "" },
];

const STYLE = `
  :host {
    --bsv-text: var(--primary-text-color, #1f2937);
    --bsv-muted: var(--secondary-text-color, #6b7280);
    --bsv-card: var(--ha-card-background, var(--card-background-color, #ffffff));
    --bsv-fill: color-mix(in srgb, var(--bsv-text) 5%, transparent);
    --bsv-fill-strong: color-mix(in srgb, var(--bsv-text) 9%, transparent);
    --bsv-line: color-mix(in srgb, var(--bsv-text) 10%, transparent);
    --bsv-accent: #0ea5e9;
    --bsv-cyan: #06b6d4;
    --bsv-blue: #3b82f6;
    --bsv-violet: #8b5cf6;
    --bsv-green: #10b981;
    --bsv-amber: #f59e0b;
    --bsv-red: #ef4444;
    --bsv-grey: #94a3b8;
  }
  * { box-sizing: border-box; }
  ha-icon { display: inline-flex; pointer-events: none; }
  button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  button:disabled { cursor: default; }
  .entity-link {
    cursor: pointer;
    transition: background .2s, border-color .2s, box-shadow .2s, transform .08s;
  }
  .entity-link:hover:not(:disabled) { background: var(--bsv-fill-strong); }
  .entity-link:active:not(:disabled) { transform: scale(.98); }
  .entity-link:focus-visible { outline: 2px solid color-mix(in srgb, var(--bsv-accent) 70%, transparent); outline-offset: 2px; }
  .entity-link:disabled { cursor: default; }
  .metric:disabled, .cell-tile:disabled, .life:disabled, .gauge-wrap:disabled, .status:disabled { opacity: 1; }
  .tone-green { --tone: var(--bsv-green); }
  .tone-cyan { --tone: var(--bsv-cyan); }
  .tone-blue { --tone: var(--bsv-blue); }
  .tone-violet { --tone: var(--bsv-violet); }
  .tone-amber { --tone: var(--bsv-amber); }
  .tone-red { --tone: var(--bsv-red); }
  .tone-grey { --tone: var(--bsv-grey); }

  .card {
    position: relative;
    overflow: hidden;
    padding: 18px;
    color: var(--bsv-text);
    background: var(--bsv-card);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--bsv-line));
    border-radius: var(--ha-card-border-radius, 24px);
    box-shadow: var(--ha-card-box-shadow, none);
    container-type: inline-size;
    font-size: 14px;
    line-height: 1.3;
  }
  .card::before {
    content: "";
    position: absolute;
    top: -130px;
    right: -90px;
    width: 280px;
    height: 240px;
    border-radius: 50%;
    background: radial-gradient(closest-side, color-mix(in srgb, var(--bsv-cyan) 22%, transparent), transparent);
    pointer-events: none;
  }
  .card > * { position: relative; }

  /* Header ---------------------------------------------------------------- */
  .head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
  .logo {
    position: relative;
    display: grid;
    place-items: center;
    flex: none;
    width: 42px;
    height: 42px;
    border-radius: 14px;
    color: #fff;
    background: linear-gradient(135deg, #06b6d4, #0ea5e9 55%, #4f46e5);
    box-shadow: 0 6px 16px color-mix(in srgb, var(--bsv-cyan) 35%, transparent);
    --mdc-icon-size: 24px;
  }
  .logo.live::after {
    content: "";
    position: absolute;
    inset: -4px;
    border-radius: 18px;
    border: 2px solid color-mix(in srgb, var(--bsv-cyan) 55%, transparent);
    animation: bsv-pulse 2.4s ease-out infinite;
  }
  .titles { min-width: 0; }
  .title {
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.2px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .subtitle {
    margin-top: 1px;
    font-size: 12px;
    color: var(--bsv-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: none;
    padding: 6px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    color: color-mix(in oklab, var(--tone) 74%, var(--bsv-text));
    background: color-mix(in srgb, var(--tone) 13%, transparent);
    border: 1px solid color-mix(in srgb, var(--tone) 22%, transparent);
  }
  .status.entity-link:hover:not(:disabled) {
    background: color-mix(in srgb, var(--tone) 20%, transparent);
    border-color: color-mix(in srgb, var(--tone) 38%, transparent);
  }
  .status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--tone); flex: none; }
  .status.producing .status-dot,
  .status.self_cleaning .status-dot { animation: bsv-blink 1.6s ease-in-out infinite; }

  /* Banners --------------------------------------------------------------- */
  .alert {
    display: flex;
    flex-direction: column;
    gap: 7px;
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 16px;
    background: color-mix(in srgb, var(--tone) 11%, transparent);
    border: 1px solid color-mix(in srgb, var(--tone) 26%, transparent);
  }
  .alert-head {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    font-weight: 600;
    color: color-mix(in oklab, var(--tone) 74%, var(--bsv-text));
  }
  .alert-head ha-icon { --mdc-icon-size: 18px; }
  .alert-head .grow { flex: 1; min-width: 0; }
  .alert-text { font-size: 12px; color: var(--bsv-muted); line-height: 1.4; }
  .alert .chip { background: color-mix(in srgb, var(--bsv-card) 55%, transparent); }
  .icon-btn {
    display: grid;
    place-items: center;
    flex: none;
    width: 26px;
    height: 26px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    color: inherit;
    background: transparent;
    --mdc-icon-size: 17px;
  }
  .icon-btn:hover { background: color-mix(in srgb, var(--tone) 14%, transparent); }

  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 9px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.2;
    border: 0;
    background: color-mix(in srgb, var(--tone) 12%, transparent);
    color: color-mix(in oklab, var(--tone) 74%, var(--bsv-text));
  }
  button.chip:hover:not(:disabled) { background: color-mix(in srgb, var(--tone) 21%, transparent); }
  .alert button.chip:hover:not(:disabled) {
    background: color-mix(in srgb, var(--bsv-card) 40%, color-mix(in srgb, var(--tone) 22%, transparent));
  }
  button.chip:active:not(:disabled) { transform: scale(.97); }
  button.chip:focus-visible { outline: 2px solid color-mix(in srgb, var(--bsv-accent) 70%, transparent); outline-offset: 2px; }
  .chip ha-icon { --mdc-icon-size: 14px; }
  .spin ha-icon { animation: bsv-spin 2.2s linear infinite; }

  /* Hero ------------------------------------------------------------------ */
  .hero {
    display: grid;
    grid-template-columns: 138px minmax(0, 1fr);
    align-items: center;
    gap: 14px;
    margin-top: 16px;
  }
  .gauge-wrap {
    position: relative;
    display: block;
    width: 136px;
    height: 136px;
    margin: 0 auto;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
  }
  .gauge-wrap.entity-link:hover:not(:disabled) { background: color-mix(in srgb, var(--bsv-text) 4%, transparent); }
  .gauge { display: block; width: 100%; height: 100%; transform: rotate(-90deg); }
  .gauge-track { fill: none; stroke: var(--bsv-fill-strong); stroke-width: 10; }
  .gauge-arc {
    fill: none;
    stroke: url(#bsvGauge);
    stroke-width: 10;
    stroke-linecap: round;
    transition: stroke-dashoffset .7s cubic-bezier(.22, .61, .36, 1);
    filter: drop-shadow(0 2px 6px rgba(14, 165, 233, .4));
  }
  .gauge-center {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    pointer-events: none;
  }
  .gauge-value { font-size: 35px; font-weight: 700; line-height: 1; letter-spacing: -1px; }
  .gauge-value .pct { margin-left: 2px; font-size: 16px; font-weight: 600; letter-spacing: 0; color: var(--bsv-muted); }
  .gauge-value.na { color: var(--bsv-muted); }
  .gauge-label {
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: .07em;
    text-transform: uppercase;
    color: var(--bsv-muted);
  }
  .gauge-pin { position: absolute; inset: 0; pointer-events: none; }
  .gauge-pin span {
    position: absolute;
    top: 3px;
    left: 50%;
    width: 9px;
    height: 9px;
    margin-left: -4.5px;
    border-radius: 50%;
    background: var(--bsv-card);
    border: 2.5px solid #6366f1;
    box-shadow: 0 1px 3px rgba(0, 0, 0, .3);
  }

  .metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .metric {
    display: block;
    width: 100%;
    min-width: 0;
    padding: 9px 9px 10px;
    border: 0;
    border-radius: 15px;
    text-align: left;
    background: var(--bsv-fill);
  }
  .metric-top {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--bsv-muted);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: .04em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .metric-top ha-icon { flex: none; --mdc-icon-size: 13px; }
  .metric-top span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .metric-value { display: block; margin-top: 3px; font-size: 21px; font-weight: 700; line-height: 1.15; letter-spacing: -0.3px; white-space: nowrap; }
  .metric-value .unit { margin-left: 3px; font-size: 11.5px; font-weight: 600; letter-spacing: 0; color: var(--bsv-muted); }
  .metric-value.na { color: var(--bsv-muted); font-weight: 600; }
  .metric-sub { display: block; margin-top: 1px; font-size: 10.5px; color: var(--bsv-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* Sections -------------------------------------------------------------- */
  .section { margin-top: 16px; }
  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 30px;
    margin-bottom: 9px;
  }
  .section-title {
    margin: 0;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .09em;
    text-transform: uppercase;
    color: var(--bsv-muted);
  }

  /* Mode selector --------------------------------------------------------- */
  .segmented { display: inline-flex; gap: 2px; padding: 3px; border-radius: 999px; background: var(--bsv-fill-strong); }
  .seg {
    padding: 6px 14px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--bsv-muted);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.1;
    transition: background .2s, color .2s, box-shadow .2s;
  }
  .seg:hover:not(:disabled):not(.active) { color: var(--bsv-text); }
  .seg.active {
    color: #fff;
    background: linear-gradient(135deg, #0ea5e9, #3b82f6);
    box-shadow: 0 2px 8px color-mix(in srgb, var(--bsv-blue) 35%, transparent);
  }
  .seg:disabled { opacity: .5; }

  /* Sliders --------------------------------------------------------------- */
  .panel { padding: 4px 14px; border-radius: 18px; background: var(--bsv-fill); }
  .slider-row { padding: 11px 0 9px; }
  .slider-row + .slider-row { border-top: 1px solid var(--bsv-line); }
  .slider-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px; }
  .slider-name { display: inline-flex; align-items: center; gap: 7px; min-width: 0; font-size: 13px; font-weight: 500; }
  .slider-name ha-icon { --mdc-icon-size: 17px; color: var(--bsv-accent); }
  .slider-val {
    flex: none;
    padding: 3px 8px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--bsv-accent) 12%, transparent);
    color: color-mix(in oklab, var(--bsv-accent) 72%, var(--bsv-text));
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
  }
  .slider-val.na { background: var(--bsv-fill); color: var(--bsv-muted); }
  .slider-row.disabled .slider-name,
  .slider-row.disabled .slider-val { opacity: .5; }
  .slider-row.busy .slider-val { opacity: .6; }

  input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    display: block;
    width: 100%;
    height: 22px;
    margin: 0;
    padding: 0;
    background: transparent;
    cursor: pointer;
    --pct: 0%;
  }
  input[type="range"]:focus { outline: none; }
  input[type="range"]::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 999px;
    background: linear-gradient(to right, #06b6d4 0%, #0ea5e9 var(--pct), var(--bsv-fill-strong) var(--pct), var(--bsv-fill-strong) 100%);
  }
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 18px;
    height: 18px;
    margin-top: -6px;
    border-radius: 50%;
    border: 2px solid #0ea5e9;
    background: #fff;
    box-shadow: 0 1px 5px rgba(0, 0, 0, .28);
    transition: transform .15s ease;
  }
  input[type="range"]:hover::-webkit-slider-thumb { transform: scale(1.08); }
  input[type="range"]:active::-webkit-slider-thumb { transform: scale(1.2); }
  input[type="range"]:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 4px color-mix(in srgb, var(--bsv-accent) 25%, transparent); }
  input[type="range"]::-moz-range-track { height: 6px; border-radius: 999px; background: var(--bsv-fill-strong); }
  input[type="range"]::-moz-range-progress { height: 6px; border-radius: 999px; background: linear-gradient(90deg, #06b6d4, #0ea5e9); }
  input[type="range"]::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border: 2px solid #0ea5e9;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 5px rgba(0, 0, 0, .28);
  }
  input[type="range"]:disabled { opacity: .4; cursor: default; }

  /* Toggle tiles ---------------------------------------------------------- */
  .toggles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 10px; }
  .toggle {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
    min-height: 104px;
    padding: 12px;
    text-align: left;
    border: 1px solid transparent;
    border-radius: 16px;
    background: var(--bsv-fill);
    transition: background .2s, border-color .2s;
  }
  .toggle:hover:not(:disabled) { background: var(--bsv-fill-strong); }
  .toggle.on {
    background: color-mix(in srgb, var(--tone) 12%, transparent);
    border-color: color-mix(in srgb, var(--tone) 30%, transparent);
  }
  .toggle:disabled { opacity: .5; }
  .toggle-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 7px; }
  .toggle-icon {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: var(--bsv-fill-strong);
    color: var(--bsv-muted);
    transition: background .2s, color .2s;
    --mdc-icon-size: 19px;
  }
  .toggle.on .toggle-icon {
    background: color-mix(in srgb, var(--tone) 18%, transparent);
    color: color-mix(in oklab, var(--tone) 76%, var(--bsv-text));
  }
  .mini-switch {
    position: relative;
    flex: none;
    width: 34px;
    height: 20px;
    border-radius: 999px;
    background: var(--bsv-fill-strong);
    transition: background .2s;
  }
  .mini-knob {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--bsv-card);
    box-shadow: 0 1px 3px rgba(0, 0, 0, .3);
    transition: transform .22s cubic-bezier(.3, 1.4, .5, 1), background .2s;
  }
  .toggle.on .mini-switch { background: var(--tone); }
  .toggle.on .mini-knob { transform: translateX(14px); background: #fff; }
  .toggle-name { font-size: 13px; font-weight: 600; line-height: 1.25; }
  .toggle-desc { font-size: 11px; line-height: 1.35; color: var(--bsv-muted); }

  .note {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-top: 10px;
    padding: 9px 11px;
    border-radius: 13px;
    background: color-mix(in srgb, var(--bsv-amber) 11%, transparent);
    color: color-mix(in oklab, var(--bsv-amber) 70%, var(--bsv-text));
    font-size: 12px;
    line-height: 1.4;
  }
  .note ha-icon { flex: none; margin-top: 1px; --mdc-icon-size: 16px; }

  /* Cell ------------------------------------------------------------------ */
  .cell-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  .cell-tile {
    display: block;
    width: 100%;
    min-width: 0;
    padding: 10px 11px;
    border: 0;
    border-radius: 15px;
    text-align: left;
    background: var(--bsv-fill);
  }
  .cell-label {
    display: block;
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: .03em;
    color: var(--bsv-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cell-value { display: block; margin-top: 3px; font-size: 19px; font-weight: 700; line-height: 1.15; letter-spacing: -0.3px; white-space: nowrap; }
  .cell-value .unit { margin-left: 2px; font-size: 11.5px; font-weight: 600; letter-spacing: 0; color: var(--bsv-muted); }
  .cell-value.na { color: var(--bsv-muted); font-weight: 600; }

  .life {
    display: block;
    width: 100%;
    margin-top: 10px;
    padding: 11px 12px 12px;
    border: 0;
    border-radius: 15px;
    text-align: left;
    background: var(--bsv-fill);
  }
  .life-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 7px; }
  .life-label { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 500; }
  .life-label ha-icon { --mdc-icon-size: 17px; color: var(--bsv-muted); }
  .life-value { font-size: 12.5px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .life-value.na { color: var(--bsv-muted); font-weight: 600; }
  .life-track { display: block; height: 7px; border-radius: 999px; background: var(--bsv-fill-strong); overflow: hidden; }
  .life-fill {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--tone);
    box-shadow: 0 0 8px color-mix(in srgb, var(--tone) 50%, transparent);
    transition: width .7s cubic-bezier(.22, .61, .36, 1);
  }
  .cell-chips { margin-top: 10px; }

  /* Empty state ----------------------------------------------------------- */
  .empty { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 26px 10px; text-align: center; }
  .empty .logo { width: 48px; height: 48px; border-radius: 16px; }
  .empty-text { max-width: 330px; font-size: 13px; line-height: 1.5; color: var(--bsv-muted); }

  /* Container queries (card inner width) ---------------------------------- */
  @container (min-width: 560px) {
    .hero { grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .metrics { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  }
  @container (max-width: 370px) {
    .cell-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @container (max-width: 380px) {
    .hero { grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .metric-top { font-size: 10px; }
  }
  @container (max-width: 310px) {
    .toggles { grid-template-columns: minmax(0, 1fr); }
  }

  @keyframes bsv-pulse {
    0% { transform: scale(.96); opacity: .8; }
    70%, 100% { transform: scale(1.18); opacity: 0; }
  }
  @keyframes bsv-blink {
    50% { opacity: .35; }
  }
  @keyframes bsv-spin {
    to { transform: rotate(360deg); }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
`;

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Patch `next` into `current` keeping existing DOM nodes (and focus/drag state) when possible. */
function patchChildren(current, next) {
  const nextNodes = Array.from(next.childNodes);
  nextNodes.forEach((node, i) => {
    const old = current.childNodes[i];
    if (!old) {
      current.appendChild(node);
    } else if (old.nodeType !== node.nodeType || old.nodeName !== node.nodeName) {
      current.replaceChild(node, old);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      for (const { name } of Array.from(old.attributes)) {
        if (!node.hasAttribute(name)) old.removeAttribute(name);
      }
      for (const { name, value } of Array.from(node.attributes)) {
        if (old.getAttribute(name) !== value) old.setAttribute(name, value);
      }
      patchChildren(old, node);
    } else if (old.nodeValue !== node.nodeValue) {
      old.nodeValue = node.nodeValue;
    }
  });
  while (current.childNodes.length > nextNodes.length) {
    current.removeChild(current.lastChild);
  }
}

function formatNumber(value, tag, digits) {
  const min = Math.max(0, digits);
  const max = Math.max(min, digits);
  try {
    return new Intl.NumberFormat(tag, { minimumFractionDigits: min, maximumFractionDigits: max }).format(value);
  } catch {
    const factor = 10 ** max;
    return String(Math.round(value * factor) / factor);
  }
}

class BsvTouchEvoCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._renderedSignature = null;
    this._renderedSliders = {};
    this._dragging = null;
    this._busy = null;
    this._error = null;
    this._errorTimer = null;
    this._pending = {};
    this.shadowRoot.addEventListener("click", (e) => this._handleClick(e));
    this.shadowRoot.addEventListener("input", (e) => this._handleInput(e));
    this.shadowRoot.addEventListener("change", (e) => this._handleChange(e));
    this.shadowRoot.addEventListener("pointercancel", () => {
      if (!this._dragging) return;
      this._dragging = null;
      this._renderIfChanged();
    });
  }

  connectedCallback() {
    this._renderIfChanged();
  }

  disconnectedCallback() {
    if (this._errorTimer) {
      clearTimeout(this._errorTimer);
      this._errorTimer = null;
    }
    this._clearAllPending();
    this._dragging = null;
    this._busy = null;
  }

  static async getConfigElement() {
    await customElements.whenDefined("bsv-touch-evo-card-editor");
    return document.createElement("bsv-touch-evo-card-editor");
  }

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Invalid configuration");
    }
    this._config = JSON.parse(JSON.stringify(config));
    this._renderedSignature = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._reconcilePending();
    if (this._dragging) return;
    this._renderIfChanged();
  }

  getCardSize() {
    const controls = this._config.show_controls !== false;
    const cell = this._config.show_cell !== false;
    if (!controls && !cell) return 5;
    if (!controls) return 8;
    if (!cell) return 10;
    return 14;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  // ---------------------------------------------------------------------------
  // Data helpers
  // ---------------------------------------------------------------------------

  _lang() {
    return resolveLanguage(this._hass, this._config.language);
  }

  _l(key, vars) {
    return t(this._lang(), key, vars);
  }

  _localeTag() {
    const override = this._config.language;
    const hassLocale = this._hass?.locale?.language;
    if ((!override || override === "auto") && typeof hassLocale === "string" && hassLocale) {
      return hassLocale;
    }
    return { es: "es-ES", en: "en-GB", ca: "ca-ES" }[this._lang()] || "en-GB";
  }

  _entities() {
    return resolveEntities(this._config);
  }

  _state(entityId) {
    return entityId ? this._hass?.states?.[entityId] || null : null;
  }

  _num(stateObj) {
    return isAvailable(stateObj) ? toNumber(stateObj.state) : null;
  }

  _fmt(value, digits) {
    return formatNumber(value, this._localeTag(), digits);
  }

  // ---------------------------------------------------------------------------
  // Optimistic pending values and error banner
  // ---------------------------------------------------------------------------

  _reconcilePending() {
    for (const key of Object.keys(this._pending)) {
      const pending = this._pending[key];
      const st = this._state(pending.entityId);
      if (!st) continue;
      let matches;
      if (typeof pending.value === "boolean") {
        matches = (st.state === "on") === pending.value;
      } else if (typeof pending.value === "number") {
        const current = toNumber(st.state);
        matches = current !== null && Math.abs(current - pending.value) < 1e-6;
      } else {
        matches = st.state === pending.value;
      }
      if (matches) {
        clearTimeout(pending.timer);
        delete this._pending[key];
      }
    }
  }

  _setPending(key, entityId, value) {
    if (this._pending[key]) clearTimeout(this._pending[key].timer);
    const timer = setTimeout(() => {
      if (!this._pending[key]) return;
      delete this._pending[key];
      this._renderIfChanged();
    }, PENDING_TIMEOUT_MS);
    this._pending[key] = { entityId, value, timer };
  }

  _clearPending(key) {
    if (!this._pending[key]) return;
    clearTimeout(this._pending[key].timer);
    delete this._pending[key];
  }

  _clearAllPending() {
    for (const key of Object.keys(this._pending)) {
      clearTimeout(this._pending[key].timer);
      delete this._pending[key];
    }
  }

  _showError(err) {
    this._error = err?.message || String(err || "Error");
    if (this._errorTimer) clearTimeout(this._errorTimer);
    this._errorTimer = setTimeout(() => {
      this._errorTimer = null;
      this._error = null;
      this._renderIfChanged();
    }, ERROR_TIMEOUT_MS);
  }

  _clearError() {
    if (this._errorTimer) {
      clearTimeout(this._errorTimer);
      this._errorTimer = null;
    }
    this._error = null;
  }

  async _run(key, fn) {
    this._busy = key;
    this._clearError();
    this._render();
    try {
      await fn();
    } catch (err) {
      console.error("BSV Touch Evo Card: action failed", key, err);
      this._clearPending(key);
      this._showError(err);
    } finally {
      this._busy = null;
      this._render();
    }
  }

  // ---------------------------------------------------------------------------
  // Render scheduling
  // ---------------------------------------------------------------------------

  _entitySignature(ids) {
    const out = [];
    for (const key of Object.keys(ids)) {
      const st = this._state(ids[key]);
      if (!st) {
        out.push([key, 0]);
        continue;
      }
      const attrs = st.attributes || {};
      out.push([key, st.state, attrs.min, attrs.max, attrs.step, attrs.options, attrs.unit_of_measurement]);
    }
    return out;
  }

  _signature() {
    const hass = this._hass;
    if (!hass) return "";
    const ids = this._entities();
    const pending = Object.keys(this._pending).sort().map((key) => [key, this._pending[key].value]);
    return JSON.stringify([
      hass.language,
      hass.locale?.language,
      this._config,
      this._busy,
      this._error,
      pending,
      this._entitySignature(ids),
    ]);
  }

  _renderIfChanged() {
    if (!this._hass || this._dragging) return;
    if (this._signature() !== this._renderedSignature) this._render();
  }

  _render() {
    const hass = this._hass;
    this._renderedSignature = hass ? this._signature() : null;
    this._renderedSliders = {};
    const body = hass ? this._cardHTML() : "";
    const template = document.createElement("template");
    template.innerHTML = `<style>${STYLE}</style>${body}`;
    patchChildren(this.shadowRoot, template.content);
    this._syncRangeInputs();
  }

  /** Attribute-patched range inputs keep their dirty value; sync the property from our rendered state. */
  _syncRangeInputs() {
    for (const input of this.shadowRoot.querySelectorAll('input[type="range"][data-key]')) {
      const key = input.dataset.key;
      const meta = this._renderedSliders[key];
      if (!meta || this._dragging === key) continue;
      input.value = meta.value.toFixed(meta.digits);
      input.style.setProperty("--pct", `${meta.pct.toFixed(2)}%`);
    }
  }

  // ---------------------------------------------------------------------------
  // HTML builders
  // ---------------------------------------------------------------------------

  _cardHTML() {
    const hass = this._hass;
    const ids = this._entities();
    const anyEntity = Object.values(ids).some((id) => Boolean(hass.states?.[id]));
    if (!anyEntity) {
      return `<div class="card">
        <div class="empty">
          <div class="logo"><ha-icon icon="mdi:waves"></ha-icon></div>
          <div class="empty-text">${esc(this._l("no_entities"))}</div>
        </div>
      </div>`;
    }

    const showControls = this._config.show_controls !== false;
    const showAlerts = this._config.show_alerts !== false;
    const showCell = this._config.show_cell !== false;
    const summary = this._alarmSummary(ids);

    return `<div class="card">
      ${this._headerHTML(ids)}
      ${this._errorHTML()}
      ${showAlerts ? this._alertsHTML(summary, ids) : ""}
      ${this._heroHTML(ids)}
      ${showControls ? this._controlsHTML(ids) : ""}
      ${showCell ? this._cellHTML(ids) : ""}
    </div>`;
  }

  _alarmSummary(ids) {
    const active = {};
    for (const def of ALARM_DEFS) active[def.key] = isOn(this._state(ids[def.key]));
    return alarmSummary({
      estadoAlarmas: this._state(ids.estado_alarmas)?.state,
      alarmaGeneral: isOn(this._state(ids.alarma_general)),
      avisoGeneral: isOn(this._state(ids.aviso_general)),
      active,
    });
  }

  _headerHTML(ids) {
    const status = statusInfo(this._state(ids.estado)?.state);
    const live = isOn(this._state(ids.clorador_activo)) || status.status === "producing";
    const title = typeof this._config.title === "string" && this._config.title.trim()
      ? this._config.title
      : "BSV Touch Evo";
    let subtitle = "";
    if (this._config.show_subtitle !== false) {
      subtitle = typeof this._config.subtitle === "string" && this._config.subtitle.trim()
        ? this._config.subtitle
        : this._l("subtitle");
    }
    return `<header class="head">
      <div class="brand">
        <div class="logo ${live ? "live" : ""}"><ha-icon icon="mdi:waves"></ha-icon></div>
        <div class="titles">
          <div class="title">${esc(title)}</div>
          ${subtitle ? `<div class="subtitle">${esc(subtitle)}</div>` : ""}
        </div>
      </div>
      <button type="button" class="status tone-${status.tone} ${status.status} entity-link" ${this._moreInfoAttrs(ids.estado)}>
        <span class="status-dot"></span><span>${esc(this._l(status.labelKey))}</span>
      </button>
    </header>`;
  }

  _errorHTML() {
    if (!this._error) return "";
    return `<div class="alert tone-red" role="alert">
      <div class="alert-head">
        <ha-icon icon="mdi:alert-circle-outline"></ha-icon>
        <span class="grow">${esc(this._l("action_failed", { error: this._error }))}</span>
        <button type="button" class="icon-btn" data-action="dismiss-error" aria-label="${esc(this._l("dismiss"))}">
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </div>
    </div>`;
  }

  _alertsHTML(summary, ids) {
    const blocks = [];
    if (summary.errorActive) {
      blocks.push(this._alertBlock("red", "mdi:alert-circle-outline", this._l("alert_error_title"), summary.errors, this._l("alert_error_generic"), ids));
    }
    if (summary.warningActive) {
      blocks.push(this._alertBlock("amber", "mdi:alert-outline", this._l("alert_warning_title"), summary.warnings, this._l("alert_warning_generic"), ids));
    }
    return blocks.join("");
  }

  _alertBlock(tone, icon, title, defs, generic, ids) {
    const content = defs.length
      ? `<div class="chips">${defs.map((def) => `<button type="button" class="chip tone-${tone}" ${this._moreInfoAttrs(ids[def.key])}><ha-icon icon="${def.icon}"></ha-icon>${esc(this._l(def.labelKey))}</button>`).join("")}</div>`
      : `<div class="alert-text">${esc(generic)}</div>`;
    return `<div class="alert tone-${tone}" role="alert">
      <div class="alert-head"><ha-icon icon="${icon}"></ha-icon><span>${esc(title)}</span></div>
      ${content}
    </div>`;
  }

  _heroHTML(ids) {
    const prod = this._num(this._state(ids.produccion_actual));
    const pct = prod === null ? 0 : clamp(prod, 0, 100);
    const offset = GAUGE_CIRCUMFERENCE * (1 - pct / 100);
    const target = this._num(this._state(ids.produccion_objetivo));
    const targetPct = target === null ? null : clamp(target, 0, 100);
    const pin = targetPct === null
      ? ""
      : `<span class="gauge-pin" style="transform: rotate(${(targetPct * 3.6).toFixed(2)}deg)"><span></span></span>`;
    const valueText = prod === null ? "—" : `${this._fmt(pct, 0)} %`;
    const gauge = `<button type="button" class="gauge-wrap entity-link" ${this._moreInfoAttrs(ids.produccion_actual)} aria-label="${esc(`${this._l("production_short")}: ${valueText}`)}">
      <svg class="gauge" viewBox="0 0 132 132" aria-hidden="true">
        <defs>
          <linearGradient id="bsvGauge" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#22d3ee"></stop>
            <stop offset="55%" stop-color="#0ea5e9"></stop>
            <stop offset="100%" stop-color="#6366f1"></stop>
          </linearGradient>
        </defs>
        <circle class="gauge-track" cx="66" cy="66" r="${GAUGE_RADIUS}"></circle>
        <circle class="gauge-arc" cx="66" cy="66" r="${GAUGE_RADIUS}" stroke-dasharray="${GAUGE_CIRCUMFERENCE.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
      </svg>
      ${pin}
      <span class="gauge-center">
        ${prod === null ? `<span class="gauge-value na">—</span>` : `<span class="gauge-value">${esc(this._fmt(pct, 0))}<span class="pct">%</span></span>`}
        <span class="gauge-label">${esc(this._l("production_short"))}</span>
      </span>
    </button>`;
    const metrics = WATER_METRICS.map((def) => this._metricHTML(def, ids)).join("");
    return `<section class="hero" aria-label="${esc(this._l("production_short"))}">
      ${gauge}
      <div class="metrics">${metrics}</div>
    </section>`;
  }

  _metricHTML(def, ids) {
    const st = this._state(ids[def.key]);
    const value = this._num(st);
    const label = this._l(def.labelKey);
    let unit = st?.attributes?.unit_of_measurement ?? def.fallbackUnit ?? "";
    if (unit && normalizeText(unit) === normalizeText(label)) unit = "";

    const valueHtml = value === null
      ? `<span class="metric-value na">—</span>`
      : `<span class="metric-value">${esc(this._fmt(value, def.digits))}${unit ? `<span class="unit">${esc(unit)}</span>` : ""}</span>`;

    let sub = "";
    if (def.targetKey) {
      const targetSt = this._state(ids[def.targetKey]);
      const target = this._num(targetSt);
      if (target !== null) {
        const step = targetSt?.attributes?.step;
        const digits = step !== undefined ? precisionFromStep(step) : def.digits;
        const targetUnit = targetSt?.attributes?.unit_of_measurement ?? (def.key === "orp" ? "mV" : "");
        const suffix = targetUnit ? ` ${targetUnit}` : "";
        sub = `<span class="metric-sub">${esc(this._l("target_value", { value: `${this._fmt(target, digits)}${suffix}` }))}</span>`;
      }
    }

    return `<button type="button" class="metric entity-link" ${this._moreInfoAttrs(ids[def.key])}>
      <span class="metric-top"><ha-icon icon="${def.icon}"></ha-icon><span>${esc(label)}</span></span>
      ${valueHtml}
      ${sub}
    </button>`;
  }

  _controlsHTML(ids) {
    const sliders = SLIDERS.map((def) => this._sliderHTML(def, ids)).join("");
    const toggles = TOGGLES.map((def) => this._toggleHTML(def, ids)).join("");
    const pumpSt = this._state(ids.bomba);
    const note = pumpSt?.state === "off"
      ? `<div class="note"><ha-icon icon="mdi:water-pump-off"></ha-icon><span>${esc(this._l("pump_off_note"))}</span></div>`
      : "";
    return `<section class="section">
      <div class="section-head">
        <h3 class="section-title">${esc(this._l("section_control"))}</h3>
        ${this._modeHTML(ids)}
      </div>
      <div class="panel">${sliders}</div>
      <div class="toggles">${toggles}</div>
      ${note}
    </section>`;
  }

  _modeHTML(ids) {
    const st = this._state(ids.modo);
    const available = isAvailable(st);
    const pending = this._pending.modo;
    const options = Array.isArray(st?.attributes?.options) && st.attributes.options.length
      ? st.attributes.options
      : ["Manual", "Auto"];
    const current = pending ? pending.value : (available ? st.state : null);
    const busy = this._busy === "modo";

    const buttons = options.map((option) => {
      const active = current !== null && String(current) === String(option);
      const key = normalizeText(option);
      const labelKey = key === "auto" ? "mode_auto" : key === "manual" ? "mode_manual" : "";
      const label = labelKey ? this._l(labelKey) : String(option);
      return `<button type="button" class="seg ${active ? "active" : ""}" data-action="mode" data-option="${esc(option)}" aria-pressed="${active}" ${(!available || busy) ? "disabled" : ""}>${esc(label)}</button>`;
    }).join("");

    return `<div class="segmented" role="group" aria-label="${esc(this._l("mode"))}">${buttons}</div>`;
  }

  _sliderMeta(def, st, key) {
    const attrs = st?.attributes || {};
    const min = toNumber(attrs.min) ?? def.min;
    const maxAttr = toNumber(attrs.max) ?? def.max;
    const max = maxAttr > min ? maxAttr : min + (def.max - def.min);
    const stepAttr = toNumber(attrs.step);
    const step = stepAttr !== null && stepAttr > 0 ? stepAttr : def.step;
    const stateValue = isAvailable(st) ? toNumber(st.state) : null;
    const pending = this._pending[key];
    const pendingNumber = pending && typeof pending.value === "number" ? pending.value : null;
    const available = stateValue !== null || pendingNumber !== null;
    const rawValue = pendingNumber !== null ? pendingNumber : (stateValue ?? min);
    const value = clamp(rawValue, min, max);
    const pct = max > min ? clamp(((value - min) / (max - min)) * 100, 0, 100) : 0;
    const digits = precisionFromStep(step);
    return { min, max, step, value, pct, digits, available };
  }

  _sliderText(def, meta, value) {
    return `${formatNumber(value, this._localeTag(), meta.digits)}${def.unit ? ` ${def.unit}` : ""}`;
  }

  _sliderHTML(def, ids) {
    const st = this._state(ids[def.key]);
    const meta = this._sliderMeta(def, st, def.key);
    this._renderedSliders[def.key] = meta;
    const busy = this._busy === def.key;
    const disabled = !meta.available || busy;
    const label = this._l(def.labelKey);
    const valueText = meta.available ? this._sliderText(def, meta, meta.value) : "—";
    return `<div class="slider-row ${disabled ? "disabled" : ""} ${busy ? "busy" : ""}">
      <div class="slider-top">
        <span class="slider-name"><ha-icon icon="${def.icon}"></ha-icon>${esc(label)}</span>
        <output class="slider-val ${meta.available ? "" : "na"}">${esc(valueText)}</output>
      </div>
      <input type="range" data-key="${def.key}" min="${esc(String(meta.min))}" max="${esc(String(meta.max))}" step="${esc(String(meta.step))}" value="${meta.value.toFixed(meta.digits)}" style="--pct:${meta.pct.toFixed(2)}%" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}>
    </div>`;
  }

  /** Effective switch state, including an optimistic pending change. */
  _toggleOn(def, ids) {
    const pending = this._pending[def.key];
    if (pending && typeof pending.value === "boolean") return pending.value;
    return isOn(this._state(ids[def.key]));
  }

  _toggleHTML(def, ids) {
    const st = this._state(ids[def.key]);
    const available = isAvailable(st);
    const pending = this._pending[def.key];
    const hasPending = pending && typeof pending.value === "boolean";
    const on = this._toggleOn(def, ids);
    // Standby and cell protection both stop production; the inactive one is
    // blocked while the other is active. If both are on (e.g. set from an
    // automation), both remain clickable so either can be turned off.
    const other = TOGGLES.find((item) => item.key !== def.key);
    const blockedByOther = Boolean(other && this._toggleOn(other, ids) && !on);
    const busy = this._busy === def.key;
    const disabled = (!available && !hasPending) || busy || blockedByOther;
    return `<button type="button" class="toggle tone-${def.tone} ${on ? "on" : ""} ${busy ? "busy" : ""}" role="switch" aria-checked="${on}" data-action="toggle" data-key="${def.key}" ${disabled ? "disabled" : ""}>
      <span class="toggle-top">
        <span class="toggle-icon"><ha-icon icon="${def.icon}"></ha-icon></span>
        <span class="mini-switch" aria-hidden="true"><span class="mini-knob"></span></span>
      </span>
      <span class="toggle-name">${esc(this._l(def.labelKey))}</span>
      <span class="toggle-desc">${esc(this._l(def.descKey))}</span>
    </button>`;
  }

  _cellHTML(ids) {
    const tiles = CELL_METRICS.map((def) => {
      const st = this._state(ids[def.key]);
      const value = this._num(st);
      const label = this._l(def.labelKey);
      let unit = st?.attributes?.unit_of_measurement ?? def.fallbackUnit ?? "";
      if (unit && normalizeText(unit) === normalizeText(label)) unit = "";
      const valueHtml = value === null
        ? `<span class="cell-value na">—</span>`
        : `<span class="cell-value">${esc(this._fmt(value, def.digits))}${unit ? `<span class="unit">${esc(unit)}</span>` : ""}</span>`;
      return `<button type="button" class="cell-tile entity-link" ${this._moreInfoAttrs(ids[def.key])}>
        <span class="cell-label">${esc(label)}</span>
        ${valueHtml}
      </button>`;
    }).join("");

    const life = this._num(this._state(ids.vida_util));
    const lifePct = life === null ? 0 : clamp(life, 0, 100);
    const lifeTone = life === null ? "grey" : life >= 50 ? "green" : life >= 20 ? "amber" : "red";
    const lifeValue = life === null ? "—" : `${this._fmt(life, 0)} %`;
    const lifeHtml = `<button type="button" class="life entity-link" ${this._moreInfoAttrs(ids.vida_util)}>
      <span class="life-head">
        <span class="life-label"><ha-icon icon="mdi:battery-clock-outline"></ha-icon>${esc(this._l("cell_life"))}</span>
        <span class="life-value ${life === null ? "na" : ""}">${esc(lifeValue)}</span>
      </span>
      <span class="life-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${life === null ? 0 : Math.round(lifePct)}" aria-label="${esc(this._l("cell_life"))}">
        <span class="life-fill tone-${lifeTone}" style="width:${lifePct.toFixed(2)}%"></span>
      </span>
    </button>`;

    const chips = [];
    if (isOn(this._state(ids.limpieza_activa))) {
      chips.push(`<button type="button" class="chip tone-cyan spin" ${this._moreInfoAttrs(ids.limpieza_activa)}><ha-icon icon="mdi:autorenew"></ha-icon>${esc(this._l("cleaning_active"))}</button>`);
    }
    if (isOn(this._state(ids.polaridad_invertida))) {
      chips.push(`<button type="button" class="chip tone-violet" ${this._moreInfoAttrs(ids.polaridad_invertida)}><ha-icon icon="mdi:swap-horizontal"></ha-icon>${esc(this._l("polarity_inverted"))}</button>`);
    }

    return `<section class="section">
      <div class="section-head"><h3 class="section-title">${esc(this._l("section_cell"))}</h3></div>
      <div class="cell-grid">${tiles}</div>
      ${lifeHtml}
      ${chips.length ? `<div class="chips cell-chips">${chips.join("")}</div>` : ""}
    </section>`;
  }

  // ---------------------------------------------------------------------------
  // Interactions
  // ---------------------------------------------------------------------------

  /** Attributes that turn an element into a Home Assistant "more info" trigger when its entity exists. */
  _moreInfoAttrs(entityId) {
    if (!this._state(entityId)) return "disabled";
    return `data-action="more-info" data-entity="${esc(entityId)}" title="${esc(this._l("open_history"))}"`;
  }

  _openMoreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId },
      bubbles: true,
      composed: true,
    }));
  }

  _handleClick(e) {
    const target = e.target instanceof Element ? e.target.closest("[data-action]") : null;
    if (!target || target.disabled) return;
    const action = target.dataset.action;
    if (action === "dismiss-error") {
      this._clearError();
      this._render();
    } else if (action === "mode") {
      this._selectMode(target.dataset.option);
    } else if (action === "toggle") {
      this._toggle(target.dataset.key);
    } else if (action === "more-info") {
      this._openMoreInfo(target.dataset.entity);
    }
  }

  _selectMode(option) {
    if (option === undefined) return;
    const id = this._entities().modo;
    const st = this._state(id);
    if (!isAvailable(st) || this._busy === "modo") return;
    const current = this._pending.modo ? this._pending.modo.value : st.state;
    if (String(current) === String(option)) return;
    const value = String(option);
    this._setPending("modo", id, value);
    this._run("modo", () => this._hass.callService("input_select", "select_option", { entity_id: id, option: value }));
  }

  _toggle(key) {
    const id = this._entities()[key];
    if (!id) return;
    const st = this._state(id);
    if (!isAvailable(st) || this._busy === key) return;
    const pending = this._pending[key];
    const current = pending && typeof pending.value === "boolean" ? pending.value : isOn(st);
    const next = !current;
    this._setPending(key, id, next);
    this._run(key, () => this._hass.callService("switch", next ? "turn_on" : "turn_off", { entity_id: id }));
  }

  _handleInput(e) {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.type !== "range" || !input.dataset.key) return;
    const def = SLIDERS.find((item) => item.key === input.dataset.key);
    if (!def) return;
    this._dragging = input.dataset.key;
    const value = parseFloat(input.value);
    if (!Number.isFinite(value)) return;
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const pct = max > min ? clamp(((value - min) / (max - min)) * 100, 0, 100) : 0;
    input.style.setProperty("--pct", `${pct.toFixed(2)}%`);
    const output = input.closest(".slider-row")?.querySelector(".slider-val");
    if (output) {
      const digits = precisionFromStep(input.step);
      output.textContent = `${formatNumber(value, this._localeTag(), digits)}${def.unit ? ` ${def.unit}` : ""}`;
    }
  }

  _handleChange(e) {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.type !== "range" || !input.dataset.key) return;
    const key = input.dataset.key;
    const id = this._entities()[key];
    this._dragging = null;
    if (!id) {
      this._render();
      return;
    }
    const value = parseFloat(input.value);
    if (!Number.isFinite(value) || this._busy === key) {
      this._render();
      return;
    }
    const st = this._state(id);
    const current = isAvailable(st) ? toNumber(st.state) : null;
    if (current !== null && Math.abs(current - value) < 1e-9) {
      this._render();
      return;
    }
    this._setPending(key, id, value);
    this._run(key, () => this._hass.callService("input_number", "set_value", { entity_id: id, value }));
  }
}

customElements.define("bsv-touch-evo-card", BsvTouchEvoCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "bsv-touch-evo-card",
  name: "BSV Touch Evo Card",
  description: "Monitor and control your BSV Evo Touch salt chlorinator (ESPHome + Modbus)",
  preview: true,
  documentationURL: "https://github.com/figorr/bsv-touch-evo-card",
});

console.info(
  `%c BSV-TOUCH-EVO-CARD %c v${VERSION} `,
  "color: white; background: #0ea5e9; font-weight: 700;",
  "color: #0ea5e9; background: white; font-weight: 700;",
);
