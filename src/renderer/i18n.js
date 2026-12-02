// Internationalisation: German and English user interface.

import de from './locales/de.js';
import en from './locales/en.js';

export const LANGUAGES = { de, en };
export const LANGUAGE_NAMES = { de: 'Deutsch', en: 'English' };

let current = 'en';

/** Picks the UI language from the system locale ("de-DE" -> "de", everything else -> "en"). */
export function detectLanguage(locale) {
  return String(locale || '').toLowerCase().startsWith('de') ? 'de' : 'en';
}

export function setLanguage(lang) {
  current = LANGUAGES[lang] ? lang : 'en';
  document.documentElement.lang = current;
}

export function getLanguage() {
  return current;
}

/**
 * Translates a key. Placeholders like {name} are replaced from params.
 * Falls back to English and finally to the key itself.
 */
export function t(key, params) {
  const text = LANGUAGES[current][key] ?? LANGUAGES.en[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
}

/** Label for an instrument keyword option, e.g. enumLabel('coupling', 'DC'). */
export function enumLabel(group, value) {
  const key = `enum.${group}.${value}`;
  const text = t(key);
  return text === key ? String(value) : text;
}

/** Builds [{value, label}] for selects/segmented controls. */
export function enumOptions(group, values) {
  return values.map((v) => ({ value: v, label: enumLabel(group, v) }));
}
