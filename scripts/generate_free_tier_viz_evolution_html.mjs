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

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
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
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function rgbToHex([r, g, b]) {
  const toHexByte = (x) => {
    const n = Math.max(0, Math.min(255, Math.round(x)));
    return n.toString(16).padStart(2, "0").toUpperCase();
  };
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

function mutateColor({ rng, base, palette, bias = 0.7 }) {
  const pick = rng() < bias ? base : palette[Math.floor(rng() * palette.length)];
  const other = palette[Math.floor(rng() * palette.length)];
  const t = rng() * 0.55 + 0.15;
  return rgbToHex(mixRgb(hexToRgb(pick), hexToRgb(other), t));
}

const FREE_BASE = [
  { mode: "circle", name: "NCS", intensity: 0.95, radius: 0.19, reach: 0.17, fillCenter: "image", fillCenterColor: "#ffffff", spectrumColor: "#ffffff", particleColor: "#8cc8ff" },
  { mode: "monstercat", name: "Monstercat", intensity: 0.9, radius: 0.23, reach: 0.18, fillCenter: "color", fillCenterColor: "#ffffff", spectrumColor: "#ffffff", particleColor: "#8cc8ff" },
  { mode: "spectrum", name: "Spectrum", intensity: 1.0, radius: 0.23, reach: 0.18, fillCenter: "color", fillCenterColor: "#ffffff", spectrumColor: "#ffffff", particleColor: "#8cc8ff" },
  { mode: "proximity", name: "Proximity", intensity: 1.0, radius: 0.23, reach: 0.18, fillCenter: "color", fillCenterColor: "#ffffff", spectrumColor: "#ffffff", particleColor: "#8cc8ff" },
];

const PALETTE = ["#ffffff", "#8BFFD0", "#4C8DFF", "#FF7EB6", "#FFB547", "#B48CFF", "#8CC8FF"];

/** Exactly `count` candidates for one evolution pass (default 10). */
function generatePassCandidates({ pass = 1, count = 10 }) {
  const rng = mulberry32(1337 + pass * 7919);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const b = FREE_BASE[i % FREE_BASE.length];
    const spectrumColor = mutateColor({ rng, base: b.spectrumColor, palette: PALETTE, bias: 0.75 });
    const particleColor = mutateColor({ rng, base: b.particleColor, palette: PALETTE, bias: 0.55 });
    const vizShadow = clamp(0.1 + rng() * 0.85, 0, 1);
    const vizGlow = clamp(rng() * 0.8, 0, 1);
    const vizOpacity = clamp(0.82 + rng() * 0.18, 0.1, 1);
    const vizSize = clamp(0.88 + rng() * 0.36, 0.5, 1.5);
    const radius = b.mode === "circle" ? clamp(b.radius * (0.86 + rng() * 0.35), 0.1, 0.34) : b.radius;
    const reach = b.mode === "circle" ? clamp(b.reach * (0.84 + rng() * 0.45), 0.08, 0.34) : b.reach;

    out.push({
      id: `p${pass}-${b.mode}-${i}`,
      pass,
      slot: i + 1,
      baseMode: b.mode,
      baseName: b.name,
      mode: b.mode,
      intensity: b.intensity,
      spectrumColor,
      particleColor,
      radius,
      reach,
      fillCenter: b.fillCenter,
      fillCenterColor: b.fillCenterColor,
      spectrumBorderEnabled: true,
      vizShadow,
      vizGlow,
      vizOpacity,
      vizThickness: 1,
      vizSize,
      decision: "add",
    });
  }
  return out;
}

function transformViz2Styles(stylesJsText) {
  let out = stylesJsText;
  out = out.replace(/\bexport const\b/g, "const");
  out = out.replace(/\bexport function\b/g, "function");
  out = out.replace(/\bexport \{[^}]*\};?/g, "");
  return out;
}

function generateHtml({ pass = 1, count = 10 } = {}) {
  const candidates = generatePassCandidates({ pass, count });
  const stylesInline = transformViz2Styles(fs.readFileSync(VIZ2_STYLES_PATH, "utf8"));
  const coverBase64 = fs.readFileSync(COVER_JPG_PATH).toString("base64");
  const candidateJson = JSON.stringify(candidates, null, 2);

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Free-tier viz evolution · pass ${pass}</title>
    <style>
      :root{--bg:#070a0c;--line:rgba(233,241,237,0.12);--paper:#e9f1ed;--muted:rgba(233,241,237,0.72);--mint:#8BFFD0;--blue:#4C8DFF;}
      *{box-sizing:border-box}
      body{margin:0;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial;background:radial-gradient(1000px 600px at 20% 10%,rgba(76,141,255,.14),transparent 55%),radial-gradient(900px 520px at 80% 20%,rgba(139,255,208,.12),transparent 55%),var(--bg);color:var(--paper)}
      header{position:sticky;top:0;z-index:5;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);background:rgba(7,10,12,.85);border-bottom:1px solid var(--line);padding:12px 16px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
      h1{font-size:14px;margin:0;font-weight:700}
      .sub{font-size:12px;color:var(--muted);margin-top:3px}
      .btn{cursor:pointer;border:1px solid var(--line);background:rgba(13,19,22,.8);color:var(--paper);padding:10px 12px;border-radius:10px;font-weight:650;font-size:12px}
      .btn.primary{border-color:rgba(139,255,208,.35);background:rgba(139,255,208,.12)}
      .pill{font-size:12px;border:1px solid var(--line);background:rgba(13,19,22,.8);padding:8px 10px;border-radius:999px;color:var(--muted)}
      .controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
      .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;padding:14px}
      .card{background:rgba(13,19,22,.8);border:1px solid var(--line);border-radius:14px;padding:10px}
      .card.is-picked{border-color:rgba(139,255,208,.55);box-shadow:0 0 0 1px rgba(139,255,208,.18)}
      .top{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}
      .title{font-size:13px;font-weight:800;margin:0}
      .subtitle{font-size:12px;color:var(--muted);margin-top:4px;line-height:1.35}
      .swatches{display:flex;gap:6px;align-items:center;margin-top:6px}
      .sw{width:12px;height:12px;border-radius:3px;border:1px solid rgba(233,241,237,.18)}
      .check{display:flex;align-items:center;gap:8px;user-select:none;font-size:12px;color:var(--muted)}
      .decision{display:flex;gap:12px;margin-top:8px;font-size:12px;color:var(--muted)}
      canvas{width:100%;aspect-ratio:16/9;display:block;background:#0b1418;border-radius:10px;border:1px solid rgba(233,241,237,.10);margin-top:8px}
      .foot{padding:0 14px 24px;color:var(--muted);font-size:12px}
      code{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace}
    </style>
  </head>
  <body>
    <header>
      <div>
        <h1>Free-tier Upload Studio visualizer evolution · pass ${pass}</h1>
        <div class="sub">${count} new candidates this pass. Pick any you like, mark each as <code>add</code> or <code>replace</code>, then copy JSON.</div>
      </div>
      <div class="controls">
        <div class="pill" id="statusPill">Ready</div>
        <button class="btn" id="toggleBtn" type="button">Play</button>
        <button class="btn primary" id="copyBtn" type="button">Copy chosen JSON</button>
      </div>
    </header>
    <main class="grid" id="grid"></main>
    <div class="foot">Pass ${pass} of up to 10 (100 total across passes). After you choose, send the copied JSON back and I’ll generate the next 10.</div>

    <script>
${stylesInline}

      const CANDIDATES = ${candidateJson};
      const NB = 64;
      const COVER_DATA_URL = "data:image/jpeg;base64,${coverBase64}";
      const coverImg = new Image();
      coverImg.src = COVER_DATA_URL;
      const THUMB_W = 320, THUMB_H = 180, PREVIEW_FPS = 10;

      function clampPreview(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
      function hexToRgbArray(hex) {
        const clean = String(hex).replace("#", "").trim();
        const n = parseInt(clean, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
      function rgbaPreview([r,g,b], a) { return "rgba(" + r + "," + g + "," + b + "," + a + ")"; }
      function hashRand(seed) {
        seed |= 0; seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        return ((seed >>> 0) / 4294967296);
      }

      const A = {
        t: 0, dt: 1 / PREVIEW_FPS, sampleRate: 48000,
        spec: new Float32Array(NB), specFast: new Float32Array(NB),
        low: 0, mid: 0, high: 0, energy: 0.4,
        kickHit: false, kick: 0, kickStrength: 0,
        snareHit: false, snare: 0, snareStrength: 0,
        hatHit: false, hat: 0, hatStrength: 0, live: true,
      };

      function stepBeat(t) {
        const BPM = 140, beat = 60 / BPM, ph = (t % beat) / beat;
        const kickEnv = Math.exp(-ph * 6);
        const sn = (Math.floor(t / beat) % 2 === 1) ? Math.exp(-ph * 9) : 0;
        const kh = ph < (1 / (beat * PREVIEW_FPS));
        A.kickHit = kh; A.kickStrength = 0.9; A.kick = kickEnv;
        A.snareHit = kh && (Math.floor(t / beat) % 2 === 1); A.snareStrength = 0.7; A.snare = A.snareHit ? Math.exp(-ph * 8) : 0;
        A.hatHit = ((t % (beat / 2)) < (1 / PREVIEW_FPS)); A.hatStrength = 0.5; A.hat = A.hatHit ? 0.45 : 0;
        A.low = kickEnv; A.mid = 0.5; A.high = 0.4;
        for (let b = 0; b < NB; b += 1) {
          const x = b / NB, frameN = Math.floor(t * PREVIEW_FPS);
          const r0 = hashRand((frameN * 1315423911) ^ (b * 2654435761) ^ 0x9e3779b9);
          const r1 = hashRand((frameN * 1315423911) ^ (b * 2654435761) ^ 0x7f4a7c15);
          let v =
            0.78 * Math.exp(-Math.pow((x - 0.1) / 0.09, 2)) * (0.45 + 0.55 * kickEnv) +
            0.5 * Math.exp(-Math.pow((x - 0.42) / 0.16, 2)) * (0.55 + 0.45 * sn + 0.2 * Math.sin(t * 3 + b * 0.7)) +
            0.32 * Math.exp(-Math.pow((x - 0.78) / 0.12, 2)) * (0.6 + 0.4 * r0) +
            0.38 * Math.exp(-Math.pow((x - (0.3 + 0.25 * Math.sin(t * 0.9))) / 0.05, 2));
          v = clampPreview(v * 1.25 + 0.05 * r1, 0, 1.5);
          A.spec[b] = A.spec[b] + (v - A.spec[b]) * 0.5;
          A.specFast[b] = Math.max(v, A.specFast[b] * 0.8);
        }
        A.energy = 0.4;
      }

      function makeOutFrame() {
        return {
          t: 0, dt: A.dt, spec: new Float32Array(NB), specFast: new Float32Array(NB),
          low: 0, mid: 0, high: 0, energy: 0,
          kickHit: false, kick: 0, kickStrength: 0,
          snareHit: false, snare: 0, snareStrength: 0,
          hatHit: false, hat: 0, hatStrength: 0, live: true,
        };
      }

      const STATE_BY_ID = new Map();
      const OUT_BY_ID = new Map();
      const CTX_BY_ID = new Map();
      const CARD_BY_ID = new Map();
      const chosen = new Set();
      const grid = document.getElementById("grid");
      const statusPill = document.getElementById("statusPill");
      const toggleBtn = document.getElementById("toggleBtn");
      const copyBtn = document.getElementById("copyBtn");
      let runner = null;

      function updateStatus() {
        statusPill.textContent = "Chosen: " + chosen.size + " / " + CANDIDATES.length;
      }

      function candidateCard(c) {
        const card = document.createElement("section");
        card.className = "card";
        card.dataset.cid = c.id;
        CARD_BY_ID.set(c.id, card);

        const top = document.createElement("div");
        top.className = "top";
        const meta = document.createElement("div");
        meta.innerHTML =
          '<p class="title">' + c.baseName + ' <span style="color:rgba(233,241,237,.72);font-weight:750;font-size:12px;">slot ' + c.slot + "</span></p>" +
          '<div class="subtitle">' +
            "<div>shadow: " + c.vizShadow.toFixed(2) + " · glow: " + c.vizGlow.toFixed(2) + " · size: " + c.vizSize.toFixed(2) + "</div>" +
            '<div class="swatches"><span class="sw" style="background:' + c.spectrumColor + '"></span><span class="sw" style="background:' + c.particleColor + '"></span></div>' +
          "</div>";

        const checkWrap = document.createElement("label");
        checkWrap.className = "check";
        checkWrap.innerHTML = '<input type="checkbox" data-id="' + c.id + '" /> Pick';
        top.appendChild(meta);
        top.appendChild(checkWrap);
        card.appendChild(top);

        const decision = document.createElement("div");
        decision.className = "decision";
        decision.innerHTML =
          '<label><input type="radio" name="decision-' + c.id + '" value="add" checked /> add new free style</label>' +
          '<label><input type="radio" name="decision-' + c.id + '" value="replace" /> replace ' + c.baseName + "</label>";
        card.appendChild(decision);

        const canvas = document.createElement("canvas");
        canvas.width = THUMB_W;
        canvas.height = THUMB_H;
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", "Preview " + c.baseName + " slot " + c.slot);
        card.appendChild(canvas);
        grid.appendChild(card);

        CTX_BY_ID.set(c.id, canvas.getContext("2d", { alpha: true, desynchronized: true }));
        STATE_BY_ID.set(c.id, {});
        OUT_BY_ID.set(c.id, makeOutFrame());

        checkWrap.querySelector("input").addEventListener("change", (e) => {
          if (e.target.checked) chosen.add(c.id); else chosen.delete(c.id);
          card.classList.toggle("is-picked", e.target.checked);
          updateStatus();
        });
        decision.querySelectorAll("input").forEach((el) => {
          el.addEventListener("change", () => { c.decision = el.value; });
        });
      }

      function drawCandidate(c, t) {
        const ctx = CTX_BY_ID.get(c.id);
        if (!ctx) return;
        const out = OUT_BY_ID.get(c.id);
        const S = STATE_BY_ID.get(c.id);
        const gain = clampPreview(c.intensity, 0.25, 2.5);
        out.t = t; out.dt = A.dt;
        for (let i = 0; i < NB; i += 1) {
          out.spec[i] = Math.min(1, A.spec[i] * gain);
          out.specFast[i] = Math.min(1, A.specFast[i] * gain);
        }
        out.low = Math.min(1, A.low * gain); out.mid = Math.min(1, A.mid * gain); out.high = Math.min(1, A.high * gain);
        out.energy = Math.min(1, A.energy * gain);
        out.kickHit = A.kickHit; out.kick = Math.min(1, A.kick * gain); out.kickStrength = Math.min(1, A.kickStrength * gain);
        out.snareHit = A.snareHit; out.snare = Math.min(1, A.snare * gain); out.snareStrength = Math.min(1, A.snareStrength * gain);
        out.hatHit = A.hatHit; out.hat = Math.min(1, A.hat * gain); out.hatStrength = Math.min(1, A.hatStrength * gain);
        out.live = true;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, THUMB_W, THUMB_H);
        const primary = hexToRgbArray(c.spectrumColor);
        const secondary = hexToRgbArray(c.particleColor);
        applyRuntime({
          primary, secondary, user: primary, cover: coverImg,
          fill: c.fillCenter, fillColor: hexToRgbArray(c.fillCenterColor),
          ring: c.spectrumBorderEnabled !== false, radius: c.radius, reach: c.reach,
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
          ctx.shadowBlur = 0; ctx.shadowColor = "transparent"; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
          STYLES[c.mode].draw(ctx, THUMB_W, THUMB_H, out, S, A.dt);
        };
        if (baseShadow > 0) {
          const away = THUMB_W + 64;
          ctx.shadowColor = "rgba(0,0,0," + (0.5 + baseShadow * 0.45).toFixed(3) + ")";
          ctx.shadowOffsetX = away; ctx.shadowOffsetY = 0;
          ctx.shadowBlur = unit * (1.5 + baseShadow * 7);
          drawCore();
        }
        if (baseGlow > 0) {
          ctx.shadowColor = rgbaPreview(primary, 0.55 + baseGlow * 0.4);
          ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
          ctx.shadowBlur = unit * (2 + baseGlow * 12);
          drawCore();
        }
        if (baseShadow <= 0 && baseGlow <= 0) drawCore();
        ctx.restore();
      }

      function preload() {
        const t0 = 4.8;
        stepBeat(t0);
        for (const c of CANDIDATES) drawCandidate(c, t0);
        updateStatus();
      }

      function start() {
        let playing = true, last = performance.now(), acc = 0, t = 0;
        const frameDtMs = 1000 / PREVIEW_FPS;
        function tick(now) {
          if (!playing) return;
          acc += now - last; last = now;
          while (acc >= frameDtMs) {
            acc -= frameDtMs; t += A.dt; stepBeat(t);
            for (const c of CANDIDATES) drawCandidate(c, t);
          }
          requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
        return { stop() { playing = false; } };
      }

      function copyChosen() {
        const payload = {
          pass: ${pass},
          chosen: CANDIDATES.filter((c) => chosen.has(c.id)).map((c) => ({
            id: c.id, pass: c.pass, slot: c.slot, decision: c.decision || "add",
            mode: c.mode, baseMode: c.baseMode, baseName: c.baseName,
            intensity: c.intensity, spectrumColor: c.spectrumColor, particleColor: c.particleColor,
            radius: c.radius, reach: c.reach, fillCenter: c.fillCenter, fillCenterColor: c.fillCenterColor,
            spectrumBorderEnabled: c.spectrumBorderEnabled,
            vizShadow: c.vizShadow, vizGlow: c.vizGlow, vizOpacity: c.vizOpacity,
            vizThickness: c.vizThickness, vizSize: c.vizSize,
          })),
        };
        const text = JSON.stringify(payload, null, 2);
        navigator.clipboard.writeText(text).then(() => {
          statusPill.textContent = "Copied JSON for " + chosen.size + " candidates";
        }).catch(() => {
          const ta = document.createElement("textarea");
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); } catch {}
          document.body.removeChild(ta);
          statusPill.textContent = "Copied JSON for " + chosen.size + " candidates";
        });
      }

      toggleBtn.addEventListener("click", () => {
        if (toggleBtn.dataset.playing === "true") {
          toggleBtn.dataset.playing = "false";
          toggleBtn.textContent = "Play";
          if (runner?.stop) runner.stop();
          runner = null;
          updateStatus();
          return;
        }
        toggleBtn.dataset.playing = "true";
        toggleBtn.textContent = "Pause";
        statusPill.textContent = "Playing…";
        stepBeat(0);
        for (const c of CANDIDATES) drawCandidate(c, 0);
        runner = start();
      });

      copyBtn.addEventListener("click", () => {
        if (chosen.size === 0) {
          statusPill.textContent = "Pick some candidates first";
          return;
        }
        copyChosen();
      });

      function boot() {
        grid.innerHTML = "";
        for (const c of CANDIDATES) candidateCard(c);
        preload();
        statusPill.textContent = "Ready · " + CANDIDATES.length + " candidates";
      }
      coverImg.onload = boot;
      coverImg.onerror = boot;
    </script>
  </body>
</html>`;

  fs.writeFileSync(OUTPUT_HTML, html, "utf8");
  return OUTPUT_HTML;
}

const args = process.argv.slice(2);
const passArg = args.find((x) => x.startsWith("--pass="));
const countArg = args.find((x) => x.startsWith("--count="));
const pass = passArg ? Math.max(1, Number(passArg.split("=")[1]) || 1) : 1;
const count = countArg ? Math.max(1, Math.min(20, Number(countArg.split("=")[1]) || 10)) : 10;

const out = generateHtml({ pass, count });
console.log(`Wrote pass ${pass} (${count} candidates): ${out}`);
