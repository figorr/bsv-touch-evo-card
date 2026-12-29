import { resolveLanguage, t } from "./translations.js";
import {
  DEFAULT_ENTITIES,
  ENTITY_GROUPS,
  countDetectedEntities,
  defaultDomain,
  defaultEntity,
} from "./entities.js";

const LANGUAGES = [
  { value: "auto", labelKey: "editor_language_auto" },
  { value: "es", label: "Español" },
  { value: "en", label: "English" },
  { value: "ca", label: "Català" },
];

/** Config keys edited directly by ha-form (everything else is an entity override). */
const SIMPLE_KEYS = ["language", "title", "subtitle", "show_subtitle", "show_controls", "show_alerts", "show_cell"];

class BsvTouchEvoCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._form = null;
    this._note = null;
    this._data = {};
  }

  setConfig(config) {
    const next = JSON.parse(JSON.stringify(config || {}));
    // Home Assistant echoes back our own changes; rebuilding would reset the field being typed.
    const echo = JSON.stringify(next) === JSON.stringify(this._config);
    this._config = next;
    if (this._hass && !(echo && this._form)) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) {
      this._form.hass = hass;
      this._renderNote();
    } else {
      this._render();
    }
  }

  _lang() {
    return resolveLanguage(this._hass, this._config.language);
  }

  _dispatch() {
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: JSON.parse(JSON.stringify(this._config)) },
      bubbles: true,
      composed: true,
    }));
  }

  _formData() {
    const c = this._config;
    const entities = c.entities && typeof c.entities === "object" ? c.entities : {};
    const data = {
      language: c.language || "auto",
      title: c.title || "",
      subtitle: c.subtitle || "",
      show_subtitle: c.show_subtitle !== false,
      show_controls: c.show_controls !== false,
      show_alerts: c.show_alerts !== false,
      show_cell: c.show_cell !== false,
    };
    for (const key of Object.keys(DEFAULT_ENTITIES)) {
      data[`ent_${key}`] = typeof entities[key] === "string" ? entities[key] : "";
    }
    return data;
  }

  _label(item) {
    const name = item?.name || "";
    if (!name) return "";
    const key = name.startsWith("ent_") ? name : `editor_${name}`;
    return t(this._lang(), key);
  }

  _helper(item) {
    const name = item?.name || "";
    if (name === "title") return t(this._lang(), "editor_title_helper");
    if (name === "subtitle") return t(this._lang(), "editor_subtitle_helper");
    if (name === "show_controls") return t(this._lang(), "editor_show_controls_helper");
    if (name.startsWith("ent_")) {
      const key = name.slice(4);
      const entity = defaultEntity(key);
      return entity ? t(this._lang(), "editor_entity_helper", { entity }) : undefined;
    }
    return undefined;
  }

  _schema() {
    const L = (key) => t(this._lang(), key);
    const general = [
      {
        name: "language",
        selector: {
          select: {
            mode: "dropdown",
            options: LANGUAGES.map(({ value, label, labelKey }) => ({
              value,
              label: label || L(labelKey),
            })),
          },
        },
      },
      { name: "title", selector: { text: {} } },
      { name: "subtitle", selector: { text: {} } },
      { name: "show_subtitle", selector: { boolean: {} } },
    ];
    const appearance = [
      { name: "show_controls", selector: { boolean: {} } },
      { name: "show_alerts", selector: { boolean: {} } },
      { name: "show_cell", selector: { boolean: {} } },
    ];
    const groups = ENTITY_GROUPS.map((group, index) => ({
      type: "expandable",
      name: "",
      flatten: true,
      title: L(group.labelKey),
      icon: group.icon,
      expanded: index === 0,
      schema: group.entities.map((key) => ({
        name: `ent_${key}`,
        selector: { entity: { domain: defaultDomain(key) } },
      })),
    }));

    return [
      {
        type: "expandable",
        name: "",
        flatten: true,
        title: L("editor_general"),
        icon: "mdi:cog-outline",
        expanded: true,
        schema: general,
      },
      {
        type: "expandable",
        name: "",
        flatten: true,
        title: L("editor_appearance"),
        icon: "mdi:palette",
        expanded: true,
        schema: appearance,
      },
      ...groups,
    ];
  }

  _render() {
    if (!this._hass) return;
    if (!this._form) {
      const style = document.createElement("style");
      style.textContent = `
        .note {
          display: flex;
          flex-direction: column;
          gap: 4px;
          margin-top: 12px;
          font-size: 12px;
          line-height: 1.5;
          color: var(--secondary-text-color, #727272);
        }
      `;
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (item) => this._label(item);
      this._form.computeHelper = (item) => this._helper(item);
      this._form.addEventListener("value-changed", (e) => this._valueChanged(e));
      this._note = document.createElement("div");
      this._note.className = "note";
      this.shadowRoot.append(style, this._form, this._note);
    }
    this._data = this._formData();
    this._form.hass = this._hass;
    this._form.schema = this._schema();
    this._form.data = this._data;
    this._renderNote();
  }

  _renderNote() {
    if (!this._note || !this._hass) return;
    const L = (key, vars) => t(this._lang(), key, vars);
    const { found, total } = countDetectedEntities(this._hass, this._config);
    const lines = [L("editor_note_detected", { found, total }), L("editor_note_hint")];
    this._note.replaceChildren(...lines.map((line) => {
      const div = document.createElement("div");
      div.textContent = line;
      return div;
    }));
  }

  _valueChanged(e) {
    e.stopPropagation();
    const value = { ...(e.detail?.value || {}) };
    const changed = Object.keys(value)
      .filter((key) => JSON.stringify(value[key]) !== JSON.stringify(this._data[key]));
    if (!changed.length) return;
    this._data = value;

    let typing = false;
    for (const key of changed) {
      const raw = value[key];
      const text = typeof raw === "string" ? raw.trim() : raw;

      if (key === "language") {
        if (raw && raw !== "auto") this._config.language = raw;
        else delete this._config.language;
      } else if (key === "title" || key === "subtitle") {
        typing = true;
        if (text) this._config[key] = text;
        else delete this._config[key];
      } else if (SIMPLE_KEYS.includes(key)) {
        // Booleans default to true, so leave the default out of the saved config.
        if (raw === true) delete this._config[key];
        else this._config[key] = raw;
      } else if (key.startsWith("ent_")) {
        // Text/picker fields: keep the form mounted so typing does not lose focus.
        typing = true;
        const entityKey = key.slice(4);
        const entities = { ...(this._config.entities || {}) };
        if (!text || text === DEFAULT_ENTITIES[entityKey]) delete entities[entityKey];
        else entities[entityKey] = text;
        if (Object.keys(entities).length) this._config.entities = entities;
        else delete this._config.entities;
      }
    }

    this._dispatch();
    if (typing) {
      this._form.data = this._data;
      this._renderNote();
    } else {
      // Home Assistant echoes the config back, but rebuild right away so the UI
      // never depends on that round trip.
      this._render();
    }
  }
}

customElements.define("bsv-touch-evo-card-editor", BsvTouchEvoCardEditor);
