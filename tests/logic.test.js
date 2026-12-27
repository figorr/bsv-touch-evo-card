import test from "node:test";
import assert from "node:assert/strict";

import {
  alarmSummary,
  clamp,
  isAvailable,
  isOn,
  normalizeText,
  precisionFromStep,
  statusInfo,
  toNumber,
} from "../src/logic.js";

test("normalizeText lowercases, trims and strips accents", () => {
  assert.equal(normalizeText("  Protección "), "proteccion");
  assert.equal(normalizeText("PRODUCIENDO"), "produciendo");
  assert.equal(normalizeText("En reposo"), "en reposo");
  assert.equal(normalizeText(null), "");
  assert.equal(normalizeText(undefined), "");
});

test("toNumber rejects empty, boolean, null and non numeric values", () => {
  assert.equal(toNumber("7.2"), 7.2);
  assert.equal(toNumber(0), 0);
  assert.equal(toNumber("0"), 0);
  assert.equal(toNumber(-12.5), -12.5);
  assert.equal(toNumber(""), null);
  assert.equal(toNumber("   "), null);
  assert.equal(toNumber(true), null);
  assert.equal(toNumber(false), null);
  assert.equal(toNumber(null), null);
  assert.equal(toNumber(undefined), null);
  assert.equal(toNumber("unknown"), null);
  assert.equal(toNumber("unavailable"), null);
  assert.equal(toNumber("NAN"), null);
  assert.equal(toNumber(Infinity), null);
});

test("clamp keeps values inside the range", () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-3, 0, 10), 0);
  assert.equal(clamp(120, 0, 100), 100);
});

test("statusInfo maps Spanish ESPHome status strings with their tones", () => {
  const cases = [
    ["Produciendo", "producing", "status_producing", "green"],
    ["Autolimpieza", "self_cleaning", "status_self_cleaning", "cyan"],
    ["Protección", "protection", "status_protection", "violet"],
    ["PROTECCION", "protection", "status_protection", "violet"],
    ["Standby", "standby", "status_standby", "amber"],
    ["En reposo", "idle", "status_idle", "blue"],
    ["Apagado", "off", "status_off", "grey"],
    ["Sin datos", "no_data", "status_no_data", "grey"],
  ];
  for (const [raw, status, labelKey, tone] of cases) {
    const info = statusInfo(raw);
    assert.equal(info.status, status, raw);
    assert.equal(info.labelKey, labelKey, raw);
    assert.equal(info.tone, tone, raw);
  }
});

test("statusInfo handles English/Catalan values and missing states", () => {
  assert.equal(statusInfo("Self-cleaning").status, "self_cleaning");
  assert.equal(statusInfo("Producing").status, "producing");
  assert.equal(statusInfo("Autoneteja").status, "self_cleaning");
  assert.equal(statusInfo("Apagat").status, "off");
  assert.equal(statusInfo("Sense dades").status, "no_data");
  assert.deepEqual(statusInfo(""), { status: "unknown", labelKey: "status_unavailable", tone: "grey", raw: "" });
  assert.equal(statusInfo(undefined).labelKey, "status_unavailable");
  assert.equal(statusInfo("unavailable").labelKey, "status_unavailable");
  assert.equal(statusInfo("unknown").labelKey, "status_unknown");
  assert.equal(statusInfo("Desconocido").labelKey, "status_unknown");
  assert.equal(statusInfo("Vaya").status, "unknown");
  assert.equal(statusInfo("Vaya").tone, "grey");
});

test("isAvailable and isOn behave as expected", () => {
  assert.equal(isAvailable({ state: "on" }), true);
  assert.equal(isAvailable({ state: "0" }), true);
  assert.equal(isAvailable({ state: "unavailable" }), false);
  assert.equal(isAvailable({ state: "Unavailable" }), false);
  assert.equal(isAvailable({ state: "unknown" }), false);
  assert.equal(isAvailable({ state: "" }), false);
  assert.equal(isAvailable(null), false);
  assert.equal(isOn({ state: "on" }), true);
  assert.equal(isOn({ state: "off" }), false);
  assert.equal(isOn(undefined), false);
});

test("precisionFromStep derives the number of decimals", () => {
  assert.equal(precisionFromStep(1), 0);
  assert.equal(precisionFromStep(10), 0);
  assert.equal(precisionFromStep(0.1), 1);
  assert.equal(precisionFromStep(0.01), 2);
  assert.equal(precisionFromStep(0.25), 2);
  assert.equal(precisionFromStep(0.125), 3);
  assert.equal(precisionFromStep(0.0000001), 0);
  assert.equal(precisionFromStep("0.5"), 1);
  assert.equal(precisionFromStep(0), 0);
  assert.equal(precisionFromStep(-1), 0);
  assert.equal(precisionFromStep(undefined), 0);
  assert.equal(precisionFromStep("nope"), 0);
});

test("alarmSummary separates errors and warnings from individual entities", () => {
  const summary = alarmSummary({
    estadoAlarmas: "ERROR",
    alarmaGeneral: true,
    avisoGeneral: true,
    active: {
      alarma_falta_flujo: true,
      alarma_falta_sal: true,
      alarma_sobretemperatura: true,
      alarma_circuito_abierto: false,
    },
  });
  assert.equal(summary.errorActive, true);
  assert.equal(summary.warningActive, true);
  assert.deepEqual(summary.errors.map((d) => d.key), ["alarma_sobretemperatura"]);
  assert.deepEqual(summary.warnings.map((d) => d.key), ["alarma_falta_flujo", "alarma_falta_sal"]);
});

test("alarmSummary stays quiet when everything is OK", () => {
  const summary = alarmSummary({ estadoAlarmas: "OK", active: {} });
  assert.equal(summary.errorActive, false);
  assert.equal(summary.warningActive, false);
  assert.deepEqual(summary.errors, []);
  assert.deepEqual(summary.warnings, []);
});

test("alarmSummary detects generic states even without individual chips", () => {
  const genericError = alarmSummary({ estadoAlarmas: "error" });
  assert.equal(genericError.errorActive, true);
  assert.equal(genericError.warningActive, false);
  assert.equal(genericError.errors.length, 0);

  const genericWarning = alarmSummary({ estadoAlarmas: "Aviso" });
  assert.equal(genericWarning.errorActive, false);
  assert.equal(genericWarning.warningActive, true);
  assert.equal(genericWarning.warnings.length, 0);

  const generalFlags = alarmSummary({ estadoAlarmas: "", alarmaGeneral: true, avisoGeneral: true });
  assert.equal(generalFlags.errorActive, true);
  assert.equal(generalFlags.warningActive, true);

  const warningOnlyChip = alarmSummary({ estadoAlarmas: "OK", active: { alarma_exceso_sal: true } });
  assert.equal(warningOnlyChip.errorActive, false);
  assert.equal(warningOnlyChip.warningActive, true);
  assert.deepEqual(warningOnlyChip.warnings.map((d) => d.key), ["alarma_exceso_sal"]);

  const empty = alarmSummary();
  assert.equal(empty.errorActive, false);
  assert.equal(empty.warningActive, false);
});
