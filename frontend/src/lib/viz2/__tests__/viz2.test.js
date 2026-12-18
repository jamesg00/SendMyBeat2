import { Band, BeatEngine, createFrame, NB } from "../engine";
import { buildBeatTrack } from "../track";
import { STYLES, applyRuntime } from "../styles";

const SR = 48000;

/** A beat: 24 short low thumps in 10 s over quiet noise. */
function syntheticBeat(seconds = 10, pulses = 24) {
  const samples = new Float32Array(seconds * SR);
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;
  for (let i = 0; i < samples.length; i += 1) samples[i] = rand() * 0.004;
  const gap = seconds / pulses;
  for (let p = 0; p < pulses; p += 1) {
    const start = Math.floor((0.2 + p * gap) * SR);
    for (let i = 0; i < SR * 0.12; i += 1) {
      const t = i / SR;
      samples[start + i] += Math.sin(2 * Math.PI * 60 * t) * Math.exp(-t * 30) * 0.8;
    }
  }
  return { samples, sampleRate: SR, duration: seconds };
}

describe("Band", () => {
  it("fires once per pulse and stays quiet on steady noise", () => {
    const band = new Band({ refractory: 0.13, jump: 1.9, minRel: 0.12, envTau: 0.18 });
    let hits = 0;
    for (let n = 0; n < 600; n += 1) {
      const t = n / 60;
      const inPulse = n % 25 < 3;
      band.update(inPulse ? 0.5 : 0.01, 1 / 60, t);
      if (band.hit) hits += 1;
    }
    expect(hits).toBeGreaterThanOrEqual(22);
    expect(hits).toBeLessThanOrEqual(24);

    const quiet = new Band({ refractory: 0.13, jump: 1.9, minRel: 0.12 });
    let noiseHits = 0;
    for (let n = 0; n < 600; n += 1) {
      quiet.update(0.2, 1 / 60, n / 60);
      if (quiet.hit && n > 10) noiseHits += 1;
    }
    expect(noiseHits).toBe(0);
  });
});

describe("BeatEngine", () => {
  it("is silent without a spectrum", () => {
    const engine = new BeatEngine();
    const A = createFrame();
    engine.step(A, null, 23.4, [0, 0, 0], 1 / 60, 0);
    expect(A.live).toBe(false);
    expect(Array.from(A.spec).every((v) => v === 0)).toBe(true);
  });
});

describe("buildBeatTrack", () => {
  it("finds the kicks of a synthetic beat and reads frames by time", async () => {
    const track = await buildBeatTrack(syntheticBeat());
    let kicks = 0;
    const A = createFrame();
    for (let n = 0; n < track.steps; n += 1) {
      track.fillStep(n, A);
      if (A.kickHit) kicks += 1;
      for (let b = 0; b < NB; b += 1) {
        expect(Number.isFinite(A.spec[b])).toBe(true);
        expect(A.spec[b]).toBeGreaterThanOrEqual(0);
        expect(A.spec[b]).toBeLessThanOrEqual(1);
      }
    }
    expect(kicks).toBeGreaterThanOrEqual(20);
    expect(kicks).toBeLessThanOrEqual(26);

    // Reading by time at 30 fps still sees every kick (skipped steps are OR'ed in).
    let viaTime = 0;
    for (let f = 0; f < 300; f += 1) {
      track.fillAtTime(f / 30, A);
      if (A.kickHit) viaTime += 1;
    }
    expect(Math.abs(viaTime - kicks)).toBeLessThanOrEqual(2);
  });
});

// A canvas that records nothing but checks every coordinate is a finite number.
function mockContext() {
  const bad = [];
  const check = (name) => (...args) => {
    for (const a of args) if (typeof a === "number" && !Number.isFinite(a)) bad.push(name);
  };
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy(
    { canvas: { width: 960, height: 540 } },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (prop === "createLinearGradient" || prop === "createRadialGradient") return () => gradient;
        if (prop === "getImageData") return () => ({ data: new Uint8ClampedArray(4) });
        if (prop === "measureText") return () => ({ width: 10 });
        return check(String(prop));
      },
      set(target, prop, value) {
        target[prop] = value;
        return true;
      },
    },
  );
  return { ctx, bad };
}

describe("styles", () => {
  beforeAll(() => {
    global.Path2D = class {
      moveTo() {}
      lineTo() {}
      arc() {}
      rect() {}
      closePath() {}
      ellipse() {}
      quadraticCurveTo() {}
      bezierCurveTo() {}
    };
  });
  // CRA resets mocks before every test, so the canvas stub goes in beforeEach.
  beforeEach(() => {
    const realCreate = Document.prototype.createElement.bind(document);
    jest.spyOn(document, "createElement").mockImplementation((tag) => {
      if (tag !== "canvas") return realCreate(tag);
      const { ctx } = mockContext();
      return { width: 1, height: 1, getContext: () => ctx };
    });
  });

  it("has the 21 styles", () => {
    expect(Object.keys(STYLES)).toHaveLength(21);
  });

  it("draws Contour's text in every font, solid and gradient, without NaN", async () => {
    const { TEXT_FONTS } = await import("../fonts");
    const track = await buildBeatTrack(syntheticBeat(2, 4));
    const A = createFrame();
    TEXT_FONTS.forEach((font, i) => {
      applyRuntime({ user: [139, 255, 208], text: i % 3 ? "PROD. KAIROS" : "A LONGER PRODUCER NAME ON THREE LINES", font: font.family, textFill: i % 2 ? "gradient" : "solid", color2: "#ff5c8a" });
      const { ctx, bad } = mockContext();
      const S = { dpr: 2 };
      for (let n = 0; n < 60; n += 1) {
        track.fillStep(n, A);
        STYLES.contour.draw(ctx, 540, 960, A, S, 1 / 60);
      }
      expect(bad).toEqual([]);
      expect(S.lay.font).toContain(`"${font.family}"`);
    });
  });

  it.each(Object.keys(STYLES))("%s draws 240 frames of a beat without NaN", async (mode) => {
    const track = await buildBeatTrack(syntheticBeat(5, 12));
    applyRuntime({ primary: [139, 255, 208], secondary: [76, 141, 255], user: [255, 255, 255] });
    const { ctx, bad } = mockContext();
    const S = { dpr: 1 };
    const A = createFrame();
    for (let n = 0; n < 240; n += 1) {
      track.fillStep(n, A);
      STYLES[mode].draw(ctx, 960, 540, A, S, 1 / 60);
    }
    expect(bad).toEqual([]);
  });
});

describe("AudioVisualizer with the new styles", () => {
  beforeEach(() => {
    window.matchMedia = jest.fn().mockImplementation(() => ({ matches: false, addListener: () => {}, removeListener: () => {} }));
    // Offscreen canvases (Contour draws its word into one) record nothing here.
    const realCreate = Document.prototype.createElement.bind(document);
    jest.spyOn(document, "createElement").mockImplementation((tag) => (tag === "canvas" ? { width: 1, height: 1, getContext: () => mockContext().ctx } : realCreate(tag)));
    global.Path2D = class {
      moveTo() {}
      lineTo() {}
      arc() {}
      rect() {}
      closePath() {}
      ellipse() {}
      quadraticCurveTo() {}
      bezierCurveTo() {}
    };
  });

  it.each(["dot-record", "circle", "scatter", "lens", "halo", "sphere", "wake", "lattice", "dust", "silk", "contour"])("draws %s from a beat track", async (mode) => {
    const AudioVisualizer = (await import("../../AudioVisualizer")).default;
    const track = await buildBeatTrack(syntheticBeat(3, 6));
    const { ctx, bad } = mockContext();
    const canvas = { width: 960, height: 540, clientWidth: 960, clientHeight: 540, getContext: () => ctx, style: {}, getBoundingClientRect: () => ({ width: 960, height: 540 }) };
    const viz = new AudioVisualizer(canvas, { mode, spectrumColor: "139, 255, 208", particleColor: "76, 141, 255", fillCenter: "transparent" });
    viz.setDesignSize(960, 540);
    viz.setOutputSize(960, 540);
    let step = 0;
    viz.setBeatProvider((A) => track.fillStep(step, A));
    for (; step < 120; step += 1) viz.renderFrame(1 / 60);
    expect(bad).toEqual([]);
    expect(viz.getZoom()).toBeGreaterThanOrEqual(1);
  });
});

describe("visualizer effects (shadow, glow, opacity, thickness, size)", () => {
  it("clamps the settings and only uses a layer when an effect is on", async () => {
    const { v2Effects } = await import("../../AudioVisualizer");
    expect(v2Effects({}).layered).toBe(false);
    expect(v2Effects({ vizSize: 1.2 }).layered).toBe(false);
    expect(v2Effects({ vizShadow: 0.5 }).layered).toBe(true);
    const fx = v2Effects({ vizShadow: 9, vizGlow: -1, vizOpacity: 0, vizThickness: 10, vizSize: 0 });
    expect(fx).toMatchObject({ shadow: 1, glow: 0, opacity: 0.1, thickness: 3, size: 0.3 });
  });

  it("draws every effect over a beat without NaN", async () => {
    window.matchMedia = jest.fn().mockImplementation(() => ({ matches: false, addListener: () => {}, removeListener: () => {} }));
    global.Path2D = class {
      moveTo() {}
      lineTo() {}
      arc() {}
      rect() {}
      closePath() {}
      ellipse() {}
      quadraticCurveTo() {}
      bezierCurveTo() {}
    };
    const layer = mockContext();
    const realCreate = Document.prototype.createElement.bind(document);
    jest.spyOn(document, "createElement").mockImplementation((tag) => (tag === "canvas" ? { width: 1, height: 1, getContext: () => layer.ctx } : realCreate(tag)));
    const AudioVisualizer = (await import("../../AudioVisualizer")).default;
    const track = await buildBeatTrack(syntheticBeat(3, 6));
    const { ctx, bad } = mockContext();
    const canvas = { width: 960, height: 540, clientWidth: 960, clientHeight: 540, getContext: () => ctx, style: {}, getBoundingClientRect: () => ({ width: 960, height: 540 }) };
    const viz = new AudioVisualizer(canvas, { mode: "ridgeline", spectrumColor: "139, 255, 208", particleColor: "76, 141, 255", vizShadow: 0.8, vizGlow: 0.5, vizOpacity: 0.7, vizThickness: 2, vizSize: 0.8 });
    viz.setDesignSize(960, 540);
    viz.setOutputSize(960, 540);
    let step = 0;
    viz.setBeatProvider((A) => track.fillStep(step, A));
    for (; step < 60; step += 1) viz.renderFrame(1 / 60);
    expect(viz.v2Layer).toBeTruthy();
    expect(bad).toEqual([]);
    expect(layer.bad).toEqual([]);
  });
});

describe("retired styles", () => {
  it("draw as the styles that replaced them", async () => {
    const { currentMode, isPremiumMode, isV2Mode, v2HasCover, vizBox } = await import("../index");
    const { buildVisualizerOptions } = await import("../../visualizerOptions");
    expect(currentMode("dots")).toBe("scatter");
    expect(currentMode("wave")).toBe("lens");
    expect(currentMode("blob")).toBe("halo");
    expect(currentMode("monstercat")).toBe("monstercat");
    expect(isV2Mode(currentMode("dots"))).toBe(true);
    expect(buildVisualizerOptions({ mode: "wave", intensity: 1, particleIntensity: 0 }).mode).toBe("lens");
    expect(vizBox("wave")).toEqual(vizBox("lens"));
    // Sphere and Wake took the places of the premium Turntable and Waterfall, and stay premium.
    expect(currentMode("turntable")).toBe("sphere");
    expect(currentMode("waterfall")).toBe("wake");
    expect(isV2Mode("sphere") && isV2Mode("wake")).toBe(true);
    expect(isPremiumMode("sphere") && isPremiumMode("wake")).toBe(true);
    expect(isPremiumMode("turntable") && isPremiumMode("waterfall")).toBe(true);
    expect(v2HasCover("sphere")).toBe(true);
    expect(v2HasCover("wake")).toBe(false);
    expect(buildVisualizerOptions({ mode: "turntable", intensity: 1, particleIntensity: 0 }).mode).toBe("sphere");
    expect(vizBox("waterfall")).toEqual(vizBox("wake"));
    // Lattice took the place of the premium Groove, and stays premium.
    expect(currentMode("groove")).toBe("lattice");
    expect(isV2Mode("lattice")).toBe(true);
    expect(isV2Mode("groove")).toBe(false);
    expect(isPremiumMode("lattice") && isPremiumMode("groove")).toBe(true);
    expect(v2HasCover("lattice")).toBe(true);
    expect(buildVisualizerOptions({ mode: "groove", intensity: 1, particleIntensity: 0 }).mode).toBe("lattice");
    expect(vizBox("groove")).toEqual(vizBox("lattice"));
    // Dust and Silk took the places of Analyzer Dots and Terrain Sun, and stay premium.
    expect(currentMode("analyzer-dots")).toBe("dust");
    expect(currentMode("terrain-sun")).toBe("silk");
    expect(isV2Mode("dust") && isV2Mode("silk")).toBe(true);
    expect(isV2Mode("analyzer-dots") || isV2Mode("terrain-sun")).toBe(false);
    expect(isPremiumMode("dust") && isPremiumMode("silk") && isPremiumMode("terrain-sun") && isPremiumMode("analyzer-dots")).toBe(true);
    expect(v2HasCover("dust") || v2HasCover("silk")).toBe(false);
    expect(buildVisualizerOptions({ mode: "terrain-sun", intensity: 1, particleIntensity: 0 }).mode).toBe("silk");
    expect(vizBox("analyzer-dots")).toEqual(vizBox("dust"));
  });
});

describe("Contour (the text style)", () => {
  it("is premium, has no logo, and checks its settings", async () => {
    const { isPremiumMode, isV2Mode, v2HasCover, TEXT_FONTS, DEFAULT_TEXT_FONT, producerText } = await import("../index");
    const { buildVisualizerOptions } = await import("../../visualizerOptions");
    expect(isV2Mode("contour") && isPremiumMode("contour")).toBe(true);
    expect(v2HasCover("contour")).toBe(false);
    expect(TEXT_FONTS).toHaveLength(20);
    expect(DEFAULT_TEXT_FONT).toBe("Inter");
    const o = buildVisualizerOptions({ mode: "contour", intensity: 1, particleIntensity: 1, vizText: "  prod.\n kairos " + "x".repeat(60), vizFont: "Comic Sans", vizTextFill: "rainbow", vizTextColor2: "red" });
    expect(o.vizText.startsWith("prod. kairos x")).toBe(true);
    expect(o.vizText).toHaveLength(40);
    expect(o.vizFont).toBe("Inter");
    expect(o.vizTextFill).toBe("solid");
    expect(o.vizTextColor2).toBe("#7cf5ff");
    const g = buildVisualizerOptions({ mode: "contour", intensity: 1, particleIntensity: 1, vizText: "PROD. KAIROS", vizFont: "Pacifico", vizTextFill: "gradient", vizTextColor2: "#ff5c8a" });
    expect([g.vizText, g.vizFont, g.vizTextFill, g.vizTextColor2]).toEqual(["PROD. KAIROS", "Pacifico", "gradient", "#ff5c8a"]);
    expect(producerText({ username: "kairos" })).toBe("PROD. KAIROS");
    expect(producerText({ username: "user_8f2c", needs_producer_name: true })).toBe("");
    expect(producerText(null)).toBe("");
  });

  it("has every font's files in public/fonts/contour", async () => {
    const fs = require("fs");
    const path = require("path");
    const { TEXT_FONTS, fontFileUrl } = await import("../fonts");
    for (const font of TEXT_FONTS) {
      const file = path.join(__dirname, "../../../../public", fontFileUrl(font, "latin"));
      expect(fs.existsSync(file)).toBe(true);
    }
  });

  it("loads no font file where the browser can't (and never hangs the export)", async () => {
    const { ensureTextFont } = await import("../fonts");
    await expect(ensureTextFont({ mode: "contour", vizFont: "Anton", vizText: "PROD" })).resolves.toBe(false);
    await expect(ensureTextFont({ mode: "halo" })).resolves.toBe(true);
  });
});
