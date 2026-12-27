/**
 * Default entities created by the ESPHome node `kc868-clorador`
 * (see `KC868A6/kc868-clorador.yaml`).
 *
 * Home Assistant builds these entity IDs from the device name
 * ("KC868 Clorador") and each ESPHome entity name. Every one of them can be
 * overridden from the card config under `entities:` if the device or entities
 * are renamed.
 */
export const DEFAULT_ENTITIES = {
  // Status
  estado: "sensor.kc868_clorador_estado_clorador",
  estado_alarmas: "sensor.kc868_clorador_estado_alarmas",
  clorador_activo: "binary_sensor.kc868_clorador_clorador_activo",
  bomba: "switch.bomba_piscina",

  // Readings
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

  // Controls (Home Assistant helpers driven by ESPHome)
  produccion_objetivo: "input_number.clorador_produccion_objetivo",
  ph_objetivo: "input_number.clorador_ph_objetivo",
  orp_objetivo: "input_number.clorador_orp_objetivo",
  ciclo_limpieza: "input_number.clorador_ciclo_limpieza",
  modo: "input_select.clorador_modo",
  standby: "switch.kc868_clorador_standby_remoto",
  proteccion: "switch.kc868_clorador_proteccion_celula",

  // Alarms and cell state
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

/** Individual alarm entities, grouped by severity. */
export const ALARM_DEFS = [
  { key: "alarma_falta_flujo", labelKey: "alarm_falta_flujo", icon: "mdi:water-alert", severity: "warning" },
  { key: "alarma_falta_sal", labelKey: "alarm_falta_sal", icon: "mdi:shaker-outline", severity: "warning" },
  { key: "alarma_exceso_sal", labelKey: "alarm_exceso_sal", icon: "mdi:shaker", severity: "warning" },
  { key: "alarma_ph", labelKey: "alarm_ph", icon: "mdi:test-tube", severity: "warning" },
  { key: "alarma_sobretemperatura", labelKey: "alarm_sobretemperatura", icon: "mdi:thermometer-alert", severity: "error" },
  { key: "alarma_circuito_abierto", labelKey: "alarm_circuito_abierto", icon: "mdi:electric-switch", severity: "error" },
  { key: "alarma_cortocircuito", labelKey: "alarm_cortocircuito", icon: "mdi:flash-alert", severity: "error" },
  { key: "alarma_celula_defectuosa", labelKey: "alarm_celula_defectuosa", icon: "mdi:alert-octagon-outline", severity: "error" },
];

/** Entity pickers shown in the visual editor, grouped in collapsible sections. */
export const ENTITY_GROUPS = [
  {
    key: "status",
    labelKey: "editor_group_status",
    icon: "mdi:information-outline",
    entities: ["estado", "estado_alarmas", "clorador_activo", "bomba"],
  },
  {
    key: "readings",
    labelKey: "editor_group_readings",
    icon: "mdi:eye-outline",
    entities: [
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
    ],
  },
  {
    key: "controls",
    labelKey: "editor_group_controls",
    icon: "mdi:tune-variant",
    entities: [
      "produccion_objetivo",
      "ph_objetivo",
      "orp_objetivo",
      "ciclo_limpieza",
      "modo",
      "standby",
      "proteccion",
    ],
  },
  {
    key: "alarms",
    labelKey: "editor_group_alarms",
    icon: "mdi:alert-circle-outline",
    entities: [
      "alarma_general",
      "aviso_general",
      "limpieza_activa",
      "polaridad_invertida",
      ...ALARM_DEFS.map((def) => def.key),
    ],
  },
];

/** Default entity ID for `key`, or "" when the key is unknown. */
export function defaultEntity(key) {
  return Object.prototype.hasOwnProperty.call(DEFAULT_ENTITIES, key) ? DEFAULT_ENTITIES[key] : "";
}

/** Domain of the default entity for `key` (sensor, switch, input_number, ...). */
export function defaultDomain(key) {
  return defaultEntity(key).split(".")[0] || "";
}

/**
 * Effective entity map: defaults from ESPHome plus any `entities:` overrides
 * from the card config. Unknown keys are ignored.
 */
export function resolveEntities(config) {
  const overrides = config && typeof config.entities === "object" && config.entities !== null
    ? config.entities
    : {};
  const resolved = {};
  for (const key of Object.keys(DEFAULT_ENTITIES)) {
    const value = overrides[key];
    resolved[key] = typeof value === "string" && value.trim() ? value.trim() : DEFAULT_ENTITIES[key];
  }
  return resolved;
}

/** How many of the effective entities currently exist in `hass.states`. */
export function countDetectedEntities(hass, config) {
  const states = hass?.states || {};
  const ids = resolveEntities(config);
  let found = 0;
  for (const id of Object.values(ids)) {
    if (states[id]) found += 1;
  }
  return { found, total: Object.keys(ids).length };
}
