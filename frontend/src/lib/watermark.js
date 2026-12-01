// The Upload Studio watermark, drawn into visualizer videos in the browser.
//
// The server sends the geometry and the text line as a picture (GET /api/youtube/watermark-spec),
// and the browser draws that picture, so the box, the text and the scroll match what the server
// would draw, pixel for pixel, whatever fonts this device has. The server checks a few frames;
// when the watermark is there it copies the video as is instead of re-encoding every frame, which
// is what made 60 fps uploads slow. If anything here fails, the video is rendered without it and
// the server adds the watermark itself, as before.

import axios from "axios";

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Watermark picture did not load"));
    img.src = src;
  });

/**
 * Fetches the watermark for this output size. Returns { spec, strip } or null when anything fails,
 * so the caller renders without a watermark and the server adds it.
 */
export async function prepareWatermark(api, width, height) {
  try {
    const response = await axios.get(`${api}/youtube/watermark-spec`, { params: { width, height }, timeout: 15000 });
    const spec = response?.data?.spec;
    if (!spec?.strip_png || !spec.font_available) return null;
    if (Number(spec.width) !== Number(width) || Number(spec.height) !== Number(height)) return null;
    const strip = await loadImage(spec.strip_png);
    if (typeof strip.decode === "function") await strip.decode().catch(() => {});
    return { spec, strip };
  } catch (error) {
    console.warn("Watermark unavailable here; the server will add it.", error);
    return null;
  }
}

/** How far the line has scrolled on frame n (integer maths, same as the server). */
export const watermarkOffset = (spec, frameIndex, fps) =>
  Math.floor((frameIndex * spec.speed) / fps) % Math.max(1, spec.period);

/** Draws the watermark for frame n onto a canvas the size of the video. */
export function drawWatermark(ctx, watermark, frameIndex, fps) {
  const { spec, strip } = watermark;
  const { box } = spec;
  const x = spec.text_x - watermarkOffset(spec, frameIndex, fps);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = `rgba(0, 0, 0, ${Number(spec.box_opacity ?? 0.6)})`;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  ctx.drawImage(strip, x, box.y);
  ctx.drawImage(strip, x + spec.period, box.y);
  ctx.restore();
}
