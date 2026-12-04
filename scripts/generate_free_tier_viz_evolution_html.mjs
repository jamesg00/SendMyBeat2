import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const OUTPUT_HTML = path.join(repoRoot, "docs", "visualizers", "free-tier-viz-evolution-chooser.html");
const VIZ2_STYLES_PATH = path.join(repoRoot, "frontend", "src", "lib", "viz2", "styles.js");
const COVER_JPG_PATH = path.join(repoRoot, "frontend", "public", "landing", "cover.jpg");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// Simple deterministic PRNG for reproducible candidate generation.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function hexToRgb(hex) {
  const clean = String(hex).replace("#", "");
  assert(clean.length === 6, `Expected 6-digit hex color, got: ${hex}`);
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function rgbToHex([r, g, b]) {
  const toHexByte = (x) => {
    const n = Math.max(0, Math.min(255, Math.round(x)));
    return n.toString(16).padStart(2, "0").toUpperCase();
  };
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

function mutateColor({ rng, base, palette, bias = 0.7 }) {
  // With probability `bias`, stay close to the base; otherwise jump to a palette color.
  const pick = rng() < bias ? base : palette[Math.floor(rng() * palette.length)];
  const other = palette[Math.floor(rng() * palette.length)];
  const t = rng() * 0.55 + 0.15;
  const mixed = mixRgb(hexToRgb(pick), hexToRgb(other), t);
  return rgbToHex(mixed);
}

function generateCandidates() {
  // Only the v2 free visualizer modes: these correspond to the “redrawn free ones” shipped in viz2.
  const base = [
    {
      mode: "circle",
      name: "NCS",
      intensity: 0.95,
      radius: 0.19,
      reach: 0.17,
      fillCenter: "image",
      fillCenterColor: "#ffffff",
      spectrumColor: "#ffffff",
      particleColor: "#8cc8ff",
    },
    {
      mode: "monstercat",
      name: "Monstercat",
      intensity: 0.9,
      radius: 0.23,
      reach: 0.18,
      fillCenter: "color",
      fillCenterColor: "#ffffff",
      spectrumColor: "#ffffff",
      particleColor: "#8cc8ff",
    },
    {
      mode: "spectrum",
      name: "Spectrum",
      intensity: 1.0,
      radius: 0.23,
      reach: 0.18,
      fillCenter: "color",
      fillCenterColor: "#ffffff",
      spectrumColor: "#ffffff",
      particleColor: "#8cc8ff",
    },
    {
      mode: "proximity",
      name: "Proximity",
      intensity: 1.0,
      radius: 0.23,
      reach: 0.18,
      fillCenter: "color",
      fillCenterColor: "#ffffff",
      spectrumColor: "#ffffff",
      particleColor: "#8cc8ff",
    },
  ];

  // A small palette of “nice looking” neon/bright-but-not-toxic colors.
  const palette = ["#ffffff", "#8BFFD0", "#4C8DFF", "#FF7EB6", "#FFB547", "#B48CFF", "#8CC8FF"];

  const rng = mulberry32(1337);
  const perBase = 10;

  const candidates = [];
  for (const b of base) {
    for (let i = 0; i < perBase; i += 1) {
      const spectrumColor = mutateColor({ rng, base: b.spectrumColor, palette, bias: 0.75 });
      const particleColor = mutateColor({ rng, base: b.particleColor, palette, bias: 0.55 });

      const vizShadow = clamp(0.1 + rng() * 0.85, 0, 1);
      const vizGlow = clamp(rng() * 0.8, 0, 1);
      const vizOpacity = clamp(0.82 + rng() * 0.18, 0.1, 1);
      const vizSize = clamp(0.88 + rng() * 0.36, 0.5, 1.5);

      // Only the NCS/circle renderer uses OPTS.radius/reach (others ignore these knobs).
      const radius = b.mode === "circle" ? clamp(b.radius * (0.86 + rng() * 0.35), 0.1, 0.34) : b.radius;
      const reach = b.mode === "circle" ? clamp(b.reach * (0.84 + rng() * 0.45), 0.08, 0.34) : b.reach;

      candidates.push({
        id: `${b.mode}-${i}`,
        baseMode: b.mode,
        baseName: b.name,
        childIndex: i,
        // The visualizer “settings” we want to evolve.
        mode: b.mode,
        intensity: b.intensity,
        spectrumColor,
        particleColor,
        radius,
        reach,
        fillCenter: b.fillCenter,
        fillCenterColor: b.fillCenterColor,
        spectrumBorderEnabled: true,
        // v2 effects knobs (shadow/glow/opacity/size). Thickness is left at 1.
        vizShadow,
        vizGlow,
        vizOpacity,
        vizThickness: 1,
        vizSize,
      });
    }
  }
  return candidates;
}

function transformViz2Styles(stylesJsText) {
  // Turn the ESM exports into plain globals inside the generated HTML.
  // This keeps the file fully self-contained (no module import / bundling required).
  let out = stylesJsText;
  out = out.replace(/\bexport const\b/g, "const");
  out = out.replace(/\bexport function\b/g, "function");
  out = out.replace(/\bexport \{[^}]*\};?/g, "");
  return out;
}

function generateHtml() {
  const candidates = generateCandidates();
  const stylesJsText = fs.readFileSync(VIZ2_STYLES_PATH, "utf8");
  const stylesInline = transformViz2Styles(stylesJsText);
  const coverBytes = fs.readFileSync(COVER_JPG_PATH);
  const coverBase64 = coverBytes.toString("base64");

  const candidateJson = JSON.stringify(candidates, null, 2);

  // We keep the preview renderer intentionally “no WebAudio”: it uses a deterministic synthetic
  // beat + the real viz2 draw functions to produce a reliable visual thumbnail.
  // (This matches the approach used by docs/visualizers/tools/render-icons.js.)
  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Free-tier Upload Studio visualizer evolution chooser</title>
    <style>
      :root{--bg:#070a0c;--panel:#0d1316;--line:rgba(233,241,237,0.12);--paper:#e9f1ed;--muted:rgba(233,241,237,0.72);--mint:#8BFFD0;--blue:#4C8DFF;}
      body{margin:0;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial; background: radial-gradient(1000px 600px at 20% 10%, rgba(76,141,255,0.14), transparent 55%), radial-gradient(900px 520px at 80% 20%, rgba(139,255,208,0.12), transparent 55%), var(--bg); color:var(--paper);}
      header{position:sticky; top:0; z-index:5; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); background: rgba(7,10,12,0.85); border-bottom:1px solid var(--line); padding:12px 16px; display:flex; gap:12px; align-items:center; justify-content:space-between; flex-wrap:wrap;}
      header .left{display:flex; gap:14px; align-items:center; flex-wrap:wrap;}
      h1{font-size:14px; margin:0; font-weight:700; letter-spacing:0.01em;}
      .sub{font-size:12px; color:var(--muted);}
      .btn{cursor:pointer; border:1px solid var(--line); background: rgba(13,19,22,0.8); color:var(--paper); padding:10px 12px; border-radius:10px; font-weight:650; font-size:12px;}
      .btn.primary{border-color: rgba(139,255,208,0.35); background: rgba(139,255,208,0.12);}
      .btn:disabled{opacity:0.5; cursor:not-allowed;}
      .pill{font-size:12px; border:1px solid var(--line); background: rgba(13,19,22,0.8); padding:8px 10px; border-radius:999px; color:var(--muted);}
      .grid{display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:12px; padding:14px; }
      .card{background: rgba(13,19,22,0.8); border:1px solid var(--line); border-radius:14px; padding:10px; position:relative;}
      .top{display:flex; gap:10px; align-items:flex-start; justify-content:space-between;}
      .meta{min-width:0;}
      .title{font-size:13px; font-weight:800; margin:0; display:flex; gap:8px; align-items:baseline; flex-wrap:wrap;}
      .subtitle{font-size:12px; color:var(--muted); margin-top:3px; line-height:1.25;}
      .swatches{display:flex; gap:6px; align-items:center; margin-top:6px;}
      .sw{width:12px; height:12px; border-radius:3px; border:1px solid rgba(233,241,237,0.18);}
      .check{display:flex; align-items:center; gap:8px; user-select:none;}
      canvas{width:100%; aspect-ratio:16/9; display:block; background: #0b1418; border-radius:10px; border:1px solid rgba(233,241,237,0.10); }
      .controls{display:flex; gap:10px; align-items:center; flex-wrap:wrap;}
      .small{font-size:12px; color:var(--muted);}
      code{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Liberation Mono',monospace;}
      .warn{color:#ffb547; font-weight:700;}
      .foot{padding:0 14px 24px 14px; color:var(--muted); font-size:12px;}
    </style>
  </head>
  <body>
    <header>
      <div class="left">
        <div>
          <h1>Free-tier Upload Studio visualizer evolution chooser</h1>
          <div class="sub">40 candidates (10 variants × 4 free v2 modes). Pick the best 10 for the next batch.</div>
        </div>
        <div class="pill" id="statusPill">Ready</div>
      </div>
      <div class="controls">
        <button class="btn" id="toggleBtn" type="button">Play</button>
        <button class="btn primary" id="copyBtn" type="button">Copy chosen JSON</button>
      </div>
    </header>

    <main class="grid" id="grid"></main>
    <div class="foot">
      Tip: after you pick, hit “Copy chosen JSON” and paste the result into your next generator run.
    </div>

    <script>
${stylesInline}

      // --- Candidate data ---
      const CANDIDATES = ${candidateJson};
      const NB = 64;

      // Cover image for the circle/NCS style.
      const COVER_DATA_URL = "data:image/jpeg;base64,${coverBase64}";
      const coverImg = new Image();
      coverImg.src = COVER_DATA_URL;

      const THUMB_W = 320;
      const THUMB_H = 180;
      const PREVIEW_FPS = 10; // keep it readable and not too CPU-heavy

      function clampPreview(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

      function hexToRgbArray(hex) {
        const clean = String(hex).replace("#", "").trim();
        const n = parseInt(clean, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }

      function rgbaPreview([r,g,b], a) { return "rgba(" + r + "," + g + "," + b + "," + a + ")"; }

      function hashRand(seed) {
        // xorshift32
        seed |= 0;
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        return ((seed >>> 0) / 4294967296);
      }

      // Beat state similar to docs/visualizers/tools/render-icons.js, but without any WebAudio.
      const A = {
        t: 0,
        dt: 1 / PREVIEW_FPS,
        sampleRate: 48000,
        spec: new Float32Array(NB),
        specFast: new Float32Array(NB),
        low: 0,
        mid: 0,
        high: 0,
        energy: 0.4,
        kickHit: false,
        kick: 0,
        kickStrength: 0,
        snareHit: false,
        snare: 0,
        snareStrength: 0,
        hatHit: false,
        hat: 0,
        hatStrength: 0,
        live: true,
      };

      function stepBeat(t) {
        const BPM = 140;
        const beat = 60 / BPM;
        const ph = (t % beat) / beat;
        const kickEnv = Math.exp(-ph * 6);
        const sn = (Math.floor(t / beat) % 2 === 1) ? Math.exp(-ph * 9) : 0;

        // These thresholds emulate the “kickHit” / “hatHit” logic from render-icons.js.
        const kh = ph < (1 / (beat * PREVIEW_FPS));

        A.kickHit = kh;
        A.kickStrength = 0.9;
        A.kick = kickEnv;

        A.snareHit = kh && (Math.floor(t / beat) % 2 === 1);
        A.snareStrength = 0.7;
        A.snare = A.snareHit ? Math.exp(-ph * 8) : 0;

        // hat: any time we enter a half-beat window
        A.hatHit = ((t % (beat / 2)) < (1 / PREVIEW_FPS));
        A.hatStrength = 0.5;
        A.hat = A.hatHit ? 0.45 : 0;

        // Three energy envelopes (used by some styles).
        A.low = kickEnv;
        A.mid = 0.5;
        A.high = 0.4;

        // Update spectral rows with smoothing and a little deterministic “texture”.
        for (let b = 0; b < NB; b += 1) {
          const x = b / NB;
          // deterministic pseudo-random based on time+index+component
          const frameN = Math.floor(t * PREVIEW_FPS);
          const r0 = hashRand((frameN * 1315423911) ^ (b * 2654435761) ^ 0x9e3779b9);
          const r1 = hashRand((frameN * 1315423911) ^ (b * 2654435761) ^ 0x7f4a7c15);

          let v =
            0.78 * Math.exp(-Math.pow((x - 0.1) / 0.09, 2)) * (0.45 + 0.55 * kickEnv) +
            0.5 * Math.exp(-Math.pow((x - 0.42) / 0.16, 2)) * (0.55 + 0.45 * sn + 0.2 * Math.sin(t * 3 + b * 0.7)) +
            0.32 * Math.exp(-Math.pow((x - 0.78) / 0.12, 2)) * (0.6 + 0.4 * r0) +
            0.38 * Math.exp(-Math.pow((x - (0.3 + 0.25 * Math.sin(t * 0.9))) / 0.05, 2));

          v = clampPreview(v * 1.25 + 0.05 * r1, 0, 1.5);

          // Smooth (same idea as render-icons.js).
          A.spec[b] = A.spec[b] + (v - A.spec[b]) * 0.5;
          A.specFast[b] = Math.max(v, A.specFast[b] * 0.8);
        }

        A.energy = 0.4;
      }

      // Typed “output frame” per candidate (scaled by intensity gain).
      function makeOutFrame() {
        return {
          t: 0,
          dt: A.dt,
          spec: new Float32Array(NB),
          specFast: new Float32Array(NB),
          low: 0,
          mid: 0,
          high: 0,
          energy: 0,
          kickHit: false,
          kick: 0,
          kickStrength: 0,
          snareHit: false,
          snare: 0,
          snareStrength: 0,
          hatHit: false,
          hat: 0,
          hatStrength: 0,
          live: true,
        };
      }

      const STATE_BY_ID = new Map();
      const OUT_BY_ID = new Map();
      const CANVAS_BY_ID = new Map();
      const CTX_BY_ID = new Map();

      const grid = document.getElementById("grid");
      const statusPill = document.getElementById("statusPill");
      const toggleBtn = document.getElementById("toggleBtn");
      const copyBtn = document.getElementById("copyBtn");

      const chosen = new Set();

      function candidateCard(c) {
        const card = document.createElement("section");
        card.className = "card";
        card.dataset.cid = c.id;

        const top = document.createElement("div");
        top.className = "top";

        const meta = document.createElement("div");
        meta.className = "meta";

        const title = document.createElement("p");
        title.className = "title";
        title.innerHTML = \`\${c.baseName} <span style="color:rgba(233,241,237,0.72);font-weight:750;font-size:12px;">#\${c.childIndex}</span>\`;

        const sub = document.createElement("div");
        sub.className = "subtitle";
        sub.innerHTML = \`
          <div>shadow: \${c.vizShadow.toFixed(2)} · glow: \${c.vizGlow.toFixed(2)} · size: \${c.vizSize.toFixed(2)}</div>
          <div class="swatches">
            <span class="sw" title="spectrumColor" style="background:\${c.spectrumColor}"></span>
            <span class="sw" title="particleColor" style="background:\${c.particleColor}"></span>
          </div>
        \`;

        meta.appendChild(title);
        meta.appendChild(sub);

        const checkWrap = document.createElement("label");
        checkWrap.className = "check";
        checkWrap.innerHTML = \`<input type="checkbox" data-id="\${c.id}" /> <span class="small">Pick</span>\`;

        top.appendChild(meta);
        top.appendChild(checkWrap);
        card.appendChild(top);

        const canvas = document.createElement("canvas");
        canvas.width = THUMB_W;
        canvas.height = THUMB_H;
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", \`Visualizer preview for \${c.baseName} #\${c.childIndex}\`);
        card.appendChild(canvas);

        grid.appendChild(card);

        const ctx = canvas.getContext("2d", { alpha: true, desynchronized: true });

        CANVAS_BY_ID.set(c.id, canvas);
        CTX_BY_ID.set(c.id, ctx);

        STATE_BY_ID.set(c.id, {});
        OUT_BY_ID.set(c.id, makeOutFrame());

        const input = checkWrap.querySelector("input[type=checkbox]");
        input.addEventListener("change", () => {
          if (input.checked) chosen.add(c.id);
          else chosen.delete(c.id);
          updateStatus();
        });
      }

      function updateStatus() {
        const n = chosen.size;
        if (n === 0) statusPill.textContent = "Pick up to 10 candidates";
        else if (n <= 10) statusPill.textContent = \`Chosen: \${n} / 10\`;
        else statusPill.textContent = \`Chosen: \${n} / 10 (too many — you can still copy, but you probably want 10)\`;
      }

      function preload() {
        // Render a first still even before animation starts.
        const t0 = 4.8; // “nice beat moment” similar to render-icons.js timing
        stepBeat(t0);
        for (const c of CANDIDATES) drawCandidate(c, t0);
        updateStatus();
      }

      function drawCandidate(c, t) {
        const ctx = CTX_BY_ID.get(c.id);
        if (!ctx) return;
        const out = OUT_BY_ID.get(c.id);
        const S = STATE_BY_ID.get(c.id);

        // Copy+scale the beat frame by intensity gain (same math idea as AudioVisualizer.renderV2).
        const gain = clampPreview(c.intensity, 0.25, 2.5);
        out.t = t;
        out.dt = A.dt;
        for (let i = 0; i < NB; i += 1) {
          out.spec[i] = Math.min(1, A.spec[i] * gain);
          out.specFast[i] = Math.min(1, A.specFast[i] * gain);
        }
        out.low = Math.min(1, A.low * gain);
        out.mid = Math.min(1, A.mid * gain);
        out.high = Math.min(1, A.high * gain);
        out.energy = Math.min(1, A.energy * gain);
        out.kickHit = A.kickHit;
        out.kick = Math.min(1, A.kick * gain);
        out.kickStrength = Math.min(1, A.kickStrength * gain);
        out.snareHit = A.snareHit;
        out.snare = Math.min(1, A.snare * gain);
        out.snareStrength = Math.min(1, A.snareStrength * gain);
        out.hatHit = A.hatHit;
        out.hat = Math.min(1, A.hat * gain);
        out.hatStrength = Math.min(1, A.hatStrength * gain);
        out.live = true;

        // Paint background as transparent; card provides the dark panel.
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, THUMB_W, THUMB_H);

        const primary = hexToRgbArray(c.spectrumColor);
        const secondary = hexToRgbArray(c.particleColor);
        const fillColor = hexToRgbArray(c.fillCenterColor);

        // Ensure the circle/NCS style can draw its center disc.
        applyRuntime({
          primary,
          secondary,
          user: primary,
          cover: coverImg,
          fill: c.fillCenter,
          fillColor,
          ring: c.spectrumBorderEnabled !== false,
          radius: c.radius,
          reach: c.reach,
        });

        const baseShadow = clampPreview(c.vizShadow, 0, 1);
        const baseGlow = clampPreview(c.vizGlow, 0, 1);
        const unit = Math.min(THUMB_W, THUMB_H) / 540;

        ctx.save();
        ctx.globalAlpha = clampPreview(c.vizOpacity, 0.1, 1);
        if (Math.abs(c.vizSize - 1) > 1e-6) {
          ctx.translate(THUMB_W / 2, THUMB_H / 2);
          ctx.scale(c.vizSize, c.vizSize);
          ctx.translate(-THUMB_W / 2, -THUMB_H / 2);
        }

        const drawCore = () => {
          // Ensure no stale shadows carry over.
          if (!baseShadow && !baseGlow) {
            ctx.shadowBlur = 0;
            ctx.shadowColor = "transparent";
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
          }
          STYLES[c.mode].draw(ctx, THUMB_W, THUMB_H, out, S, A.dt);
        };

        // Shadow pass (black outline behind).
        if (baseShadow > 0) {
          const away = THUMB_W + 64;
          ctx.shadowColor = "rgba(0,0,0," + (0.5 + baseShadow * 0.45).toFixed(3) + ")";
          ctx.shadowOffsetX = away;
          ctx.shadowOffsetY = 0;
          ctx.shadowBlur = unit * (1.5 + baseShadow * 7);
          drawCore();
        }

        // Glow pass.
        if (baseGlow > 0) {
          ctx.shadowColor = rgbaPreview(primary, 0.55 + baseGlow * 0.4);
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 0;
          ctx.shadowBlur = unit * (2 + baseGlow * 12);
          drawCore();
        }

        // If neither is set, draw once.
        if (baseShadow <= 0 && baseGlow <= 0) drawCore();

        ctx.restore();
      }

      function start() {
        let playing = true;
        let last = performance.now();
        let acc = 0;
        const frameDtMs = (1000 / PREVIEW_FPS);
        let t = 0;

        function tick(now) {
          if (!playing) return;
          const d = now - last;
          last = now;
          acc += d;
          while (acc >= frameDtMs) {
            acc -= frameDtMs;
            t += A.dt;
            stepBeat(t);
            for (const c of CANDIDATES) drawCandidate(c, t);
          }
          requestAnimationFrame(tick);
        }

        requestAnimationFrame(tick);
        return {
          stop() { playing = false; },
        };
      }

      function buildUI() {
        grid.innerHTML = "";
        for (const c of CANDIDATES) candidateCard(c);
      }

      function copyChosen() {
        const chosenList = CANDIDATES.filter((c) => chosen.has(c.id));
        const payload = chosenList.map((c) => ({
          id: c.id,
          mode: c.mode,
          intensity: c.intensity,
          spectrumColor: c.spectrumColor,
          particleColor: c.particleColor,
          radius: c.radius,
          reach: c.reach,
          fillCenter: c.fillCenter,
          fillCenterColor: c.fillCenterColor,
          spectrumBorderEnabled: c.spectrumBorderEnabled,
          vizShadow: c.vizShadow,
          vizGlow: c.vizGlow,
          vizOpacity: c.vizOpacity,
          vizThickness: c.vizThickness,
          vizSize: c.vizSize,
        }));
        const text = JSON.stringify(payload, null, 2);
        navigator.clipboard.writeText(text).then(() => {
          statusPill.textContent = \`Copied JSON for \${chosen.size} candidates\`;
        }).catch(() => {
          // Fallback: selection-based copy.
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand("copy"); } catch {}
          document.body.removeChild(ta);
          statusPill.textContent = \`Copied JSON for \${chosen.size} candidates\`;
        });
      }

      let runner = null;
      toggleBtn.addEventListener("click", () => {
        if (toggleBtn.dataset.playing === "true") {
          toggleBtn.dataset.playing = "false";
          toggleBtn.textContent = "Play";
          statusPill.textContent = "Paused";
          if (runner?.stop) runner.stop();
          runner = null;
          return;
        }
        toggleBtn.dataset.playing = "true";
        toggleBtn.textContent = "Pause";
        statusPill.textContent = "Playing…";
        // Restart animation from a fixed beat time for consistent comparison.
        // (We re-render the still so the user sees progress immediately.)
        const t0 = 0.0;
        stepBeat(t0);
        for (const c of CANDIDATES) drawCandidate(c, t0);
        runner = start();
      });

      copyBtn.addEventListener("click", () => {
        if (chosen.size === 0) {
          statusPill.textContent = "Pick some candidates first";
          return;
        }
        copyChosen();
      });

      coverImg.onload = () => {
        buildUI();
        preload();
        statusPill.textContent = "Ready (thumbnails rendered)";
      };
      coverImg.onerror = () => {
        buildUI();
        preload();
        statusPill.textContent = "Ready (cover image failed; circle styles may be missing center disc)";
      };
    </script>
  </body>
</html>`;

  fs.writeFileSync(OUTPUT_HTML, html, "utf8");
  return OUTPUT_HTML;
}

const out = generateHtml();
console.log(`Wrote: ${out}`);

