import test from "node:test";
import assert from "node:assert/strict";

import {
  ALARM_DEFS,
  DEFAULT_ENTITIES,
  ENTITY_GROUPS,
  countDetectedEntities,
  defaultDomain,
  defaultEntity,
  resolveEntities,
} from "../src/entities.js";

test("default entity for every key is a valid HA entity id with a known domain", () => {
  for (const id of Object.values(DEFAULT_ENTITIES)) {
    assert.match(id, /^[a-z_]+\.[a-z0-9_]+$/);
  }
  assert.equal(defaultEntity("ph"), "sensor.kc868_clorador_ph");
  assert.equal(defaultEntity("ph_objetivo"), "input_number.clorador_ph_objetivo");
  assert.equal(defaultEntity("modo"), "input_select.clorador_modo");
  assert.equal(defaultEntity("bomba"), "switch.bomba_piscina");
  assert.equal(defaultEntity("unknown_key"), "");
});

test("defaultDomain extracts the domain from the default entity", () => {
  assert.equal(defaultDomain("estado"), "sensor");
  assert.equal(defaultDomain("standby"), "switch");
  assert.equal(defaultDomain("alarma_ph"), "binary_sensor");
  assert.equal(defaultDomain("missing"), "");
});

test("entity groups cover every known entity exactly once", () => {
  const listed = ENTITY_GROUPS.flatMap((group) => group.entities);
  assert.equal(listed.length, Object.keys(DEFAULT_ENTITIES).length);
  assert.deepEqual([...listed].sort(), Object.keys(DEFAULT_ENTITIES).sort());
  for (const def of ALARM_DEFS) {
    assert.ok(listed.includes(def.key), `${def.key} must be in the editor`);
    assert.ok(Object.hasOwn(DEFAULT_ENTITIES, def.key), `${def.key} must have a default entity`);
  }
});

test("resolveEntities applies trims overrides and ignores blank or unknown keys", () => {
  const ids = resolveEntities({
    entities: {
      ph: "  sensor.piscina_ph  ",
      orp: "",
      salinidad: "   ",
      not_a_real_key: "sensor.nope",
      ph_objetivo: 42,
    },
  });
  assert.equal(ids.ph, "sensor.piscina_ph");
  assert.equal(ids.orp, DEFAULT_ENTITIES.orp);
  assert.equal(ids.salinidad, DEFAULT_ENTITIES.salinidad);
  assert.equal(ids.ph_objetivo, DEFAULT_ENTITIES.ph_objetivo);
  assert.equal(Object.hasOwn(ids, "not_a_real_key"), false);
  assert.deepEqual(Object.keys(ids).sort(), Object.keys(DEFAULT_ENTITIES).sort());
});

test("resolveEntities tolerates missing or malformed config", () => {
  assert.deepEqual(resolveEntities(undefined), { ...DEFAULT_ENTITIES });
  assert.deepEqual(resolveEntities({}), { ...DEFAULT_ENTITIES });
  assert.deepEqual(resolveEntities({ entities: null }), { ...DEFAULT_ENTITIES });
  assert.deepEqual(resolveEntities({ entities: "nope" }), { ...DEFAULT_ENTITIES });
});

test("countDetectedEntities counts effective entities present in hass.states", () => {
  const states = {
    [DEFAULT_ENTITIES.estado]: { state: "Produciendo" },
    [DEFAULT_ENTITIES.ph]: { state: "7.2" },
  };
  const total = Object.keys(DEFAULT_ENTITIES).length;
  assert.deepEqual(countDetectedEntities({ states }, {}), { found: 2, total });

  const overridden = countDetectedEntities({ states }, { entities: { estado: "sensor.otro_estado" } });
  assert.deepEqual(overridden, { found: 1, total });

  assert.deepEqual(countDetectedEntities(null, {}), { found: 0, total });
  assert.deepEqual(countDetectedEntities({}, {}), { found: 0, total });
});
