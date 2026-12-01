import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_LANGUAGE, LANGUAGE_STORAGE_KEY, matchLanguage } from "./languages";
import { DICTIONARIES } from "@/locales";

export { LANGUAGES, LANGUAGE_CODES, DEFAULT_LANGUAGE } from "./languages";

// Website translations without a library.
//
//   const { t, lang, setLang } = useI18n();
//   t("landing.heroTitle")                 -> the line in the current language
//   t("dashboard.runsLeft", { count: 3 })  -> "{count}" in the line is replaced
//
// Keys are "<namespace>.<key>". Each namespace is one file in src/locales/ that exports
// { en: {...}, es: {...}, ... }. A missing line falls back to English, then to the key itself,
// so a half-translated namespace never shows blanks.
//
// Code outside React (toasts in helpers, constants) can call the exported `t` directly; it
// reads the language that's active right now.

const readStored = () => {
  try {
    return matchLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return null;
  }
};

const detectBrowser = () => {
  if (typeof navigator === "undefined") return null;
  const list = Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language];
  for (const tag of list) {
    const hit = matchLanguage(tag);
    if (hit) return hit;
  }
  return null;
};

export const initialLanguage = () => readStored() || detectBrowser() || DEFAULT_LANGUAGE;

let current = typeof window === "undefined" ? DEFAULT_LANGUAGE : initialLanguage();

const lookup = (lang, key) => {
  const dot = key.indexOf(".");
  if (dot < 0) return undefined;
  const ns = DICTIONARIES[key.slice(0, dot)];
  if (!ns) return undefined;
  const k = key.slice(dot + 1);
  return ns[lang]?.[k];
};

const fill = (text, vars) =>
  vars ? String(text).replace(/\{(\w+)\}/g, (m, name) => (vars[name] === undefined || vars[name] === null ? m : String(vars[name]))) : text;

export const translate = (lang, key, vars) => {
  let text = lookup(lang, key);
  if (text === undefined && lang !== DEFAULT_LANGUAGE) text = lookup(DEFAULT_LANGUAGE, key);
  if (text === undefined) text = key;
  return fill(text, vars);
};

export const t = (key, vars) => translate(current, key, vars);
export const getLanguage = () => current;

const I18nContext = createContext({ lang: DEFAULT_LANGUAGE, setLang: () => {}, t: (k, v) => translate(DEFAULT_LANGUAGE, k, v) });

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(current);

  useEffect(() => {
    current = lang;
    try {
      document.documentElement.lang = lang;
    } catch {
      /* no document in tests */
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    const code = matchLanguage(next) || DEFAULT_LANGUAGE;
    current = code;
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
    } catch {
      /* private mode */
    }
    setLangState(code);
  }, []);

  const value = useMemo(() => ({ lang, setLang, t: (key, vars) => translate(lang, key, vars) }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = () => useContext(I18nContext);
