import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_LANGUAGE, LANGUAGE_STORAGE_KEY, matchLanguage } from "./languages";
import { LOADED, loadLanguage } from "@/locales";

export { LANGUAGES, LANGUAGE_CODES, DEFAULT_LANGUAGE } from "./languages";

// Website translations without a library.
//
//   const { t, lang, setLang } = useI18n();
//   t("landing.heroTitle")                 -> the line in the current language
//   t("dashboard.runsLeft", { count: 3 })  -> "{count}" in the line is replaced
//
// Keys are "<namespace>.<key>". Each language is a folder in src/locales/ with one file per
// namespace. English ships with the page; other languages load on first use (English shows
// for that moment). A missing line falls back to English, then to the key itself, so a
// half-translated namespace never shows blanks.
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
// Start fetching a returning visitor's language right away, before React mounts.
if (current !== DEFAULT_LANGUAGE) loadLanguage(current);

const lookup = (lang, key) => {
  const dot = key.indexOf(".");
  if (dot < 0) return undefined;
  return LOADED[lang]?.[key.slice(0, dot)]?.[key.slice(dot + 1)];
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
export { loadLanguage };

const I18nContext = createContext({ lang: DEFAULT_LANGUAGE, setLang: () => {}, t: (k, v) => translate(DEFAULT_LANGUAGE, k, v) });

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(current);
  // Bumped when a language's lines finish loading, so the page re-renders in it.
  const [loadedTick, setLoadedTick] = useState(0);
  // On the very first load in another language, wait for its lines (briefly) instead of
  // flashing English, so code that reads the plain `t` during render gets the right words too.
  const [booted, setBooted] = useState(() => Boolean(LOADED[current]));

  useEffect(() => {
    if (booted) return undefined;
    const done = () => setBooted(true);
    const timer = setTimeout(done, 1500);
    loadLanguage(current).then(done);
    return () => clearTimeout(timer);
  }, [booted]);

  useEffect(() => {
    if (LOADED[lang]) return undefined;
    let live = true;
    loadLanguage(lang).then((dict) => {
      if (live && dict) setLoadedTick((n) => n + 1);
    });
    return () => {
      live = false;
    };
  }, [lang]);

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

  const value = useMemo(
    () => ({ lang, setLang, ready: Boolean(LOADED[lang]), t: (key, vars) => translate(lang, key, vars) }),
    // loadedTick: a new `t` once the language's lines arrive, so components using it re-render.
    [lang, setLang, loadedTick],
  );
  return <I18nContext.Provider value={value}>{booted ? children : null}</I18nContext.Provider>;
};

export const useI18n = () => useContext(I18nContext);
