// The visualizer in the app: the same styles as the website, drawn by the website's own code in a
// WebView (components/visualizer-preview.tsx), so a video made on the phone matches the site.

export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || 'https://www.sendmybeat.com').replace(/\/$/, '');

export type CenterFill = 'image' | 'color' | 'transparent';

/** The look and effect controls. Unset means the style's own preset value (see presetLook). */
export type VizLook = {
  /** What's in the middle of styles with a centre. */
  center: CenterFill;
  centerColor: string;
  /** Outline around the logo. */
  outline: boolean;
  /** Artwork zoom on the kick, 0 to 1. */
  zoom: number;
  /** Dark corners. */
  vignette: boolean;
  /** Artwork brightness, 0.2 to 1. */
  brightness: number;
  /** Older styles only: stars, shake, flash on hard hits, rainbow colours. */
  stars: boolean;
  shake: number;
  flash: boolean;
  rainbow: boolean;
  /** New styles only: a soft dark outline so they read on any artwork, 0 to 1. */
  shadow: number;
  /** New styles only: glow in the main colour, 0 to 1. */
  glow: number;
  /** New styles only: 0.2 to 1. */
  opacity: number;
  /** New styles only: line thickness, 0.5x to 3x. */
  thickness: number;
  /** Any style: size, 0.3x to 2.5x. */
  size: number;
  /** Any style: where it sits, in half-frames from its usual place (1 = its centre on the right or bottom edge). */
  x: number;
  y: number;
  /** Any style: turned this many degrees, -180 to 180. */
  rot: number;
};

export type VizSettings = Partial<VizLook> & {
  enabled: boolean;
  mode: string;
  /** Main colour, #rrggbb. */
  color: string;
  /** Second colour (Pro styles), or glow colour (older styles), #rrggbb. */
  color2: string;
  /** Reactivity, 0.5 to 2. */
  intensity: number;
  /** Contour (the text style): the text (unset: "PROD. <producer name>"), font family (one of TEXT_FONTS), fill, and
   *  the gradient's bottom colour. They stay when you switch styles. */
  text?: string;
  font?: string;
  textFill?: TextFill;
  textColor2?: string;
};

export type TextFill = 'solid' | 'gradient';

export const VIZ_DEFAULTS: VizSettings = { enabled: false, mode: 'circle', color: '#ffffff', color2: '#4c8dff', intensity: 1 };

export type VizStyle = { mode: string; name: string; pro: boolean; icon: boolean };

// Same ids and order as VISUALIZER_STYLES in frontend/src/lib/constants.js.
export const VIZ_STYLES: VizStyle[] = [
  { mode: 'circle', name: 'NCS', pro: false, icon: true },
  { mode: 'monstercat', name: 'Monstercat', pro: false, icon: true },
  { mode: 'spectrum', name: 'Spectrum', pro: false, icon: true },
  { mode: 'proximity', name: 'Proximity', pro: false, icon: true },
  { mode: 'halo', name: 'Halo', pro: false, icon: true },
  { mode: 'lens', name: 'Lens', pro: false, icon: true },
  { mode: 'mirror', name: 'Mirror', pro: false, icon: false },
  { mode: 'scatter', name: 'Scatter', pro: false, icon: true },
  { mode: 'ridgeline', name: 'Ridgeline', pro: true, icon: true },
  { mode: 'ring-ridges', name: 'Ring Ridges', pro: true, icon: true },
  { mode: 'dust', name: 'Dust', pro: true, icon: true },
  { mode: 'dot-record', name: 'Dot Record', pro: true, icon: true },
  { mode: 'dot-rings', name: 'Dot Rings', pro: true, icon: true },
  { mode: 'jelly-dots', name: 'Jelly Dots', pro: true, icon: true },
  { mode: 'jelly', name: 'Jelly', pro: true, icon: true },
  { mode: 'wake', name: 'Wake', pro: true, icon: true },
  { mode: 'dot-terrain', name: 'Dot Terrain', pro: true, icon: true },
  { mode: 'terrain', name: 'Terrain', pro: true, icon: true },
  { mode: 'lattice', name: 'Lattice', pro: true, icon: true },
  { mode: 'sphere', name: 'Sphere', pro: true, icon: true },
  { mode: 'silk', name: 'Silk', pro: true, icon: true },
  { mode: 'contour', name: 'Contour', pro: true, icon: true },
];

// Retired styles and the style that took each one's place (RETIRED_MODES in frontend/src/lib/viz2/index.js).
const RETIRED: Record<string, string> = { blob: 'halo', dots: 'scatter', wave: 'lens', turntable: 'sphere', waterfall: 'wake', groove: 'lattice', 'analyzer-dots': 'dust', 'terrain-sun': 'silk' };
export const currentMode = (mode: string) => RETIRED[mode] ?? mode;

export const isProStyle = (mode: string) => VIZ_STYLES.some((st) => st.mode === mode && st.pro);

// What each style can change, the same split the website's Visualizer section makes
// (frontend/src/components/upload-studio/VisualizerSettings.js).
const LEGACY = new Set(['mirror']);
const COVER = new Set(['ring-ridges', 'dot-record', 'dot-rings', 'jelly-dots', 'jelly', 'lattice', 'sphere', 'circle', 'halo', 'scatter']);
/** The older styles, with stars, shake, flash and rainbow colours. */
export const isLegacyStyle = (mode: string) => LEGACY.has(mode);
/** Styles with your logo or artwork in the middle. */
export const hasCenter = (mode: string) => COVER.has(mode);

// Each style's starting look, copied from VISUALIZER_PRESETS and DEFAULT_VISUALIZER_SETTINGS in
// frontend/src/lib/constants.js, so the controls show what the style really does before you touch them.
const BASE_LOOK: VizLook = {
  center: 'color',
  centerColor: '#ffffff',
  outline: true,
  zoom: 0,
  vignette: false,
  brightness: 1,
  stars: true,
  shake: 1,
  flash: false,
  rainbow: false,
  shadow: 0.5,
  glow: 0,
  opacity: 1,
  thickness: 1,
  size: 1,
  x: 0,
  y: 0,
  rot: 0,
};
const PRO_LOOK: Partial<VizLook> = { center: 'image', outline: true, stars: false, shake: 0, flash: false, rainbow: false };
const STYLE_LOOK: Record<string, Partial<VizLook>> = {
  circle: { stars: true, shake: 0.1, center: 'image', outline: true, zoom: 0.5 },
  spectrum: { stars: true },
  proximity: { stars: true, shake: 0, zoom: 0.4, vignette: true },
  halo: { stars: false, shake: 0, center: 'image', outline: true, zoom: 0.4 },
  lens: { stars: false, shake: 0, zoom: 0.4 },
  mirror: { stars: false, shake: 0, zoom: 0.5 },
  scatter: { stars: false, shake: 0, center: 'image', outline: true, zoom: 0.4 },
  // Premium styles that change something from PRO_LOOK.
  sphere: { zoom: 0.4 },
  wake: { zoom: 0.4 },
  lattice: { zoom: 0.4 },
  contour: { zoom: 0.4 },
};
export function presetLook(mode: string): VizLook {
  return { ...BASE_LOOK, ...(isProStyle(mode) ? PRO_LOOK : null), ...STYLE_LOOK[mode] };
}
/** The look as it will render: your changes over the style's preset. */
export function lookOf(viz: VizSettings): VizLook {
  const base = presetLook(viz.mode);
  const out = { ...base };
  for (const key of Object.keys(base) as (keyof VizLook)[]) {
    if (viz[key] !== undefined) (out as Record<string, unknown>)[key] = viz[key];
  }
  return out;
}
/** Colours a style starts with when you pick it. */
export function presetColours(mode: string) {
  if (isProStyle(mode)) return { color: '#8bffd0', color2: '#4c8dff' };
  return { color: '#ffffff', color2: LEGACY.has(mode) ? '#8cc8ff' : '#4c8dff' };
}
/** Picking a style resets it to its recommended look, like the website. */
export function pickStyle(viz: VizSettings, mode: string): VizSettings {
  // Shadow, glow, opacity, thickness and size are about your artwork, so they stay when you switch.
  const keep = {
    shadow: viz.shadow, glow: viz.glow, opacity: viz.opacity, thickness: viz.thickness, size: viz.size,
    // Contour's text settings are yours too.
    text: viz.text, font: viz.font, textFill: viz.textFill, textColor2: viz.textColor2,
  };
  return { enabled: viz.enabled, mode, intensity: 1, ...presetColours(mode), ...keep };
}
// ---- Contour, the text style: your text in one of 20 fonts (the website's list, R10FONTS in
// frontend/src/lib/viz2/styles.js; the page in the WebView loads the font and draws it).
export const TEXT_FONTS: { name: string; family: string }[] = [
  { name: 'Clean', family: 'Inter' },
  { name: 'Condensed', family: 'Anton' },
  { name: 'Extended', family: 'Syne' },
  { name: 'Techno', family: 'Orbitron' },
  { name: 'Old English', family: 'UnifrakturMaguntia' },
  { name: 'Metal', family: 'Metal Mania' },
  { name: 'Graffiti', family: 'Sedgwick Ave Display' },
  { name: 'Street Sign', family: 'Bungee' },
  { name: 'Luxury Serif', family: 'Playfair Display' },
  { name: 'Roman', family: 'Cinzel' },
  { name: 'Rounded', family: 'Fredoka' },
  { name: 'Brush', family: 'Kaushan Script' },
  { name: 'Retro Script', family: 'Pacifico' },
  { name: 'Mono', family: 'Space Mono' },
  { name: 'Pixel', family: 'Press Start 2P' },
  { name: 'Stencil', family: 'Black Ops One' },
  { name: 'Seventies', family: 'Shrikhand' },
  { name: 'Drip', family: 'Rubik Wet Paint' },
  { name: 'Slab', family: 'Alfa Slab One' },
  { name: 'Deco', family: 'Righteous' },
];
export const TEXT_MAX_LENGTH = 40;
export const TEXT_PLACEHOLDER = 'PROD. YOURNAME';
export const TEXT_COLOURS_2 = ['#7cf5ff', '#4c8dff', '#ff5c8a', '#ffb547', '#b48cff', '#ffffff', '#000000'];
export const isTextStyle = (mode: string) => currentMode(mode) === 'contour';
type Producer = { username?: string; needs_producer_name?: boolean } | null | undefined;
/** "PROD. NAME" from the producer name, or '' before one is picked. */
export function producerText(user: Producer) {
  const name = user && !user.needs_producer_name ? (user.username ?? '').trim() : '';
  return name ? `PROD. ${name.toUpperCase()}`.slice(0, TEXT_MAX_LENGTH) : '';
}
/** Contour's settings as the page gets them (the page checks them again). */
export function textSettingsOf(viz: VizSettings, user: Producer) {
  return {
    text: (viz.text ?? producerText(user)).slice(0, TEXT_MAX_LENGTH),
    font: viz.font && TEXT_FONTS.some((f) => f.family === viz.font) ? viz.font : TEXT_FONTS[0].family,
    textFill: (viz.textFill === 'gradient' ? 'gradient' : 'solid') as TextFill,
    textColor2: viz.textColor2 ?? TEXT_COLOURS_2[0],
  };
}

export const iconUrl = (mode: string) => `${SITE_URL}/visualizer-icons/${mode}.png`;

/** Colours a tap away (the phone has no colour picker). The first is each style's default. */
export const COLOURS = ['#ffffff', '#8bffd0', '#4c8dff', '#ff5c8a', '#ffb547', '#b48cff', '#000000'];
export const COLOURS_2 = ['#4c8dff', '#8bffd0', '#8cc8ff', '#ffffff', '#ff5c8a', '#ffb547', '#b48cff'];

// ---- The preview renders the video; publish() asks it to through this hook.
export type BakeProgress = { stage: 'rendering' | 'uploading'; value: number };
/** watermark: draw the watermark into the video, so the server copies it instead of re-encoding it. */
export type Baker = (
  fps: '30' | '60',
  onProgress: (p: BakeProgress) => void,
  watermark?: boolean,
) => Promise<{ fileId: string; fps: number }>;
let baker: Baker | null = null;
export const setBaker = (next: Baker | null) => {
  baker = next;
};
export const getBaker = () => baker;

// ---- Where the beat player is, so the preview moves with it.
type Clock = { t: number; playing: boolean };
const clockListeners = new Set<(c: Clock) => void>();
let clock: Clock = { t: 0, playing: false };
export function reportPlayer(t: number, playing: boolean) {
  clock = { t, playing };
  clockListeners.forEach((l) => l(clock));
}
export function onPlayer(listener: (c: Clock) => void) {
  clockListeners.add(listener);
  listener(clock);
  return () => {
    clockListeners.delete(listener);
  };
}
