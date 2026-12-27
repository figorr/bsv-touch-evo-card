import en from "./translations/en.json";
import es from "./translations/es.json";
import ca from "./translations/ca.json";

const TRANSLATIONS = { en, es, ca };

/**
 * Resolve the language to use for the card.
 * `override` comes from the card config ("auto" follows Home Assistant).
 */
export function resolveLanguage(hass, override) {
  const raw = override && override !== "auto"
    ? override
    : (hass?.language || hass?.locale?.language || "en");
  const base = String(raw).toLowerCase().split(/[-_]/)[0];
  return TRANSLATIONS[base] ? base : "en";
}

/**
 * Translate `key` into `lang`, interpolating `{placeholders}` from `vars`.
 */
export function t(lang, key, vars) {
  const map = TRANSLATIONS[lang] || TRANSLATIONS.en;
  let text = map[key] ?? TRANSLATIONS.en[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
