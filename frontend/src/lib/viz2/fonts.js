// The text style (Contour): its fonts and settings.
//
// The 20 fonts (R10FONTS, generated into styles.js from the prototype) are Google Fonts under the SIL Open Font
// License, self-hosted in public/fonts/contour (latin and latin-ext woff2 files, licence in OFL.txt there), so the
// page's Content-Security-Policy (font-src 'self') needs nothing new. A font is fetched only when it's picked.

import { R10FONTS } from "./styles";

/** The fonts the picker offers: friendly name, CSS family and weight. The first is the default. */
export const TEXT_FONTS = R10FONTS.map(({ name, family, weight }) => ({ name, family, weight }));
export const DEFAULT_TEXT_FONT = TEXT_FONTS[0].family;
export const TEXT_MAX_LENGTH = 40;
/** What the style shows when there's no text (and the text field's placeholder). */
export const TEXT_PLACEHOLDER = "PROD. YOURNAME";
export const DEFAULT_TEXT_COLOR_2 = "#7cf5ff";

const FONT_BY_FAMILY = new Map(TEXT_FONTS.map((f) => [f.family, f]));
export const isTextFont = (family) => FONT_BY_FAMILY.has(family);

/** Text as the style draws it: one line of plain text, at most TEXT_MAX_LENGTH characters. */
export const cleanText = (text) =>
  Array.from(
    Array.from(String(text ?? ""), (ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch))
      .join("")
      .replace(/\s+/g, " ")
      .trim(),
  )
    .slice(0, TEXT_MAX_LENGTH)
    .join("")
    .trim();

/** The text style's four settings, checked: text, font family, "solid" or "gradient", and the gradient's bottom colour. */
export function textStyleSettings(s = {}) {
  return {
    vizText: cleanText(s.vizText),
    vizFont: isTextFont(s.vizFont) ? s.vizFont : DEFAULT_TEXT_FONT,
    vizTextFill: s.vizTextFill === "gradient" ? "gradient" : "solid",
    vizTextColor2: /^#[0-9a-f]{6}$/i.test(String(s.vizTextColor2 || "")) ? s.vizTextColor2 : DEFAULT_TEXT_COLOR_2,
  };
}

/** The default text for a producer: "PROD. NAME" from their producer name, or "" when there isn't one yet. */
export function producerText(user) {
  const name = user && !user.needs_producer_name ? String(user.username || "").trim() : "";
  return name ? cleanText(`PROD. ${name.toUpperCase()}`) : "";
}

// Google Fonts' latin and latin-ext ranges; a browser fetches a file only when the text has a character in its range.
const LATIN = "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const LATIN_EXT = "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF";
// These two have no latin-ext file on Google Fonts.
const LATIN_ONLY = new Set(["Orbitron", "UnifrakturMaguntia"]);
const slug = (family) => family.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export const fontFileUrl = (font, subset = "latin") => `/fonts/contour/${slug(font.family)}-${font.weight}-${subset}.woff2`;

const registered = new Set();
/** Add the font's faces to the page once (nothing is downloaded until something asks for the font). */
function register(font) {
  if (registered.has(font.family)) return true;
  if (typeof document === "undefined" || !document.fonts || typeof FontFace === "undefined") return false;
  const subsets = LATIN_ONLY.has(font.family) ? [["latin", LATIN]] : [["latin", LATIN], ["latin-ext", LATIN_EXT]];
  for (const [subset, unicodeRange] of subsets) {
    document.fonts.add(new FontFace(font.family, `url(${fontFileUrl(font, subset)}) format("woff2")`, { weight: String(font.weight), style: "normal", unicodeRange, display: "swap" }));
  }
  registered.add(font.family);
  return true;
}

/**
 * Load the font for `text` (the files its characters need) and resolve true once the canvas can draw with it, or
 * false when it can't be loaded (no FontFace support, offline) or takes longer than `timeoutMs`; the style then
 * draws in its fallback font rather than waiting forever.
 */
export function loadTextFont(family, text = "", timeoutMs = 8000) {
  const font = FONT_BY_FAMILY.get(family) || FONT_BY_FAMILY.get(DEFAULT_TEXT_FONT);
  try {
    if (!register(font)) return Promise.resolve(false);
    const sample = cleanText(text) || TEXT_PLACEHOLDER;
    const load = document.fonts.load(`${font.weight} 48px "${font.family}"`, sample).then((faces) => faces.length > 0, () => false);
    const timeout = new Promise((resolve) => setTimeout(() => resolve(false), timeoutMs));
    return Promise.race([load, timeout]);
  } catch {
    return Promise.resolve(false);
  }
}

/** For drawing options (buildVisualizerOptions): load the text style's font when that's the style; true otherwise. */
export const ensureTextFont = (options) =>
  options && options.mode === "contour" ? loadTextFont(options.vizFont, options.vizText) : Promise.resolve(true);
