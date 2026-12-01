// The languages the app speaks. English is the source; any line a language doesn't have falls
// back to English. The website keeps the same list in frontend/src/lib/i18n/languages.js.
export type LanguageCode = 'en' | 'es' | 'pt' | 'fr' | 'de' | 'hi' | 'ko' | 'ja';

export const LANGUAGES: { code: LanguageCode; label: string; english: string }[] = [
  { code: 'en', label: 'English', english: 'English' },
  { code: 'es', label: 'Español', english: 'Spanish' },
  { code: 'pt', label: 'Português', english: 'Portuguese' },
  { code: 'fr', label: 'Français', english: 'French' },
  { code: 'de', label: 'Deutsch', english: 'German' },
  { code: 'hi', label: 'हिन्दी', english: 'Hindi' },
  { code: 'ko', label: '한국어', english: 'Korean' },
  { code: 'ja', label: '日本語', english: 'Japanese' },
];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

/** "pt-BR" -> "pt"; anything not offered -> null. */
export function matchLanguage(tag: string | null | undefined): LanguageCode | null {
  if (!tag) return null;
  const base = String(tag).toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.some((l) => l.code === base) ? (base as LanguageCode) : null;
}
