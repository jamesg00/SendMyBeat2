export const AUDIO_EXTENSIONS = [".mp3", ".wav", ".m4a", ".flac", ".ogg"];
export const AUDIO_MIME_TYPES = ["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/flac", "audio/ogg"];
export const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".heic", ".heif"];
export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/heic", "image/heif"];

/** YouTube render frame rate presets (must match backend YOUTUBE_RENDER_FPS_ALLOWED). */
export const VIDEO_RENDER_FPS_OPTIONS = [
  {
    value: "2",
    label: "2 fps — Fastest",
    description: "Best for static cover art. Uploads finish much faster (TunesToTube-style).",
  },
  {
    value: "30",
    label: "30 fps — Medium",
    description: "Smooth GIFs and scrolling watermark (up to 30 fps). Still covers stay fast at 2 fps.",
  },
  {
    value: "60",
    label: "60 fps — High quality",
    description: "Smoothest visualizer and watermark scroll; slowest encode. GIFs still mux at up to 30 fps.",
  },
];

export const DEFAULT_VIDEO_RENDER_FPS = "2";

export const DEFAULT_VISUALIZER_SETTINGS = {
  bars: 128,
  intensity: 1,
  particleIntensity: 1,
  monstercatParticleSpeed: 1,
  monstercatParticleSize: 1,
  monstercatParticleCount: 900,
  monstercatGlow: 15,
  monstercatSpacing: 2,
  rotateSpeed: 0.002,
  radius: 0.23,
  maxBarLength: 0.18,
  trailsEnabled: true,
  particleEnabled: true,
  monstercatParticleEnabled: false,
  mode: "circle",
  shakeIntensity: 1,
  multiColorReactive: false,
  backgroundOpacity: 1,
  spectrumStyle: "fill",
  fillCenter: "color",
  fillCenterColor: "#ffffff",
  centerImageSpin: true,
  spectrumColor: "#ffffff",
  particleColor: "#8cc8ff",
  spectrumBorderEnabled: true,
  spectrumBorderWidth: 5,
  spectrumBorderColor: "#ffffff",
  monstercatYOffset: 0,
  lowSensitivity: 1,
  midSensitivity: 1,
  highSensitivity: 1,
  monstercatSmoothing: 0.35,
  // Spectrum Analyzer settings
  spectrumBarThickness: 4,
  spectrumGlow: 20,
  spectrumOpacity: 1.0,
  spectrumRgb: false,
  spectrumSmoothing: 0.3,
  spectrumMirror: true,
  // Effects (any style)
  fxZoomPulse: 0,
  fxFlash: false,
  fxVignette: false,
  // New styles: a soft dark outline so they read on any artwork, plus glow, opacity, line
  // thickness and size. The outline can't be seen on a plain black background.
  vizShadow: 0.5,
  vizGlow: 0,
  vizOpacity: 1,
  vizThickness: 1,
  vizSize: 1,
  // Where the visualizer sits: moved in half-frames and turned in degrees, around its own box.
  vizX: 0,
  vizY: 0,
  vizRot: 0,
  // Contour (the text style): the text (filled in with "PROD. <producer name>"), font family, fill and the gradient's
  // bottom colour. They stay when you switch styles.
  vizText: "",
  vizFont: "Inter",
  vizTextFill: "solid",
  vizTextColor2: "#7cf5ff",
};

export const VISUALIZER_PRESETS = {
  // Crisp bars around your logo with a soft halo and a star field flying out behind it.
  "ncs-clean": {
    mode: "circle",
    bars: 96,
    intensity: 0.95,
    particleEnabled: true,
    trailsEnabled: true,
    particleIntensity: 0.9,
    shakeIntensity: 0.1,
    radius: 0.19,
    maxBarLength: 0.17,
    multiColorReactive: false,
    spectrumStyle: "fill",
    fillCenter: "image",
    centerImageSpin: false,
    spectrumColor: "#ffffff",
    spectrumBorderEnabled: true,
    spectrumBorderColor: "#ffffff",
    fxZoomPulse: 0.5,
  },
  // Rounded bars from a centre line, with peak caps and a reflection.
  "spectrum-analyzer": {
    mode: "spectrum",
    bars: 128,
    intensity: 1.0,
    particleEnabled: true,
    trailsEnabled: true,
    particleIntensity: 0.45,
    spectrumBarThickness: 6,
    spectrumGlow: 16,
    spectrumOpacity: 1.0,
    spectrumRgb: false,
    spectrumSmoothing: 0.35,
    spectrumMirror: true,
    spectrumColor: "#ffffff",
    multiColorReactive: false,
  },
  "monstercat-tight": {
    mode: "monstercat",
    bars: 128,
    intensity: 0.9,
    multiColorReactive: false,
    monstercatSpacing: 1,
    monstercatYOffset: 0,
    monstercatGlow: 16,
    monstercatSmoothing: 0.42,
    monstercatParticleEnabled: true,
    monstercatParticleSpeed: 1,
    monstercatParticleSize: 1.1,
    monstercatParticleCount: 700,
  },
  // A solid ring around the logo that swells in and out with the music, with a thin line holding the last peak.
  halo: {
    mode: "halo",
    intensity: 1.0,
    particleEnabled: false,
    trailsEnabled: false,
    shakeIntensity: 0,
    multiColorReactive: false,
    fillCenter: "image",
    centerImageSpin: false,
    spectrumColor: "#ffffff",
    spectrumBorderEnabled: true,
    spectrumBorderColor: "#ffffff",
    fxZoomPulse: 0.4,
  },
  // Thin glowing lines from a centre line.
  proximity: {
    mode: "proximity",
    bars: 128,
    intensity: 1.0,
    particleEnabled: true,
    trailsEnabled: true,
    particleIntensity: 0.8,
    shakeIntensity: 0,
    multiColorReactive: false,
    spectrumColor: "#ffffff",
    fxZoomPulse: 0.4,
    fxVignette: true,
  },
  // A solid lens across the middle that swells with the bass, with a thin line holding the last peak.
  lens: {
    mode: "lens",
    intensity: 1.0,
    particleEnabled: false,
    trailsEnabled: false,
    shakeIntensity: 0,
    multiColorReactive: false,
    spectrumColor: "#ffffff",
    fxZoomPulse: 0.4,
  },
  // Bars on the top and bottom edges, leaving the artwork clear.
  "mirror-bars": {
    mode: "mirror",
    bars: 128,
    intensity: 0.95,
    particleEnabled: false,
    shakeIntensity: 0,
    multiColorReactive: false,
    spectrumColor: "#ffffff",
    fxZoomPulse: 0.5,
  },
  // Two rings of dots around the logo, flung outward on each kick.
  scatter: {
    mode: "scatter",
    intensity: 1.0,
    particleEnabled: false,
    trailsEnabled: false,
    shakeIntensity: 0,
    multiColorReactive: false,
    fillCenter: "image",
    centerImageSpin: false,
    spectrumColor: "#ffffff",
    spectrumBorderEnabled: true,
    spectrumBorderColor: "#ffffff",
    fxZoomPulse: 0.4,
  },
};

// The 14 premium styles (paid plans: Plus, and Pro which is the max plan). Each starts in mint and blue with the logo in the middle.
// The fourth entry, where there is one, is what that style's preset changes from the shared one.
const PRO_STYLE_LIST = [
  ["ridgeline", "Ridgeline", "Stacked lines of the spectrum"],
  ["ring-ridges", "Ring Ridges", "Spectrum rings around your logo"],
  // A bed of fine grains along a cord across the frame; every kick tosses the grains up to rain back down.
  ["dust", "Dust", "A bed of grains across the frame that leaps on every kick"],
  ["dot-record", "Dot Record", "A record of dots that spins"],
  ["dot-rings", "Dot Rings", "Rings of dots around your logo"],
  ["jelly-dots", "Jelly Dots", "A wobbling ring of dots"],
  ["jelly", "Jelly", "A soft ring that wobbles on the beat"],
  // A thick cord across the middle; each kick sends a wave rolling out to both edges, leaving fading afterimages.
  ["wake", "Wake", "A cord across the middle that ripples on every kick", { fxZoomPulse: 0.4 }],
  ["dot-terrain", "Dot Terrain", "A field of dots in 3D"],
  ["terrain", "Terrain", "Mountains made of your beat"],
  // A tumbling ball of evenly spaced dots around the logo; the dots light from the inside out and each kick sends a shock wave through it.
  ["lattice", "Lattice", "A tumbling ball of dots around your logo that lights up with the music", { fxZoomPulse: 0.4 }],
  // A slowly turning globe of dots around the logo that swells with the bass and spins on each kick.
  ["sphere", "Sphere", "A turning globe of dots around your logo", { fxZoomPulse: 0.4 }],
  // A bundle of fine threads across the middle that opens into a mirrored spectrum and fans wide on every kick.
  ["silk", "Silk", "Silk threads that fan open into a mirrored spectrum"],
  // Your producer name in a font you pick, with outline copies of it rising like contour lines with the spectrum.
  ["contour", "Contour", "Your producer name, wrapped by the spectrum like contour lines", { fxZoomPulse: 0.4 }],
];

for (const [mode, , , extra] of PRO_STYLE_LIST) {
  VISUALIZER_PRESETS[`pro-${mode}`] = {
    mode,
    intensity: 1,
    spectrumColor: "#8bffd0",
    particleColor: "#4c8dff",
    fillCenter: "image",
    fillCenterColor: "#ffffff",
    spectrumBorderEnabled: true,
    particleEnabled: false,
    trailsEnabled: false,
    multiColorReactive: false,
    shakeIntensity: 0,
    fxFlash: false,
    centerImageSpin: false,
    ...extra,
  };
}

/** Premium styles are for paying members (Plus or Pro). */
export const canUsePremiumVisualizers = (status) => Boolean(status?.is_subscribed);

// The styles shown in the Visualizer tab, in order. `preset` is applied when you pick one.
export const VISUALIZER_STYLES = [
  { mode: "circle", preset: "ncs-clean", name: "NCS", blurb: "Bars around your logo, with a soft afterimage" },
  { mode: "monstercat", preset: "monstercat-tight", name: "Monstercat", blurb: "Bars along the bottom with falling caps" },
  { mode: "spectrum", preset: "spectrum-analyzer", name: "Spectrum", blurb: "A clean line of the spectrum" },
  { mode: "proximity", preset: "proximity", name: "Proximity", blurb: "Lines that bend toward the beat" },
  { mode: "halo", preset: "halo", name: "Halo", blurb: "A solid ring that swells around your logo" },
  { mode: "lens", preset: "lens", name: "Lens", blurb: "A solid lens that swells with the bass" },
  { mode: "mirror", preset: "mirror-bars", name: "Mirror", blurb: "Bars top and bottom" },
  { mode: "scatter", preset: "scatter", name: "Scatter", blurb: "Dots around your logo, flung out on the kick" },
  ...PRO_STYLE_LIST.map(([mode, name, blurb]) => ({ mode, preset: `pro-${mode}`, name, blurb, premium: true })),
];
