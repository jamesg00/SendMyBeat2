// Translations, one folder per language, one file per namespace inside it
// (en/landing.js, es/landing.js, ...). English is the source and ships with the page;
// the other languages load on demand the first time someone picks or has that language,
// so visitors only download the language they use.
//
// To add a line: add it to en/<namespace>.js, then the same key to every other language.
// To add a namespace: create the file in every language folder and list it in each index.js.
import en from "./en";

const loaders = {
  es: () => import(/* webpackChunkName: "lang-es" */ "./es"),
  pt: () => import(/* webpackChunkName: "lang-pt" */ "./pt"),
  fr: () => import(/* webpackChunkName: "lang-fr" */ "./fr"),
  de: () => import(/* webpackChunkName: "lang-de" */ "./de"),
  hi: () => import(/* webpackChunkName: "lang-hi" */ "./hi"),
  ko: () => import(/* webpackChunkName: "lang-ko" */ "./ko"),
  ja: () => import(/* webpackChunkName: "lang-ja" */ "./ja"),
};

// Loaded dictionaries by language: { en: { landing: {...}, ... }, es: ... }.
export const LOADED = { en };

/** Loads a language's dictionary once; resolves to it (or null if it can't be loaded). */
export const loadLanguage = (lang) => {
  if (LOADED[lang]) return Promise.resolve(LOADED[lang]);
  const load = loaders[lang];
  if (!load) return Promise.resolve(null);
  return load().then(
    (mod) => {
      LOADED[lang] = mod.default;
      return LOADED[lang];
    },
    () => null,
  );
};
