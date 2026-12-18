// Translations, one folder per language, one file per namespace inside it
// (en/landing.js, es/landing.js, ...). English is the source. Only the English lines the first
// screen needs (en/first.js) ship with the page; the rest of English (en/rest.js) loads with the
// signed-in pages and free tools, and every other language loads on demand the first time
// someone picks or has that language, so a phone opening the homepage parses as little as possible.
//
// To add a line: add it to en/<namespace>.js, then the same key to every other language.
// To add a namespace: create the file in every language folder and list it in each index.js
// (for English, in en/first.js if the landing page or sign-in uses it, otherwise en/rest.js).
import enFirst from "./en/first";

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
export const LOADED = { en: { ...enFirst } };

let englishRest = null;
/** Loads the rest of the English lines once (merged into LOADED.en); never rejects. */
export const loadEnglishRest = () => {
  if (!englishRest) {
    englishRest = import(/* webpackChunkName: "lang-en" */ "./en/rest").then(
      (mod) => {
        Object.assign(LOADED.en, mod.default);
        return LOADED.en;
      },
      () => {
        englishRest = null; // try again next time
        return LOADED.en;
      },
    );
  }
  return englishRest;
};

/** Loads a language's dictionary once; resolves to it (or null if it can't be loaded). */
export const loadLanguage = (lang) => {
  if (lang === "en") return loadEnglishRest();
  if (LOADED[lang]) return Promise.resolve(LOADED[lang]);
  const load = loaders[lang];
  if (!load) return Promise.resolve(null);
  // Missing lines fall back to English, so bring the rest of English along.
  return Promise.all([load(), loadEnglishRest()]).then(
    ([mod]) => {
      LOADED[lang] = mod.default;
      return LOADED[lang];
    },
    () => null,
  );
};
