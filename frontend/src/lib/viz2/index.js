// The new visualizers: 14 premium styles (Plus and Pro plans; Contour is the text style), with Sphere, Wake, Lattice, Dust and Silk in place of
// Turntable, Waterfall, Groove, Analyzer Dots and Terrain Sun, and the free ones: the redrawn NCS, Monstercat, Spectrum and Proximity, plus Halo, Lens and
// Scatter, which replace Trap, Wave and Dots. All of them draw from the beat engine's frame (engine.js).

import { STYLES, applyRuntime } from "./styles";

// Contour, the premium text style (your producer name in a font you pick, wrapped by the spectrum): its fonts and settings.
export { TEXT_FONTS, TEXT_PLACEHOLDER, TEXT_MAX_LENGTH, DEFAULT_TEXT_FONT, DEFAULT_TEXT_COLOR_2, loadTextFont, ensureTextFont, textStyleSettings, producerText } from "./fonts";

export const PREMIUM_MODES = [
  "ridgeline",
  "ring-ridges",
  "dust",
  "dot-record",
  "dot-rings",
  "jelly-dots",
  "jelly",
  "wake",
  "dot-terrain",
  "terrain",
  "lattice",
  "sphere",
  "silk",
  "contour",
];
const PREMIUM_SET = new Set(PREMIUM_MODES);

/** Styles with the cover (logo or artwork) in the middle. */
const COVER_SET = new Set(["ring-ridges", "dot-record", "dot-rings", "jelly-dots", "jelly", "lattice", "sphere", "circle", "scatter", "halo"]);

// Styles that were retired, and the style that took each one's place. A saved setting or an older
// phone app that still asks for one gets its replacement.
export const RETIRED_MODES = { blob: "halo", dots: "scatter", wave: "lens", turntable: "sphere", waterfall: "wake", groove: "lattice", "analyzer-dots": "dust", "terrain-sun": "silk" };
export const currentMode = (mode) => RETIRED_MODES[mode] || mode;

export const isV2Mode = (mode) => Object.prototype.hasOwnProperty.call(STYLES, mode);
// A retired premium style (Turntable, Waterfall, Groove, Analyzer Dots, Terrain Sun) is still premium: it draws as
// Sphere, Wake, Lattice, Dust or Silk.
export const isPremiumMode = (mode) => PREMIUM_SET.has(currentMode(mode));
export const v2HasCover = (mode) => COVER_SET.has(mode);

/** "r, g, b" (the drawing options' colour format) to [r, g, b]. */
export const rgbArray = (text, fallback = null) => {
  if (!text) return fallback;
  const parts = String(text).split(",").map((v) => Number(v.trim()));
  return parts.length === 3 && parts.every((v) => Number.isFinite(v)) ? parts : fallback;
};

/** Draw one frame of a new style. `runtime` carries colours, cover and sizes (see applyRuntime). */
export function drawV2(ctx, mode, w, h, frame, state, dt, runtime) {
  applyRuntime(runtime);
  STYLES[mode].draw(ctx, w, h, frame, state, dt);
}

// Where each style sits on the frame at its normal size, as fractions of the frame: centre (cx, cy)
// and size (w, h). Moving, rotating and resizing a visualizer happens around this box, and the
// preview's move handles draw it. Styles not listed fill the whole frame.
const BOXES = {
  monstercat: { cx: 0.5, cy: 0.685, w: 1, h: 0.45 },
  spectrum: { cx: 0.5, cy: 0.515, w: 0.8, h: 0.55 },
  proximity: { cx: 0.5, cy: 0.5, w: 0.72, h: 0.56 },
  mirror: { cx: 0.5, cy: 0.5, w: 1, h: 1 },
  lens: { cx: 0.5, cy: 0.5, w: 0.92, h: 0.46 },
  contour: { cx: 0.5, cy: 0.5, w: 0.8, h: 0.5 },
};
const RING_MODES = COVER_SET;

/**
 * The style's box at size 1 in frame fractions. Ring styles are a square around the middle, as big
 * as the logo plus the bars' reach (radius and reach are fractions of the frame's short side).
 */
export function vizBox(mode, w = 16, h = 9, { radius = 0.19, reach = 0.2 } = {}) {
  mode = currentMode(mode);
  if (BOXES[mode]) return BOXES[mode];
  if (RING_MODES.has(mode)) {
    const side = Math.min(w, h) * Math.min(1, 2 * (radius + reach) + 0.06);
    return { cx: 0.5, cy: 0.5, w: Math.min(1, side / w), h: Math.min(1, side / h) };
  }
  return { cx: 0.5, cy: 0.5, w: 1, h: 1 };
}

export const VIZ_SIZE_MIN = 0.3;
export const VIZ_SIZE_MAX = 2.5;
export const VIZ_POS_LIMIT = 1.5;
