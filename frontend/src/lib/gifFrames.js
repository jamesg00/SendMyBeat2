// Frames of an animated GIF, in order, for drawing the GIF behind the visualizer in a rendered
// video. A plain <img> can't be used for that: drawing it on a canvas gives one frame, and the
// export draws frames much faster than real time, so the GIF has to be stepped by the video's own
// clock. The browser's ImageDecoder decodes each frame (disposal and transparency included).

// Browsers play a GIF frame marked as shorter than this at 100 ms; do the same.
const MIN_FRAME_US = 20_000;
const DEFAULT_FRAME_US = 100_000;

/** Does this browser decode GIF frames itself? (Chrome, Edge, Firefox 133+, recent Safari.) */
export const canDecodeGifFrames = () => typeof window !== "undefined" && "ImageDecoder" in window;

/** Is this file (or name and type) a GIF? */
export const isGifFile = (file) =>
  Boolean(file) && (file.type === "image/gif" || String(file.name || "").toLowerCase().endsWith(".gif"));

/**
 * Opens an animated GIF. Resolves to null when it isn't one (a single frame), when the browser
 * can't decode GIF frames, or when anything fails; the caller then draws it as a still.
 *
 * The returned object has:
 *   width, height, frameCount
 *   canvas          the current frame, at the GIF's own size (draw it like an image)
 *   frameAt(t)      moves to the frame showing at t seconds (looping) and resolves to its index
 *   close()
 */
export async function openAnimatedGif(src) {
  if (!src || !canDecodeGifFrames()) return null;
  let decoder = null;
  try {
    if (window.ImageDecoder.isTypeSupported && !(await window.ImageDecoder.isTypeSupported("image/gif"))) return null;
    const data = src instanceof Blob ? src : await (await fetch(src)).blob();
    const bytes = await readBytes(data);
    if (!looksLikeGif(bytes)) return null;
    decoder = new window.ImageDecoder({ data: bytes, type: "image/gif" });
    await decoder.tracks.ready;
    await decoder.completed; // all of the data is here, so the frame count is final
    const track = decoder.tracks.selectedTrack;
    const frameCount = track?.frameCount || 0;
    if (!track?.animated || frameCount < 2) {
      decoder.close();
      return null;
    }

    const first = await firstFrame(decoder);
    const durationsUs = [frameDurationUs(first)];
    // Build one full duration cycle once, so seeking by time is O(1) frame decode instead of
    // O(number of skipped frames) on long, high-fps renders.
    for (let i = 1; i < frameCount; i += 1) {
      const { image } = await decoder.decode({ frameIndex: i });
      durationsUs.push(frameDurationUs(image));
      image.close();
    }
    return new GifFrames(decoder, frameCount, first, durationsUs);
  } catch (error) {
    console.warn("Couldn't read the GIF's frames; it will be a still.", error);
    try {
      decoder?.close();
    } catch {
      // already closed
    }
    return null;
  }
}

const readBytes = (blob) =>
  blob.arrayBuffer
    ? blob.arrayBuffer()
    : new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(blob);
      });

/** The file starts with GIF87a or GIF89a (whatever its name or type says). */
export const looksLikeGif = (bytes) => {
  const b = new Uint8Array(bytes, 0, Math.min(6, bytes.byteLength));
  return b.length === 6 && String.fromCharCode(...b).replace("87a", "89a") === "GIF89a";
};

async function firstFrame(decoder) {
  const { image } = await decoder.decode({ frameIndex: 0 });
  return image;
}

const frameDurationUs = (image) => {
  const d = Number(image?.duration);
  return Number.isFinite(d) && d >= MIN_FRAME_US ? d : DEFAULT_FRAME_US;
};

class GifFrames {
  constructor(decoder, frameCount, first, durationsUs) {
    this.decoder = decoder;
    this.frameCount = frameCount;
    this.width = first.displayWidth;
    this.height = first.displayHeight;
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext("2d");
    this.index = 0;
    this.durationsUs = Array.isArray(durationsUs) ? durationsUs.slice(0, frameCount) : [];
    if (this.durationsUs.length !== frameCount) this.durationsUs = new Array(frameCount).fill(DEFAULT_FRAME_US);
    this.endsUs = new Array(frameCount);
    let total = 0;
    for (let i = 0; i < frameCount; i += 1) {
      total += this.durationsUs[i];
      this.endsUs[i] = total;
    }
    this.totalUs = Math.max(DEFAULT_FRAME_US, total);
    this.busy = null;
    this.show(first);
  }

  show(image) {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.ctx.drawImage(image, 0, 0, this.width, this.height);
    image.close();
  }

  /** Moves to the frame showing at t seconds. Calls made while one is running wait for it. */
  frameAt(t) {
    const run = async () => {
      const rawUs = Math.max(0, t) * 1_000_000;
      const us = this.totalUs > 0 ? rawUs % this.totalUs : rawUs;
      let next = 0;
      while (next < this.endsUs.length && us >= this.endsUs[next]) next += 1;
      if (next >= this.frameCount) next = this.frameCount - 1;
      if (next !== this.index) {
        const { image } = await this.decoder.decode({ frameIndex: next });
        this.index = next;
        this.show(image);
      }
      return this.index;
    };
    this.busy = (this.busy || Promise.resolve()).then(run, run);
    return this.busy;
  }

  close() {
    try {
      this.decoder.close();
    } catch {
      // already closed
    }
  }
}
