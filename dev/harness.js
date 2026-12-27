/* Dev preview harness: mocks the pieces of Home Assistant the card touches. */

const params = new URLSearchParams(location.search);
const scenarioName = params.get("scenario") || "producing";
const lang = params.get("lang") || "es";
const theme = params.get("theme") || "light";
const view = params.get("view") || "card";
const failCalls = params.get("fail") === "1";
const previewWidth = params.get("w");
if (previewWidth) document.documentElement.style.setProperty("--preview-width", `${previewWidth}px`);
document.body.className = `theme-${theme}`;

// --- ha-icon stub (MDI SVG paths from dev/icons.json) ----------------------

const MDI = await (await fetch("./icons.json")).json();

class MockHaIcon extends HTMLElement {
  static get observedAttributes() {
    return ["icon"];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    this._render();
  }

  attributeChangedCallback() {
    if (this.isConnected) this._render();
  }

  _render() {
    const icon = this.getAttribute("icon") || "";
    const name = icon.startsWith("mdi:") ? icon.slice(4) : icon;
    const path = MDI[name];
    const style = `<style>:host{display:inline-flex;flex:none;align-items:center;justify-content:center;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)}svg{display:block;width:100%;height:100%;fill:currentColor}</style>`;
    this.shadowRoot.innerHTML = path
      ? `${style}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"></path></svg>`
      : style;
  }
}
customElements.define("ha-icon", MockHaIcon);

// --- ha-form stub (just enough to sanity check the visual editor) ----------

class MockHaForm extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._schema = [];
    this._data = {};
    this._hass = null;
  }

  get hass() {
    return this._hass;
  }

  set hass(v) {
    this._hass = v;
  }

  get schema() {
    return this._schema;
  }

  set schema(v) {
    this._schema = v || [];
    this._render();
  }

  get data() {
    return this._data;
  }

  set data(v) {
    const next = { ...(v || {}) };
    if (JSON.stringify(next) === JSON.stringify(this._data)) return;
    this._data = next;
    this._render();
  }

  _safe(text) {
    return String(text ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  _field(item) {
    const name = item.name;
    const value = this._data[name];
    const sel = item.selector || {};
    const label = this.computeLabel ? this.computeLabel(item) : name;
    const helper = this.computeHelper ? this.computeHelper(item) : "";
    const helperHtml = helper ? `<small>${this._safe(helper)}</small>` : "";

    if (sel.boolean !== undefined) {
      return `<label class="row check"><input type="checkbox" data-name="${this._safe(name)}" ${value ? "checked" : ""}><span>${this._safe(label)}</span></label>`;
    }
    if (sel.select) {
      const options = (sel.select.options || [])
        .map((o) => `<option value="${this._safe(o.value)}" ${String(o.value) === String(value) ? "selected" : ""}>${this._safe(o.label)}</option>`)
        .join("");
      return `<label class="row"><span class="lbl">${this._safe(label)}</span><select data-name="${this._safe(name)}">${options}</select></label>`;
    }
    const placeholder = sel.entity ? "—" : "";
    return `<label class="row"><span class="lbl">${this._safe(label)}</span><input type="text" data-name="${this._safe(name)}" value="${this._safe(value)}" placeholder="${placeholder}">${helperHtml}</label>`;
  }

  _render() {
    const style = `<style>
      :host{display:block;color:var(--primary-text-color, #212121)}
      .group{margin-top:10px;border:1px solid var(--divider-color, rgba(0,0,0,.08));border-radius:10px;padding:0 12px}
      summary{cursor:pointer;padding:11px 0;font-size:13px;font-weight:600;color:var(--primary-text-color, #212121)}
      .row{display:flex;flex-direction:column;gap:4px;margin:8px 0;font-size:12px;color:var(--secondary-text-color, #727272)}
      .row.check{flex-direction:row;align-items:center;gap:8px;color:var(--primary-text-color, #212121);font-size:13px}
      input[type=text],select{height:36px;border:1px solid var(--divider-color, rgba(0,0,0,.12));border-radius:8px;background:var(--card-background-color, #fff);color:var(--primary-text-color, #212121);padding:0 10px;font:inherit;font-size:13px}
      small{font-size:11px;line-height:1.4}
      .check input{width:16px;height:16px}
    </style>`;
    const body = this._schema
      .map((item) => {
        if (item.type === "expandable") {
          return `<details class="group" ${item.expanded ? "open" : ""}><summary>${this._safe(item.title || "")}</summary>${(item.schema || []).map((ch) => this._field(ch)).join("")}</details>`;
        }
        return this._field(item);
      })
      .join("");
    this.shadowRoot.innerHTML = style + body;
    for (const el of this.shadowRoot.querySelectorAll("[data-name]")) {
      const evt = el.tagName === "SELECT" || el.type === "checkbox" ? "change" : "input";
      el.addEventListener(evt, () => {
        const name = el.dataset.name;
        const v = el.type === "checkbox" ? el.checked : el.value;
        this._data = { ...this._data, [name]: v };
        this.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...this._data } } }));
      });
    }
  }
}
customElements.define("ha-form", MockHaForm);

// --- Mock Home Assistant data ----------------------------------------------

const IDS = {
  estado: "sensor.kc868_clorador_estado_clorador",
  estado_alarmas: "sensor.kc868_clorador_estado_alarmas",
  clorador_activo: "binary_sensor.kc868_clorador_clorador_activo",
  bomba: "switch.bomba_piscina",
  produccion_actual: "sensor.kc868_clorador_produccion_actual",
  ph: "sensor.kc868_clorador_ph",
  orp: "sensor.kc868_clorador_orp",
  salinidad: "sensor.kc868_clorador_salinidad",
  temperatura: "sensor.kc868_clorador_temperatura_agua",
  corriente: "sensor.kc868_clorador_corriente_celula",
  voltaje: "sensor.kc868_clorador_voltaje_celula",
  horas_celula: "sensor.kc868_clorador_horas_celula",
  vida_util: "sensor.kc868_clorador_vida_util_celula",
  ciclos_limpieza: "sensor.kc868_clorador_ciclos_limpieza_celula",
  produccion_objetivo: "input_number.clorador_produccion_objetivo",
  ph_objetivo: "input_number.clorador_ph_objetivo",
  orp_objetivo: "input_number.clorador_orp_objetivo",
  ciclo_limpieza: "input_number.clorador_ciclo_limpieza",
  modo: "input_select.clorador_modo",
  standby: "switch.kc868_clorador_standby_remoto",
  proteccion: "switch.kc868_clorador_proteccion_celula",
  alarma_general: "binary_sensor.kc868_clorador_alarma_clorador",
  aviso_general: "binary_sensor.kc868_clorador_aviso_clorador",
  limpieza_activa: "binary_sensor.kc868_clorador_limpieza_celula_activa",
  polaridad_invertida: "binary_sensor.kc868_clorador_polaridad_celula_invertida",
  alarma_falta_flujo: "binary_sensor.kc868_clorador_falta_flujo_agua",
  alarma_sobretemperatura: "binary_sensor.kc868_clorador_sobretemperatura_clorador",
  alarma_circuito_abierto: "binary_sensor.kc868_clorador_circuito_abierto",
  alarma_cortocircuito: "binary_sensor.kc868_clorador_cortocircuito",
  alarma_ph: "binary_sensor.kc868_clorador_alarma_ph",
  alarma_celula_defectuosa: "binary_sensor.kc868_clorador_celula_defectuosa",
  alarma_falta_sal: "binary_sensor.kc868_clorador_falta_sal",
  alarma_exceso_sal: "binary_sensor.kc868_clorador_exceso_sal",
};

const FRIENDLY = {
  estado: "Estado clorador",
  estado_alarmas: "Estado alarmas",
  clorador_activo: "Clorador activo",
  bomba: "Bomba piscina",
  produccion_actual: "Producción actual",
  ph: "pH",
  orp: "ORP",
  salinidad: "Salinidad",
  temperatura: "Temperatura agua",
  corriente: "Corriente célula",
  voltaje: "Voltaje célula",
  horas_celula: "Horas célula",
  vida_util: "Vida útil célula",
  ciclos_limpieza: "Ciclos limpieza célula",
  produccion_objetivo: "Producción objetivo",
  ph_objetivo: "pH objetivo",
  orp_objetivo: "ORP objetivo",
  ciclo_limpieza: "Ciclo limpieza",
  modo: "Modo clorador",
  standby: "Standby remoto",
  proteccion: "Protección célula",
  alarma_general: "Alarma clorador",
  aviso_general: "Aviso clorador",
  limpieza_activa: "Limpieza célula activa",
  polaridad_invertida: "Polaridad célula invertida",
  alarma_falta_flujo: "Falta flujo agua",
  alarma_sobretemperatura: "Sobretemperatura clorador",
  alarma_circuito_abierto: "Circuito abierto",
  alarma_cortocircuito: "Cortocircuito",
  alarma_ph: "Alarma pH",
  alarma_celula_defectuosa: "Célula defectuosa",
  alarma_falta_sal: "Falta sal",
  alarma_exceso_sal: "Exceso sal",
};

const UNITS = {
  produccion_actual: "%",
  orp: "mV",
  salinidad: "g/L",
  temperatura: "°C",
  corriente: "A",
  voltaje: "V",
  horas_celula: "h",
  vida_util: "%",
};

// Mirrors the helpers of the reference Home Assistant installation
// (see `.storage/input_number` there): producción 0–100 step 1 (no unit),
// pH 7.0–7.8 step 0.1, ORP 500–900 step 10 mV, ciclo 1–8 step 1 h.
const NUMBER_ATTRS = {
  produccion_objetivo: { min: 0, max: 100, step: 1 },
  ph_objetivo: { min: 7.0, max: 7.8, step: 0.1 },
  orp_objetivo: { min: 500, max: 900, step: 10, unit_of_measurement: "mV" },
  ciclo_limpieza: { min: 1, max: 8, step: 1, unit_of_measurement: "h" },
};

const NUMERIC_SENSORS = [
  "produccion_actual",
  "ph",
  "orp",
  "salinidad",
  "temperatura",
  "corriente",
  "voltaje",
  "horas_celula",
  "vida_util",
  "ciclos_limpieza",
];

const ALARM_KEYS = Object.keys(IDS).filter((key) => key.startsWith("alarma_") || key === "aviso_general");

function baseValues() {
  const values = {
    estado: "Produciendo",
    estado_alarmas: "OK",
    clorador_activo: "on",
    bomba: "on",
    produccion_actual: "78",
    ph: "7.3",
    orp: "712",
    salinidad: "4.2",
    temperatura: "27.4",
    corriente: "8.6",
    voltaje: "24.2",
    horas_celula: "3421.75",
    vida_util: "66",
    ciclos_limpieza: "118",
    produccion_objetivo: "50",
    ph_objetivo: "7.3",
    orp_objetivo: "700",
    ciclo_limpieza: "4",
    modo: "Manual",
    standby: "off",
    proteccion: "off",
    alarma_general: "off",
    aviso_general: "off",
    limpieza_activa: "off",
    polaridad_invertida: "on",
  };
  for (const key of Object.keys(IDS)) {
    if (key.startsWith("alarma_")) values[key] = "off";
  }
  return values;
}

function scenarioValues(name) {
  const values = baseValues();
  switch (name) {
    case "standby":
      Object.assign(values, {
        estado: "Standby",
        produccion_actual: "0",
        corriente: "0.0",
        standby: "on",
        clorador_activo: "off",
        polaridad_invertida: "off",
      });
      break;
    case "cleaning":
      Object.assign(values, {
        estado: "Autolimpieza",
        produccion_actual: "0",
        corriente: "0.0",
        limpieza_activa: "on",
        polaridad_invertida: "off",
      });
      break;
    case "protection":
      Object.assign(values, {
        estado: "Protección",
        produccion_actual: "0",
        corriente: "0.0",
        voltaje: "0.0",
        proteccion: "on",
        clorador_activo: "off",
        polaridad_invertida: "off",
      });
      break;
    case "idle":
      Object.assign(values, {
        estado: "En reposo",
        produccion_actual: "18",
        corriente: "2.4",
      });
      break;
    case "warning":
      Object.assign(values, {
        estado_alarmas: "AVISO",
        alarma_falta_sal: "on",
        aviso_general: "on",
        salinidad: "2.1",
      });
      break;
    case "alarm":
      Object.assign(values, {
        estado: "Protección",
        estado_alarmas: "ERROR",
        produccion_actual: "0",
        corriente: "0.0",
        temperatura: "41.2",
        proteccion: "on",
        clorador_activo: "off",
        polaridad_invertida: "off",
        alarma_general: "on",
        alarma_sobretemperatura: "on",
        alarma_falta_flujo: "on",
      });
      break;
    case "alarm_generic":
      Object.assign(values, {
        estado: "Protección",
        estado_alarmas: "ERROR",
        produccion_actual: "0",
        corriente: "0.0",
        proteccion: "on",
        clorador_activo: "off",
        polaridad_invertida: "off",
        alarma_general: "on",
      });
      break;
    case "pump_off":
      Object.assign(values, {
        estado: "Sin datos",
        estado_alarmas: "Sin datos",
        bomba: "off",
        clorador_activo: "off",
        polaridad_invertida: "off",
      });
      for (const key of NUMERIC_SENSORS) values[key] = "unknown";
      break;
    case "unavailable":
      for (const key of Object.keys(values)) values[key] = "unavailable";
      break;
    case "empty":
      return {};
    default:
      break;
  }
  return values;
}

function buildStates(values) {
  const states = {};
  for (const [key, state] of Object.entries(values)) {
    const entityId = IDS[key];
    const attributes = { friendly_name: FRIENDLY[key] };
    if (UNITS[key]) attributes.unit_of_measurement = UNITS[key];
    if (NUMBER_ATTRS[key]) Object.assign(attributes, NUMBER_ATTRS[key]);
    if (key === "modo") attributes.options = ["Manual", "Auto"];
    states[entityId] = {
      entity_id: entityId,
      state,
      attributes,
      last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(),
    };
  }
  return states;
}

const values = scenarioValues(scenarioName);
let states = buildStates(values);

const calls = [];
window.__calls = calls;

const hass = {
  language: lang,
  locale: { language: { es: "es-ES", en: "en-GB", ca: "ca-ES" }[lang] || "en-GB" },
  states,
  user: { is_admin: true, name: "Dev" },
  callService: async (domain, service, data = {}) => {
    calls.push({ domain, service, data: { ...data } });
    await new Promise((resolve) => setTimeout(resolve, 280));
    if (failCalls) throw new Error("Servicio no disponible (simulado)");
    applyService(domain, service, data);
    pushHass();
  },
  callWS: async () => ({}),
  connection: { subscribeEvents: async () => () => {}, subscribeMessage: async () => () => {} },
};

window.__hass = hass;

function setState(key, state) {
  const id = IDS[key];
  const prev = states[id];
  if (!prev) return;
  states = { ...states, [id]: { ...prev, state: String(state), last_updated: new Date().toISOString() } };
}

function applyService(domain, service, data) {
  const id = data.entity_id;
  const key = Object.keys(IDS).find((k) => IDS[k] === id);
  if (!key) return;

  if (domain === "input_number" && service === "set_value") {
    setState(key, Number(data.value));
    return;
  }
  if (domain === "input_select" && service === "select_option") {
    setState(key, data.option);
    return;
  }
  if (domain === "switch" && (service === "turn_on" || service === "turn_off")) {
    const on = service === "turn_on";
    setState(key, on ? "on" : "off");
    if (key === "standby") {
      setState("estado", on ? "Standby" : "Produciendo");
      setState("produccion_actual", on ? "0" : "78");
      setState("corriente", on ? "0.0" : "8.6");
      setState("clorador_activo", on ? "off" : "on");
      setState("polaridad_invertida", on ? "off" : "on");
    } else if (key === "proteccion") {
      setState("estado", on ? "Protección" : "Produciendo");
      setState("produccion_actual", on ? "0" : "78");
      setState("corriente", on ? "0.0" : "8.6");
      setState("voltaje", on ? "0.0" : "24.2");
      setState("clorador_activo", on ? "off" : "on");
      setState("polaridad_invertida", on ? "off" : "on");
    }
  }
}

function pushHass() {
  hass.states = states;
  window.__hass = hass;
  if (card) card.hass = hass;
  if (editor) editor.hass = hass;
}

// --- Bootstrap -------------------------------------------------------------

await import("../dist/bsv-touch-evo-card.js");

let card = null;
let editor = null;

if (view === "editor") {
  const host = document.getElementById("editor-host");
  host.hidden = false;
  editor = document.createElement("bsv-touch-evo-card-editor");
  editor.hass = hass;
  editor.setConfig({});
  editor.addEventListener("config-changed", (e) => {
    window.__editorConfig = e.detail.config;
    // Mimic Home Assistant echoing the new config back to the editor.
    editor.setConfig(e.detail.config);
  });
  host.append(editor);
  window.__editor = editor;
} else {
  card = document.createElement("bsv-touch-evo-card");
  card.setConfig({});
  card.hass = hass;
  document.getElementById("root").append(card);
  window.__card = card;
}

window.__ready = true;
