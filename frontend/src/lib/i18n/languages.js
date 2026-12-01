// The languages SendMyBeat's website speaks. English is the source; every other language
// falls back to English for any line it doesn't have yet. The mobile app keeps the same list
// in mobile/src/i18n/languages.ts.
export const LANGUAGES = [
  { code: "en", label: "English", english: "English" },
  { code: "es", label: "Español", english: "Spanish" },
  { code: "pt", label: "Português", english: "Portuguese" },
  { code: "fr", label: "Français", english: "French" },
  { code: "de", label: "Deutsch", english: "German" },
  { code: "hi", label: "हिन्दी", english: "Hindi" },
  { code: "ko", label: "한국어", english: "Korean" },
  { code: "ja", label: "日本語", english: "Japanese" },
];

export const DEFAULT_LANGUAGE = "en";
export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);
export const LANGUAGE_STORAGE_KEY = "smb_lang";

// "pt-BR" -> "pt", "zh-Hant" -> null (not offered).
export const matchLanguage = (tag) => {
  if (!tag) return null;
  const base = String(tag).toLowerCase().split(/[-_]/)[0];
  return LANGUAGE_CODES.includes(base) ? base : null;
};
