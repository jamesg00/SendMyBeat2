// Animated scene backgrounds for Upload Studio: night skylines graded to one colour, in the
// style of NCS uploads, that pulse with the beat. The drawing code (scenes.js, about 200 KB) is
// loaded only when someone picks one, so the studio itself doesn't get heavier.
//
// A background choice is stored in the same `backgroundColor` state as black / white / blurred,
// as "scene:<id>". The scene is drawn in the browser into the visual video before upload, so the
// server only ever sees a plain colour.

/** Set to true to keep the animated backgrounds for paid plans only. */
export const SCENE_BACKGROUNDS_PAID_ONLY = false;

// n is the wallpaper's number from the picking rounds; swatch is a small CSS preview.
export const SCENE_BACKGROUNDS = [
  { id: "moonlit-span", n: 61, label: "Moonlit Span", swatch: "linear-gradient(180deg,#02060f 0%,#0b2a6b 55%,#06142e 100%)" },
  { id: "fireworks-bay", n: 64, label: "Fireworks Bay", swatch: "linear-gradient(180deg,#020a0c 0%,#0d3b3f 55%,#03100f 100%)" },
  { id: "rain-bay", n: 65, label: "Rain Bay", swatch: "linear-gradient(180deg,#03100f 0%,#14473f 55%,#041412 100%)" },
  { id: "coral-tide", n: 66, label: "Coral Tide", swatch: "linear-gradient(180deg,#14063a 0%,#c0249a 55%,#2a0a4a 100%)" },
  { id: "veiled-moon", n: 67, label: "Veiled Moon", swatch: "linear-gradient(180deg,#040a1c 0%,#16306a 55%,#050b1c 100%)" },
  { id: "teal-strait", n: 69, label: "Teal Strait", swatch: "linear-gradient(180deg,#05332c 0%,#1fae86 40%,#062420 100%)" },
  { id: "gilded-bay", n: 70, label: "Gilded Bay", swatch: "linear-gradient(180deg,#3a2c9e 0%,#22b08a 45%,#0a1f1a 100%)" },
  { id: "starburst-strait", n: 71, label: "Starburst Strait", swatch: "linear-gradient(180deg,#03081a 0%,#1a3d8a 55%,#061430 100%)" },
  { id: "coral-rain", n: 72, label: "Coral Rain", swatch: "linear-gradient(180deg,#1a1060 0%,#d0287e 60%,#2a0a3a 100%)" },
  { id: "snowlit-bay", n: 73, label: "Snowlit Bay", swatch: "linear-gradient(180deg,#040c22 0%,#1d4290 55%,#061230 100%)" },
];

// Pictures of each scene, rendered from scenes.js (one frame, 4.6 s in) and kept in public/scenes:
// a small one for the pickers and a 1280x720 still that stands in as the artwork file when a
// producer picks a scene instead of uploading a picture.
const PUBLIC_URL = (typeof process !== "undefined" && process.env && process.env.PUBLIC_URL) || "";
export const sceneThumbUrl = (id) => `${PUBLIC_URL}/scenes/${id}-thumb.webp`;
export const sceneStillUrl = (id) => `${PUBLIC_URL}/scenes/${id}.jpg`;
/** CSS background for a scene tile: the rendered picture, with the colour swatch under it. */
export const sceneTileBackground = (scene) => `url("${sceneThumbUrl(scene.id)}") center / cover no-repeat, ${scene.swatch}`;

export const SCENE_PREFIX = "scene:";
export const sceneValue = (id) => `${SCENE_PREFIX}${id}`;
export const isSceneBackground = (value) => typeof value === "string" && value.startsWith(SCENE_PREFIX);
export const sceneById = (value) => {
  const id = isSceneBackground(value) ? value.slice(SCENE_PREFIX.length) : value;
  return SCENE_BACKGROUNDS.find((s) => s.id === id) || null;
};

let scenesModule = null;
/** Loads the drawing code once. Resolves to the draw function for that background. */
export async function loadSceneDraw(value) {
  const meta = sceneById(value);
  if (!meta) throw new Error(`Unknown background ${value}`);
  if (!scenesModule) scenesModule = import("./scenes");
  const { SCENES } = await scenesModule;
  const scene = SCENES.find((s) => s.n === meta.n);
  if (!scene) throw new Error(`Background ${meta.id} is missing from scenes.js`);
  return scene.draw;
}

const DEFAULT_BPM = 140;
const KICK_POS = [0, 0.75, 1.5, 2.5, 3.25];

/**
 * The beat state the scenes read. With a beat-engine frame (`frame`, from BeatTrack.fillStep or
 * fillAtTime) the kick, snare, hats and energy come from the real beat; without one, a steady
 * pattern at the beat's BPM stands in (used while the preview is paused).
 */
export function sceneBeatState(t, bpm, frame, out = {}) {
  const tempo = Number(bpm) > 40 && Number(bpm) < 260 ? Number(bpm) : DEFAULT_BPM;
  const b = Math.max(0, t) * tempo / 60;
  const beat = Math.floor(b);
  out.t = t;
  out.bpm = tempo;
  out.beat = beat;
  out.phase = b - beat;
  out.bar = Math.floor(b % 4);
  if (frame) {
    const clamp01 = (v) => (v > 1 ? 1 : v > 0 ? v : 0);
    out.kick = clamp01(frame.kick || 0);
    out.snare = clamp01(frame.snare || 0);
    out.hat = clamp01((frame.hat || 0) * 0.8);
    out.bass = clamp01(0.3 + 0.5 * (frame.low || 0) + 0.4 * out.kick);
    out.level = clamp01(0.35 + 0.5 * (frame.energy || 0) + 0.25 * out.kick + 0.1 * out.snare);
  } else {
    // Gentle stand-in: the same shape as a 4/4 trap pattern, at a third of the strength.
    const barPos = b % 4;
    let kick = 0;
    for (const k of KICK_POS) {
      let d = barPos - k;
      if (d < 0) d += 4;
      kick = Math.max(kick, Math.exp(-d * 5));
    }
    const snare = Math.exp((-((barPos - 2 + 4) % 4)) * 6);
    out.kick = kick * 0.35;
    out.snare = snare * 0.35;
    out.hat = Math.exp(-((b * 2) % 1) * 10) * 0.25;
    out.bass = 0.35 + 0.2 * out.kick;
    out.level = 0.4 + 0.15 * out.kick;
  }
  return out;
}

const makeCanvas = (w, h) => {
  const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/**
 * Draws one scene into its own canvas. The scenes build their city over a few frames and cache it
 * per size, so keep one renderer per output and call render() every frame.
 * `maxWidth` caps the drawing size (the look is soft, so 960 px scaled up costs a quarter as much
 * as 1920 px and looks the same in the video).
 */
export class SceneRenderer {
  constructor(draw, { maxWidth = 960 } = {}) {
    this.draw = draw;
    this.maxWidth = maxWidth;
    this.canvas = null;
    this.ctx = null;
    this.cache = {};
    this.key = "";
  }

  /** Size the drawing canvas for an output of w x h; returns it. */
  resize(w, h) {
    const k = Math.min(1, this.maxWidth / Math.max(1, w));
    const dw = Math.max(2, Math.round(w * k));
    const dh = Math.max(2, Math.round(h * k));
    const key = `${dw}x${dh}`;
    if (key !== this.key) {
      this.key = key;
      this.canvas = makeCanvas(dw, dh);
      this.ctx = this.canvas.getContext("2d");
      this.cache = {};
    }
    return this.canvas;
  }

  /** Draw the scene at time t (seconds) with beat state A into the renderer's own canvas. */
  render(w, h, t, A) {
    const canvas = this.resize(w, h);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    this.draw(ctx, canvas.width, canvas.height, t, this.cache, A);
    return canvas;
  }

  /**
   * Run the first frames before time `t0` so the city is fully built and faded in when the video
   * starts (the scenes spread their heavy setup over several frames).
   */
  warmUp(w, h, t0 = 0, bpm) {
    const A = {};
    for (let i = 0; i < 45; i += 1) {
      const t = t0 - 1.5 + i / 30;
      this.render(w, h, t, sceneBeatState(Math.max(0, t), bpm, null, A));
    }
  }

  /** Draw the current frame onto ctx, filling w x h. */
  paint(ctx, w, h, t, A) {
    const canvas = this.render(w, h, t, A);
    ctx.drawImage(canvas, 0, 0, w, h);
  }
}
