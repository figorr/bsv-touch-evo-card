#!/usr/bin/env node
/**
 * Refreshes `dev/icons.json`: MDI SVG paths used by the dev harness to mock `<ha-icon>`.
 * Usage: node scripts/fetch-dev-icons.mjs
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ICONS = [
  // Card
  "waves",
  "percent",
  "test-tube",
  "water-plus",
  "shaker-outline",
  "shaker",
  "thermometer",
  "sine-wave",
  "clock-outline",
  "counter",
  "battery-clock-outline",
  "power-standby",
  "shield-check-outline",
  "timer-sync-outline",
  "autorenew",
  "swap-horizontal",
  "alert-circle-outline",
  "alert-outline",
  "close",
  "water-alert",
  "thermometer-alert",
  "electric-switch",
  "flash-alert",
  "alert-octagon-outline",
  "water-pump-off",
  // Editor
  "information-outline",
  "palette",
  "tune-variant",
  "cog-outline",
  "eye-outline",
  // Harness scenarios
  "refresh",
  "play-circle-outline",
  "stop-circle-outline",
  "power",
  "shield-alert-outline",
  "pump-off",
  "flask-outline",
  "check-circle-outline",
  "lightning-bolt",
];

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const result = {};

for (const name of ICONS) {
  const url = `https://cdn.jsdelivr.net/npm/@mdi/svg@latest/svg/${name}.svg`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${name}: HTTP ${response.status}`);
  }
  const svg = await response.text();
  const match = svg.match(/\sd="([^"]+)"/);
  if (!match) throw new Error(`No path found in ${name}`);
  result[name] = match[1];
}

const target = join(root, "dev", "icons.json");
await writeFile(target, `${JSON.stringify(result, null, 2)}\n`, "utf8");
console.log(`Wrote ${Object.keys(result).length} icons to ${target}`);
