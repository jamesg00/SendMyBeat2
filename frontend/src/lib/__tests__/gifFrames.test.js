import { looksLikeGif, openAnimatedGif } from "@/lib/gifFrames";

const bytes = (text) => Uint8Array.from(text, (ch) => ch.charCodeAt(0));

// A stand-in for the browser's ImageDecoder: frames with set durations (in microseconds).
function installFakeDecoder(durations, { animated = true } = {}) {
  const decoded = [];
  class FakeImageDecoder {
    static isTypeSupported = async () => true;
    constructor() {
      this.tracks = {
        ready: Promise.resolve(),
        selectedTrack: { frameCount: durations.length, animated },
      };
      this.completed = Promise.resolve();
      this.closed = false;
    }
    async decode({ frameIndex }) {
      decoded.push(frameIndex);
      return { image: { displayWidth: 40, displayHeight: 30, duration: durations[frameIndex], close: () => {} } };
    }
    close() {
      this.closed = true;
    }
  }
  window.ImageDecoder = FakeImageDecoder;
  return decoded;
}

const gifBlob = () => new Blob([bytes("GIF89a....")], { type: "image/gif" });

beforeEach(() => {
  jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ({ clearRect() {}, drawImage() {} }));
});

afterEach(() => {
  delete window.ImageDecoder;
});

describe("looksLikeGif", () => {
  it("knows a GIF by its first bytes", () => {
    expect(looksLikeGif(bytes("GIF89a!").buffer)).toBe(true);
    expect(looksLikeGif(bytes("GIF87a!").buffer)).toBe(true);
    expect(looksLikeGif(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]).buffer)).toBe(false);
  });
});

describe("openAnimatedGif", () => {
  it("gives nothing when the browser can't decode frames", async () => {
    expect(await openAnimatedGif(gifBlob())).toBeNull();
  });

  it("gives nothing for a single-frame GIF or a picture that isn't a GIF", async () => {
    installFakeDecoder([100_000], { animated: false });
    expect(await openAnimatedGif(gifBlob())).toBeNull();
    installFakeDecoder([100_000, 100_000]);
    expect(await openAnimatedGif(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0])]))).toBeNull();
  });

  it("steps through the frames by the video's clock and loops", async () => {
    installFakeDecoder([100_000, 200_000, 100_000]); // 0.4 s loop
    const gif = await openAnimatedGif(gifBlob());
    expect(gif).not.toBeNull();
    expect([gif.width, gif.height, gif.frameCount]).toEqual([40, 30, 3]);
    expect(await gif.frameAt(0)).toBe(0);
    expect(await gif.frameAt(0.05)).toBe(0);
    expect(await gif.frameAt(0.1)).toBe(1);
    expect(await gif.frameAt(0.29)).toBe(1);
    expect(await gif.frameAt(0.3)).toBe(2);
    expect(await gif.frameAt(0.4)).toBe(0); // looped
    expect(await gif.frameAt(0.55)).toBe(1);
    expect(await gif.frameAt(10.05)).toBe(0); // 10.05 s is 0.05 s into the 26th loop
    gif.close();
  });

  it("plays frames marked too short at 100 ms, like browsers do", async () => {
    installFakeDecoder([0, 10_000]);
    const gif = await openAnimatedGif(gifBlob());
    expect(await gif.frameAt(0.09)).toBe(0);
    expect(await gif.frameAt(0.1)).toBe(1);
    expect(await gif.frameAt(0.2)).toBe(0);
  });

  it("goes back to the start when asked for an earlier time", async () => {
    installFakeDecoder([100_000, 100_000]);
    const gif = await openAnimatedGif(gifBlob());
    expect(await gif.frameAt(0.15)).toBe(1);
    expect(await gif.frameAt(0.02)).toBe(0);
  });

  it("answers overlapping calls in order", async () => {
    installFakeDecoder([100_000, 100_000, 100_000]);
    const gif = await openAnimatedGif(gifBlob());
    const results = await Promise.all([gif.frameAt(0.25), gif.frameAt(0.05), gif.frameAt(0.15)]);
    expect(results).toEqual([2, 0, 1]);
  });
});
