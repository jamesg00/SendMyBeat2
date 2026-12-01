import { Directory, File, Paths } from 'expo-file-system';
import { useCallback, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { DEFAULT_LANGUAGE, matchLanguage, type LanguageCode } from './languages';
import { DICTIONARIES } from './locales';

export { LANGUAGES, DEFAULT_LANGUAGE, type LanguageCode } from './languages';

// App translations without a library, in the same shape as the theme store.
//
//   const t = useT();
//   t('home.title')                    -> the line in the chosen language
//   t('home.runsLeft', { count: 3 })   -> "{count}" in the line is replaced
//
// Keys are "<namespace>.<key>"; each namespace is one file in ./locales exporting
// { en: {...}, es: {...}, ... }. A missing line falls back to English, then to the key.
// Code outside components (alerts in helpers, constants) can call `t` directly.

type Vars = Record<string, string | number | null | undefined>;

const prefsDir = Platform.OS !== 'web' ? new Directory(Paths.document, 'prefs') : null;
const langFile = prefsDir ? new File(prefsDir, 'language.json') : null;
const WEB_KEY = 'smb_lang';

function deviceLanguage(): LanguageCode | null {
  try {
    const nav = (globalThis as { navigator?: { languages?: readonly string[]; language?: string } }).navigator;
    for (const tag of nav?.languages ?? (nav?.language ? [nav.language] : [])) {
      const hit = matchLanguage(tag);
      if (hit) return hit;
    }
    return matchLanguage(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    return null;
  }
}

/** The saved choice, or null if the user never picked one (then the device language is used). */
function loadSaved(): LanguageCode | null {
  try {
    if (langFile) {
      if (!langFile.exists) return null;
      return matchLanguage((JSON.parse(langFile.textSync()) as { code?: string }).code);
    }
    return matchLanguage(globalThis.localStorage?.getItem(WEB_KEY));
  } catch {
    return null;
  }
}

function save(code: LanguageCode) {
  try {
    if (langFile && prefsDir) {
      if (!prefsDir.exists) prefsDir.create({ intermediates: true });
      langFile.write(JSON.stringify({ code }));
    } else {
      globalThis.localStorage?.setItem(WEB_KEY, code);
    }
  } catch {
    // keeping the choice is best effort
  }
}

let current: LanguageCode = loadSaved() ?? deviceLanguage() ?? DEFAULT_LANGUAGE;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function setLanguage(code: LanguageCode) {
  const next = matchLanguage(code) ?? DEFAULT_LANGUAGE;
  save(next);
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
}

export const getLanguage = () => current;

function lookup(lang: LanguageCode, key: string): string | undefined {
  const dot = key.indexOf('.');
  if (dot < 0) return undefined;
  const ns = DICTIONARIES[key.slice(0, dot)];
  return ns?.[lang]?.[key.slice(dot + 1)];
}

export function translate(lang: LanguageCode, key: string, vars?: Vars): string {
  let text = lookup(lang, key);
  if (text === undefined && lang !== DEFAULT_LANGUAGE) text = lookup(DEFAULT_LANGUAGE, key);
  if (text === undefined) text = key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => {
    const v = vars[name];
    return v === undefined || v === null ? m : String(v);
  });
}

/** Translate with whatever language is active right now (for code outside components). */
export const t = (key: string, vars?: Vars) => translate(current, key, vars);

/** The active language; re-renders when it changes. */
export function useLanguage(): LanguageCode {
  return useSyncExternalStore(subscribe, () => current);
}

/** A `t` bound to the active language; components using it re-render on a change. */
export function useT() {
  const lang = useLanguage();
  return useCallback((key: string, vars?: Vars) => translate(lang, key, vars), [lang]);
}
