/* eslint-disable */
// GENERATED: the 10 animated scene backgrounds picked in the wallpaper rounds, ported as is.
// Do not edit by hand; regenerate from the wallpaper project (tools/port.js) instead.
// Each scene: { n, name, line, draw(ctx, w, h, t, S, A) }, where S is a per-size cache object
// and A is the beat state { t, bpm, beat, phase, kick, snare, hat, bass, level, bar }.
var TAU = Math.PI * 2, hex = (h) => {
  let n = parseInt(h.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}, rgba = (h, a) => {
  let [r, g, b] = hex(h);
  return `rgba(${r},${g},${b},${a})`;
};
var clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, fract = (x) => x - Math.floor(x), smooth = (e0, e1, x) => {
  let k = clamp((x - e0) / (e1 - e0), 0, 1);
  return k * k * (3 - 2 * k);
}, hash = (i) => fract(Math.sin(i * 127.1 + 311.7) * 43758.5453);
function noise1(x) {
  let i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i), hash(i + 1), u) * 2 - 1;
}
function glow(g, x, y, r, col, a) {
  if (!(r > 0)) return;
  let gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(col, a)), gr.addColorStop(1, rgba(col, 0)), g.fillStyle = gr, g.fillRect(x - r, y - r, r * 2, r * 2);
}
function vgrad(g, w, h, stops) {
  let v = g.createLinearGradient(0, 0, 0, h);
  for (let [k, c] of stops) v.addColorStop(k, c);
  g.fillStyle = v, g.fillRect(0, 0, w, h);
}
function vignette(g, w, h, a = 0.55) {
  let r = Math.hypot(w, h) / 2, v = g.createRadialGradient(w / 2, h / 2, r * 0.35, w / 2, h / 2, r);
  v.addColorStop(0, "rgba(0,0,0,0)"), v.addColorStop(1, `rgba(0,0,0,${a})`), g.fillStyle = v, g.fillRect(0, 0, w, h);
}
function grain(g, w, h, S, a = 0.06) {
  if (!S._grain) {
    let c = typeof OffscreenCanvas != "undefined" ? new OffscreenCanvas(128, 128) : document.createElement("canvas");
    c.width = c.height = 128;
    let x = c.getContext("2d"), d = x.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) {
      let v = Math.random() * 255 | 0;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v, d.data[i + 3] = 255;
    }
    x.putImageData(d, 0, 0), S._grain = c;
  }
  g.save(), g.globalAlpha = a, g.globalCompositeOperation = "overlay";
  let p = g.createPattern(S._grain, "repeat");
  g.fillStyle = p, g.translate(-(Math.random() * 128 | 0), -(Math.random() * 128 | 0)), g.fillRect(0, 0, w + 128, h + 128), g.restore();
}
var KICKS = [0, 0.75, 1.5, 2.5, 3.25];
function music(t, bpm = 140) {
  let b = t * bpm / 60, beatI = Math.floor(b), ph = b - beatI, barPos = b % 4, kick = 0;
  for (let k of KICKS) {
    let d = barPos - k;
    d < 0 && (d += 4), kick = Math.max(kick, Math.exp(-d * 5));
  }
  let d2 = (barPos - 2 + 4) % 4, snare = Math.exp(-d2 * 6), hp = b * 2 % 1, hat = Math.exp(-hp * 10) * 0.7, bass = clamp(0.35 + 0.65 * kick + 0.15 * Math.sin(t * 0.7), 0, 1), level = clamp(0.45 + 0.35 * kick + 0.2 * snare + 0.1 * Math.sin(t * 1.3), 0, 1);
  return { t, bpm, beat: beatI, phase: ph, kick, snare, hat, bass, level, bar: Math.floor(barPos) };
}
function grade(g, w, h, col, a = 0.85) {
  g.save(), g.globalCompositeOperation = "color", g.globalAlpha = a, g.fillStyle = col, g.fillRect(0, 0, w, h), g.restore();
}
function drift(g, w, h, t, amt = 0.06, speed = 0.05) {
  let k = 1 + amt * (0.5 + 0.5 * Math.sin(t * speed * TAU));
  g.save(), g.translate(w / 2 + Math.sin(t * speed * 3.1) * w * amt * 0.25, h / 2 + Math.cos(t * speed * 2.3) * h * amt * 0.2), g.scale(k, k), g.translate(-w / 2, -h / 2);
}
function r1b_stars(n, seed, x0, x1, y0, y1, skip) {
  let s = [];
  for (let i = 0; i < n; i++) {
    let a = hash(seed + i * 1.31), b = hash(seed + i * 2.77), c = hash(seed + i * 4.13), st = { x: x0 + (x1 - x0) * a, y: y0 + (y1 - y0) * b * b, r: 0.45 + 1.15 * c * c * c, p: hash(seed + i * 5.9) * TAU, f: 0.5 + 1.9 * hash(seed + i * 7.3), b: (0.25 + 0.75 * c) * (1 - 0.6 * b * b) };
    skip && skip(st) || s.push(st);
  }
  return s;
}
function r1b_drawStars(g, st, u, t, a, col, add) {
  g.fillStyle = col;
  for (let s of st) {
    let k = a * s.b * (0.6 + 0.4 * Math.sin(t * s.f + s.p)) + (add || 0) * s.b;
    if (k <= 0.02) continue;
    g.globalAlpha = clamp(k, 0, 1);
    let r = Math.max(0.55, s.r * u);
    r < 1.1 ? g.fillRect(s.x - r, s.y - r, r * 2, r * 2) : (g.beginPath(), g.arc(s.x, s.y, r, 0, TAU), g.fill());
  }
  g.globalAlpha = 1;
}
var r2a_cv = (w, h) => {
  let W = Math.max(1, Math.ceil(w)), H = Math.max(1, Math.ceil(h)), c = typeof OffscreenCanvas != "undefined" ? new OffscreenCanvas(W, H) : document.createElement("canvas");
  return c.width = W, c.height = H, c;
};
function r2a_rand(seed) {
  let a = Math.floor(seed * 7919) + 2654435769 >>> 0;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    return t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t, ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var r2a_hx = (a, b, k) => {
  let A = hex(a), B = hex(b), s = "#";
  for (let i = 0; i < 3; i++) s += Math.round(A[i] + (B[i] - A[i]) * k).toString(16).padStart(2, "0");
  return s;
};
function r2a_fade(S, t) {
  return S.t1 == null ? 0 : (S.fc = (S.fc || 0) + 1, t > S.t1 ? clamp((t - S.t1) / 0.5, 0, 1) : S.fc > 1 ? 1 : 0);
}
var r2a_spr = {};
function r2a_sprite(col, kind) {
  let k = col + (kind || "");
  if (r2a_spr[k]) return r2a_spr[k];
  let c = r2a_cv(64, 64), x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  return kind === "disc" ? (gr.addColorStop(0, rgba(col, 0.62)), gr.addColorStop(0.7, rgba(col, 0.7)), gr.addColorStop(0.86, rgba(col, 0.85)), gr.addColorStop(0.94, rgba(col, 0.35)), gr.addColorStop(1, rgba(col, 0))) : kind === "soft" ? (gr.addColorStop(0, rgba(col, 1)), gr.addColorStop(0.5, rgba(col, 0.35)), gr.addColorStop(1, rgba(col, 0))) : (gr.addColorStop(0, rgba(col, 1)), gr.addColorStop(0.1, rgba(col, 0.75)), gr.addColorStop(0.3, rgba(col, 0.2)), gr.addColorStop(0.6, rgba(col, 0.05)), gr.addColorStop(1, rgba(col, 0))), x.fillStyle = gr, x.fillRect(0, 0, 64, 64), r2a_spr[k] = c;
}
function r2a_dot(g, s, x, y, r, a) {
  !(a > 3e-3) || !(r > 0) || (g.globalAlpha = Math.min(1, a), g.drawImage(s, x - r, y - r, r * 2, r * 2));
}
function r2a_down(src, f) {
  let c = src, W = src.width, H = src.height;
  for (; f > 1; ) {
    W = Math.max(1, Math.ceil(W / 2)), H = Math.max(1, Math.ceil(H / 2));
    let n = r2a_cv(W, H);
    n.getContext("2d").drawImage(c, 0, 0, W, H), c = n, f /= 2;
  }
  return c;
}
function r2a_beacons(g, C, t, u, a) {
  let s = r2a_sprite("#ff2814"), c = r2a_sprite("#ffb0a0", "soft");
  g.save(), g.globalCompositeOperation = "lighter";
  for (let b of C.beacons) {
    let on;
    if (b.st) on = 0.55;
    else {
      let ph = fract(t * 0.75 + b.ph);
      on = ph < 0.32 ? Math.pow(Math.sin(ph / 0.32 * Math.PI), 0.6) : 0;
    }
    if (on <= 0) continue;
    let k = on * a * b.k;
    r2a_dot(g, s, b.x, b.y, 9 * u * b.sz, k * 0.9), r2a_dot(g, c, b.x, b.y, 1.6 * u * b.sz + 0.5, k);
  }
  g.restore(), g.globalAlpha = 1;
}
function r2a_flicker(g, C, t) {
  for (let f of C.flick)
    hash(Math.floor(t / f.p + f.o)) < 0.5 || (g.globalAlpha = f.a, g.fillStyle = f.col, g.fillRect(f.x, f.y, f.w, f.h));
  g.globalAlpha = 1;
}
var r2a_T = (() => {
  let a = new Float32Array(65536), R = r2a_rand(12.3);
  for (let i = 0; i < 65536; i++) a[i] = R();
  return a;
})();
function r2a_vn(x, y, p) {
  let i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), i0 = (i % p + p) % p, i1 = (i0 + 1) % p, j0 = (j & 255) * 256, j1 = (j + 1 & 255) * 256, a = r2a_T[j0 + i0], b = r2a_T[j0 + i1], c = r2a_T[j1 + i0], d = r2a_T[j1 + i1], e = a + (b - a) * ux;
  return e + (c + (d - c) * ux - e) * uy;
}
function r2a_fbm(x, y, p, o) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < o; i++)
    s += a * r2a_vn(x * f, y * f + i * 17, p * f), n += a, f *= 2, a *= 0.5;
  return s / n;
}
function r2a_clouds(W, H, seed, P) {
  let c = r2a_cv(W, H), x = c.getContext("2d"), d = x.createImageData(W, H), D = d.data, A = hex(P.top), B = hex(P.bot), per = Math.round(P.sc), sy = P.sy || 1, V = new Float32Array(W * H), s1 = 0, s2 = 0;
  for (let j = 0; j < H; j++) {
    let vy = j / (H - 1) * per * H / W * sy + seed * 3.1;
    for (let i = 0; i < W; i++) {
      let v = r2a_fbm(i / W * per, vy, per, 5);
      V[j * W + i] = v, s1 += v, s2 += v * v;
    }
  }
  let smp = [];
  for (let k = 0; k < V.length; k += 7) smp.push(V[k]);
  smp.sort((a, b) => a - b);
  let q = smp[Math.floor(clamp(1 - P.cover, 0, 0.999) * smp.length)], n = W * H, sd = Math.sqrt(Math.max(1e-6, s2 / n - s1 / n * (s1 / n))), e0 = q - P.soft * sd, e1 = q + P.soft * sd;
  for (let j = 0; j < H; j++) {
    let yk = j / (H - 1), env = Math.pow(Math.sin(Math.PI * clamp(yk * (P.e0 || 1), 0, 1)), P.env || 0.7);
    for (let i = 0; i < W; i++) {
      let dn = smooth(e0, e1, V[j * W + i]) * env, m = clamp(Math.pow(yk, P.lp || 1.3) * (1.1 - 0.55 * dn) + (P.lb || 0), 0, 1), o = (j * W + i) * 4;
      D[o] = A[0] + (B[0] - A[0]) * m, D[o + 1] = A[1] + (B[1] - A[1]) * m, D[o + 2] = A[2] + (B[2] - A[2]) * m, D[o + 3] = 255 * clamp(dn * P.a, 0, 1);
    }
  }
  return x.putImageData(d, 0, 0), c;
}
function r2a_tile(g, c, off, y, W, H, a) {
  if (!c || !(a > 0)) return;
  let o = (off % W + W) % W;
  g.globalAlpha = Math.min(1, a), g.drawImage(c, -o, y, W, H), g.drawImage(c, W - o, y, W, H), g.globalAlpha = 1;
}
function r2a_moon(r, seed) {
  let R = Math.max(4, Math.ceil(r)), S2 = R * 2 + 2, c = r2a_cv(S2, S2), x = c.getContext("2d"), d = x.createImageData(S2, S2), D = d.data;
  for (let j = 0; j < S2; j++) for (let i = 0; i < S2; i++) {
    let dx = (i - R - 1 + 0.5) / R, dy = (j - R - 1 + 0.5) / R, rr = dx * dx + dy * dy, o = (j * S2 + i) * 4;
    if (rr > 1.05) {
      D[o + 3] = 0;
      continue;
    }
    let e = clamp((1 - Math.sqrt(rr)) * R + 0.5, 0, 1), z = Math.sqrt(Math.max(0, 1 - rr)), limb = 0.72 + 0.28 * Math.pow(z, 0.5), m = r2a_fbm(dx * 2.2 + seed, dy * 2.2 + seed, 64, 5), mar = smooth(0.4, 0.75, m) * 0.24, cr = (r2a_fbm(dx * 9 + seed * 2, dy * 9, 64, 3) - 0.5) * 0.1, k = limb * (1 - mar + cr), warm = clamp((dy + 1) * 0.5, 0, 1);
    D[o] = 255 * clamp(k, 0, 1), D[o + 1] = 255 * clamp(k * (0.88 - 0.1 * warm), 0, 1), D[o + 2] = 255 * clamp(k * (0.68 - 0.18 * warm), 0, 1), D[o + 3] = 255 * e;
  }
  return x.putImageData(d, 0, 0), c;
}
var r2b_cv = (w, h) => {
  let W = Math.max(1, Math.ceil(w)), H = Math.max(1, Math.ceil(h)), c = typeof OffscreenCanvas != "undefined" ? new OffscreenCanvas(W, H) : document.createElement("canvas");
  return c.width = W, c.height = H, c;
}, r2b_dpr = function(g) {
  try {
    return Math.min(2, Math.max(1, g.getTransform().a || 1));
  } catch {
    return 1;
  }
}, r2b_layer = function(w, h, d) {
  let c = r2b_cv(w * d, h * d), x = c.getContext("2d");
  return x.scale(d, d), [c, x];
}, r2b_fl = Math.floor;
var r2b_T = (() => {
  let a = new Float32Array(65536), q = 12345;
  for (let i = 0; i < 65536; i++)
    q = Math.imul(q, 1664525) + 1013904223 >>> 0, a[i] = q / 2147483648 - 1;
  return a;
})(), r2b_n2 = function(x, y) {
  let xi = r2b_fl(x), yi = r2b_fl(y), fx = x - xi, fy = y - yi, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), i0 = xi & 255, j0 = (yi & 255) << 8, i1 = i0 + 1 & 255, j1 = (yi + 1 & 255) << 8, T = r2b_T, a = T[j0 + i0], b = T[j0 + i1], c = T[j1 + i0], d = T[j1 + i1];
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}, r2b_n1 = function(x) {
  let xi = r2b_fl(x), fx = x - xi, u = fx * fx * (3 - 2 * fx), a = r2b_T[(xi & 4095) + 2e4], b = r2b_T[(xi + 1 & 4095) + 2e4];
  return a + (b - a) * u;
}, r2b_fbm = function(x, y, o) {
  let s = 0, a = 0.5;
  for (let i = 0; i < o; i++)
    s += a * r2b_n2(x, y), x = x * 2.03 + 17.1, y = y * 2.03 + 3.7, a *= 0.5;
  return s;
};
var r2b_stars = function(x, w, y0, y1, n, seed, u, o) {
  o = o || {};
  let pw = o.pow || 1, cols = ["#cfdcff", "#e8eeff", "#ffffff", "#fff1dc", "#ffd9b0"], NB = 6, B = [];
  for (let i = 0; i < cols.length * NB; i++) B.push([]);
  for (let i = 0; i < n; i++) {
    let a = hash(seed + i * 1.13), b = hash(seed + i * 2.71), m = hash(seed + i * 3.97), sx = a * w, sy = y0 + (y1 - y0) * Math.pow(b, pw);
    if (o.skip && o.skip(sx, sy)) continue;
    let br = Math.pow(m, o.mp || 7), ci = hash(seed + i * 5.3) * cols.length | 0, col = cols[ci], fadeY = o.fadeY ? o.fadeY(sy) : 1, al = (0.12 + 0.88 * br) * fadeY * (o.a || 1);
    if (al < 0.02) continue;
    let r = (0.32 + 1.25 * br) * Math.max(u, 0.45);
    if (br > 0.45) {
      glow(x, sx, sy, r * 6, col, 0.22 * br * fadeY), x.globalAlpha = Math.min(1, al), x.fillStyle = col, x.beginPath(), x.arc(sx, sy, r, 0, TAU), x.fill();
      continue;
    }
    B[ci * NB + Math.min(NB - 1, al * NB | 0)].push(sx - r, sy - r, r * 2);
  }
  for (let k = 0; k < B.length; k++) {
    let L = B[k];
    if (L.length) {
      x.globalAlpha = (k % NB + 0.6) / NB, x.fillStyle = cols[k / NB | 0], x.beginPath();
      for (let i = 0; i < L.length; i += 3) x.rect(L[i], L[i + 1], L[i + 2], L[i + 2]);
      x.fill();
    }
  }
  x.globalAlpha = 1;
}, r2b_moon = function(R) {
  let { sqrt, asin, cos, max, exp, pow, atan2 } = Math, D = Math.ceil(R * 2) + 4, c = r2b_cv(D, D), x = c.getContext("2d"), id = x.createImageData(D, D), d = id.data, C = D / 2, M = [[-0.52, 0.02, 0.3, 0.5, 0.9], [-0.3, -0.36, 0.27, 0.24, 1], [0.12, -0.36, 0.17, 0.16, 0.95], [0.27, -0.06, 0.22, 0.2, 0.85], [0.64, -0.27, 0.09, 0.11, 1], [0.48, 0.14, 0.12, 0.15, 0.7], [-0.2, 0.38, 0.19, 0.14, 0.75], [-0.52, 0.44, 0.1, 0.09, 0.8], [-0.08, -0.64, 0.36, 0.07, 0.55], [0.3, 0.3, 0.08, 0.08, 0.6], [0, -0.16, 0.1, 0.09, 0.8], [-0.72, -0.3, 0.1, 0.16, 0.6]], CR = [];
  for (let i = 0; i < 120; i++) {
    let cy = hash(i * 5.7 + 1) * 1.7 - 0.6;
    CR.push([hash(i * 3.1 + 7) * 2 - 1, cy, 8e-3 + 0.035 * pow(hash(i * 2.3 + 5), 3), 0.5 + hash(i * 8.1)]);
  }
  let RC = [[-0.12, 0.7, 0.03, 1], [-0.3, -0.14, 0.022, 0.55], [-0.62, -0.2, 0.014, 0.35], [0.62, 0.42, 0.013, 0.3]], AL = new Float32Array(D * D), MU = new Float32Array(D * D), MM = new Float32Array(D * D);
  for (let py = 0; py < D; py++) for (let px = 0; px < D; px++) {
    let o = (py * D + px) * 4, nx = (px + 0.5 - C) / R, ny = (py + 0.5 - C) / R, r2 = nx * nx + ny * ny, rr = sqrt(r2);
    if (rr > 1 + 1.5 / R) {
      d[o + 3] = 0;
      continue;
    }
    let mu = sqrt(max(0, 1 - r2)), lat = asin(clamp(ny, -1, 1)), lon = asin(clamp(nx / max(cos(lat), 0.05), -1, 1)), wn = r2b_fbm(lon * 2.6 + 4, lat * 2.6, 5), m = 0;
    for (let q of M) {
      let dx = (nx - q[0]) / q[2], dy = (ny - q[1]) / q[3], dd = sqrt(dx * dx + dy * dy) + 0.75 * wn;
      m = max(m, q[4] * smooth(1.2, 0.4, dd));
    }
    let mot = r2b_fbm(lon * 16 + 9, lat * 16, 4);
    m = clamp(m * (0.9 + 0.25 * r2b_fbm(lon * 5 + 2, lat * 5, 3)), 0, 1);
    let a = lerp(0.82 + 0.07 * r2b_fbm(lon * 6 + 1, lat * 6, 3) + 0.05 * mot, 0.5 + 0.05 * mot + 0.04 * r2b_fbm(lon * 4 + 5, lat * 4, 2), m);
    AL[py * D + px] = a, MU[py * D + px] = mu, MM[py * D + px] = m, d[o + 3] = clamp((1 - rr) * R + 0.5, 0, 1) * 255;
  }
  let box = (q, ext, f) => {
    let x0 = Math.max(0, Math.floor(C + (q[0] - q[2] * ext) * R)), x1 = Math.min(D - 1, Math.ceil(C + (q[0] + q[2] * ext) * R)), y0 = Math.max(0, Math.floor(C + (q[1] - q[2] * ext) * R)), y1 = Math.min(D - 1, Math.ceil(C + (q[1] + q[2] * ext) * R));
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      let i = py * D + px;
      if (!d[i * 4 + 3]) continue;
      let ex = (px + 0.5 - C) / R - q[0], ey = (py + 0.5 - C) / R - q[1];
      f(i, ex, ey, sqrt(ex * ex + ey * ey) / q[2]);
    }
  };
  for (let q of CR) box(q, 1.4, (i, ex, ey, dd) => {
    if (dd > 1.4) return;
    let hl = (1 - 0.7 * MM[i]) * q[3];
    dd < 0.8 && (AL[i] -= 0.025 * hl), AL[i] += 0.035 * hl * exp(-pow((dd - 0.92) / 0.15, 2)) - 0.02 * hl * (ex / q[2]) * (dd < 1 ? 1 : 0);
  });
  for (let q of RC) box(q, 22, (i, ex, ey, dd) => {
    if (AL[i] += 0.16 * q[3] * exp(-dd * dd * 0.9) + 0.06 * q[3] * exp(-dd / 2.2), dd > 1) {
      let an = atan2(ey, ex), ry = r2b_n1(an * 19 + q[0] * 9) * 0.5 + 0.5 + 0.3 * r2b_n1(an * 41 + 3) * 0.5;
      AL[i] += 0.07 * q[3] * pow(clamp(ry, 0, 1), 4) * exp(-dd / 9);
    }
  });
  for (let i = 0; i < D * D; i++) {
    let o = i * 4;
    if (!d[o + 3]) continue;
    let L = AL[i] * (0.78 + 0.22 * pow(MU[i], 0.5));
    d[o] = clamp(L * 278, 0, 255), d[o + 1] = clamp(L * 272, 0, 255), d[o + 2] = clamp(L * 256, 0, 255);
  }
  return x.putImageData(id, 0, 0), c;
};
var r3a_cv = (w, h) => r2a_cv(w, h);
function r3a_rand(seed) {
  let s = new Uint32Array(1);
  s[0] = Math.floor(seed * 7919) + 2654435769 >>> 0 || 1;
  for (let i = 0; i < 3; i++) {
    let x = s[0];
    x ^= x << 13, x ^= x >>> 17, x ^= x << 5, s[0] = x;
  }
  return () => {
    let x = s[0];
    return x ^= x << 13, x ^= x >>> 17, x ^= x << 5, s[0] = x, (x >>> 0) / 4294967296;
  };
}
var r3a_WP = ["#fff7ea", "#ffe2b4", "#ffc47a", "#dce8ff", "#ffffff", "#ffa44c"], r3a_LV = [0.2, 0.4, 0.66, 1], r3a_lv = (a) => a > 0.83 ? 3 : a > 0.53 ? 2 : a > 0.3 ? 1 : 0;
function r3a_wpath(c, C) {
  let p = C.shorePts, H = C.H, W = C.W;
  c.beginPath(), c.moveTo(-10, H + 10);
  for (let k = 0; k < p.length; k += 2) c.lineTo(clamp(p[k], -10, W + 10), p[k + 1]);
  c.lineTo(W + 10, H + 10), c.closePath();
}
function r3a_cars(g, S, C, t, A, P) {
  if (!C.lanes.length) return;
  S.car || (S.car = r3a_cv(C.W / 2, C.H / 2));
  let cx = S.car.getContext("2d"), Q = C.Q, lr = C.lr;
  cx.setTransform(1, 0, 0, 1, 0, 0), cx.globalCompositeOperation = "source-over", cx.clearRect(0, 0, S.car.width, S.car.height), cx.setTransform(0.5, 0, 0, 0.5, 0, 0), cx.lineCap = "round";
  let P1 = [[], [], []], P2 = [[], [], []], spd = (P.carV || 14) * (0.8 + 0.4 * (A.level || 0));
  C.lanes.forEach((L, li) => {
    let len = L.dir ? (lr.i1 - lr.i0) * lr.BX : (lr.j1 - lr.j0) * lr.BZ, n = Math.min(40, Math.round(len / (P.carGap || 90)));
    for (let k = 0; k < n; k++) {
      let side = k & 1, h0 = hash(li * 17.3 + k * 3.1), v = spd * (0.7 + 0.6 * hash(li * 5.7 + k)), s = fract(h0 + (side ? -1 : 1) * t * v / len), base = L.dir ? lr.i0 * lr.BX : lr.j0 * lr.BZ, pos = base + s * len, off = (side ? 0.22 : -0.22) * L.w, tl = (side ? -1 : 1) * (10 + 8 * hash(k + li)), a1 = L.dir ? pos : L.a + off, b1 = L.dir ? L.b + off : pos, a2 = L.dir ? pos - tl : a1, b2 = L.dir ? b1 : pos - tl, Z1 = lr.WZ(a1, b1);
      if (Z1 > lr.zc || Z1 < 60) continue;
      let d = C.pr(lr.WX(a1, b1), 1, Z1, 40);
      if (d < 10) continue;
      let x1 = Q[40], y1 = Q[41];
      C.pr(lr.WX(a2, b2), 1, lr.WZ(a2, b2), 40);
      let s2 = C.F / d, wc = s2 > 0.5 ? 2 : s2 > 0.18 ? 1 : 0;
      (side ? P2 : P1)[wc].push(x1, y1, Q[40], Q[41]);
    }
  });
  for (let wc = 0; wc < 3; wc++) {
    cx.lineWidth = [1.6, 2.4, 3.6][wc];
    for (let [L, col, a] of [[P1[wc], "#ffffff", 0.95], [P2[wc], "#ffb080", 0.75]])
      if (L.length) {
        cx.globalAlpha = a, cx.strokeStyle = col, cx.beginPath();
        for (let k = 0; k < L.length; k += 4)
          cx.moveTo(L[k], L[k + 1]), cx.lineTo(L[k + 2], L[k + 3]);
        cx.stroke();
      }
  }
  cx.globalAlpha = 1, cx.setTransform(1, 0, 0, 1, 0, 0), cx.globalCompositeOperation = "destination-in", cx.drawImage(C.mk, 0, 0), g.save(), g.globalCompositeOperation = "lighter", g.globalAlpha = P.carA || 0.9, g.drawImage(S.car, 0, 0, C.W, C.H), g.restore();
}
function r3a_sparks(g, C, t, u, A) {
  let sp = r2a_sprite("#fff4e0", "soft");
  g.save(), g.globalCompositeOperation = "lighter";
  let T = C.TW;
  for (let k = 0; k < T.length; k += 3) {
    let ph = Math.sin(t * (1.3 + 2.2 * hash(k)) + k * 1.7), a = Math.pow(Math.max(0, ph), 6);
    a < 0.05 || r2a_dot(g, sp, T[k], T[k + 1], (2.2 + T[k + 2]) * u * 1.6, 0.5 * a + 0.1 * A.hat);
  }
  let bs = r2a_sprite("#ff6a50"), bc = r2a_sprite("#ffd0c0", "soft"), B = C.BC;
  for (let k = 0; k < B.length; k += 4) {
    let ph = fract(t * 0.7 + B[k + 2]), on = ph < 0.3 ? Math.sin(ph / 0.3 * Math.PI) : 0;
    on <= 0 || (r2a_dot(g, bs, B[k], B[k + 1], 7 * u, 0.8 * on * B[k + 3]), r2a_dot(g, bc, B[k], B[k + 1], 1.5 * u + 0.4, on * B[k + 3]));
  }
  g.restore(), g.globalAlpha = 1;
}
function r3a_ripple(g, R, y0, W, H, t, u, amp, a, N) {
  if (!R || !(a > 0)) return;
  g.globalAlpha = a;
  let y0i = Math.max(0, Math.floor(y0)), y = y0i;
  for (let j = 0; j < N; j++) {
    let y1 = Math.min(H, y0i + (H - y0i) * Math.pow((j + 1) / N, 1.4)), sh = y1 - y;
    if (sh <= 0) continue;
    let dk = (y - y0i) / (H - y0i), dx = (Math.sin(t * 1.1 + j * 0.37) * 0.5 + Math.sin(t * 0.63 - j * 0.21) * 0.3 + Math.sin(t * 2.3 + j * 2.9) * 0.2) * amp * u * (0.3 + 1.4 * dk);
    g.drawImage(R, 0, y, W, sh, dx, y, W, sh), y = y1;
  }
  g.globalAlpha = 1;
}
function r3a_sky(g, C, S, t, stops, starA) {
  vgrad(g, C.W, Math.ceil(C.hy) + 2, stops), S.st || (S.st = r1b_stars(Math.round(160 * C.W / 1300), 7, 0, C.W, 0, C.hy * 0.92)), r1b_drawStars(g, S.st, C.W / 1380, t, starA, "#eef2ff", 0);
}
function r3b_fade(S, t) {
  return S.t1 == null ? 0 : (S.n1 = (S.n1 || 0) + 1, t > S.t1 ? clamp((t - S.t1) / 0.6, 0, 1) : S.n1 > 1 ? 1 : 0);
}
function r3b_begin(g, w, h, S) {
  if (S.Fk !== w + "x" + h) {
    S.Fk = w + "x" + h;
    let d = r2b_dpr(g);
    S.dd = d, S.F = r2b_cv(w * d, h * d), S.Fx = S.F.getContext("2d");
    let bw = Math.max(40, Math.round(w * d / 6)), bh = Math.max(23, Math.round(bw * h / w));
    S.B1 = r2b_cv(bw, bh), S.B1x = S.B1.getContext("2d"), S.Bt = r2b_cv(bw, bh), S.Btx = S.Bt.getContext("2d"), S.B2 = r2b_cv(Math.ceil(bw / 4), Math.ceil(bh / 4)), S.B2x = S.B2.getContext("2d");
    for (let c of [S.B1x, S.B2x]) {
      c.imageSmoothingEnabled = !0;
      try {
        c.imageSmoothingQuality = "high";
      } catch {
      }
    }
  }
  let x = S.Fx;
  return x.setTransform(S.dd, 0, 0, S.dd, 0, 0), x.globalAlpha = 1, x.globalCompositeOperation = "source-over", x.imageSmoothingEnabled = !0, x;
}
function r3b_cam(x, w, h, t, amt, sp) {
  drift(x, w, h, t, amt, sp);
  let s = 1 + amt * 0.62;
  x.translate(w / 2, h / 2), x.scale(s, s), x.translate(-w / 2, -h / 2);
}
function r3b_wob(x, img, y0, y1, w, t, u, amp, N, sp, a) {
  if (!img || !(a > 0)) return;
  let H = y1 - y0, ky = img.height / H, a0 = x.globalAlpha;
  x.globalAlpha = a;
  let ya = y0;
  for (let j = 0; j < N; j++) {
    let k = Math.pow((j + 1) / N, 1.35), yb = y0 + H * k, dk = (ya - y0) / H, dx = (Math.sin(t * sp * 1.1 + j * 0.37) * 0.5 + Math.sin(t * sp * 0.63 - j * 0.21) * 0.3 + Math.sin(t * sp * 2.3 + j * 2.9) * 0.2) * amp * u * (0.25 + 1.2 * dk), sh = Math.max(0.5, (yb - ya) * ky), sy = Math.min((ya - y0) * ky, img.height - sh);
    x.drawImage(img, 0, sy, img.width, sh, dx, ya, w, yb - ya + 0.6), ya = yb;
  }
  x.globalAlpha = a0;
}
function r4a_wpath(c, C) {
  if (!C.wpS) return r3a_wpath(c, C);
  c.beginPath();
  for (let s of C.wpS) {
    c.moveTo(s[0], s[1]);
    for (let k = 2; k < s.length; k += 2) c.lineTo(s[k], s[k + 1]);
    c.closePath();
  }
}
function r4a_inPoly(pl, X, Z) {
  let ins = !1;
  for (let i = 0, j = pl.length - 2; i < pl.length; j = i, i += 2) {
    let xi = pl[i], zi = pl[i + 1], xj = pl[j], zj = pl[j + 1];
    zi > Z != zj > Z && X < (xj - xi) * (Z - zi) / (zj - zi) + xi && (ins = !ins);
  }
  return ins;
}
function r4a_post(C, P) {
  let { cv, W, H, hy } = C, x = cv.getContext("2d");
  if (P.dof) {
    let T = r3a_cv(W, H), tx = T.getContext("2d");
    tx.drawImage(r2a_down(cv, 4), 0, 0, W, H), tx.globalCompositeOperation = "destination-in";
    let gr = tx.createLinearGradient(0, hy - H * 0.2, 0, H);
    gr.addColorStop(0, `rgba(0,0,0,${P.dof})`), gr.addColorStop(0.22, `rgba(0,0,0,${P.dof})`), gr.addColorStop(0.5, `rgba(0,0,0,${P.dof * 0.3})`), gr.addColorStop(0.75, "rgba(0,0,0,0)"), tx.fillStyle = gr, tx.fillRect(0, 0, W, H), x.drawImage(T, 0, 0);
  }
  if (P.bankGlow && (C.wpS || C.shorePts)) {
    let [bc, bw, ba] = P.bankGlow;
    x.save(), x.globalCompositeOperation = "lighter", r4a_wpath(x, C), x.lineJoin = "round", x.strokeStyle = rgba(bc, ba), x.lineWidth = bw * W / 1380, x.stroke(), x.lineWidth = bw * W / 1380 * 0.35, x.stroke(), x.restore();
  }
  if (P.shoreSoft && (C.wpS || C.shorePts)) {
    let M = r3a_cv(W / 4, H / 4), mx = M.getContext("2d");
    mx.scale(0.25, 0.25), r4a_wpath(mx, C), mx.strokeStyle = "#fff", mx.lineJoin = "round", mx.lineWidth = P.shoreSoft * W / 1380, mx.stroke();
    let T = r3a_cv(W, H), tx = T.getContext("2d");
    tx.drawImage(r2a_down(cv, 4), 0, 0, W, H), tx.globalCompositeOperation = "destination-in", tx.drawImage(r2a_down(M, 2), 0, 0, W, H), x.drawImage(T, 0, 0);
  }
  P.soft && (x.globalAlpha = P.soft, x.drawImage(r2a_down(cv, 2), 0, 0, W, H), x.globalAlpha = 1);
}
function r4a_water(g, C, t, cu, o) {
  if (g.save(), r4a_wpath(g, C), g.clip(), o.sheen) {
    let gr = g.createLinearGradient(0, C.hy, 0, C.H);
    gr.addColorStop(0, rgba(o.sc || "#8090a0", o.sheen)), gr.addColorStop(0.35, rgba(o.sc || "#8090a0", o.sheen * 0.25)), gr.addColorStop(1, rgba(o.sc || "#8090a0", 0)), g.fillStyle = gr, g.fillRect(0, C.hy, C.W, C.H - C.hy);
  }
  if (g.globalCompositeOperation = "lighter", o.smear) for (let k = 1; k <= 4; k++)
    g.globalAlpha = o.smear * (1 - k / 5), g.drawImage(C.b1, 0, C.H * 0.012 * k * k, C.W, C.H * (1 + 0.04 * k));
  if (o.ga) {
    let y0 = o.y0, k = o.k || 1.6;
    g.translate(0, y0 * (1 + k)), g.scale(1, -k), g.globalAlpha = o.ga, g.drawImage(C.b1, 0, 0, C.W, C.H), g.globalAlpha = Math.min(1, o.ga * 1.3), g.drawImage(C.b2, 0, 0, C.W, C.H);
  }
  g.restore(), g.globalAlpha = 1, r3a_ripple(g, C.Rf, C.hy, C.W, C.H, t, cu, o.amp || 1.8, o.ra || 0.85, 44);
}
function r4a_piers(E, pts, wet, seed, step, maxZ) {
  let { x, pr, Q, dotR, RR, u, F, ZH } = E, R = r3a_rand(seed), acc = 0;
  x.fillStyle = "#16181c";
  for (let k = 0; k + 3 < pts.length; k += 2) {
    let Xa = pts[k], Za = pts[k + 1], Xb = pts[k + 2], Zb = pts[k + 3], L = Math.hypot(Xb - Xa, Zb - Za);
    if (!(L > 0) || L > 400 || (acc += L, acc < step)) continue;
    acc = -step * R() * 0.8;
    let mX = (Xa + Xb) / 2, mZ = (Za + Zb) / 2;
    if (mZ > maxZ || mZ < 120) continue;
    let nx = -(Zb - Za) / L, nz = (Xb - Xa) / L;
    if (!wet(mX + nx * 30, mZ + nz * 30) && (nx = -nx, nz = -nz, !wet(mX + nx * 30, mZ + nz * 30)))
      continue;
    let len = 35 + 120 * R() * R(), wd = 7 + 12 * R(), tx = -nz, tz = nx, c = [mX - tx * wd / 2, mZ - tz * wd / 2, mX + tx * wd / 2, mZ + tz * wd / 2, mX + tx * wd / 2 + nx * len, mZ + tz * wd / 2 + nz * len, mX - tx * wd / 2 + nx * len, mZ - tz * wd / 2 + nz * len];
    if (!wet(c[4], c[5]) || !wet(c[6], c[7])) continue;
    let ok = 1;
    for (let q = 0; q < 4; q++) pr(c[q * 2], 3, c[q * 2 + 1], q * 2) < 4 && (ok = 0);
    if (!ok) continue;
    x.beginPath(), x.moveTo(Q[0], Q[1]), x.lineTo(Q[2], Q[3]), x.lineTo(Q[4], Q[5]), x.lineTo(Q[6], Q[7]), x.closePath(), x.fill();
    let n = Math.max(2, Math.round(len / (7 + 9 * R()))), sd = R() < 0.4;
    for (let i = 1; i <= n; i++) {
      let s = i / n;
      for (let o of sd ? [-0.45, 0.45] : [0]) {
        let X = mX + nx * len * s + tx * wd * o, Z = mZ + nz * len * s + tz * wd * o, d = pr(X, 4, Z, 24);
        if (d < 4) continue;
        let fa = 1 - Math.exp(-d / ZH), a = (0.5 + 0.45 * R()) * (1 - fa * 0.55) * (i === n ? 1.3 : 1), sz = clamp(F / d * 2.4, 0.7, 2 * u), sx = Q[24], sy = Q[25];
        dotR(R() < 0.6 ? 2 : R() < 0.5 ? 4 : 1, a, sx, sy, sz), E.Rf && R() < 0.45 && (pr(X, -4, Z, 26), RR[8 + r3a_lv(a * 0.5)].push(Q[26] - sz * 0.4, Q[27], sz * 0.8, clamp(F / d * 55, 4, 36 * u) * (0.4 + 0.8 * R())));
      }
    }
  }
  E.flushAll();
}
function r4a_moonPath(g, C, mx, y0, t, u, a) {
  let D = C.H - y0;
  g.save(), g.globalCompositeOperation = "lighter", g.translate(mx, y0), g.scale(0.16, 1), r2a_dot(g, r2a_sprite("#fff0d8", "soft"), 0, D * 0.45, D * 1.05, 0.16 * a), g.restore(), g.save(), g.globalCompositeOperation = "lighter", g.fillStyle = "#fff4e0";
  for (let i = 0; i < 120; i++) {
    let k = Math.pow(hash(i * 2.31), 1.6), y = y0 + 1 + D * k, spread = (6 + 90 * k) * u, f = 0.5 + 0.5 * Math.sin(t * (1.3 + 2.6 * hash(i * 7.7)) + i * 2.1);
    if (f < 0.25) continue;
    let wd = (3 + 40 * k) * u * (0.25 + 0.75 * hash(i * 3.1)), xo = (hash(i * 5.3) - 0.5) * 2 * spread * (0.4 + 0.6 * hash(i * 9.1)) + Math.sin(t * 0.9 + i) * 2 * u;
    g.globalAlpha = a * f * (0.7 - 0.35 * k) * (0.35 + 0.65 * hash(i * 1.3)) * Math.exp(-Math.pow(xo / spread, 2) * 1.5), g.fillRect(mx + xo - wd / 2, y, wd, (0.6 + 1.8 * k) * u);
  }
  g.restore(), g.globalAlpha = 1;
}
var r4a_rc = (Z) => 60 + 230 * Math.sin(Z / 1400 - 0.5) + 0.06 * Z + 70 * noise1(Z / 520 + 3), r4a_rw = (Z) => 100 + 30 * noise1(Z / 640 + 8) + Z * 2e-3;
function r4a_river(c, hw, zEnd) {
  let L = [], R = [];
  for (let k = 0; ; k++) {
    let z = Math.min(k ? 40 * Math.pow(1.11, k) : 1, zEnd);
    if (L.push(c(z) - hw(z), z), R.push(c(z) + hw(z), z), z >= zEnd) break;
  }
  let poly = L.slice();
  for (let k = R.length - 2; k >= 0; k -= 2) poly.push(R[k], R[k + 1]);
  let cut = (B) => {
    let o = [];
    for (let k = 0; k < B.length; k += 2) B[k + 1] < 9e3 && o.push(B[k], B[k + 1]);
    return o;
  };
  return { poly, L: cut(L), R: cut(R) };
}
function r4a_roadBridge(E, X0, X1, Z, yd, lampA) {
  let { x, pr, Q, dotR, RR, u, F, ZH } = E;
  pr(X0, yd, Z - 7, 0), pr(X1, yd, Z - 7, 2), pr(X1, yd, Z + 7, 4), pr(X0, yd, Z + 7, 6), pr(X1, 0, Z - 7, 8), pr(X0, 0, Z - 7, 10), x.fillStyle = "#07080a", x.beginPath(), x.moveTo(Q[0], Q[1]), x.lineTo(Q[2], Q[3]), x.lineTo(Q[4], Q[5]), x.lineTo(Q[6], Q[7]), x.closePath(), x.fill(), x.fillStyle = "#0b0c0f", x.beginPath(), x.moveTo(Q[0], Q[1]), x.lineTo(Q[2], Q[3]), x.lineTo(Q[2], Q[3] + Math.max(1, (Q[9] - Q[3]) * 0.25)), x.lineTo(Q[0], Q[1] + Math.max(1, (Q[11] - Q[1]) * 0.25)), x.closePath(), x.fill();
  let n = Math.round((X1 - X0) / 13);
  for (let i = 0; i <= n; i++) {
    let X = lerp(X0, X1, i / n);
    for (let dz of [-6, 6]) {
      let d = pr(X, yd + 2, Z + dz, 24);
      if (d < 4) continue;
      let fa = 1 - Math.exp(-d / ZH), a = (lampA || 0.8) * (0.75 + 0.25 * E.RG()) * (1 - fa * 0.6), sx = Q[24], sy = Q[25], sz = clamp(F / d * 2.6, 0.8, 2.2 * u);
      dotR(2, a, sx, sy, sz), dz < 0 && E.Rf && (pr(X, -yd - 2, Z + dz, 26), RR[8 + r3a_lv(a * 0.55)].push(Q[26] - sz * 0.4, Q[27], sz * 0.8, clamp(F / d * 60, 4, 40 * u) * (0.5 + 0.7 * E.RG())));
    }
  }
  E.flushAll();
}
var r4a_RV = r4a_river(r4a_rc, r4a_rw, 9e4), r4a_P32 = {
  seed: 32,
  cam: { f: 0.9, p: 0.16, h: 400 },
  yaw: 0.3,
  gx: 0,
  gz: 0,
  BX: 108,
  BZ: 90,
  wS: 15,
  wA: 28,
  av: 4,
  bv: 5,
  zmin: 220,
  zmax: 15e3,
  ZH: 5200,
  minPx: 12,
  carpet: 28e3,
  wet: (X, Z) => Math.abs(X - r4a_rc(Z)) < r4a_rw(Z),
  wetPad: 1,
  wpolys: [r4a_RV.poly],
  banks: [r4a_RV.L, r4a_RV.R],
  promo: 16,
  refl: { st: 5, n: 0.3, a: 0.45 },
  reflT: (X, Z) => Math.abs(X - r4a_rc(Z - 250)) < r4a_rw(Z) + 520,
  clusters: [{ x: -500, z: 1900, r: 460, h: 1 }, { x: 700, z: 2500, r: 420, h: 0.85 }, { x: -1300, z: 3300, r: 520, h: 0.6 }, { x: 1500, z: 3900, r: 480, h: 0.55 }],
  tower: 500,
  hmin: 10,
  hvar: 44,
  bh: 190,
  sky: [[0, "#0d1828"], [0.5, "#1c2e46"], [0.84, "#3e5a78"], [1, "#7a98b6"]],
  haze: "#4c5c6e",
  hzA: 0.8,
  body: "#0e1217",
  side: "#0a0d11",
  roof: "#131820",
  gnd0: "#2c3440",
  gnd1: "#14181e",
  wat0: "#9ab2c8",
  wat1: "#56708a",
  wat2: "#2a3a4a",
  wat3: "#121a24",
  shoreSoft: 10,
  promoSkip: 0.5,
  promoA: 0.4,
  grain: 0.045,
  cars: 1,
  carZ: 5e3,
  b1: 0.6,
  b2: 0.55,
  b3: 0.2,
  grade: "#bfe4ff",
  ga: 0.9,
  lift: "#1a2c40",
  liftA: 0.05,
  soft: 0.35,
  dof: 0.55,
  winA: 0.9,
  dz: 0.05,
  ds: 0.02,
  cdark: 0.36,
  extra(E) {
    for (let Z of [1500, 2900, 5200, 8200]) {
      let c = r4a_rc(Z), hw = r4a_rw(Z) + 45;
      r4a_roadBridge(E, c - hw, c + hw, Z, 10, 0.85);
    }
  }
};
function r4a_brP(B, s, o) {
  let dx = B.bx - B.ax, dz = B.bz - B.az, L = Math.hypot(dx, dz);
  return [B.ax + dx * s - dz / L * o, B.az + dz * s + dx / L * o];
}
function r4a_brCable(B, s) {
  let lo = B.dy + 9;
  if (s < B.t0) return B.dy + (B.ty - B.dy) * Math.pow(s / B.t0, 1.5);
  if (s > B.t1) return B.dy + (B.ty - B.dy) * Math.pow((1 - s) / (1 - B.t1), 1.5);
  let k = (s - (B.t0 + B.t1) / 2) / ((B.t1 - B.t0) / 2);
  return lo + (B.ty - lo) * k * k;
}
function r4a_suspBridge(E, B) {
  let { x, pr, Q, dotR, RR, u, F, ZH } = E, R = E.RG, refl = (a, sx, sy, sz, d, X, Y, Z) => {
    E.Rf && (pr(X, -Y, Z, 26), RR[8 + r3a_lv(a)].push(Q[26] - sz * 0.4, Q[27], sz * 0.8, clamp(F / d * 70, 4, 46 * u) * (0.5 + 0.7 * R())));
  }, N = 90, lw = Math.max(0.5, 0.7 * u);
  x.fillStyle = "#07080a", x.beginPath();
  for (let i = 0; i <= N; i++) {
    let [X, Z] = r4a_brP(B, i / N, -9);
    pr(X, B.dy, Z, 0), i ? x.lineTo(Q[0], Q[1]) : x.moveTo(Q[0], Q[1]);
  }
  for (let i = N; i >= 0; i--) {
    let [X, Z] = r4a_brP(B, i / N, 9);
    pr(X, B.dy - 5, Z, 0), x.lineTo(Q[0], Q[1]);
  }
  x.closePath(), x.fill(), x.lineCap = "butt";
  for (let s of [B.t0, B.t1]) {
    for (let o of [-11, 11]) {
      let [X2, Z2] = r4a_brP(B, s, o), d = pr(X2, 0, Z2, 0);
      pr(X2, B.ty + 6, Z2, 2), x.strokeStyle = "#1c2026", x.lineWidth = Math.max(1, F / d * 7), x.beginPath(), x.moveTo(Q[0], Q[1]), x.lineTo(Q[2], Q[3]), x.stroke(), x.globalCompositeOperation = "lighter", x.strokeStyle = "#ffe6c4", x.globalAlpha = 0.32, x.lineWidth = Math.max(0.6, F / d * 3), x.beginPath(), x.moveTo(Q[0], Q[1]), x.lineTo(Q[2], Q[3]), x.stroke(), x.globalAlpha = 1, x.globalCompositeOperation = "source-over", E.Rf && (pr(X2, -B.ty * 0.8, Z2, 4), RR[4].push(Q[0] - 0.5, Q[1], 1, Math.max(4, (Q[5] - Q[1]) * 0.8)));
    }
    for (let hy of [B.ty - 4, B.ty * 0.62]) {
      let [X1, Z1] = r4a_brP(B, s, -11), [X2, Z2] = r4a_brP(B, s, 11);
      pr(X1, hy, Z1, 0);
      let d = pr(X2, hy, Z2, 2);
      x.strokeStyle = "#2a2e36", x.lineWidth = Math.max(0.8, F / d * 4), x.beginPath(), x.moveTo(Q[0], Q[1]), x.lineTo(Q[2], Q[3]), x.stroke();
    }
    let [X, Z] = r4a_brP(B, s, 0);
    pr(X, B.ty + 8, Z, 0), E.out.BC.push(Q[0], Q[1], R(), 1);
  }
  x.globalCompositeOperation = "lighter", x.strokeStyle = "#cfd8e6", x.lineWidth = lw * 0.7, x.globalAlpha = 0.16, x.beginPath();
  for (let o of [-10, 10]) for (let i = 1; i < N; i++) {
    let s = i / N, [X, Z] = r4a_brP(B, s, o);
    pr(X, B.dy, Z, 0), pr(X, r4a_brCable(B, s), Z, 2), x.moveTo(Q[0], Q[1]), x.lineTo(Q[2], Q[3]);
  }
  x.stroke(), x.globalAlpha = 0.42, x.lineWidth = lw, x.beginPath();
  for (let o of [-10, 10]) for (let i = 0; i <= N * 2; i++) {
    let s = i / (N * 2), [X, Z] = r4a_brP(B, s, o);
    pr(X, r4a_brCable(B, s), Z, 0), i ? x.lineTo(Q[0], Q[1]) : x.moveTo(Q[0], Q[1]);
  }
  x.stroke(), x.globalAlpha = 1, x.globalCompositeOperation = "source-over";
  for (let o of [-10, 10]) {
    for (let i = 0; i <= 56; i++) {
      let s = i / 56, [X, Z] = r4a_brP(B, s, o), Y = r4a_brCable(B, s), d = pr(X, Y, Z, 24), fa = 1 - Math.exp(-d / ZH), a = 0.95 * (1 - fa * 0.5), sz = clamp(F / d * 3, 0.9, 2.4 * u), sx = Q[24], sy = Q[25];
      dotR(4, a, sx, sy, sz), R() < 0.6 && refl(a * 0.5, sx, sy, sz, d, X, Y, Z);
    }
    for (let i = 0; i <= 80; i++) {
      let s = i / 80, [X, Z] = r4a_brP(B, s, o * 0.8), d = pr(X, B.dy + 2, Z, 24), fa = 1 - Math.exp(-d / ZH), a = 0.8 * (1 - fa * 0.5), sz = clamp(F / d * 2.6, 0.8, 2 * u), sx = Q[24], sy = Q[25];
      dotR(2, a, sx, sy, sz), o < 0 && R() < 0.7 && refl(a * 0.5, sx, sy, sz, d, X, B.dy, Z);
    }
  }
  E.flushAll();
}
function r4a_brCars(g, C, B, t, u) {
  g.save(), g.globalCompositeOperation = "lighter";
  let sw = r2a_sprite("#ffffff", "soft"), sr = r2a_sprite("#ffb080", "soft");
  for (let k = 0; k < 26; k++) {
    let dir = k & 1, v = 0.018 * (0.8 + 0.4 * hash(k * 3.7)), s = fract(hash(k * 1.9) + (dir ? -1 : 1) * t * v), [X, Z] = r4a_brP(B, s, dir ? -4 : 4), d = C.pr(X, B.dy + 2, Z, 40);
    d < 10 || r2a_dot(g, dir ? sr : sw, C.Q[40], C.Q[41], clamp(C.F / d * 5, 1, 4 * u), dir ? 0.6 : 0.8);
  }
  g.restore(), g.globalAlpha = 1;
}
var r4a_CAM34 = { f: 0.95, p: 0.2, h: 420 };
function r4a_fxz(cam, pts) {
  let sp = Math.sin(cam.p), cp = Math.cos(cam.p), o = [];
  for (let k = 0; k < pts.length; k += 2) {
    let Z = pts[k + 1], d = Z * cp + cam.h * sp;
    o.push((pts[k] - 0.5) * d / cam.f, Z);
  }
  return o;
}
function r4a_rough(pl, n, a1, a2, seed) {
  let o = [], N = pl.length / 2;
  for (let k = 0; k < N; k++) {
    let X0 = pl[k * 2], Z0 = pl[k * 2 + 1], X1 = pl[(k + 1) % N * 2], Z1 = pl[(k + 1) % N * 2 + 1], L = Math.hypot(X1 - X0, Z1 - Z0) || 1, nx = -(Z1 - Z0) / L, nz = (X1 - X0) / L;
    for (let i = 0; i < n; i++) {
      let s = i / n, X = lerp(X0, X1, s), Z = lerp(Z0, Z1, s), q = k * n + i, dd = a1 * noise1(q * 0.21 + seed) + a2 * noise1(q * 0.9 + seed * 3);
      if (Z < 60) {
        o.push(X, Z);
        continue;
      }
      o.push(X + nx * dd, Z + nz * dd);
    }
  }
  return o;
}
var r4a_BAY = r4a_rough(r4a_fxz(r4a_CAM34, [0.33, 1, 0.31, 380, 0.29, 640, 0.31, 860, 0.335, 1e3, 0.3, 1250, 0.315, 1550, 0.35, 1800, 0.37, 2100, 0.365, 2350, 0.4, 2600, 0.44, 2760, 0.49, 2830, 0.53, 2790, 0.565, 2850, 0.6, 2700, 0.625, 2450, 0.63, 2150, 0.66, 1900, 0.65, 1650, 0.68, 1380, 0.705, 1100, 0.69, 900, 0.72, 700, 0.71, 420, 0.69, 1]), 6, 32, 7, 3.1);
function r4a_pn(x, y, p, o) {
  let i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), i0 = (i % p + p) % p, i1 = (i0 + 1) % p, j0 = (j % p + p) % p * 256 + o, j1 = ((j + 1) % p + p) % p * 256 + o, T = r2a_T;
  return lerp(lerp(T[j0 + i0 & 65535], T[j0 + i1 & 65535], ux), lerp(T[j1 + i0 & 65535], T[j1 + i1 & 65535], ux), uy);
}
function r4a_fogTile(N, per, seed, cover, soft, col) {
  let c = r3a_cv(N, N), x = c.getContext("2d"), d = x.createImageData(N, N), D = d.data, [r, gg, b] = hex(col), V = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let o = 0; o < 5; o++)
      s += a * r4a_pn(i / N * per * f, j / N * per * f, per * f, o * 9973 + seed * 977 | 0), n += a, f *= 2, a *= 0.5;
    V[j * N + i] = s / n;
  }
  let sm = [], s1 = 0, s2 = 0;
  for (let k = 0; k < N * N; k += 3)
    sm.push(V[k]), s1 += V[k], s2 += V[k] * V[k];
  sm.sort((a, b2) => a - b2);
  let q = sm[Math.floor((1 - cover) * sm.length)], sd = Math.sqrt(Math.max(1e-6, s2 / sm.length - (s1 / sm.length) ** 2));
  for (let k = 0; k < N * N; k++) {
    let a = smooth(q - soft * sd, q + soft * sd, V[k]);
    D[k * 4] = r, D[k * 4 + 1] = gg, D[k * 4 + 2] = b, D[k * 4 + 3] = 255 * a;
  }
  return x.putImageData(d, 0, 0), [c, r2a_down(c, 2), r2a_down(c, 4)];
}
var r4b_vg = (stops) => (c, W, H) => {
  let gr = c.createLinearGradient(0, 0, 0, H);
  for (let [k, col] of stops) gr.addColorStop(k, col);
  return gr;
};
function r4b_glints(n, cx, y0, y1, w0, spread, seed) {
  let G = [];
  for (let i = 0; i < n; i++) {
    let k = Math.pow(hash(seed + i * 2.31), 1.3), y = y0 + 1 + (y1 - y0 - 1) * k, q = (hash(seed + i * 3.7) + hash(seed + i * 5.9) + hash(seed + i * 8.3)) / 1.5 - 1;
    G.push(cx + q * (w0 + (y - y0) * spread), y, k, 0.8 + 2.2 * hash(seed + i * 4.4), hash(seed + i * 6.6) * TAU, 0.5 + hash(seed + i * 9.2));
  }
  return G;
}
function r4b_drawGlints(x, G, t, u, col, th, amp) {
  x.fillStyle = col;
  for (let i = 0; i < G.length; i += 6) {
    let s = Math.sin(t * G[i + 3] + G[i + 4]);
    if (s < th) continue;
    let k = G[i + 2], a = (s - th) / (1 - th) * (0.8 - 0.45 * k) * amp, L = (2 + 20 * k) * u * G[i + 5], T = Math.max(0.5, (0.45 + 1.4 * k) * u);
    x.globalAlpha = Math.min(1, a), x.fillRect(G[i] + Math.sin(t * 0.8 + G[i + 4]) * 3 * u * k - L / 2, G[i + 1], L, T);
  }
  x.globalAlpha = 1;
}
function r4b_crests(w, D, u, cx, n, c1, c2, seed) {
  let [wc, wx] = r2b_layer(w, D, 1);
  for (let i = 0; i < n; i++) {
    let k = Math.pow(hash(seed + i * 1.37), 1.7), y = D * k, L = (6 + 64 * k) * u * (0.4 + hash(seed + i * 2.9)), X = hash(seed + i * 4.1) * w, near = Math.exp(-Math.pow((X - cx) / (w * 0.07 + y * 0.38), 2));
    wx.fillStyle = near > 0.3 ? c1 : c2, wx.globalAlpha = (0.04 + 0.32 * near) * (0.5 + 0.5 * hash(seed + i * 7.7)), wx.fillRect(X - L / 2, y, L, Math.max(0.5, (0.4 + 1.2 * k) * u));
  }
  return wx.globalAlpha = 1, wc;
}
function* r5a_cityG(w, h, P) {
  let TY = performance.now(), SL = P.slice || 1e9, u = w / 1280, m = 0.04, W = Math.ceil(w * (1 + 2 * m)), H = Math.ceil(h * (1 + 2 * m)), X0 = m * w, Y0 = m * h, cv = r3a_cv(W, H), mk = r3a_cv(W / 2, H / 2), mx = mk.getContext("2d");
  mx.scale(0.5, 0.5);
  let x = cv.getContext("2d"), x0 = x, cam = P.cam, F = cam.f * w, cx = X0 + w * (0.5 + (cam.x || 0)), cy = Y0 + h * (0.5 + (cam.y || 0)), sp = Math.sin(cam.p), cp = Math.cos(cam.p), Hc = cam.h, hy = cy - F * sp / cp, ct = Math.cos(P.yaw || 0), st = Math.sin(P.yaw || 0), gx = P.gx || 0, gz = P.gz || 0, BX = P.BX || 110, BZ = P.BZ || 90, WX = (a, b) => gx + a * ct - b * st, WZ = (a, b) => gz + a * st + b * ct, Q = new Float64Array(48), pr = (X, Y, Z, k) => {
    let dy = Y - Hc, yc = dy * cp + Z * sp, zc = Z * cp - dy * sp;
    return Q[k] = cx + F * X / zc, Q[k + 1] = cy - F * yc / zc, zc;
  }, RG = r3a_rand((P.seed || 1) * 3.7), ZH = P.ZH || 7e3, shore = P.shore, wet = P.wet || ((X, Z) => shore ? Z < shore(X) : !1), NB = r3a_WP.length * 4, BR = [], BQ = [], RR = [], RR2 = [];
  for (let i = 0; i < NB; i++)
    BR.push([]), BQ.push([]), RR.push([]);
  let TW = [], twn = 0, BC = [], tw = (px, py, sz) => {
    if (twn++, TW.length < 260) TW.push(px, py, sz);
    else {
      let j = RG() * twn | 0;
      j < 260 / 3 && (TW[j * 3] = px, TW[j * 3 + 1] = py, TW[j * 3 + 2] = sz);
    }
  }, dotR = (ci, a, px, py, sz) => {
    a < 0.06 || px < -4 || px > W + 4 || py < -4 || py > H + 4 || BR[ci * 4 + r3a_lv(a)].push(px - sz / 2, py - sz / 2, sz, sz);
  }, flush = (c, B, quad) => {
    for (let b = 0; b < NB; b++) {
      let L = B[b];
      if (L.length) {
        if (c.globalAlpha = r3a_LV[b & 3], c.fillStyle = r3a_WP[b / 4 | 0], c.beginPath(), quad) for (let k = 0; k < L.length; k += 8)
          c.moveTo(L[k], L[k + 1]), c.lineTo(L[k + 2], L[k + 3]), c.lineTo(L[k + 4], L[k + 5]), c.lineTo(L[k + 6], L[k + 7]), c.closePath();
        else for (let k = 0; k < L.length; k += 4) c.rect(L[k], L[k + 1], L[k + 2], L[k + 3]);
        c.fill(), L.length = 0;
      }
    }
    c.globalAlpha = 1;
  }, flushAll = () => {
    flush(x, BR, 0), flush(x, BQ, 1);
  };
  P.skyless || vgrad(x, W, Math.ceil(hy) + 2, P.sky || [[0, "#020306"], [0.7, "#0a0d14"], [1, "#262a33"]]);
  let out = { cv, mk, W, H, X0, Y0, hy, F, cx, cy, sp, cp, Hc, lanes: [], TW, BC, pr, Q, L: [cv], ly: [0], TWs: [TW], BCs: [BC] }, shoreY = null, zmx6 = (P.zmax || 14e3) * 6;
  if (shore) {
    let pts = [];
    for (let i = 0; i <= 720; i++) {
      let X = Math.sign(i / 720 - 0.5) * Math.pow(Math.abs(i / 720 - 0.5) * 2, 2) * P.zmax * 4, Z = Math.min(shore(X), P.zmax * 6);
      pr(X, 0, Z, 0) < 1 || pts.push(Q[0], Q[1]);
    }
    pts.length && (pts = [-10, pts[1]].concat(pts, [W + 10, pts[pts.length - 1]])), out.shorePts = pts, shoreY = (sx) => {
      let best = hy, bd = 1e9;
      for (let k = 0; k < pts.length; k += 2) {
        let d = Math.abs(pts[k] - sx);
        d < bd && (bd = d, best = pts[k + 1]);
      }
      return best;
    }, out.shoreY = shoreY;
  }
  P.wpolys && (out.wpS = P.wpolys.map((pl) => {
    let s = [];
    for (let k = 0; k < pl.length; k += 2)
      pr(pl[k], 0, clamp(pl[k + 1], 1, zmx6), 0), s.push(Q[0], Q[1]);
    return s;
  }));
  let ground = (c, y0) => {
    c.save(), y0 > 0 && (c.beginPath(), c.rect(0, y0, W, H - y0), c.clip());
    {
      let gr = c.createLinearGradient(0, hy, 0, H);
      gr.addColorStop(0, P.gnd0 || "#2a2a2c"), gr.addColorStop(0.05, P.gnd1 || "#121214"), gr.addColorStop(0.3, P.gnd2 || "#08080a"), gr.addColorStop(1, P.gnd3 || "#050506"), c.fillStyle = gr, c.fillRect(0, hy, W, H - hy);
    }
    let wg = () => {
      let gr = c.createLinearGradient(0, hy, 0, H);
      return gr.addColorStop(0, P.wat0 || "#262a30"), gr.addColorStop(0.06, P.wat1 || "#101216"), gr.addColorStop(0.4, P.wat2 || "#07080a"), gr.addColorStop(1, P.wat3 || "#030304"), gr;
    };
    shore && (r3a_wpath(c, out), c.fillStyle = wg(), c.fill()), out.wpS && (r4a_wpath(c, out), c.fillStyle = wg(), c.fill()), c.restore();
  };
  ground(x, 0);
  let FL = [];
  for (let k = 0; k < 12; k++) {
    let f = k / 11, hz = P.haze || "#3a3c42";
    FL.push([r2a_hx(P.body || "#08090b", hz, f * 0.8), r2a_hx(P.side || "#050506", hz, f * 0.7), r2a_hx(P.roof || "#0b0b0d", hz, f * 0.8)]);
  }
  let Rf = P.refl ? r3a_cv(W, H) : null, rx = Rf && Rf.getContext("2d"), zcell = P.zcell || F * 6, zmin = P.zmin || 100, zmax = P.zmax || 14e3;
  function wins(ax, ay, bx, by, qx, qy, dx, dy, fw, fh, lf, kind, fa, R, M, crown) {
    let cols = Math.max(1, Math.round(fw / (kind === 1 ? 4.2 : 3.4))), rows = Math.max(1, Math.round(fh / 3.7)), cw = Math.hypot(bx - ax, by - ay) / cols, ch = Math.hypot(qx - ax, qy - ay) / rows;
    if (cw * cols < 1.2 || ch * rows < 1.6) return;
    let sc = Math.max(1, Math.ceil((P.wm || 1.45) / cw)), sr = Math.max(1, Math.ceil((P.wm || 1.5) / ch)), quad = cw > 2.4 && ch > 2.4, grp = sc * sr, ci0 = kind === 0 ? [0, 3, 4, 0, 1][R() * 5 | 0] : kind === 1 ? [1, 2, 5, 1][R() * 4 | 0] : 3, tws = cw > 0.9 && RG() < 0.5;
    for (let r = 0; r < rows; r += sr) {
      let v = (r + 0.5 * sr) / rows, band = kind === 0 ? R() < lf ? 1 : R() < 0.25 ? 0.5 : 0 : 1;
      if (band === 0 && R() < 0.6) continue;
      let Lx = ax + (qx - ax) * v, Ly = ay + (qy - ay) * v, Rx = bx + (dx - bx) * v, Ry = by + (dy - by) * v, mLx, mLy, mRx, mRy;
      M && (mLx = M[0] + (M[4] - M[0]) * v, mLy = M[1] + (M[5] - M[1]) * v, mRx = M[2] + (M[6] - M[2]) * v, mRy = M[3] + (M[7] - M[3]) * v);
      let vx = (qx - ax) / rows, vy = (qy - ay) / rows, ar = (0.6 + 0.5 * R()) * (P.winA || 1) * (1 - fa * 0.65) * (grp > 1 ? Math.min(1, 0.55 + 0.12 * grp) : 1) * (P.nearDim && cw > 5 ? clamp(5 / cw, 0.35, 1) : 1), ww = grp > 1 ? Math.max(0.7, Math.min(1.3, cw * sc * 0.5)) : Math.max(0.6, cw * (P.qw || 0.31) * 2), wh = grp > 1 ? Math.max(0.7, Math.min(1.3, ch * sr * 0.5)) : Math.max(0.6, ch * 0.5), rn = 0, rx0 = 0, ry0 = 0, rx1 = 0, ry1 = 0, rb = 0, endRun = () => {
        rn && BR[rb].push(Math.min(rx0, rx1) - ww / 2, Math.min(ry0, ry1) - wh / 2, Math.abs(rx1 - rx0) + ww, Math.abs(ry1 - ry0) + wh), rn = 0;
      };
      for (let cl = 0; cl < cols; cl += sc) {
        let on;
        if (kind === 0 ? on = band === 1 ? R() > 0.08 : band === 0.5 ? R() < 0.5 : R() < 0.05 : kind === 1 ? on = R() < lf : on = R() < lf * 0.5, !on) {
          endRun();
          continue;
        }
        let uu = (cl + 0.5 * sc) / cols, px = Lx + (Rx - Lx) * uu, py = Ly + (Ry - Ly) * uu, rr = R(), ci = rr < 0.12 ? (rr * 50 | 0) % 6 : ci0, a = ar * (rr > 0.8 ? 0.6 : 1) * (P.wj ? 1 - P.wj * RG() * RG() : 1);
        if (quad) {
          let qw = P.qw || 0.32, qh = P.qh || 0.24, hx = (Rx - Lx) / cols * qw, hy2 = (Ry - Ly) / cols * qw, ex = vx * qh, ey = vy * qh;
          BQ[ci * 4 + r3a_lv(a)].push(px - hx - ex, py - hy2 - ey, px + hx - ex, py + hy2 - ey, px + hx + ex, py + hy2 + ey, px - hx + ex, py - hy2 + ey);
        } else if (a >= 0.06) {
          let bk = ci * 4 + r3a_lv(a);
          rn && bk === rb && rn < 6 && Math.abs(py - ry0) < wh * 0.7 && cw < 2.2 ? (rx1 = px, ry1 = py, rn++) : (endRun(), rb = bk, rx0 = rx1 = px, ry0 = ry1 = py, rn = 1);
        }
        if (tws && rr < 0.03 && tw(px, py, Math.max(cw, 1)), M && rr < (P.refl.n || 0.3)) {
          let mpx = mLx + (mRx - mLx) * uu, mpy = mLy + (mRy - mLy) * uu, mw = Math.max(0.7, cw * 0.5);
          RR[ci * 4 + r3a_lv(a * (P.refl.a || 0.4))].push(mpx - mw / 2, mpy, mw, Math.max(1.5, ch * (P.refl.st || 3)));
        }
      }
      endRun();
    }
    if (crown) {
      let v0 = 1 - Math.min(0.12, 9 / fh);
      x.globalCompositeOperation = "lighter", x.globalAlpha = 0.32 * (1 - fa * 0.6), x.fillStyle = r3a_WP[crown], x.beginPath(), x.moveTo(ax + (qx - ax) * v0, ay + (qy - ay) * v0), x.lineTo(bx + (dx - bx) * v0, by + (dy - by) * v0), x.lineTo(dx, dy), x.lineTo(qx, qy), x.closePath(), x.fill(), x.globalAlpha = 0.8 * (1 - fa * 0.6), x.strokeStyle = r3a_WP[crown], x.lineWidth = Math.max(0.6, 0.9 * u), x.beginPath(), x.moveTo(qx, qy), x.lineTo(dx, dy), x.stroke(), x.globalAlpha = 1, x.globalCompositeOperation = "source-over";
    }
  }
  let CA = [0, 0, 0, 0], CB = [0, 0, 0, 0], NA = [0, 1, 0, -1], NBb = [-1, 0, 1, 0], WXs = [0, 0, 0, 0], WZs = [0, 0, 0, 0], BT = null, occH = P.occH || 0, OCL = P.occH ? [] : null;
  function box(a0, a1, b0, b1, y0, y1, fa, lf, kind, R, refl, crown, beacon) {
    CA[0] = a0, CA[1] = a1, CA[2] = a1, CA[3] = a0, CB[0] = b0, CB[1] = b0, CB[2] = b1, CB[3] = b1;
    for (let k = 0; k < 4; k++) {
      if (WXs[k] = WX(CA[k], CB[k]), WZs[k] = WZ(CA[k], CB[k]), pr(WXs[k], y0, WZs[k], k * 2) < 4) return;
      pr(WXs[k], y1, WZs[k], 8 + k * 2);
    }
    let minx = 1e9, maxx = -1e9, miny = 1e9;
    for (let k = 0; k < 16; k += 2)
      minx = Math.min(minx, Q[k]), maxx = Math.max(maxx, Q[k]), miny = Math.min(miny, Q[k + 1]);
    if (maxx < -2 || minx > W + 2 || miny > H + 2) return;
    let fl = FL[Math.min(11, Math.round(fa * 11))];
    for (let k = 0; k < 4; k++) {
      let k2 = k + 1 & 3, Xm = (WXs[k] + WXs[k2]) / 2, Zm = (WZs[k] + WZs[k2]) / 2, nX = NA[k] * ct - NBb[k] * st, nZ = NA[k] * st + NBb[k] * ct, dd = -Xm * nX - Zm * nZ;
      if (dd <= 0) continue;
      let facing = dd / Math.hypot(Xm, Zm), a = k * 2, b = k2 * 2;
      if (BT ? (facing > 0.55 ? BT.f : BT.s).push(Q[a], Q[a + 1], Q[b], Q[b + 1], Q[8 + b], Q[9 + b], Q[8 + a], Q[9 + a]) : (x.fillStyle = facing > 0.55 ? fl[0] : fl[1], x.beginPath(), x.moveTo(Q[a], Q[a + 1]), x.lineTo(Q[b], Q[b + 1]), x.lineTo(Q[8 + b], Q[9 + b]), x.lineTo(Q[8 + a], Q[9 + a]), x.closePath(), x.fill()), mx.moveTo(Q[a], Q[a + 1]), mx.lineTo(Q[b], Q[b + 1]), mx.lineTo(Q[8 + b], Q[9 + b]), mx.lineTo(Q[8 + a], Q[9 + a]), mx.closePath(), OCL && y1 > occH) {
        let ya = Math.max(y0, occH);
        pr(WXs[k], ya, WZs[k], 32), pr(WXs[k2], ya, WZs[k2], 34), OCL.push(Q[32], Q[33], Q[34], Q[35], Q[8 + b], Q[9 + b], Q[8 + a], Q[9 + a]);
      }
      if (lf > 0) {
        let M = null;
        refl && (pr(WXs[k], -y0, WZs[k], 16), pr(WXs[k2], -y0, WZs[k2], 18), pr(WXs[k], -y1, WZs[k], 20), pr(WXs[k2], -y1, WZs[k2], 22), M = Q.slice(16, 24));
        let fw = Math.hypot(WXs[k2] - WXs[k], WZs[k2] - WZs[k]);
        wins(Q[a], Q[a + 1], Q[b], Q[b + 1], Q[8 + a], Q[9 + a], Q[8 + b], Q[9 + b], fw, y1 - y0, lf, kind, fa, R, M, crown);
      }
    }
    if (Hc > y1) {
      if (BT) BT.r.push(Q[8], Q[9], Q[10], Q[11], Q[12], Q[13], Q[14], Q[15]);
      else {
        x.fillStyle = fl[2], x.beginPath(), x.moveTo(Q[8], Q[9]);
        for (let k = 1; k < 4; k++) x.lineTo(Q[8 + k * 2], Q[9 + k * 2]);
        x.closePath(), x.fill();
      }
      mx.moveTo(Q[8], Q[9]);
      for (let k = 1; k < 4; k++) mx.lineTo(Q[8 + k * 2], Q[9 + k * 2]);
      if (mx.closePath(), OCL && y1 > occH && OCL.push(Q[8], Q[9], Q[10], Q[11], Q[12], Q[13], Q[14], Q[15]), Math.abs((Q[12] - Q[8]) * (Q[15] - Q[9]) - (Q[14] - Q[8]) * (Q[13] - Q[9])) > 30 && R() < 0.6) {
        let n = 1 + (R() * 3 | 0);
        for (let i = 0; i < n; i++) {
          let s1 = R(), s2 = R(), px = lerp(lerp(Q[8], Q[10], s1), lerp(Q[14], Q[12], s1), s2), py = lerp(lerp(Q[9], Q[11], s1), lerp(Q[15], Q[13], s1), s2);
          dotR(R() < 0.5 ? 4 : 2, 0.5 * (1 - fa * 0.6), px, py, Math.max(0.8, 1.1 * u));
        }
      }
    }
    if (BT || flushAll(), beacon) {
      let tx = 0, ty = 1e9;
      for (let k = 8; k < 16; k += 2) Q[k + 1] < ty && (ty = Q[k + 1], tx = Q[k]);
      BC.push(tx, ty - 1 * u, RG(), 1 - fa * 0.6);
    }
  }
  let RD = [[], []], RL = [[], []], MK = [];
  function road(a0, b0, a1, b1, wd, maj, d, fa, R, far) {
    if (curPW && (wetG(a0, b0) || wetG(a1, b1) || wetG((a0 + a1) / 2, (b0 + b1) / 2))) return;
    let L = Math.hypot(a1 - a0, b1 - b0), da = (a1 - a0) / L, db = (b1 - b0) / L, pa = -db * wd / 2, pb = da * wd / 2, s = F / d, mj = maj ? 1 : 0;
    if (far) {
      if (pr(WX(a0, b0), 0, WZ(a0, b0), 0) < 4 || pr(WX(a1, b1), 0, WZ(a1, b1), 2) < 4) return;
      fa < 0.75 && RL[mj].push(Q[0], Q[1], Q[2], Q[3]);
    } else {
      let C8 = [a0 + pa, b0 + pb, a1 + pa, b1 + pb, a1 - pa, b1 - pb, a0 - pa, b0 - pb];
      for (let k = 0; k < 4; k++) if (pr(WX(C8[k * 2], C8[k * 2 + 1]), 0, WZ(C8[k * 2], C8[k * 2 + 1]), k * 2) < 4) return;
      RD[mj].push(Q[0], Q[1], Q[2], Q[3], Q[4], Q[5], Q[6], Q[7]), maj && P.cars && MK.push(Q[0], Q[1], Q[2], Q[3], Q[4], Q[5], Q[6], Q[7]);
    }
    let la = 1 - fa * 0.75, lsz = clamp(s * 2.6, 0.7, 2.6 * u + 0.4), spc = far ? Math.max(24, 2.2 / s) : maj ? 22 : 30, n = Math.max(1, Math.round(L / spc));
    for (let i = 0; i < n; i++) {
      let k = (i + 0.5 + 0.3 * (R() - 0.5)) / n;
      for (let sd of far ? [0] : [-1, 1]) {
        let aa = a0 + (a1 - a0) * k + pa * sd * 0.85, bb = b0 + (b1 - b0) * k + pb * sd * 0.85;
        if (pr(WX(aa, bb), 0, WZ(aa, bb), 24) < 4) continue;
        let a = la * (0.55 + 0.45 * R()) * (far ? 0.8 : 1);
        dotR(R() < 0.8 ? 2 : R() < 0.5 ? 5 : 1, a, Q[24], Q[25], lsz), !far && RG() < 0.02 && tw(Q[24], Q[25], lsz);
      }
    }
    if (maj) {
      let n2 = Math.round(L / (far ? Math.max(14, 1.5 / s) : 7));
      for (let i = 0; i < n2; i++) {
        let k = R(), off = (R() - 0.5) * wd * 0.6, aa = a0 + (a1 - a0) * k + pa * off / (wd / 2), bb = b0 + (b1 - b0) * k + pb * off / (wd / 2);
        pr(WX(aa, bb), 0, WZ(aa, bb), 24) < 4 || dotR(off > 0 ? 4 : 5, la * (0.4 + 0.5 * R()), Q[24], Q[25], clamp(s * 2, 0.6, 2 * u + 0.3));
      }
    }
    !far && s * BX > 60 && R() < 0.5 && (pr(WX(a0, b0), 0, WZ(a0, b0), 24), GL.push(Q[24], Q[25], s * 14, 0.16 * la));
  }
  let GL = [];
  function roadsOut(fa) {
    let col = P.road || "#a07850";
    x.globalCompositeOperation = "lighter", x.fillStyle = col, x.strokeStyle = col;
    for (let mj = 0; mj < 2; mj++) {
      let ra = (P.roadA || 0.08) * (mj ? 2.2 : 1) * (1 - fa * 0.5), L = RD[mj];
      if (L.length) {
        x.globalAlpha = ra, x.beginPath();
        for (let k = 0; k < L.length; k += 8)
          x.moveTo(L[k], L[k + 1]), x.lineTo(L[k + 2], L[k + 3]), x.lineTo(L[k + 4], L[k + 5]), x.lineTo(L[k + 6], L[k + 7]), x.closePath();
        x.fill(), L.length = 0;
      }
      if (L = RL[mj], L.length) {
        x.globalAlpha = ra * (mj ? 0.7 : 0.45), x.lineWidth = 0.8, x.beginPath();
        for (let k = 0; k < L.length; k += 4)
          x.moveTo(L[k], L[k + 1]), x.lineTo(L[k + 2], L[k + 3]);
        x.stroke(), L.length = 0;
      }
    }
    if (GL.length) {
      let sp2 = r2a_sprite("#ffc47a", "soft");
      for (let k = 0; k < GL.length; k += 4) r2a_dot(x, sp2, GL[k], GL[k + 1], GL[k + 2], GL[k + 3]);
      GL.length = 0;
    }
    if (x.globalCompositeOperation = "source-over", x.globalAlpha = 1, MK.length) {
      mx.fillStyle = "#fff", mx.strokeStyle = "#fff", mx.lineWidth = 3, mx.beginPath();
      for (let k = 0; k < MK.length; k += 8)
        mx.moveTo(MK[k], MK[k + 1]), mx.lineTo(MK[k + 2], MK[k + 3]), mx.lineTo(MK[k + 4], MK[k + 5]), mx.lineTo(MK[k + 6], MK[k + 7]), mx.closePath();
      mx.fill(), mx.stroke(), MK.length = 0;
    }
  }
  let kx = W * 0.62 / F * 1.2, Zs = [zmin, zmax], gc = [];
  for (let Z of Zs) for (let sx of [-1, 1]) {
    let X = sx * kx * (Z * cp + Hc * sp), dx = X - gx, dz = Z - gz;
    gc.push(dx * ct + dz * st, -dx * st + dz * ct);
  }
  let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9;
  for (let k = 0; k < gc.length; k += 2)
    i0 = Math.min(i0, Math.floor(gc[k] / BX)), i1 = Math.max(i1, Math.ceil(gc[k] / BX)), j0 = Math.min(j0, Math.floor(gc[k + 1] / BZ)), j1 = Math.max(j1, Math.ceil(gc[k + 1] / BZ));
  let cells = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    let ac = (i + 0.5) * BX, bc = (j + 0.5) * BZ, Xc = WX(ac, bc), Zc = WZ(ac, bc);
    if (Zc < zmin || Zc > zmax) continue;
    let d = Zc * cp + Hc * sp, sx = cx + F * Xc / d;
    if (sx < -0.12 * W || sx > 1.12 * W || F * BX / d < (P.minPx || 13) || hash(i * 7.13 + j * 3.31) < 0.85 * smooth(F * BX / (P.minPx || 13) * 0.45, F * BX / (P.minPx || 13), d)) continue;
    let pw = 0;
    if (P.wetPad) {
      let wq = (a, b) => wet(WX(a, b), WZ(a, b)) ? 1 : 0, n = wq(ac, bc) + wq(i * BX, j * BZ) + wq(i * BX + BX, j * BZ) + wq(i * BX, j * BZ + BZ) + wq(i * BX + BX, j * BZ + BZ);
      if (n === 5) continue;
      pw = n > 0 ? 1 : 0;
    } else if (wet(Xc, Zc)) continue;
    cells.push({ i, j, Xc, Zc, d, pw });
  }
  cells.sort((a, b) => b.d - a.d);
  let wA = P.wA || 30, wS = P.wS || 16, av = P.av || 4, bv = P.bv || 4, aw = (i) => i % av === 0 ? wA : wS, bw = (j) => j % bv === 0 ? wA : wS, clu = P.clusters || [], dtf = P.dt || ((X, Z) => {
    let v = 0;
    for (let c of clu) {
      let q = Math.exp(-((X - c.x) * (X - c.x) + (Z - c.z) * (Z - c.z)) / (c.r * c.r)) * c.h;
      q > v && (v = q);
    }
    return v;
  }), hmin = P.hmin || 10, hvar = P.hvar || 45, reflZ = shore ? P.reflZ || 1500 : 0;
  {
    let zf = Math.min(zmax, F * BX / (P.minPx || 13) * cp * 0.55);
    out.zf = zf;
    let zi = Math.max(zf * 6, 4e4), N = Math.round((P.carpet || 26e3) * w / 1280), R = r3a_rand(91.3);
    for (let n = 0; n < N; n++) {
      let Z = zf * Math.pow(zi / zf, Math.pow(R(), 1.3)), X = (R() * 2 - 1) * kx * (Z * cp + Hc * sp);
      if (R() < 0.75) {
        let dx = X - gx, dz = Z - gz, a = dx * ct + dz * st, b = -dx * st + dz * ct;
        R() < 0.5 ? a = Math.round(a / BX) * BX : b = Math.round(b / BZ) * BZ, X = WX(a, b);
        let Z2 = WZ(a, b);
        if (Z2 < zf || wet(X, Z2)) continue;
        let d2 = pr(X, R() < 0.5 ? 0 : R() * R() * 60, Z2, 24), fa2 = 1 - Math.exp(-d2 / ZH);
        dotR(R() < 0.8 ? 2 : 5, (0.35 + 0.6 * R()) * (1 - fa2 * 0.8) * 1.2 * smooth(hy, hy + h * 0.09, Q[25]) * (0.6 + 0.4 * smooth(zf, zf * 2, Z2)), Q[24], Q[25], 0.9);
        continue;
      }
      if (wet(X, Z)) continue;
      let d = pr(X, R() * 30, Z, 24), fa = 1 - Math.exp(-d / ZH);
      dotR(R() < 0.6 ? 2 : R() < 0.5 ? 1 : 4, (0.3 + 0.6 * R()) * (1 - fa * 0.8) * 1.2 * smooth(hy, hy + h * 0.09, Q[25]) * (0.6 + 0.4 * smooth(zf, zf * 2, Z)), Q[24], Q[25], R() < 0.2 ? 1.2 : 0.8);
    }
    for (let i = i0 - 30; i <= i1 + 30; i++) {
      if (i % av) continue;
      let a = i * BX;
      for (let n = 0; n < 160 * (P.streams == null ? 1 : P.streams); n++) {
        let Z = zf * Math.pow(zi / zf, R()), b = (-(a * st) + (Z - gz)) / ct, X = WX(a, b), ZZ = WZ(a, b);
        if (!(ZZ > zf) || wet(X, ZZ)) continue;
        let d = pr(X, 0, ZZ, 24);
        if (d < 1) continue;
        let fa = 1 - Math.exp(-d / ZH);
        dotR(2, (0.5 + 0.5 * R()) * (1 - fa * 0.75) * smooth(hy, hy + h * 0.07, Q[25]), Q[24], Q[25], 0.9);
      }
    }
    flushAll();
  }
  let WFB = [], wfi = 0;
  if (P.wf) {
    let R = r3a_rand((P.seed || 1) * 5.1), pl = P.wf.pts, st2 = P.wf.step || 34;
    for (let k = 0; k + 3 < pl.length; k += 2) {
      let Xa = pl[k], Za = pl[k + 1], Xb = pl[k + 2], Zb = pl[k + 3], L = Math.hypot(Xb - Xa, Zb - Za);
      if (L > 0)
        for (let s0 = R() * st2; s0 < L; s0 += st2 * (0.7 + 0.6 * R())) {
          let X = Xa + (Xb - Xa) * s0 / L, Z = Za + (Zb - Za) * s0 / L;
          if (Z < (P.wf.z0 || 150) || Z > (P.wf.z1 || 4e3) || R() < (P.wf.skip || 0)) continue;
          let nx = -(Zb - Za) / L, nz = (Xb - Xa) / L;
          if (wet(X + nx * 14, Z + nz * 14) && (nx = -nx, nz = -nz), wet(X + nx * 14, Z + nz * 14)) continue;
          let sz = 12 + 20 * R(), sd = (P.wf.set || 4) + sz * 0.5, Xc = X + nx * sd, Zc = Z + nz * sd;
          if (wet(Xc, Zc)) continue;
          let ac = (Xc - gx) * ct + (Zc - gz) * st, bc = -(Xc - gx) * st + (Zc - gz) * ct, dt = dtf(Xc, Zc);
          WFB.push({ a0: ac - sz / 2, a1: ac + sz / 2, b0: bc - sz * 0.45, b1: bc + sz * 0.45, hb: (P.wf.h || 10) + (P.wf.hv || 36) * R() * R() + dt * (P.tower || 300) * 0.45 * R() * R(), d: Zc * cp + Hc * sp, lf: 0.35 + 0.5 * R(), kind: R() < 0.5 ? 0 : 1 });
        }
    }
    WFB.sort((p, q) => q.d - p.d);
  }
  let drawWF = (b) => {
    let fa = 1 - Math.exp(-b.d / ZH), R = r3a_rand(b.a0 * 1.7 + b.b0 * 3.1);
    mx.beginPath(), box(b.a0, b.a1, b.b0, b.b1, 0, b.hb, fa, b.lf, b.kind, R, !!P.refl, 0, !1), flushAll(), mx.globalCompositeOperation = "destination-out", mx.fill(), mx.globalCompositeOperation = "source-over";
  }, farDone = !1, dEnd = F * BX / (P.minPx || 13), curPW = 0, wetG = (a, b) => wet(WX(a, b), WZ(a, b)), LS = P.layers || [], li = 0, newLayer = (ds) => {
    roadsOut(0.8), flushAll();
    let c = r3a_cv(W, H);
    x = c.getContext("2d"), out.L.push(c), TW = [], twn = 0, BC = [], out.TWs.push(TW), out.BCs.push(BC), out.TW = TW, out.BC = BC;
    let Zs2 = Math.min((ds - Hc * sp) / cp - 1.3 * Math.max(BX, BZ), out.zf - 30), yc = hy + 2;
    Zs2 > 1 && (pr(0, 0, Zs2, 24), yc = Math.max(hy + 2, Q[25]));
    let band = H * 0.025;
    ground(x, yc - band), x.save(), x.beginPath(), x.rect(0, yc - band, W, band * 2), x.clip(), x.globalCompositeOperation = "destination-in";
    let gr = x.createLinearGradient(0, yc - band, 0, yc + band);
    gr.addColorStop(0, "rgba(0,0,0,0)"), gr.addColorStop(1, "#000"), x.fillStyle = gr, x.fillRect(0, yc - band, W, band * 2), x.restore(), out.ly.push(yc);
  }, lsd = (k) => k ? LS[k] : Math.max(LS[0], 0.58 * dEnd);
  for (let C of cells) {
    for (performance.now() - TY > SL && (yield out, TY = performance.now()); ; ) {
      let nw = wfi < WFB.length && WFB[wfi].d > C.d ? WFB[wfi].d : -1, ns = li < LS.length && C.d < lsd(li) ? lsd(li) : -1;
      if (nw < 0 && ns < 0) break;
      ns >= nw ? (newLayer(ns), li++, yield out, TY = performance.now()) : drawWF(WFB[wfi++]);
    }
    curPW = C.pw;
    let { i, j, d } = C, s = F / d, fa = 1 - Math.exp(-d / ZH) * (1 - 0.7 * smooth(dEnd * 0.5, dEnd, d)), R = r3a_rand((P.seed || 1) * 1e3 + i * 73.1 + j * 191.7), far = s * BX < (P.farPx || 32);
    !far && !farDone && (roadsOut(0.8), flushAll(), farDone = !0);
    let a0 = i * BX, b0 = j * BZ, a1 = a0 + BX, b1 = b0 + BZ;
    road(a0, b0, a0, b1, aw(i), i % av === 0, d, fa, R, far), road(a0, b0, a1, b0, bw(j), j % bv === 0, d, fa, R, far), far || roadsOut(fa), mx.beginPath();
    let dt = dtf(C.Xc, C.Zc);
    if (far) {
      let n = Math.round((5 + 10 * R()) * (0.6 + 2 * dt));
      for (let k = 0; k < n; k++) {
        let aa = a0 + wS / 2 + (BX - wS) * R(), bb = b0 + wS / 2 + (BZ - wS) * R(), hb = (hmin + hvar * R() * R() + dt * 200 * R()) * R();
        curPW && wetG(aa, bb) || pr(WX(aa, bb), hb, WZ(aa, bb), 24) < 4 || dotR([0, 1, 2, 3, 1][R() * 5 | 0], (0.35 + 0.6 * R()) * (1 - fa * 0.75), Q[24], Q[25], clamp(s * 2.4, 0.7, 1.3));
      }
      let fB = P.farB && C.Zc < out.zf * 1.1 ? P.farB : 0;
      if ((dt > 0.25 || fB) && !curPW) {
        let hb = hmin + dt * (P.tower || 300) * R() + (fB ? hvar * 2 * R() * R() : 0);
        if (R() < dt * 0.7 + fB) {
          let fw = fB ? 0.5 + 0.4 * R() : 0.3 + 0.3 * R();
          box(a0 + wS, a0 + wS + (BX - 2 * wS) * fw, b0 + wS, b0 + wS + (BZ - 2 * wS) * (0.3 + 0.4 * R()), 0, hb, fa, 0.5, 0, R, !1, 0, !1), mx.globalCompositeOperation = "destination-out", mx.fill(), mx.globalCompositeOperation = "source-over";
        }
      }
      continue;
    }
    let ia = a0 + aw(i) / 2 + 3, ib = a1 - aw(i + 1) / 2 - 3, ja = b0 + bw(j) / 2 + 3, jb = b1 - bw(j + 1) / 2 - 3, tower = dt > 0.2 && R() < dt * 1.2;
    BT = !tower && s * BX < (P.batchPx || 70) ? { f: [], s: [], r: [] } : null;
    let na = tower ? 1 + (R() * 2 | 0) : 1 + (R() * 3 | 0), nb = tower ? 1 : 1 + (R() * 2 | 0), refl = P.refl && (P.reflT ? P.reflT(C.Xc, C.Zc) : C.Zc < (shore ? shore(C.Xc) : 0) + reflZ), parts = [];
    for (let p = 0; p < na; p++) for (let q = 0; q < nb; q++) parts.push([p, q]);
    let pl = parts.map(([p, q]) => {
      let pa0 = lerp(ia, ib, p / na), pa1 = lerp(ia, ib, (p + 1) / na), pb0 = lerp(ja, jb, q / nb), pb1 = lerp(ja, jb, (q + 1) / nb), mc = (pa0 + pa1) / 2, mb = (pb0 + pb1) / 2;
      return { pa0, pa1, pb0, pb1, dd: WZ(mc, mb) * cp, ex: Math.abs(WX(mc, mb)) };
    });
    pl.sort((A1, B1) => B1.dd - A1.dd || B1.ex - A1.ex);
    for (let q of pl) {
      if (R() < (tower ? 0.03 : 0.1))
        continue;
      let g1 = 1 + 3 * R(), g2 = 1 + 3 * R(), A0 = q.pa0 + g1, A1 = q.pa1 - g2, B0 = q.pb0 + 1 + 3 * R(), B1 = q.pb1 - 1 - 3 * R();
      if (A1 - A0 < 6 || B1 - B0 < 6 || curPW && (wetG((A0 + A1) / 2, (B0 + B1) / 2) || wetG(A0, B0) + wetG(A1, B0) + wetG(A0, B1) + wetG(A1, B1) > 1)) continue;
      let hb = hmin + hvar * Math.pow(R(), 2.2), kind = R() < 0.45 + dt * 0.5 ? 0 : 1, lf = (kind === 0 ? 0.25 + 0.6 * R() : 0.12 + 0.4 * R()) * (P.litK || 1) * (P.darkB && R() < P.darkB ? 0.22 : 1);
      tower && (hb = 60 + dt * (P.tower || 300) * (0.35 + 0.65 * Math.pow(R(), 0.8)), kind = 0);
      let tall = hb > 140, crown = tall && R() < 0.55 ? [4, 0, 3, 1][R() * 4 | 0] : 0;
      if (tall && R() < 0.65) {
        let y1 = hb * (0.55 + 0.2 * R());
        box(A0, A1, B0, B1, 0, y1, fa, lf, kind, R, refl, 0, !1);
        let ins = 0.12 + 0.18 * R(), da = (A1 - A0) * ins, db = (B1 - B0) * ins;
        box(A0 + da * (R() < 0.5 ? 1 : 2 * R()), A1 - da, B0 + db, B1 - db * (R() < 0.5 ? 1 : 2 * R()), y1, hb, fa, lf, kind, R, refl, crown, hb > (P.bh || 170));
      } else box(A0, A1, B0, B1, 0, hb, fa, lf, kind, R, refl, crown, hb > (P.bh || 170));
    }
    if (BT) {
      let fl = FL[Math.min(11, Math.round(fa * 11))];
      for (let [L, col] of [[BT.s, fl[1]], [BT.f, fl[0]], [BT.r, fl[2]]])
        if (L.length) {
          x.fillStyle = col, x.beginPath();
          for (let k = 0; k < L.length; k += 8)
            x.moveTo(L[k], L[k + 1]), x.lineTo(L[k + 2], L[k + 3]), x.lineTo(L[k + 4], L[k + 5]), x.lineTo(L[k + 6], L[k + 7]), x.closePath();
          x.fill();
        }
      flushAll(), BT = null;
    }
    mx.globalCompositeOperation = "destination-out", mx.fill(), mx.globalCompositeOperation = "source-over";
  }
  for (; wfi < WFB.length; )
    li < LS.length && WFB[wfi].d < lsd(li) && (newLayer(lsd(li)), li++, yield out), drawWF(WFB[wfi++]);
  if (flushAll(), yield out, TY = performance.now(), shore) {
    let R = r3a_rand(5.5);
    for (let X = -zmax; X < zmax; X += P.promo || 14) {
      let Z = shore(X);
      if (Z > zmax || Z < zmin) continue;
      let d = pr(X, 0, Z, 24), fa = 1 - Math.exp(-d / ZH), sx = Q[24], sy = Q[25];
      sx < -5 || sx > W + 5 || R() < (P.promoSkip || 0) || (dotR(R() < 0.7 ? 2 : 4, (0.6 + 0.4 * R()) * (1 - fa * 0.6) * (P.promoA || 1), sx, sy, clamp(F / d * 3, 0.8, 2.4 * u)), Rf && R() < 0.45 && RR[8 + r3a_lv((0.25 + 0.35 * R()) * (1 - fa * 0.5))].push(sx - 0.6, sy + 1, 1.2, clamp(F / d * 40, 4, 30 * u) * (0.3 + 0.9 * R())));
    }
    flushAll();
  }
  if (P.banks) {
    let R = r3a_rand(6.6), stp = P.promo || 14;
    for (let bl of P.banks) for (let k = 0; k + 3 < bl.length; k += 2) {
      let Xa = bl[k], Za = bl[k + 1], Xb = bl[k + 2], Zb = bl[k + 3], L = Math.hypot(Xb - Xa, Zb - Za), n = Math.max(1, Math.round(L / stp));
      for (let i = 0; i < n; i++) {
        let X = lerp(Xa, Xb, i / n), Z = lerp(Za, Zb, i / n);
        if (Z > zmax || Z < 20) continue;
        let d = pr(X, 0, Z, 24), fa = 1 - Math.exp(-d / ZH), sx = Q[24], sy = Q[25];
        sx < -5 || sx > W + 5 || sy > H + 5 || R() < (P.promoSkip || 0) || (dotR(R() < 0.7 ? 2 : 4, (0.6 + 0.4 * R()) * (1 - fa * 0.6) * (P.promoA || 1), sx, sy, clamp(F / d * 3, 0.8, 2.4 * u)), Rf && R() < 0.45 && RR[8 + r3a_lv((0.25 + 0.35 * R()) * (1 - fa * 0.5))].push(sx - 0.6, sy + 1, 1.2, clamp(F / d * 40, 4, 30 * u) * (0.3 + 0.9 * R())));
      }
    }
    flushAll();
  }
  yield out, TY = performance.now(), P.extra && P.extra({ x, x0, pr, Q, dotR, flushAll, RR, Rf, W, H, u, ZH, F, hy, out, RG, box, shoreY }), yield out;
  {
    let hz = P.haze || "#3a3c42", gr = x0.createLinearGradient(0, hy - h * 0.14, 0, hy + h * 0.24);
    gr.addColorStop(0, rgba(hz, 0)), gr.addColorStop(0.3, rgba(hz, 0.3 * (P.hzA || 1))), gr.addColorStop(0.5, rgba(hz, 0.34 * (P.hzA || 1))), gr.addColorStop(0.7, rgba(hz, 0.12 * (P.hzA || 1))), gr.addColorStop(1, rgba(hz, 0)), x0.fillStyle = gr, x0.fillRect(0, hy - h * 0.14, W, h * 0.38);
  }
  if (Rf) {
    for (let b = 0; b < NB; b++) RR2[b] = RR[b].slice();
    flush(rx, RR, 0);
    let sm = r2a_down(Rf, 4);
    rx.globalCompositeOperation = "copy", rx.drawImage(sm, 0, 0, W, H), rx.globalCompositeOperation = "lighter", rx.globalAlpha = 0.5, flush(rx, RR2, 0), rx.globalAlpha = 1, rx.globalAlpha = 1, rx.globalCompositeOperation = "destination-in", r4a_wpath(rx, out), rx.fillStyle = "#fff", rx.fill(), out.Rf = Rf;
  }
  out.b1s = [], out.b2s = [];
  let NL = out.L.length, lw2 = Math.ceil(W / 2), lh2 = Math.ceil(H / 2);
  out.hL = out.L.map((c) => {
    let hc = r3a_cv(lw2, lh2);
    return hc.getContext("2d").drawImage(c, 0, 0, lw2, lh2), hc;
  });
  for (let k = 0; k < NL; k++) {
    let lc = r3a_cv(lw2, lh2), l = lc.getContext("2d");
    l.drawImage(out.hL[k], 0, 0), l.globalCompositeOperation = "multiply", l.drawImage(out.hL[k], 0, 0), l.globalCompositeOperation = "destination-out";
    for (let q = k + 1; q < NL; q++) l.drawImage(out.hL[q], 0, 0);
    let b1 = r2a_down(lc, 4);
    out.b1s.push(b1), out.b2s.push(r2a_down(b1, 4));
  }
  if (out.b1 = out.b1s[NL - 1], out.b2 = out.b2s[NL - 1], P.cars) {
    let zc = P.carZ || 6e3;
    for (let i = i0; i <= i1; i++)
      i % av || out.lanes.push({ a: i * BX, dir: 0, w: aw(i) });
    for (let j = j0; j <= j1; j++)
      j % bv || out.lanes.push({ b: j * BZ, dir: 1, w: bw(j) });
    out.lanes = out.lanes.filter((L) => {
      let ok = 0;
      for (let k = 0; k <= 8; k++) {
        let s = k / 8, a = L.dir ? lerp(i0 * BX, i1 * BX, s) : L.a, b = L.dir ? L.b : lerp(j0 * BZ, j1 * BZ, s), Z = WZ(a, b);
        Z > zmin && Z < zc && ok++;
      }
      return ok > 0;
    }), out.lr = { i0, i1, j0, j1, BX, BZ, WX, WZ, zc };
  }
  if (OCL) {
    let oc = r3a_cv(W / 2, H / 2), ox = oc.getContext("2d");
    ox.scale(0.5, 0.5), ox.fillStyle = "#fff", ox.beginPath();
    for (let k = 0; k < OCL.length; k += 8)
      ox.moveTo(OCL[k], OCL[k + 1]), ox.lineTo(OCL[k + 2], OCL[k + 3]), ox.lineTo(OCL[k + 4], OCL[k + 5]), ox.lineTo(OCL[k + 6], OCL[k + 7]), ox.closePath();
    ox.fill(), out.oc = oc;
  }
  return out;
}
function r5a_blurMix(cv, half, f, stops, y0, y1) {
  let W = cv.width, H = cv.height, T = r3a_cv(W, H), tx = T.getContext("2d");
  tx.drawImage(r2a_down(half, f / 2), 0, 0, W, H), tx.globalCompositeOperation = "destination-in";
  let gr = tx.createLinearGradient(0, y0, 0, y1);
  for (let [k, a] of stops) gr.addColorStop(k, `rgba(0,0,0,${a})`);
  tx.fillStyle = gr, tx.fillRect(0, 0, W, H), cv.getContext("2d").drawImage(T, 0, 0);
}
function r5a_post(C, P) {
  let L = C.L, n = L.length, H = C.H;
  P.dof && r5a_blurMix(L[0], C.hL[0], 4, [[0, P.dof], [0.22, P.dof], [0.5, P.dof * 0.3], [0.75, 0]], C.hy - H * 0.2, H);
  for (let k = 1; k < n; k++) {
    let b = P.lb && P.lb[k - 1];
    b && r5a_blurMix(L[k], C.hL[k], b[2] || 4, [[0, b[0]], [1, b[1]]], C.ly[k], H);
  }
  if ((P.bankGlow || P.shoreSoft) && r4a_post(Object.assign({}, C, { cv: L[n - 1] }), { bankGlow: P.bankGlow, shoreSoft: P.shoreSoft }), P.rblur && C.Rf) {
    let [fx, fy] = P.rblur, T = r3a_cv(C.W / fx, C.H / fy);
    T.getContext("2d").drawImage(C.Rf, 0, 0, T.width, T.height);
    let rx = C.Rf.getContext("2d");
    rx.globalCompositeOperation = "copy", rx.drawImage(T, 0, 0, C.W, C.H), rx.globalCompositeOperation = "source-over";
  }
  P.soft && L.forEach((cv, k) => {
    let x = cv.getContext("2d");
    x.globalAlpha = P.soft, x.drawImage(C.hL[k], 0, 0, C.W, C.H), x.globalAlpha = 1;
  });
}
function r5a_T(g, w, h, t, P, C, sc, k, n) {
  let a = P.dz || 0.05, ph = t * (P.ds || 0.02) * TAU, kz = 1 + a * (0.55 + 0.45 * Math.sin(ph)), px = Math.sin(ph * 0.71 + 1) * w * a * 0.3, py = Math.cos(ph * 0.53) * h * a * 0.22, r = (P.rot == null ? 4e-3 : P.rot) * Math.sin(ph * 0.37 + 0.5);
  g.save(), g.translate(w / 2 + px, h / 2 + py), g.rotate(r), g.scale(kz, kz), g.translate(-w / 2, -h / 2);
  let q = (P.pw || (n > 2 ? [0.08, 0.5, 1] : [0.1, 1]))[k] || 0;
  if (q) {
    let vx = (C.cx - C.X0) * sc, vy = (C.hy - C.Y0) * sc, dl = 1 + (P.pz == null ? 0.03 : P.pz) * q * (0.5 + 0.5 * Math.sin(ph * 0.83 + 2)), tx = (P.pxA == null ? 0.014 : P.pxA) * w * q * Math.sin(ph * 0.61 + 0.7), ty = (P.pyA == null ? 4e-3 : P.pyA) * h * q * Math.cos(ph * 0.47 + 1.3);
    g.translate(vx + tx, vy + ty), g.scale(dl, dl), g.translate(-vx, -vy);
  }
  g.scale(sc, sc), g.translate(-C.X0, -C.Y0);
}
function r5a_show(g, w, h, t, S, A, P, hk) {
  let done = !!S.C, C = S.C || S.part, nT = (P.layers || []).length + 1, n = done ? C.L.length : C.L.length - 1, last = n - 1, u = w / S.sc / 1280;
  hk = hk || {};
  let fd = done ? r2a_fade(S, t) : 0, la = (k) => k < S.n0 ? 1 : fd, bf = S.n0 >= nT ? 1 : fd;
  S.fd = fd;
  for (let k = 0; k < n; k++)
    r5a_T(g, w, h, t, P, C, S.sc, k, nT), !k && hk.under && hk.under(g, C), g.globalAlpha = la(k), g.drawImage(C.L[k], 0, 0), g.globalAlpha = 1, done && k === last && (hk.water && hk.water(g, C), hk.mid && hk.mid(g, C), P.cars && r3a_cars(g, S, C, t, A, P)), g.restore();
  let kb = (1 + 0.25 * A.kick) * bf;
  if (done) for (let k = 0; k < n; k++) {
    r5a_T(g, w, h, t, P, C, S.sc, k, nT);
    let bk = (P.bk && P.bk[k] != null ? P.bk[k] : 1) * kb;
    g.globalCompositeOperation = "lighter", g.globalAlpha = Math.min(1, (P.b1 || 0.6) * bk), g.drawImage(C.b1s[k], 0, 0, C.W, C.H), g.globalAlpha = Math.min(1, (P.b2 || 0.5) * bk), g.drawImage(C.b2s[k], 0, 0, C.W, C.H), P.b3 && (g.globalAlpha = Math.min(1, P.b3 * bk), g.drawImage(C.b2s[k], -C.W * 0.04, -C.H * 0.04, C.W * 1.08, C.H * 1.08)), g.globalAlpha = 1, g.globalCompositeOperation = "source-over", la(k) > 0.5 && r3a_sparks(g, { TW: C.TWs[k], BC: C.BCs[k] }, t, u, A), k === last && hk.top && hk.top(g, C), g.restore();
  }
  g.globalAlpha = 1, g.globalCompositeOperation = "source-over", grade(g, w, h, P.grade, P.ga || 0.9), P.lift && (g.save(), g.globalCompositeOperation = "screen", g.fillStyle = rgba(P.lift, (P.liftA || 0.06) + 0.04 * A.kick), g.fillRect(0, 0, w, h), g.restore());
  let cg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h * 0.55);
  cg.addColorStop(0, `rgba(0,0,0,${P.cdark || 0.34})`), cg.addColorStop(1, "rgba(0,0,0,0)"), g.fillStyle = cg, g.fillRect(0, 0, w, h);
  let fg = g.createLinearGradient(0, h * 0.62, 0, h);
  fg.addColorStop(0, "rgba(0,0,0,0)"), fg.addColorStop(1, `rgba(0,0,0,${P.ldark || 0.4})`), g.fillStyle = fg, g.fillRect(0, h * 0.62, w, h * 0.38), vignette(g, w, h, P.vig || 0.7), grain(g, w, h, S, P.grain || 0.06);
}
var r5a_P41 = {
  seed: 41,
  cam: { f: 0.92, p: 0.135, h: 360 },
  yaw: 0.38,
  gx: 30,
  gz: 0,
  BX: 104,
  BZ: 86,
  wS: 14,
  wA: 28,
  av: 4,
  bv: 5,
  zmin: 170,
  zmax: 15e3,
  ZH: 4800,
  minPx: 12,
  carpet: 34e3,
  clusters: [{ x: -150, z: 1700, r: 520, h: 1 }, { x: 650, z: 2300, r: 420, h: 0.9 }, { x: -1100, z: 2600, r: 480, h: 0.75 }, { x: 1500, z: 3300, r: 500, h: 0.6 }, { x: -2200, z: 3900, r: 600, h: 0.5 }],
  tower: 560,
  hmin: 10,
  hvar: 46,
  bh: 200,
  sky: [[0, "#010204"], [0.55, "#05070b"], [0.88, "#161a20"], [1, "#3a4048"]],
  haze: "#3a4048",
  hzA: 1.4,
  cars: 1,
  carZ: 5e3,
  b1: 1.15,
  b2: 1,
  b3: 0.4,
  winA: 1.4,
  roadA: 0.15,
  layers: [2600, 1350],
  lb: [[0.2, 0.4, 4], [0.45, 0.8, 4]],
  bk: [1, 0.85, 0.6],
  darkB: 0.3,
  farB: 0.45,
  qw: 0.44,
  qh: 0.21,
  wj: 0.7,
  nearDim: 1,
  budget: 90,
  slice: 24,
  grade: "#16c6ff",
  ga: 0.86,
  lift: "#06283a",
  liftA: 0.05,
  soft: 0.45,
  dof: 0.7,
  dz: 0.05,
  ds: 0.018,
  cdark: 0.36
}, r5a_P42 = Object.assign({}, r5a_P41, {
  seed: 42,
  cam: { f: 0.9, p: 0.15, h: 400 },
  yaw: 0.26,
  gx: -60,
  clusters: [{ x: 200, z: 1900, r: 520, h: 1 }, { x: -700, z: 2300, r: 440, h: 0.85 }, { x: 1200, z: 2700, r: 480, h: 0.7 }, { x: -1700, z: 3300, r: 520, h: 0.55 }, { x: 2300, z: 4e3, r: 600, h: 0.45 }],
  sky: [[0, "#010102"], [0.55, "#040306"], [0.88, "#120e16"], [1, "#2e2834"]],
  haze: "#2e2834",
  hzA: 0.7,
  grade: "#b23cf0",
  ga: 0.84,
  lift: "#16031e",
  liftA: 0.025,
  cdark: 0.4,
  vig: 0.75
});
function r5a_cut(pl, zmax) {
  let o = [], cur = [], n = pl.length / 2;
  for (let k = 0; k <= n; k++) {
    let X = pl[k % n * 2], Z = pl[k % n * 2 + 1];
    Z < zmax ? cur.push(X, Z) : (cur.length > 2 && o.push(cur), cur = []);
  }
  return cur.length > 2 && o.push(cur), o;
}
var r5a_W43 = r4a_rough([
  -8e3,
  1,
  8e3,
  1,
  8e3,
  1e3,
  4e3,
  1150,
  2500,
  1e3,
  1500,
  1100,
  900,
  960,
  400,
  1050,
  100,
  1150,
  -60,
  1250,
  -150,
  1500,
  -260,
  1900,
  -380,
  2500,
  -520,
  3400,
  -700,
  5e3,
  -900,
  8e3,
  -1200,
  14e3,
  -1300,
  4e4,
  -9e3,
  4e4,
  -3200,
  14e3,
  -1600,
  7e3,
  -1180,
  4200,
  -1020,
  2800,
  -930,
  1950,
  -980,
  1700,
  -1300,
  1560,
  -2200,
  1460,
  -3500,
  1520,
  -8e3,
  1420
], 6, 30, 8, 4.3), r5a_BR43 = { ax: -30, az: 1330, bx: -1e3, bz: 1900, dy: 44, ty: 250, t0: 0.22, t1: 0.78 }, r5a_in43 = (X, Z) => r4a_inPoly(r5a_W43, X, Z), r5a_P43 = {
  seed: 43,
  cam: { f: 0.95, p: 0.15, h: 330 },
  yaw: 0.22,
  gx: 0,
  gz: 0,
  BX: 112,
  BZ: 96,
  wS: 16,
  wA: 30,
  av: 4,
  bv: 4,
  zmin: 200,
  zmax: 15e3,
  ZH: 5400,
  skyless: 1,
  minPx: 12,
  carpet: 3e4,
  wet: r5a_in43,
  wetPad: 1,
  wpolys: [r5a_W43],
  banks: r5a_cut(r5a_W43, 3200),
  promo: 12,
  promoSkip: 0.3,
  promoA: 0.7,
  shoreSoft: 8,
  refl: { st: 3.4, n: 0.16, a: 0.36 },
  rblur: [3, 5],
  reflT: (X, Z) => r5a_in43(X * (Z - 240) / Z, Z - 240) || r5a_in43(X * (Z - 700) / Z, Z - 700),
  wf: { pts: r5a_W43, z0: 600, z1: 3600, step: 30, h: 10, hv: 34, set: 3 },
  clusters: [{ x: 600, z: 1900, r: 430, h: 1 }, { x: 1300, z: 1500, r: 340, h: 0.7 }, { x: 250, z: 2800, r: 420, h: 0.6 }, { x: -1700, z: 2400, r: 420, h: 0.5 }, { x: -2600, z: 3400, r: 500, h: 0.4 }],
  tower: 440,
  hmin: 8,
  hvar: 40,
  bh: 190,
  farB: 0.5,
  haze: "#2a303a",
  hzA: 0.6,
  wat0: "#1e252e",
  wat1: "#121820",
  wat2: "#06080b",
  gnd0: "#181b20",
  b1: 0.75,
  b2: 0.65,
  b3: 0.22,
  winA: 1.15,
  darkB: 0.25,
  qw: 0.42,
  qh: 0.21,
  wj: 0.6,
  layers: [3200],
  lb: [[0.1, 0.35, 4]],
  pxA: 0.01,
  pz: 0.025,
  budget: 90,
  slice: 24,
  grade: "#3d8cff",
  ga: 0.9,
  lift: "#061a3a",
  cars: 0,
  soft: 0.35,
  dof: 0.5,
  dz: 0.045,
  ds: 0.018,
  cdark: 0.36,
  extra(E) {
    r4a_piers(E, r5a_W43.concat(r5a_W43.slice(0, 2)), r5a_in43, 43.3, 170, 5e3), r4a_suspBridge(E, r5a_BR43);
  }
};
function r5a_mist(g, S, C, t, y0, y1, a, col, v) {
  if (!S.mistT) return;
  let W2 = Math.ceil(C.W / 2), H2 = Math.ceil(C.H / 2);
  S.mc || (S.mc = r3a_cv(W2, H2));
  let m = S.mc, x = m.getContext("2d");
  x.setTransform(1, 0, 0, 1, 0, 0), x.globalCompositeOperation = "source-over", x.globalAlpha = 1, x.clearRect(0, 0, W2, H2);
  let T = S.mistT[0], tw = W2 * 0.9, th = (y1 - y0) / 2 * 1.1, yt = y0 / 2 - th * 0.05;
  for (let i = 0; i < 2; i++) {
    let o = ((t * v * (i ? 1.7 : 1) + i * tw * 0.37) % tw + tw) % tw;
    x.globalAlpha = i ? 0.55 : 0.9;
    for (let q = 0; q < 3; q++) x.drawImage(T, q * tw - o, yt + i * th * 0.15, tw, th * (i ? 0.85 : 1));
  }
  x.globalAlpha = 1, x.globalCompositeOperation = "source-in", x.fillStyle = col, x.fillRect(0, 0, W2, H2), x.globalCompositeOperation = "destination-in";
  let gr = x.createLinearGradient(0, y0 / 2, 0, y1 / 2);
  gr.addColorStop(0, "rgba(0,0,0,0)"), gr.addColorStop(0.35, "rgba(0,0,0,1)"), gr.addColorStop(0.6, "rgba(0,0,0,.7)"), gr.addColorStop(1, "rgba(0,0,0,0)"), x.fillStyle = gr, x.fillRect(0, 0, W2, H2), x.globalCompositeOperation = "source-over", g.save(), g.globalCompositeOperation = "screen", g.globalAlpha = a * 0.5, g.drawImage(m, 0, 0, C.W, C.H), r4a_wpath(g, C), g.clip(), g.globalAlpha = a * 0.5, g.drawImage(m, 0, 0, C.W, C.H), g.restore();
}
function r5a_estuary(o) {
  let c = (Z) => o.cx + o.wig * Math.sin(Z / o.wl + o.ph) * smooth(o.z0 * 1.4, o.z0 * 3, Z) + 40 * noise1(Z / 900 + o.sd), hw = (Z) => o.w + o.wm * Math.exp(-(Z - o.z0) / o.wd), Lb = [], Rb = [];
  for (let k = 0; ; k++) {
    let Z = Math.min(k ? 30 * Math.pow(1.045, k) : 1, o.zEnd), H = Math.min(hw(Z), 5e3), C = c(Z), f = smooth(o.zEnd * 0.25, o.zEnd * 0.05, Z), cove = o.cove ? o.cove[2] * Math.exp(-Math.pow((Z - o.cove[0]) / o.cove[1], 2)) : 0, head = o.head ? o.head[2] * Math.exp(-Math.pow((Z - o.head[0]) / o.head[1], 2)) : 0;
    if (Lb.push(C - H * (1 + f * (0.2 * noise1(Z / 230 + o.sd * 3) + 0.08 * noise1(Z / 64 + o.sd * 5))) - cove, Z), Rb.push(C + H * (1 + f * (0.2 * noise1(Z / 250 + o.sd * 7) + 0.08 * noise1(Z / 58 + o.sd * 2))) - head, Z), Z >= o.zEnd) break;
  }
  let poly = Lb.slice();
  for (let k = Rb.length - 2; k >= 0; k -= 2) poly.push(Rb[k], Rb[k + 1]);
  return { poly, c, hw, in: (X, Z) => r4a_inPoly(poly, X, Z) };
}
var r5a_E44 = r5a_estuary({ cx: -30, wig: 240, wl: 1e3, ph: -1.2, z0: 740, w: 70, wm: 330, wd: 600, zEnd: 6e4, sd: 4.4, cove: [1350, 160, 170], head: [1050, 140, 90] });
var r5a_P44 = {
  seed: 44,
  cam: { f: 0.95, p: 0.2, h: 420 },
  yaw: 0.78,
  gx: 20,
  gz: 0,
  BX: 104,
  BZ: 96,
  wS: 15,
  wA: 30,
  av: 4,
  bv: 4,
  zmin: 180,
  zmax: 15e3,
  ZH: 5e3,
  minPx: 12,
  carpet: 34e3,
  wet: r5a_E44.in,
  wetPad: 1,
  wpolys: [r5a_E44.poly],
  banks: r5a_cut(r5a_E44.poly, 3600),
  promo: 12,
  promoSkip: 0.35,
  promoA: 0.55,
  shoreSoft: 10,
  refl: { st: 3.2, n: 0.14, a: 0.32 },
  rblur: [3, 5],
  reflT: (X, Z) => r5a_E44.in(X * (Z - 220) / Z, Z - 220) || r5a_E44.in(X * (Z - 600) / Z, Z - 600),
  wf: { pts: r5a_E44.poly, z0: 700, z1: 3400, step: 34, h: 10, hv: 30, set: 3, skip: 0.25 },
  clusters: [{ x: -700, z: 2e3, r: 420, h: 0.9 }, { x: 650, z: 2050, r: 420, h: 0.9 }, { x: -50, z: 3700, r: 560, h: 0.8 }, { x: -1600, z: 3600, r: 520, h: 0.5 }, { x: 1600, z: 3600, r: 520, h: 0.5 }],
  tower: 500,
  hmin: 10,
  hvar: 42,
  bh: 200,
  farB: 0.5,
  sky: [[0, "#010204"], [0.6, "#05080c"], [0.9, "#1a1e25"], [1, "#3a3f47"]],
  haze: "#363b42",
  hzA: 1.1,
  wat0: "#252a30",
  wat1: "#13171b",
  wat2: "#090b0d",
  cars: 1,
  carZ: 5e3,
  b1: 0.8,
  b2: 0.7,
  b3: 0.25,
  winA: 1.2,
  darkB: 0.25,
  qw: 0.42,
  qh: 0.21,
  wj: 0.6,
  layers: [3200, 1500],
  lb: [[0.1, 0.3, 4], [0.3, 0.6, 4]],
  pw: [0.08, 0.6, 1],
  pxA: 0.012,
  pz: 0.025,
  budget: 90,
  slice: 24,
  grade: "#18d0e8",
  ga: 0.88,
  lift: "#05282c",
  soft: 0.38,
  dof: 0.55,
  dz: 0.045,
  ds: 0.02,
  cdark: 0.34,
  extra(E) {
    r4a_piers(E, r5a_E44.poly, r5a_E44.in, 44.4, 220, 4e3);
  }
}, r5a_E45 = r5a_estuary({ cx: 40, wig: -150, wl: 1e3, ph: -0.6, z0: 780, w: 65, wm: 330, wd: 580, zEnd: 6e4, sd: 9.1, cove: [1500, 170, -150], head: [1150, 150, -110] });
var r5a_P45 = Object.assign({}, r5a_P44, {
  seed: 45,
  cam: { f: 0.95, p: 0.23, h: 470 },
  yaw: 0.7,
  gx: -30,
  wet: r5a_E45.in,
  wpolys: [r5a_E45.poly],
  banks: r5a_cut(r5a_E45.poly, 3600),
  reflT: (X, Z) => r5a_E45.in(X * (Z - 220) / Z, Z - 220) || r5a_E45.in(X * (Z - 600) / Z, Z - 600),
  wf: { pts: r5a_E45.poly, z0: 750, z1: 3400, step: 34, h: 10, hv: 30, set: 3, skip: 0.25 },
  clusters: [{ x: -600, z: 2200, r: 430, h: 0.95 }, { x: 700, z: 1900, r: 400, h: 0.8 }, { x: 100, z: 3600, r: 560, h: 0.85 }, { x: -1700, z: 3800, r: 520, h: 0.5 }, { x: 1500, z: 3300, r: 520, h: 0.55 }],
  sky: [[0, "#030201"], [0.6, "#0a0704"], [0.9, "#241a10"], [1, "#4a3826"]],
  haze: "#4a3a2a",
  hzA: 1.2,
  road: "#ffb060",
  roadA: 0.12,
  grade: "#ffa23a",
  ga: 0.86,
  lift: "#2a1404",
  liftA: 0.05,
  cdark: 0.36,
  extra(E) {
    r4a_piers(E, r5a_E45.poly, r5a_E45.in, 45.5, 220, 4e3);
    let Z = 1900, c = r5a_E45.c(Z), hw = r5a_E45.hw(Z) * 1.3 + 50;
    r4a_roadBridge(E, c - hw, c + hw, Z, 10, 0.85);
  }
}), r5b_PAL = ["#fff1dc", "#ffdcae", "#ffc480", "#ffa860", "#f4f7ff", "#dde8ff", "#c8dcff", "#9cc0ff"], r5b_LV = [0.26, 0.46, 0.72, 1];
function r5b_drawCity(x, C, w, a, k0, k1, k2) {
  if (!C || !(a > 0)) return;
  let H = C.bot - C.top;
  x.save(), x.globalAlpha = a, x.drawImage(C.cv, 0, C.top, w, H), x.globalCompositeOperation = "lighter", k0 && (x.globalAlpha = a * k0, x.drawImage(C.lc, 0, C.top, w, H)), x.globalAlpha = a * k1, x.drawImage(C.b1, 0, C.top, w, H), x.globalAlpha = a * k2, x.drawImage(C.b2, 0, C.top, w, H), x.restore();
}
function r5b_ripMask(W, H, n, seed) {
  let c = r2a_cv(W, H), x = c.getContext("2d");
  x.fillStyle = "#000";
  for (let i = 0; i < n; i++) {
    let k = Math.pow(hash(seed + i * 1.37), 1.25), y = H * k, L = (3 + W * 0.09 * k) * (0.4 + hash(seed + i * 2.9)), X = hash(seed + i * 4.1) * W, th = Math.max(0.6, (0.5 + H * 0.03 * k) * (0.6 + 0.6 * hash(seed + i * 5.3)));
    x.globalAlpha = 0.35 + 0.6 * hash(seed + i * 7.7), x.fillRect(X - L / 2, y, L, th), X + L / 2 > W && x.fillRect(X - L / 2 - W, y, L, th), X - L / 2 < 0 && x.fillRect(X - L / 2 + W, y, L, th);
  }
  return x.globalAlpha = 1, c;
}
function r5b_post(g, w, h, t, S, A, o) {
  let F = S.F, col = (c, W, H) => typeof o.col == "function" ? o.col(c, W, H) : o.col;
  if (g.save(), g.globalCompositeOperation = "source-over", g.globalAlpha = 1, g.imageSmoothingEnabled = !0, g.drawImage(F, 0, 0, w, h), o.con && (g.globalCompositeOperation = "multiply", g.globalAlpha = o.con, g.drawImage(F, 0, 0, w, h)), g.globalCompositeOperation = "source-over", g.globalAlpha = 1, o.cd) {
    let r = Math.min(w, h) * 0.62, rg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
    rg.addColorStop(0, `rgba(0,0,0,${o.cd})`), rg.addColorStop(0.55, `rgba(0,0,0,${o.cd * 0.55})`), rg.addColorStop(1, "rgba(0,0,0,0)"), g.fillStyle = rg, g.fillRect(0, 0, w, h);
  }
  if (o.bd) {
    let lg = g.createLinearGradient(0, h * 0.6, 0, h);
    lg.addColorStop(0, "rgba(0,0,0,0)"), lg.addColorStop(1, `rgba(0,0,0,${o.bd})`), g.fillStyle = lg, g.fillRect(0, h * 0.6, w, h * 0.4);
  }
  o.ga && (g.globalCompositeOperation = "color", g.globalAlpha = o.ga, g.fillStyle = col(g, w, h), g.fillRect(0, 0, w, h));
  let B = S.B1, b = S.B1x, bw = B.width, bh = B.height;
  b.globalCompositeOperation = "source-over", b.globalAlpha = 1, b.drawImage(F, 0, 0, bw, bh);
  for (let i = 0; i < 2; i++)
    S.Btx.drawImage(B, 0, 0), b.globalCompositeOperation = "multiply", b.drawImage(S.Bt, 0, 0);
  let bga = o.bga != null ? o.bga : Math.min(1, o.ga + 0.08);
  bga > 0 && (b.globalCompositeOperation = "color", b.globalAlpha = bga, b.fillStyle = col(b, bw, bh), b.fillRect(0, 0, bw, bh)), b.globalAlpha = 1, b.globalCompositeOperation = "source-over", S.B2x.drawImage(B, 0, 0, S.B2.width, S.B2.height);
  let k = 0.88 + 0.22 * A.kick + 0.12 * A.bass;
  g.globalCompositeOperation = "lighter", g.globalAlpha = Math.min(1, o.bl * k), g.drawImage(B, 0, 0, w, h), g.globalAlpha = Math.min(1, o.bl2 * k), g.drawImage(S.B2, 0, 0, w, h), g.restore(), vignette(g, w, h, o.vig || 0.68), grain(g, w, h, S, o.gr || 0.04);
}
function r5b_seaInit(w, h, hy, mx, my, d, o) {
  o = o || {};
  let f = w * 0.95, cx = w / 2, camH = 4, al = Math.atan((hy - my) / f), gm = Math.atan((mx - cx) / f), bw = clamp(Math.round(w * d * (o.res || (w * d < 800 ? 0.3 : 0.42))), 100, o.max || 560), bh = Math.max(8, Math.round(bw * (h - hy) / w)), wa = o.wa || 1, Q = { bw, bh, f, cx, camH, al, gm, cv: r2b_cv(bw, bh) };
  Q.x = Q.cv.getContext("2d"), Q.id = Q.x.createImageData(bw, bh);
  let LAM = [9, 7.3, 5.1, 3.9, 2.8, 2.1, 1.5, 1.1, 0.8, 0.58], N = LAM.length;
  Q.N = N, Q.wv = LAM.map((lam, i) => {
    let k = TAU / lam, an = (hash(i * 3.3 + 1) - 0.5) * 3.1 + (i % 2 ? 0.3 : -0.3), a = 0.062 * (i < 2 ? 0.7 : 1) * wa;
    return { lam, k, kx: k * Math.sin(an), kz: -k * Math.cos(an), cx: a * Math.sin(an), cz: -a * Math.cos(an), a, om: Math.sqrt(9.81 * k) * 0.55, ph: hash(i * 7.9) * TAU };
  });
  let v0 = 0.032 * 0.032 * wa * wa;
  Q.v0 = v0, Q.row = [];
  for (let r = 0; r < bh; r++) {
    let ys = hy + (r + 0.5) * (h - hy) / bh, be = Math.atan((ys - hy) / f), z = camH / Math.tan(be), fz = z * z / (camH * f) * (h - hy) / bh, fx = z / f * w / bw, v = v0, fd = [];
    for (let q of Q.wv) {
      let fp = Math.hypot(fx * q.kx / q.k, fz * q.kz / q.k), k = smooth(2.6, 6.5, q.lam / fp);
      fd.push(k), v += (1 - k * k) * q.a * q.a / 2;
    }
    Q.row.push({ be, z, fd, v, F: 0.02 + 0.98 * Math.pow(1 - Math.sin(be), 5), ab: al + be });
  }
  Q.xs = new Float32Array(bw), Q.ga = new Float32Array(bw);
  for (let c = 0; c < bw; c++)
    Q.xs[c] = ((c + 0.5) * w / bw - cx) / f, Q.ga[c] = Math.atan(Q.xs[c]);
  Q.sp = [];
  let ns = o.sp == null ? 700 : o.sp;
  for (let i = 0; i < ns; i++) {
    let dd = Math.pow(hash(i * 1.7 + 3), 1.35), y = hy + 1 + (h - hy - 1) * Math.pow(dd, 1.5), be = Math.atan((y - hy) / f), q = (hash(i * 2.9) + hash(i * 4.3) + hash(i * 6.1)) / 1.5 - 1;
    Q.sp.push({ x: mx + q * 0.42 * (al + be) * f, y, be, z: camH / Math.tan(be), s: (y - hy) / (h - hy), l: 0.5 + hash(i * 8.8) });
  }
  return Q.hz = o.hz || [0.11, 0.19, 0.31], Q.zn = o.zn || [0.012, 0.026, 0.06], Q.hc = o.hc || [0.8, 0.85, 0.95], Q.mc = o.mc || [0.95, 0.96, 0.93], Q.hk = o.hk == null ? 1 : o.hk, Q.mI = o.mI || 2.6, Q.spc = o.spc || "#fff8ea", Q.spa = o.spa == null ? 1 : o.spa, Q.b = [new Float64Array(N), new Float64Array(N), new Float64Array(N), new Float64Array(N), new Float64Array(N), new Float64Array(N)], Q;
}
function r5b_seaDraw(x, Q, w, h, hy, t, A) {
  let { sin, cos, exp, sqrt, min, atan } = Math, bw = Q.bw, bh = Q.bh, d = Q.id.data, W = Q.wv, N = Q.N, xs = Q.xs, ga = Q.ga, v0 = Q.v0, mI = Q.mI * (0.9 + 0.15 * A.level), dx = xs[1] - xs[0], al = Q.al, gm = Q.gm, HZ = Q.hz, ZN = Q.zn, HC = Q.hc, MC = Q.mc, hk = Q.hk, [sn, cs, dS, dC, ca, cz] = Q.b, o = 0;
  for (let r = 0; r < bh; r++) {
    let R = Q.row[r], z = R.z, na = 0;
    for (let i = 0; i < N; i++) {
      let q = W[i], k = R.fd[i];
      if (k <= 0) continue;
      let kz = q.kx * z, p0 = kz * xs[0] + q.kz * z + q.ph - q.om * t;
      sn[na] = sin(p0), cs[na] = cos(p0), dS[na] = sin(kz * dx), dC[na] = cos(kz * dx), ca[na] = q.cx * k, cz[na] = q.cz * k, na++;
    }
    let iv = 1 / (2 * R.v), nrm = v0 / R.v, F = R.F, be = R.be, ab = R.ab;
    for (let c = 0; c < bw; c++) {
      let sx = 0, sz = 0;
      for (let i = 0; i < na; i++) {
        let s0 = sn[i], c0 = cs[i];
        sx += ca[i] * s0, sz += cz[i] * s0, sn[i] = s0 * dC[i] + c0 * dS[i], cs[i] = c0 * dC[i] - s0 * dS[i];
      }
      let e = be + 2 * sz, az = ga[c] - sx * ab, de = e - al, da = az - gm, dd = da * da + de * de, gl = exp(-(da / ab * (da / ab) + de * de * 0.25) * iv) * nrm * mI, k = sqrt(clamp(e / 0.5, 0, 1)), halo = (0.55 * exp(-dd / 4e-3) + 0.14 * exp(-dd / 0.05)) * hk;
      d[o] = clamp(((HZ[0] + (ZN[0] - HZ[0]) * k + halo * HC[0]) * F + gl * F * MC[0] + 6e-3) * 255, 0, 255), d[o + 1] = clamp(((HZ[1] + (ZN[1] - HZ[1]) * k + halo * HC[1]) * F + gl * F * MC[1] + 0.014) * 255, 0, 255), d[o + 2] = clamp(((HZ[2] + (ZN[2] - HZ[2]) * k + halo * HC[2]) * F + gl * F * MC[2] + 0.03) * 255, 0, 255), d[o + 3] = 255, o += 4;
    }
  }
  if (Q.x.putImageData(Q.id, 0, 0), x.save(), x.imageSmoothingEnabled = !0, x.drawImage(Q.cv, 0, hy, w, h - hy), Q.spa > 0) {
    x.globalCompositeOperation = "lighter", x.fillStyle = Q.spc;
    let u = w / 1280, cx = Q.cx, f = Q.f;
    for (let p of Q.sp) {
      let sx = 0, sz = 0, X = (p.x - cx) / f * p.z;
      for (let q of W) {
        let s = sin(q.kx * X + q.kz * p.z + q.ph - q.om * t);
        sx += q.cx * s, sz += q.cz * s;
      }
      let ab = al + p.be, e = p.be + 2 * sz, da = atan(X / p.z) - sx * ab - gm, de = e - al, G = exp(-(da / ab * (da / ab) + de * de * 0.25) / (2 * v0 * 1.4));
      if (G < 0.3) continue;
      let len = (1.2 + 15 * p.s) * u * p.l, th = Math.max(0.6, (0.5 + 1.7 * p.s) * u);
      x.globalAlpha = min(1, (G - 0.3) * 1.6) * (0.45 + 0.4 * (1 - p.s)) * Q.spa, x.fillRect(p.x - len / 2, p.y - th / 2, len, th);
    }
  }
  x.restore();
}
function r6a_tame(C, P) {
  let o = P.tame;
  if (!o) return;
  let n = C.L.length;
  for (let k = 0; k < n; k++) {
    let b = C.b1s[k], bw = b.width, bh = b.height, bx = b.getContext("2d"), D = bx.getImageData(0, 0, bw, bh).data, N = bw * bh, Lm = new Float32Array(N), s = 0, c = 0;
    for (let i = 0; i < N; i++) {
      let q = i * 4, v = (0.3 * D[q] + 0.59 * D[q + 1] + 0.11 * D[q + 2]) * D[q + 3] / 65025;
      Lm[i] = v, v > 0.02 && (s += v, c++);
    }
    if (!c) continue;
    let thr = (o.k || 2.4) * s / c, M = r3a_cv(bw, bh), mx = M.getContext("2d"), id = mx.createImageData(bw, bh), E = id.data, hot = 0;
    for (let i = 0; i < N; i++) {
      let gn = Lm[i] > thr ? Math.max(o.min || 0.45, Math.pow(thr / Lm[i], o.p || 0.8)) : 1;
      E[i * 4 + 3] = 255 * (1 - gn), gn < 1 && hot++;
    }
    if (!hot) continue;
    mx.putImageData(id, 0, 0);
    let Ms = r2a_down(M, 1);
    for (let cv of [C.L[k], b]) {
      let x = cv.getContext("2d");
      x.save(), x.globalCompositeOperation = "source-atop", x.imageSmoothingEnabled = !0, x.drawImage(Ms, 0, 0, cv.width, cv.height), x.restore();
    }
    C.b2s[k] = r2a_down(b, 4);
  }
  C.b1 = C.b1s[n - 1], C.b2 = C.b2s[n - 1];
}
function r6a_hzDim(C, P) {
  let o = P.hzDim;
  if (!o) return;
  let [a, up, dn] = o;
  for (let cv of [C.L[0], C.b1s[0]]) {
    let x = cv.getContext("2d"), s = cv.width / C.W, y = C.hy * s, H = C.H * s, gr = x.createLinearGradient(0, y - H * up, 0, y + H * dn);
    gr.addColorStop(0, "rgba(0,0,0,0)"), gr.addColorStop(up / (up + dn), `rgba(0,0,0,${a})`), gr.addColorStop(1, "rgba(0,0,0,0)"), x.save(), x.globalCompositeOperation = "source-atop", x.fillStyle = gr, x.fillRect(0, y - H * up, cv.width, H * (up + dn)), x.restore();
  }
  C.b2s[0] = r2a_down(C.b1s[0], 4), C.L.length === 1 && (C.b1 = C.b1s[0], C.b2 = C.b2s[0]);
}
var r6a_P51 = Object.assign({}, r5a_P41, {
  seed: 41,
  tame: { k: 1.5, min: 0.35, p: 1 },
  lb: [[0.08, 0.2, 4], [0.35, 0.7, 4]],
  soft: 0.28,
  qw: 0.34,
  qh: 0.19,
  wj: 0.85,
  darkB: 0.34,
  winA: 1.55,
  b1: 1.25
});
function r6a_horizon(g, C, col, a, up, dn) {
  let y = C.hy, H = C.H, gr = g.createLinearGradient(0, y - H * up, 0, y + H * dn);
  gr.addColorStop(0, rgba(col, 0)), gr.addColorStop(up / (up + dn), rgba(col, a)), gr.addColorStop(Math.min(1, up / (up + dn) + 0.25), rgba(col, a * 0.45)), gr.addColorStop(1, rgba(col, 0)), g.save(), g.globalCompositeOperation = "screen", g.fillStyle = gr, g.fillRect(-C.W * 0.1, y - H * up, C.W * 1.2, H * (up + dn)), g.restore();
}
var r6a_CAM52 = { f: 0.95, p: 0.15, h: 330 }, r6a_W52 = r4a_rough(r4a_fxz(r6a_CAM52, [
  -0.6,
  1,
  -0.25,
  450,
  -0.1,
  700,
  0.03,
  950,
  0.09,
  1200,
  0.12,
  1420,
  0.15,
  1750,
  0.2,
  2150,
  0.23,
  2700,
  0.18,
  3300,
  -0.1,
  4e3,
  -1,
  5500,
  -4,
  9e3,
  -40,
  9e4,
  0.34,
  9e4,
  0.37,
  3e4,
  0.41,
  2e4,
  0.37,
  14e3,
  0.44,
  1e4,
  0.41,
  8e3,
  0.49,
  6300,
  0.46,
  5200,
  0.56,
  4300,
  0.53,
  3700,
  0.62,
  3050,
  0.6,
  2700,
  0.72,
  2150,
  0.86,
  1750,
  0.89,
  1460,
  0.92,
  1200,
  0.98,
  950,
  1.1,
  700,
  1.25,
  450,
  1.6,
  1
]), 6, 22, 7, 5.2), r6a_in52 = (X, Z) => r4a_inPoly(r6a_W52, X, Z), r6a_BR52 = { ax: -718, az: 1450, bx: 780, bz: 1580, dy: 44, ty: 262, t0: 0.19, t1: 0.81 }, r6a_P52 = {
  seed: 52,
  cam: r6a_CAM52,
  yaw: 0.3,
  gx: 0,
  gz: 0,
  BX: 112,
  BZ: 96,
  wS: 16,
  wA: 30,
  av: 4,
  bv: 4,
  zmin: 200,
  zmax: 15e3,
  ZH: 5400,
  skyless: 1,
  minPx: 12,
  carpet: 3e4,
  wet: r6a_in52,
  wetPad: 1,
  wpolys: [r6a_W52],
  banks: r5a_cut(r6a_W52, 2600),
  promo: 13,
  promoSkip: 0.55,
  promoA: 0.5,
  shoreSoft: 10,
  refl: { st: 2.2, n: 0.13, a: 0.3 },
  rblur: [8, 10],
  reflT: (X, Z) => r6a_in52(X * (Z - 240) / Z, Z - 240) || r6a_in52(X * (Z - 700) / Z, Z - 700),
  wf: { pts: r6a_W52, z0: 500, z1: 3600, step: 30, h: 10, hv: 34, set: 3, skip: 0.2 },
  clusters: [{ x: 1150, z: 2500, r: 460, h: 1 }, { x: 1e3, z: 1200, r: 300, h: 0.8 }, { x: 700, z: 3800, r: 460, h: 0.6 }, { x: -900, z: 1150, r: 300, h: 0.7 }, { x: -1100, z: 2500, r: 420, h: 0.6 }, { x: -2600, z: 3600, r: 500, h: 0.4 }],
  tower: 460,
  hmin: 8,
  hvar: 40,
  bh: 190,
  farB: 0.5,
  haze: "#2a3240",
  hzA: 0.22,
  hzDim: [0.55, 0.05, 0.12],
  wat0: "#1b222c",
  wat1: "#161c25",
  wat2: "#090c11",
  gnd0: "#20252c",
  gnd1: "#15181d",
  b1: 0.75,
  b2: 0.65,
  b3: 0.22,
  winA: 1.15,
  darkB: 0.25,
  qw: 0.38,
  qh: 0.2,
  wj: 0.7,
  layers: [3200],
  lb: [[0.1, 0.35, 4]],
  pxA: 0.01,
  pz: 0.025,
  budget: 90,
  slice: 24,
  tame: { k: 1.8, min: 0.45, p: 0.9 },
  grade: "#3a8aff",
  ga: 0.9,
  lift: "#061a3a",
  cars: 0,
  soft: 0.32,
  dof: 0.5,
  dz: 0.04,
  ds: 0.018,
  cdark: 0.38,
  extra(E) {
    r4a_piers(E, r6a_W52.concat(r6a_W52.slice(0, 2)), r6a_in52, 52.3, 170, 4200), r4a_suspBridge(E, r6a_BR52);
  }
};
function r6a_wglBuild(C, n, step, grow) {
  let w4 = Math.ceil(C.W / 4), h4 = Math.ceil(C.H / 4), c = r3a_cv(w4, h4), x = c.getContext("2d");
  x.globalCompositeOperation = "lighter";
  for (let k = 1; k <= n; k++)
    x.globalAlpha = Math.min(1, Math.pow(1 - k / (n + 1), 1.2) * 1.1), x.drawImage(C.b1, 0, h4 * (step * k + 4e-3 * k * k), w4, h4 * (1 + grow * k));
  x.globalAlpha = 1, x.globalCompositeOperation = "destination-in", x.save(), x.scale(0.25, 0.25), r4a_wpath(x, C), x.fillStyle = "#fff", x.fill(), x.restore();
  let b = r2a_down(c, 2), o = r3a_cv(w4, h4), ox = o.getContext("2d");
  ox.drawImage(b, 0, 0, w4, h4), ox.globalAlpha = 0.5, ox.drawImage(c, 0, 0), C.wgl = o;
}
function r6a_glintBuild(C, n, seed) {
  let c = C.wgl, w4 = c.width, h4 = c.height, D = c.getContext("2d").getImageData(0, 0, w4, h4).data, R = r3a_rand(seed), o = [], mx = 0;
  for (let i = 0; i < w4 * h4; i++) mx = Math.max(mx, D[i * 4 + 3] * (D[i * 4] + D[i * 4 + 1] + D[i * 4 + 2]));
  if (mx) {
    for (let k = 0; k < n * 40 && o.length < n * 3; k++) {
      let x = R() * w4 | 0, y = R() * h4 | 0, q = (y * w4 + x) * 4, v = D[q + 3] * (D[q] + D[q + 1] + D[q + 2]) / mx;
      v < 0.04 || R() > Math.sqrt(v) || o.push(x * 4 + R() * 4, y * 4 + R() * 4, Math.sqrt(v));
    }
    C.gl = o;
  }
}
var r6a_E53 = r5a_estuary({ cx: -30, wig: 250, wl: 1050, ph: -1.2, z0: 760, w: 88, wm: 330, wd: 620, zEnd: 6e4, sd: 4.4, cove: [1350, 160, 170], head: [1050, 140, 90] }), r6a_rd53 = (X, Z) => Math.abs(X - r6a_E53.c(Z)) - r6a_E53.hw(Z), r6a_CL53 = [{ x: -760, z: 2100, r: 420, h: 0.95 }, { x: 720, z: 2150, r: 420, h: 0.9 }, { x: -900, z: 3900, r: 520, h: 0.7 }, { x: 850, z: 4200, r: 520, h: 0.65 }, { x: -1800, z: 3200, r: 520, h: 0.5 }, { x: 1800, z: 3400, r: 520, h: 0.5 }];
var r6a_P53 = Object.assign({}, r5a_P44, {
  seed: 44,
  cam: { f: 0.95, p: 0.245, h: 500 },
  yaw: 0.78,
  wet: r6a_E53.in,
  wpolys: [r6a_E53.poly],
  banks: r5a_cut(r6a_E53.poly, 3600),
  reflT: (X, Z) => r6a_E53.in(X * (Z - 220) / Z, Z - 220) || r6a_E53.in(X * (Z - 600) / Z, Z - 600) || r6a_E53.in(X * (Z - 1100) / Z, Z - 1100),
  refl: { st: 3.2, n: 0.2, a: 0.34 },
  rblur: [4, 6],
  wf: { pts: r6a_E53.poly, z0: 420, z1: 3800, step: 30, h: 12, hv: 34, set: 3, skip: 0.15 },
  clusters: r6a_CL53,
  dt: (X, Z) => {
    let v = 0;
    for (let c of r6a_CL53) {
      let q = Math.exp(-((X - c.x) ** 2 + (Z - c.z) ** 2) / (c.r * c.r)) * c.h;
      q > v && (v = q);
    }
    return v * smooth(60, 420, r6a_rd53(X, Z));
  },
  wat0: "#2a3036",
  wat1: "#161b20",
  wat2: "#0b0e11",
  hzA: 0.8,
  ldark: 0.26,
  hzDim: [0.4, 0.05, 0.1],
  tame: { k: 1.8, min: 0.45, p: 0.9 },
  fix(C) {
    r6a_wglBuild(C, 12, 0.045, 0.06), r6a_glintBuild(C, 140, 53.1);
  },
  extra(E) {
    r4a_piers(E, r6a_E53.poly, r6a_E53.in, 53.4, 200, 4200);
  }
});
var r6a_E55 = r5a_estuary({ cx: 0, wig: -230, wl: 1100, ph: -0.9, z0: 700, w: 100, wm: 350, wd: 560, zEnd: 6e4, sd: 7.3, cove: [1700, 170, -120], head: [2300, 160, 90] }), r6a_c55 = r6a_E55.c(1050), r6a_BR55 = { ax: r6a_c55 - 430, az: 1035, bx: r6a_c55 + 430, bz: 1075, dy: 30, ty: 172, t0: 0.19, t1: 0.81 }, r6a_CL55 = [{ x: -820, z: 1900, r: 430, h: 1 }, { x: 760, z: 2300, r: 430, h: 0.95 }, { x: -600, z: 3700, r: 520, h: 0.75 }, { x: 700, z: 4300, r: 520, h: 0.65 }, { x: -1700, z: 2700, r: 520, h: 0.55 }, { x: 1700, z: 3e3, r: 520, h: 0.55 }];
var r6a_P55 = Object.assign({}, r5a_P44, {
  seed: 55,
  cam: { f: 0.95, p: 0.2, h: 400 },
  yaw: 0.5,
  gx: -20,
  wet: r6a_E55.in,
  wpolys: [r6a_E55.poly],
  banks: r5a_cut(r6a_E55.poly, 3200),
  promoSkip: 0.45,
  promoA: 0.5,
  reflT: (X, Z) => r6a_E55.in(X * (Z - 220) / Z, Z - 220) || r6a_E55.in(X * (Z - 600) / Z, Z - 600) || r6a_E55.in(X * (Z - 1100) / Z, Z - 1100),
  refl: { st: 2.6, n: 0.18, a: 0.32 },
  rblur: [6, 8],
  wf: { pts: r6a_E55.poly, z0: 650, z1: 3800, step: 30, h: 12, hv: 34, set: 3, skip: 0.15 },
  clusters: r6a_CL55,
  dt: (X, Z) => {
    let v = 0;
    for (let c of r6a_CL55) {
      let q = Math.exp(-((X - c.x) ** 2 + (Z - c.z) ** 2) / (c.r * c.r)) * c.h;
      q > v && (v = q);
    }
    return v * smooth(80, 420, Math.abs(X - r6a_E55.c(Z)) - r6a_E55.hw(Z)) * smooth(1150, 1700, Z);
  },
  sky: [[0, "#010204"], [0.6, "#04080b"], [0.9, "#121a1e"], [1, "#26343a"]],
  haze: "#2e3c42",
  hzA: 0.6,
  hzDim: [0.45, 0.05, 0.1],
  wat0: "#28323a",
  wat1: "#151b20",
  wat2: "#0a0d10",
  ldark: 0.3,
  tame: { k: 1.8, min: 0.45, p: 0.9 },
  grade: "#14cadc",
  ga: 0.88,
  cars: 0,
  lift: "#04262a",
  cdark: 0.38,
  layers: [3e3, 1500],
  lb: [[0.08, 0.25, 4], [0.25, 0.5, 4]],
  fix(C) {
    r6a_wglBuild(C, 10, 0.04, 0.05), r6a_glintBuild(C, 120, 55.1);
  },
  extra(E) {
    r4a_piers(E, r6a_E55.poly, r6a_E55.in, 55.4, 220, 4e3), r4a_suspBridge(E, r6a_BR55);
  }
});
function r6b_down(src, fy, fx) {
  let c = src, W = src.width, H = src.height;
  for (fx = fx || 1; fy > 1 || fx > 1; ) {
    fy > 1 && (H = Math.max(1, Math.ceil(H / 2)), fy /= 2), fx > 1 && (W = Math.max(1, Math.ceil(W / 2)), fx /= 2);
    let n = r2a_cv(W, H), x = n.getContext("2d");
    x.imageSmoothingEnabled = !0, x.drawImage(c, 0, 0, W, H), c = n;
  }
  return c;
}
function r6b_add(x, img, X, Y, W, H, a) {
  for (; a > 0; )
    x.globalAlpha = Math.min(1, a), x.drawImage(img, X, Y, W, H), a -= 1;
  x.globalAlpha = 1;
}
var r6b_PALD = r5b_PAL, r6b_LV = r5b_LV;
function r6b_city(w, top, bot, u, P) {
  let d = P.d || 1, H = Math.max(1, bot - top), cv = r2a_cv(w * d, H * d), x = cv.getContext("2d");
  x.setTransform(d, 0, 0, d, 0, -top * d);
  let PAL = P.pal || r6b_PALD, NB = PAL.length * 4, B = [];
  for (let i = 0; i < NB; i++) B.push([]);
  let TX = [[], []], out = { cv, top, bot, d, beacons: [], crowns: [], flick: [] }, rim = P.rim || "#8090b0", tex = P.tex || "#2c3850", push = (ci, lv, X, Y, W, Hh) => {
    B[ci * 4 + lv].push(X, Y, W, Hh);
  }, flush = (br, vis) => {
    for (let k = 0; k < 2; k++) {
      let Q = TX[k];
      if (Q.length) {
        x.globalAlpha = (k ? 0.16 : 0.08) * (P.texA || 1) * vis, x.fillStyle = tex, x.beginPath();
        for (let i = 0; i < Q.length; i += 4) x.rect(Q[i], Q[i + 1], Q[i + 2], Q[i + 3]);
        x.fill(), Q.length = 0;
      }
    }
    for (let b = 0; b < NB; b++) {
      let Q = B[b];
      if (Q.length) {
        x.globalAlpha = Math.min(1, r6b_LV[b % 4] * br), x.fillStyle = PAL[b / 4 | 0], x.beginPath();
        for (let i = 0; i < Q.length; i += 4) x.rect(Q[i], Q[i + 1], Q[i + 2], Q[i + 3]);
        x.fill(), Q.length = 0;
      }
    }
    x.globalAlpha = 1;
  }, tri = (col, p) => {
    x.fillStyle = col, x.beginPath(), x.moveTo(p[0], p[1]);
    for (let k = 2; k < p.length; k += 2) x.lineTo(p[k], p[k + 1]);
    x.closePath(), x.fill();
  }, lit = (col, a, X, Y, W, Hh) => {
    x.globalAlpha = Math.min(1, a), x.fillStyle = col, x.fillRect(X, Y, W, Hh), x.globalAlpha = 1;
  }, W8 = (R, a) => {
    let s = 0;
    for (let v of a) s += v;
    let r = R() * s;
    for (let i = 0; i < a.length; i++)
      if (r -= a[i], r <= 0) return i;
    return a.length - 1;
  };
  function bld(b, L) {
    let R = r2a_rand(b.s), base = L.base, br = L.bright || 1, mp = P.minPx || 1.35, tall = b.bh > (L.hmin + (L.hmax - L.hmin) * 0.42) * u, fa = clamp(L.fogA + (b.d - 0.5) * (L.fogJ != null ? L.fogJ : 0.14), 0, 1), vis = 1 - fa, sw = L.styles || P.styles || [1, 1, 1, 0.6, 0.3], type = ["ribbon", "grid", "apt", "glass", "fin"][W8(R, [P.noBand ? 0 : sw[0] * (tall ? 1.5 : 0.6), sw[1], sw[2] * (tall ? 0.5 : 1.4), sw[3] * (tall ? 1.7 : 0.4), sw[4] * (tall ? 1.4 : 0.3)])], TT = [];
    {
      let tw = b.bw, tx2 = b.X, ty = base, rem = b.bh, nT = tall && b.bw > 12 * u && R() < 0.6 ? R() < 0.6 ? 2 : 3 : 1;
      for (let i = 0; i < nT; i++) {
        let th = i === nT - 1 ? rem : rem * (0.5 + 0.3 * R());
        TT.push({ x: tx2, y: ty - th, w: tw, h: th }), ty -= th, rem -= th;
        let nw = tw * (0.6 + 0.26 * R());
        tx2 += (tw - nw) * (R() < 0.65 ? 0.5 : R()), tw = nw;
      }
    }
    let bodyHex = r2a_hx(type === "glass" ? P.glass || "#0a1020" : r2a_hx(P.body || "#0b0b12", P.body2 || "#18141c", R()), L.fog, fa), right = b.X + b.bw / 2 < w * (P.vp || 0.5), side = (L.side || 0) > 0 && b.bw > 7 * u ? L.side * (0.5 + 0.6 * R()) : 0, topHex = r2a_hx(bodyHex, rim, 0.07 + 0.12 * vis), botHex = r2a_hx(bodyHex, L.fog, 0.22 + 0.2 * fa), sideHex = r2a_hx(bodyHex, "#000000", 0.42), rimHex = r2a_hx(bodyHex, rim, 0.55), lw = Math.max(0.5, 0.7 * u);
    for (let q2 of TT) {
      let yb = q2 === TT[0] ? base + 1 : q2.y + q2.h + 0.5, hh = yb - q2.y, gr = x.createLinearGradient(0, q2.y, 0, yb);
      if (gr.addColorStop(0, topHex), gr.addColorStop(Math.min(0.4, 30 * u / hh), bodyHex), gr.addColorStop(1, botHex), x.fillStyle = gr, x.fillRect(q2.x, q2.y, q2.w, hh), type === "glass" || type === "fin") {
        let sg = x.createLinearGradient(q2.x, 0, q2.x + q2.w, 0), c = rgba(rim, 0.2 * vis * (type === "glass" ? 1 : 0.5)), z = rgba(rim, 0);
        sg.addColorStop(0, right ? z : c), sg.addColorStop(0.5, rgba(rim, 0.06 * vis)), sg.addColorStop(1, right ? c : z), x.fillStyle = sg, x.fillRect(q2.x, q2.y, q2.w, hh);
      }
      if (side) {
        let s2 = side * q2.w;
        x.fillStyle = sideHex, x.fillRect(right ? q2.x + q2.w : q2.x - s2, q2.y, s2, hh);
      }
      x.globalAlpha = (0.22 * vis + 0.05) * (P.rimA || 1), x.fillStyle = rimHex, x.fillRect(right ? q2.x : q2.x + q2.w - lw, q2.y, lw, hh), x.fillRect(q2.x, q2.y, q2.w, lw), x.globalAlpha = 1;
    }
    let lf = clamp((L.lit || 0.5) * (0.3 + 1.1 * R()), 0, P.lfMax || 1), cell = Math.max(L.cell * u, mp) * (0.8 + 0.45 * R()), tx = fa < 0.4, cw, ch, ww, wh;
    type === "ribbon" ? (cw = cell * 1.1, ch = cell * 1.25, ww = cw * 0.9, wh = ch * (0.42 + 0.16 * R())) : type === "grid" ? (cw = cell, ch = cell * 1.15, ww = cw * (0.5 + 0.18 * R()), wh = ch * (0.48 + 0.12 * R())) : type === "apt" ? (cw = cell * 1.1, ch = cell * 1.35, ww = cw * (0.42 + 0.16 * R()), wh = ch * (0.4 + 0.14 * R())) : type === "glass" ? (cw = cell * 0.9, ch = cell * 1.1, ww = cw * 0.92, wh = ch * 0.66) : (cw = cell * 1.7, ch = cell * 1.15, ww = Math.max(0.5, cw * 0.2), wh = ch * 1.01);
    let cool = R() < (type === "apt" ? 0.1 : type === "grid" ? 0.5 : 0.8), mainC = cool ? 4 + (R() * 3 | 0) : R() * 3 | 0, mg = cw < (P.mergePx || 2.4);
    for (let q2 of TT) {
      let faces = [[q2.x, q2.w, 1]];
      side && faces.push([right ? q2.x + q2.w : q2.x - side * q2.w, side * q2.w, 0.5]);
      for (let [fx, fw, sk] of faces) {
        let cwi = cw * sk, wwi = ww * sk, n = Math.floor((fw - cwi * 0.4) / cwi);
        if (n < 1) continue;
        let x0 = fx + (fw - n * cwi) / 2 + (cwi - wwi) / 2, y1 = (q2 === TT[0] ? base : q2.y + q2.h) - ch * 0.4, gap = cwi - wwi, lv0 = sk < 1 ? 1 : 0;
        if (type === "fin")
          for (let c = 0; c < n; c++) {
            if (R() > lf * 0.9 + 0.1) continue;
            let ya = q2.y + ch * (0.6 + 3 * R() * R()), yz = y1 - ch * R() * 2;
            push(mainC, Math.min(3, lv0 + (R() * 2.4 | 0)), x0 + c * cwi, ya, wwi, yz - ya);
          }
        for (let yy = q2.y + ch * 0.7; yy < y1; yy += ch) {
          let fr = R();
          if (type === "fin") {
            fr < (P.noBand ? 0.02 : 0.12) && push(mainC, lv0 + 1, x0, yy, n * cwi - gap, wh * 0.5);
            continue;
          }
          if (type === "ribbon") {
            if (fr > lf) {
              tx && TX[lv0 ? 0 : 1].push(x0, yy, n * cwi - gap, wh);
              continue;
            }
            let ci = R() < 0.18 ? R() < 0.5 ? 1 : 0 : mainC, lv = Math.max(0, (sk < 1 ? 1 : R() < 0.5 ? 3 : 2) - (R() < 0.3 ? 1 : 0)), c = 0;
            for (; c < n; ) {
              let e = Math.min(n, c + 1 + (R() * n * 0.7 | 0));
              R() < 0.85 ? push(ci, lv, x0 + c * cwi, yy, (e - c) * cwi - gap, wh) : tx && TX[1].push(x0 + c * cwi, yy, (e - c) * cwi - gap, wh), c = e + (R() < 0.25 ? 1 : 0);
            }
            continue;
          }
          if (type === "glass" && fr < 0.75) {
            tx && !P.noBand && R() < 0.5 && TX[0].push(x0, yy, n * cwi - gap, wh * 0.6), R() < 0.05 && push(mainC, lv0 + 1, x0 + (R() * n | 0) * cwi, yy, wwi, wh);
            continue;
          }
          let rc = -1, rl = 0, rx = 0, rn = 0, end = () => {
            rn && push(rc, rl, rx, yy, rn * cwi - gap, wh), rn = 0;
          }, pf = type === "apt" ? lf * 0.75 : lf * (fr < 0.2 ? 0.3 : 1);
          for (let c = 0; c < n; c++) {
            if (R() > pf) {
              end(), tx && TX[lv0 ? 0 : 1].push(x0 + c * cwi, yy, wwi, wh), L.flick && sk === 1 && out.flick.length < (P.flickN || 0) && R() < 0.01 && out.flick.push({ x: x0 + c * cwi, y: yy, w: wwi, h: wh, col: PAL[type === "apt" ? 1 + (R() * 3 | 0) : mainC], a: 0.8 * br * vis, p: 2 + 7 * R(), o: R() * 99 });
              continue;
            }
            let ci = mainC;
            if (type === "apt") {
              let r = R();
              ci = r < 0.07 ? 7 : r < 0.6 ? mainC : R() * 4 | 0;
            } else R() < 0.12 && (ci = cool ? 4 + (R() * 3 | 0) : R() * 3 | 0);
            let rl2 = R(), l2 = Math.max(0, (rl2 < 0.16 ? 0 : rl2 < 0.46 ? 1 : rl2 < 0.8 ? 2 : 3) - lv0);
            mg && rn && ci === rc && l2 === rl ? rn++ : (end(), rc = ci, rl = l2, rx = x0 + c * cwi, rn = 1);
          }
          end();
        }
      }
    }
    flush(br, vis);
    let q = TT[TT.length - 1], cx = q.x + q.w / 2, tp = R(), hi = b.bh > L.hmax * u * 0.45, bk = b.bh > (P.bh || 150) * u && fa < 0.6, sc2 = L.tsc || 1;
    if (hi && fa < 0.55 && tp < 0.16) {
      let sh = Math.min((30 + 70 * R()) * u * sc2, b.bh * 0.4), s2 = q.w * (0.08 + 0.1 * R());
      tri(bodyHex, [cx - s2 / 2, q.y, cx, q.y - sh, cx + s2 / 2, q.y]), x.globalAlpha = 0.4 * vis, x.fillStyle = rimHex, x.fillRect(right ? cx - s2 * 0.3 : cx, q.y - sh * 0.8, lw, sh * 0.8), x.globalAlpha = 1, bk && out.beacons.push({ x: cx, y: q.y - sh, ph: R(), sz: 1, k: 1 - fa * 0.6, st: R() < 0.3 });
    } else if (hi && fa < 0.55 && tp < 0.32) {
      let ah = Math.min((24 + 56 * R()) * u * sc2, b.bh * 0.35), ax = q.x + q.w * (0.3 + 0.4 * R());
      x.fillStyle = bodyHex, x.fillRect(ax - 0.6 * u, q.y - ah, 1.2 * u, ah), x.fillRect(ax - 2.6 * u, q.y - ah * 0.35, 5.2 * u, 1.1 * u), bk && out.beacons.push({ x: ax, y: q.y - ah, ph: R(), sz: 1, k: 1 - fa * 0.6, st: R() < 0.3 });
    } else if (tp < 0.54 && q.w > 8 * u) {
      let cc = PAL[[0, 4, 5, 1, 6, 2, 4][R() * 7 | 0]], fh = Math.min(q.h * 0.45, (12 + 40 * R()) * u * sc2), ka = br * (1 - fa * 0.6);
      x.globalCompositeOperation = "lighter";
      let gr = x.createLinearGradient(0, q.y, 0, q.y + fh);
      gr.addColorStop(0, rgba(cc, 0.42 * ka)), gr.addColorStop(0.3, rgba(cc, 0.14 * ka)), gr.addColorStop(1, rgba(cc, 0)), x.fillStyle = gr, x.fillRect(q.x, q.y, q.w, fh), x.globalCompositeOperation = "source-over", R() < 0.5 && lit(cc, 0.7 * ka, q.x, q.y, q.w, Math.max(0.6, 0.9 * u)), out.crowns.push({ x: cx, y: q.y + fh * 0.2, w: q.w, col: cc, hh: b.bh, k: 1 - fa * 0.7 });
    } else if (tp < 0.62 && q.w > 8 * u) {
      let sh = q.w * (0.2 + 0.35 * R()), lf2 = R() < 0.5;
      tri(bodyHex, lf2 ? [q.x, q.y, q.x, q.y - sh, q.x + q.w, q.y] : [q.x, q.y, q.x + q.w, q.y - sh, q.x + q.w, q.y]), R() < 0.6 && (x.globalAlpha = 0.5 * br * vis, x.strokeStyle = PAL[[4, 5, 0][R() * 3 | 0]], x.lineWidth = Math.max(0.5, 0.9 * u), x.beginPath(), lf2 ? (x.moveTo(q.x, q.y - sh), x.lineTo(q.x + q.w, q.y)) : (x.moveTo(q.x, q.y), x.lineTo(q.x + q.w, q.y - sh)), x.stroke(), x.globalAlpha = 1);
    } else if (tp < 0.7 && hi && q.w > 10 * u) {
      let rh = q.w * (0.25 + 0.25 * R());
      x.fillStyle = bodyHex, x.beginPath(), x.ellipse(cx, q.y, q.w / 2, rh, 0, Math.PI, TAU), x.fill(), x.globalAlpha = 0.55 * br * vis, x.fillStyle = PAL[R() < 0.5 ? 4 : 1], x.fillRect(q.x + q.w * 0.08, q.y - rh * 0.35, q.w * 0.84, Math.max(0.6, 0.8 * u)), x.globalAlpha = 1;
    } else {
      let n = 1 + (R() * 3 | 0);
      x.fillStyle = bodyHex;
      for (let k = 0; k < n; k++) {
        let hh = (2 + 6 * R()) * u * sc2;
        x.fillRect(q.x + q.w * 0.75 * R(), q.y - hh + 0.5, q.w * (0.08 + 0.18 * R()), hh);
      }
    }
    if (hi && R() < 0.4 && bk && out.beacons.push({ x: q.x + 1 * u, y: q.y - 1 * u, ph: R(), sz: 0.75, k: 1 - fa * 0.6, st: R() < 0.5 }, { x: q.x + q.w - 1 * u, y: q.y - 1 * u, ph: R(), sz: 0.75, k: 1 - fa * 0.6, st: R() < 0.5 }), (L.up || 0) > R()) {
      let fh = Math.min(b.bh * 0.35, (20 + 40 * R()) * u), cc = PAL[R() < 0.6 ? 2 : 5];
      x.globalCompositeOperation = "lighter";
      let gr = x.createLinearGradient(0, base - fh, 0, base);
      gr.addColorStop(0, rgba(cc, 0)), gr.addColorStop(1, rgba(cc, 0.3 * br)), x.fillStyle = gr, x.fillRect(b.X, base - fh, TT[0].w, fh), x.globalCompositeOperation = "source-over";
    }
  }
  P.pre && P.pre(x);
  for (let L of P.layers) {
    let R = r2a_rand(L.seed), list = [], X = (L.x0 != null ? L.x0 * w : 0) - L.wmax * u * R(), xEnd = L.x1 != null ? L.x1 * w : w + 10 * u, i = 0;
    for (; X < xEnd; ) {
      let bw = (L.wmin + (L.wmax - L.wmin) * Math.pow(R(), 1.4)) * u, xn = (X + bw / 2) / w, pr = P.prof ? P.prof(xn) : 1, cl = L.cluster || 0, bh = (L.hmin + (L.hmax - L.hmin) * Math.pow(R(), L.pow || 1.5) * (1 - cl + cl * pr)) * u;
      list.push({ X, bw, bh, d: R(), s: L.seed * 131 + i * 17.3 }), X += bw * ((L.st0 != null ? L.st0 : 0.5) + (L.st1 != null ? L.st1 : 0.5) * R()), i++;
    }
    list.sort((a, b) => a.d - b.d);
    for (let b of list) bld(b, L);
    L.after && L.after(x, lit);
    let hz = L.haze;
    if (hz) {
      if (x.save(), x.globalCompositeOperation = "source-atop", hz.all && (x.fillStyle = rgba(hz.col, hz.all), x.fillRect(0, top, w, L.base - top + 1)), hz.h) {
        let y0 = L.base - hz.h * u, gr = x.createLinearGradient(0, y0, 0, L.base);
        gr.addColorStop(0, rgba(hz.col, 0)), gr.addColorStop(1, rgba(hz.col, hz.a)), x.fillStyle = gr, x.fillRect(0, y0, w, L.base - y0 + 1);
      }
      x.restore();
    }
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
  let sc = r2a_cv(cv.width / 2, cv.height / 2);
  sc.getContext("2d").drawImage(cv, 0, 0, sc.width, sc.height), x.globalAlpha = P.soft != null ? P.soft : 0.35, x.drawImage(sc, 0, 0, cv.width, cv.height), x.globalAlpha = 1;
  let lc = r2a_cv(w / 2, H / 2), l = lc.getContext("2d"), tmp = r2a_cv(w / 2, H / 2), m = tmp.getContext("2d");
  l.drawImage(cv, 0, 0, lc.width, lc.height);
  for (let k = 0; k < 2; k++)
    m.clearRect(0, 0, tmp.width, tmp.height), m.drawImage(lc, 0, 0), l.globalCompositeOperation = "multiply", l.drawImage(tmp, 0, 0);
  return l.globalCompositeOperation = "source-over", out.lc = lc, out.b1 = r2a_down(lc, 4), out.b2 = r2a_down(out.b1, 4), out.crowns.sort((a, b) => a.y - b.y), out.beacons.sort((a, b) => a.y - b.y), out;
}
function r6b_reflB(C, w, hy, D, sx, sy, dark, str) {
  let rw = Math.ceil(w * sx), rh = Math.ceil(D * sy), R = r2a_cv(rw, rh), x = R.getContext("2d"), H = C.bot - C.top;
  str = str || [1.35, 1.8];
  let mir = (k, a) => {
    x.save(), x.globalAlpha = a, x.scale(sx, -sy * k), x.drawImage(C.cv, 0, C.top - hy, w, H), x.restore();
  };
  for (let i = str.length - 1; i >= 0; i--) mir(str[i], 0.45 / (i + 1));
  mir(1, 1);
  let b = r6b_down(R, 8, 2);
  return x.globalAlpha = 0.45, x.drawImage(b, 0, 0, rw, rh), x.globalAlpha = 1, x.globalCompositeOperation = "source-atop", x.fillStyle = `rgba(2,2,6,${dark})`, x.fillRect(0, 0, rw, rh), R;
}
function r6b_reflL(C, w, hy, D, sx, sy, a, o) {
  o = o || {};
  let rw = Math.ceil(w * sx), rh = Math.ceil(D * sy), R = r2a_cv(rw, rh), x = R.getContext("2d"), H = C.bot - C.top;
  x.globalCompositeOperation = "lighter";
  let mir = (k, al) => {
    x.save(), x.globalAlpha = al, x.scale(sx, -sy * k), x.drawImage(C.lc, 0, C.top - hy, w, H), x.restore();
  };
  mir(1, a * (o.m1 == null ? 0.55 : o.m1)), mir(1.6, a * 0.35), mir(2.4, a * 0.25);
  let T = r2a_cv(rw, rh), tx = T.getContext("2d");
  tx.globalCompositeOperation = "lighter";
  for (let k of [1.5, 2.5, 4])
    tx.save(), tx.scale(sx, -sy * k), tx.drawImage(C.lc, 0, C.top - hy, w, H), tx.restore();
  let sm = r6b_down(T, 16);
  x.globalAlpha = Math.min(1, a * (o.sm == null ? 0.9 : o.sm)), x.drawImage(sm, 0, 0, rw, rh), x.drawImage(sm, 0, 0, rw, rh);
  let lb = r2a_cv(C.lc.width, Math.ceil(C.lc.height * 0.5));
  lb.getContext("2d").drawImage(C.lc, 0, -C.lc.height * 0.5);
  let col = r6b_down(lb, lb.height * 2), S2 = r2a_cv(rw, rh), s2 = S2.getContext("2d");
  s2.imageSmoothingEnabled = !0, s2.drawImage(col, 0, 0, col.width, 1, 0, 0, rw, rh), s2.globalCompositeOperation = "destination-in";
  let fg = s2.createLinearGradient(0, 0, 0, rh);
  return fg.addColorStop(0, "rgba(0,0,0,1)"), fg.addColorStop(0.35 * (o.len || 1), "rgba(0,0,0,.55)"), fg.addColorStop(Math.min(1, o.len || 1), "rgba(0,0,0,0)"), s2.fillStyle = fg, s2.fillRect(0, 0, rw, rh), x.globalAlpha = 1, r6b_add(x, S2, 0, 0, rw, rh, a * (o.col == null ? 3 : o.col)), R;
}
function r6b_rows(q, R, bw, bh, t, amp, sp, a, brk, ph, fl, fade) {
  let { sin } = Math, rh = R.height * (fl || 1) / bh, pad = Math.abs(amp) * 1.6 + 2;
  fade = fade || 0;
  for (let r = 0; r < bh; r++) {
    let dk = (r + 0.5) / bh, z = 1 / (dk * 0.92 + 0.05) + ph, dx = (sin(t * sp * 1.1 + z * 1.7) * 0.5 + sin(t * sp * 0.63 - z * 1.13) * 0.3 + sin(t * sp * 2.3 + z * 3.7) * 0.2) * amp * (0.15 + 1.2 * dk), b = brk ? 1 - brk * (0.5 + 0.5 * sin(t * sp * 1.7 + z * 2.3 + 2 * sin(z * 0.9 + t * sp * 0.4))) * (0.3 + 0.7 * dk) : 1;
    q.globalAlpha = Math.min(1, a * b * (1 - fade * dk)), q.drawImage(R, 0, fl ? R.height - (r + 1) * rh : r * rh, R.width, rh, dx - pad, r, bw + 2 * pad, 1);
  }
  q.globalAlpha = 1;
}
function r6b_water(x, S, w, hy, D, t, u, o) {
  let d = S.dd || 1, bw = Math.max(32, Math.ceil(w * d * (o.rx || 0.5))), bh = Math.max(8, Math.min(o.maxR || 170, Math.ceil(D * d * (o.ry || 0.5))));
  (!S.wq || S.wq.width !== bw || S.wq.height !== bh) && (S.wq = r2b_cv(bw, bh), S.wqx = S.wq.getContext("2d"), S.wl = r2b_cv(bw, bh), S.wlx = S.wl.getContext("2d"));
  let k = bw / w, run = (cx, L, mode) => {
    if (cx.setTransform(1, 0, 0, 1, 0, 0), cx.globalCompositeOperation = "source-over", cx.globalAlpha = 1, cx.clearRect(0, 0, bw, bh), !L) return !1;
    cx.globalCompositeOperation = mode;
    let any = !1;
    for (let l of L) l && l.R && l.a > 0 && (any = !0, r6b_rows(cx, l.R, bw, bh, t, (l.amp || 2) * u * k, l.sp || 0.7, l.a, l.brk || 0, l.ph || 0, l.fl, l.fade));
    return cx.globalCompositeOperation = "source-over", any;
  }, hb = run(S.wqx, o.base, "source-over"), hl = run(S.wlx, o.light, "lighter");
  if (hl && o.mask) {
    let q = S.wlx;
    q.globalCompositeOperation = "destination-out", r2a_tile(q, o.mask, t * 7 * u * k * 2, 0, bw, bh, o.ma), r2a_tile(q, o.mask, -t * 5 * u * k * 2 + bw * 0.37, 0, bw * 1.13, bh, o.ma * 0.8), q.globalCompositeOperation = "source-over";
  }
  x.save(), x.imageSmoothingEnabled = !0, hb && x.drawImage(S.wq, 0, hy, w, D), hl && (x.globalCompositeOperation = "lighter", r6b_add(x, S.wl, 0, hy, w, D, o.la || 1)), x.restore();
}
function r6b_tn(x, y, P) {
  let T = r2b_T, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), i0 = (i % P + P) % P, i1 = (i0 + 1) % P, j0 = j * 1031 & 65535, j1 = (j + 1) * 1031 & 65535, a = T[i0 * 911 + j0 & 65535], b = T[i1 * 911 + j0 & 65535], c = T[i0 * 911 + j1 & 65535], d = T[i1 * 911 + j1 & 65535];
  return a + (b - a) * ux + (c - a + (a - b + d - c) * ux) * uy;
}
function r6b_tfbm(x, y, P, o) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < o; i++)
    s += a * r6b_tn(x * f, y * f, P * f), f *= 2, a *= 0.5;
  return s;
}
function r6b_veils(x, S, w, hy, t, u, mx, my, L, cols, a) {
  let d = S.dd || 1, bw = Math.max(40, Math.ceil(w * d / 3)), bh = Math.max(16, Math.ceil(hy * d / 3));
  (!S.vb || S.vb.width !== bw || S.vb.height !== bh) && (S.vb = r2b_cv(bw, bh), S.vbx = S.vb.getContext("2d"));
  let q = S.vbx, k = bw / w;
  q.setTransform(1, 0, 0, 1, 0, 0), q.globalCompositeOperation = "source-over", q.globalAlpha = 1, q.clearRect(0, 0, bw, bh), q.setTransform(k, 0, 0, k, 0, 0);
  for (let v of L) r2a_tile(q, v.c, v.o * w + t * v.sp * u, v.y, v.W, v.h, v.a);
  q.globalCompositeOperation = "source-in";
  let rg = q.createRadialGradient(mx, my, 0, mx, my, w * 0.75);
  for (let [s, c] of cols) rg.addColorStop(s, c);
  q.fillStyle = rg, q.fillRect(0, 0, w, hy), q.setTransform(1, 0, 0, 1, 0, 0), q.globalCompositeOperation = "source-over", x.save(), x.globalAlpha = a, x.imageSmoothingEnabled = !0, x.drawImage(S.vb, 0, 0, w, hy), x.restore();
}
var r7a_PALC = ["#eafcff", "#cdf2ff", "#ade6ff", "#8fd2ff", "#f6fbff", "#dcf6ff", "#bff2f0", "#82c8ff"];
function r7a_merge(A, B, w) {
  let cv = A.cv, x = cv.getContext("2d");
  x.setTransform(1, 0, 0, 1, 0, 0), x.drawImage(B.cv, 0, 0);
  let H = A.bot - A.top, lc = r2a_cv(w / 2, H / 2), l = lc.getContext("2d"), tmp = r2a_cv(w / 2, H / 2), m = tmp.getContext("2d");
  l.drawImage(cv, 0, 0, lc.width, lc.height);
  for (let k = 0; k < 2; k++)
    m.clearRect(0, 0, tmp.width, tmp.height), m.drawImage(lc, 0, 0), l.globalCompositeOperation = "multiply", l.drawImage(tmp, 0, 0);
  l.globalCompositeOperation = "source-over";
  let o = { cv, top: A.top, bot: A.bot, d: A.d, lc, beacons: A.beacons.concat(B.beacons).sort((a, b) => a.y - b.y), crowns: A.crowns.concat(B.crowns), flick: A.flick.concat(B.flick) };
  return o.b1 = r2a_down(lc, 4), o.b2 = r2a_down(o.b1, 4), o;
}
function r7a_bay(S, w, h, cfg, t) {
  let u = w / 1280, hy = Math.round(h * cfg.hy), D = h - hy;
  if (S.k !== w + "x" + h) {
    S.k = w + "x" + h, S.st = 0, S.C = null, S.t1 = null, S.fw = null, S.hy = hy, S.D = D;
    let [sk, s] = r2b_layer(w, hy + 2, S.dd || 1);
    cfg.sky(s, w, hy, u, S), S.sky = sk, S.st = 1;
    return;
  }
  if (S.st >= 5) return;
  let d = S.dd || 1, top = Math.max(0, Math.floor(hy - cfg.city.top * u)), P = Object.assign({ d }, cfg.city.P);
  S.st === 1 ? (S.cA = r6b_city(w, top, hy + 1, u, Object.assign({}, P, { layers: cfg.city.far(hy, u, w) })), S.st = 2) : S.st === 2 ? (S.cB = r6b_city(w, top, hy + 1, u, Object.assign({}, P, { flickN: 0, layers: cfg.city.near(hy, u, w) })), S.st = 3) : S.st === 3 ? (S.C = r7a_merge(S.cA, S.cB, w), S.cA = S.cB = null, S.st = 4) : S.st === 4 && (Object.assign(S, cfg.refl(S.C, w, hy, D, u, S)), S.st = 5, S.t1 = t, S.n1 = 0);
}
function r7a_bayDraw(x, w, h, t, S, A, o) {
  let u = w / 1280, hy = S.hy, D = S.D, fd = r3b_fade(S, t);
  x.drawImage(S.sky, 0, 0, w, hy + 2), o.back && o.back(x, fd), x.save(), x.globalCompositeOperation = "lighter";
  for (let [cx, k] of o.glows)
    x.save(), x.translate(w * cx, hy), x.scale(3, 1), glow(x, 0, 0, h * 0.11 * k + h * 0.03, o.gc, o.ga * (0.4 + 0.6 * fd) * (0.95 + 0.1 * A.bass)), x.restore();
  x.restore();
  let hz = x.createLinearGradient(0, hy - h * 0.08, 0, hy + h * 0.02);
  hz.addColorStop(0, rgba(o.hzc, 0)), hz.addColorStop(0.75, rgba(o.hzc, o.hza)), hz.addColorStop(1, rgba(o.hzc, o.hza * 0.6)), x.fillStyle = hz, x.fillRect(0, hy - h * 0.08, w, h * 0.1);
  let wg = x.createLinearGradient(0, hy, 0, h);
  if (wg.addColorStop(0, o.w0), wg.addColorStop(0.35, o.w1), wg.addColorStop(1, o.w2), x.fillStyle = wg, x.fillRect(0, hy, w, D + 2), o.wsky && o.wsky(x, fd), S.C && (r5b_drawCity(x, S.C, w, fd, o.k0, o.k1, o.k2), x.globalAlpha = fd, r2a_flicker(x, S.C, t), x.globalAlpha = 1, r2a_beacons(x, S.C, t, u, fd * 0.7)), S.RB) {
    let L = o.lights ? o.lights(fd) : [];
    r6b_water(x, S, w, hy, D, t, u, { rx: o.rx || 0.5, ry: o.ry || 0.5, maxR: o.maxR || 170, base: [{ R: S.RB, a: o.rba * fd, amp: o.amp, sp: o.sp || 0.7 }], light: [{ R: S.RL, a: fd, amp: o.amp * 1.1, sp: o.sp || 0.7, brk: o.brk }].concat(L), mask: S.rm, ma: o.ma, la: o.la });
  }
  o.water && o.water(x, fd);
  let fz = x.createLinearGradient(0, hy - 1, 0, hy + D * 0.14);
  return fz.addColorStop(0, rgba(o.hzc, o.fza)), fz.addColorStop(1, rgba(o.hzc, 0)), x.fillStyle = fz, x.fillRect(0, hy - 1, w, D * 0.14), o.front && o.front(x, fd), fd;
}
var r7a_FWC = [["#bff8ff", "#5fd8ff"], ["#eefcff", "#7cc4ff"], ["#8ff0ff", "#e8fdff"], ["#5ab8ff", "#c8f4ff"], ["#9cffe8", "#e6fffa"], ["#d6f0ff", "#62a8ff"]];
function r7a_burst(S, R, t0, x, y, big, u, rocket) {
  let ty = R() < 0.22 ? "willow" : R() < 0.7 ? "chrys" : "peony", c = r7a_FWC[R() * r7a_FWC.length | 0], b = { t0, x, y, big, ty, c1: c[0], c2: R() < 0.6 ? c[1] : c[0], R: (big ? 170 + 60 * R() : 100 + 60 * R()) * u, n: big ? 130 : 60 + (R() * 30 | 0), seed: R() * 999, life: ty === "willow" ? 3.4 : big ? 2.6 : 2.1, cr: R() < 0.4, tilt: R() * TAU, sq: 0.35 + 0.25 * R() };
  return rocket && (b.tl = t0 - rocket, b.x0 = x + (R() - 0.5) * 40 * u), b;
}
function r7a_fwStep(S, t, A, w, h, u) {
  if (!S.fw || t < S.fwT - 0.25 || t - S.fwT > 1.5) {
    S.fw = [], S.fwR = r2a_rand(64 + (S.fwSeed = (S.fwSeed || 0) + 1)), S.nt = t + 0.6, S.lb = t - 1, S.lk = 1;
    let R2 = S.fwR;
    S.fw.push(r7a_burst(S, R2, t - 0.55, w * (0.68 + 0.12 * R2()), h * (0.2 + 0.08 * R2()), 0, u), r7a_burst(S, R2, t - 1.5, w * (0.18 + 0.12 * R2()), h * (0.17 + 0.08 * R2()), 0, u));
  }
  S.fwT = t;
  let R = S.fwR;
  S.fw = S.fw.filter((b) => t - b.t0 < b.life + 1.6);
  let alive = S.fw.filter((b) => t - b.t0 < b.life * 0.55).length, side = () => {
    let r = R();
    return w * (r < 0.45 ? 0.06 + 0.32 * R() : r < 0.9 ? 0.62 + 0.32 * R() : 0.38 + 0.24 * R());
  }, hi = (k) => h * (0.19 + 0.17 * R()) * k;
  if (A.kick > 0.5 && A.kick - S.lk > 0.2 && A.bar === 0 && t - S.lb > 2.2 && alive < 3 && R() < 0.85 && (S.lb = t, S.fw.push(r7a_burst(S, R, t, side(), hi(0.9), 1, u))), t >= S.nt && (S.nt = t + 0.7 + 1.2 * R(), alive < 3)) {
    let tr = 0.9 + 0.5 * R();
    S.fw.push(r7a_burst(S, R, t + tr, side(), hi(1), 0, u, tr));
  }
  S.lk = A.kick;
}
function r7a_fwDraw(q, S, t, u, hy) {
  let { exp, sin, cos, sqrt, min, max } = Math;
  q.save(), q.globalCompositeOperation = "lighter", q.lineCap = "round";
  let spr = r2a_sprite("#ffffff", "soft");
  for (let b of S.fw) {
    if (b.tl != null && t >= b.tl && t < b.t0) {
      let s = (t - b.tl) / (b.t0 - b.tl), e = 1 - (1 - s) * (1 - s), xh = lerp(b.x0, b.x, e), yh = lerp(hy, b.y, e), s0 = Math.max(0, s - 0.22), e0 = 1 - (1 - s0) * (1 - s0), xt = lerp(b.x0, b.x, e0), yt = lerp(hy, b.y, e0), gr = q.createLinearGradient(xt, yt, xh, yh);
      gr.addColorStop(0, "rgba(255,240,220,0)"), gr.addColorStop(1, "rgba(255,244,230,.55)"), q.strokeStyle = gr, q.lineWidth = 1.1 * u + 0.4, q.globalAlpha = 1, q.beginPath(), q.moveTo(xt, yt), q.lineTo(xh, yh), q.stroke(), r2a_dot(q, spr, xh + sin(t * 40) * 0.6 * u, yh, 3.2 * u + 1, 0.7);
      continue;
    }
    let a = t - b.t0;
    if (a < 0) continue;
    let L = b.life;
    if (glow(q, b.x, b.y, b.R * (b.big ? 2.2 : 1.8), b.c2, (b.big ? 0.12 : 0.08) * exp(-a * 5)), glow(q, b.x, b.y + a * 6 * u, b.R * 1.5, b.c2, 0.045 * exp(-a * 0.9) * min(1, a * 3)), a > L) continue;
    let env = (a < 0.05 ? a / 0.05 : 1) * Math.pow(max(0, 1 - a / L), b.ty === "willow" ? 1.1 : 1.6) * min(1, 0.3 + a * 2.2), k = b.ty === "willow" ? 1.6 : b.ty === "chrys" ? 2.6 : 3.4, G = b.R * (b.ty === "willow" ? 0.28 : 0.15), tl = b.ty === "willow" ? 0.55 : b.ty === "chrys" ? 0.42 : 0.22, ca = cos(b.tilt), sa = sin(b.tilt), P = (i, tt, o) => {
      let r = b.R * (1 - exp(-k * tt)) / (1 - exp(-k * 1.1));
      o[0] = b.x + r * b.px[i], o[1] = b.y + r * b.py[i] + G * (tt - (1 - exp(-2 * tt)) / 2);
    };
    if (!b.px) {
      b.px = new Float32Array(b.n), b.py = new Float32Array(b.n), b.fl = new Float32Array(b.n);
      for (let i = 0; i < b.n; i++) {
        let h1 = hash(b.seed + i * 1.37), h2 = hash(b.seed + i * 2.91), sp = 0.86 + 0.18 * hash(b.seed + i * 4.7), X, Y;
        if (b.ty === "ring") {
          let an = i / b.n * TAU;
          X = cos(an), Y = sin(an) * b.sq;
          let xr = X * ca - Y * sa, yr = X * sa + Y * ca;
          X = xr, Y = yr;
        } else {
          let z = 2 * h1 - 1, ph = h2 * TAU, rr = sqrt(1 - z * z);
          X = rr * cos(ph), Y = rr * sin(ph);
        }
        b.px[i] = X * sp, b.py[i] = Y * sp, b.fl[i] = hash(b.seed + i * 6.1);
      }
    }
    let p0 = [0, 0], p1 = [0, 0], p2 = [0, 0], ta = max(0, a - tl), tm = (ta + a) / 2;
    for (let pass = 0; pass < 2; pass++)
      for (let half = 0; half < 2; half++) {
        q.strokeStyle = half ? b.c2 : b.c1;
        for (let seg = 0; seg < 2; seg++) {
          q.beginPath();
          for (let i = half; i < b.n; i += 2)
            a > L * 0.55 && b.fl[i] < (a - L * 0.55) / (L * 0.45) * 1.1 || (P(i, seg ? tm : ta, p0), P(i, seg ? a : tm, p1), q.moveTo(p0[0], p0[1]), q.lineTo(p1[0], p1[1]));
          q.globalAlpha = min(1, env * (pass ? seg ? 0.8 : 0.3 : seg ? 0.12 : 0.05)), q.lineWidth = (pass ? b.big ? 1.3 : 1.05 : b.big ? 4.2 : 3.4) * u + 0.35, q.stroke();
        }
      }
    q.fillStyle = "#f4feff", q.globalAlpha = min(1, env * 0.9 * min(1, a * 2.5)), q.beginPath();
    let hs = (b.big ? 1.9 : 1.5) * u + 0.5;
    for (let i = 0; i < b.n; i += 1)
      a > L * 0.55 && b.fl[i] < (a - L * 0.55) / (L * 0.45) * 1.1 || a > L * 0.4 && hash(i + Math.floor(t * 18) * 0.37 + b.seed) < 0.35 || (P(i, a, p2), q.rect(p2[0] - hs / 2, p2[1] - hs / 2, hs, hs));
    if (q.fill(), b.cr && a > L * 0.45) {
      q.globalAlpha = min(1, (1 - a / L) * 1.6), q.beginPath();
      let cs = 1.1 * u + 0.4;
      for (let i = 0; i < b.n; i += 2) {
        let f = Math.floor(t * 22 + i * 0.7);
        if (hash(f * 1.3 + i + b.seed) < 0.6) continue;
        P(i, a, p2);
        let ox = (hash(f + i * 3.1) - 0.5) * 14 * u, oy = (hash(f + i * 5.7) - 0.5) * 14 * u;
        q.rect(p2[0] + ox, p2[1] + oy, cs, cs);
      }
      q.fill();
    }
  }
  q.restore(), q.globalAlpha = 1;
}
var r7a_city64 = {
  top: 330,
  P: {
    pal: r7a_PALC,
    lfMax: 0.72,
    noBand: 1,
    mergePx: 0,
    minPx: 1.4,
    flickN: 20,
    vp: 0.5,
    body: "#070c12",
    body2: "#0e141c",
    glass: "#06101a",
    rim: "#8ad4e8",
    tex: "#2c4a5c",
    texA: 0.5,
    bh: 120,
    soft: 0.3,
    styles: [0, 1.3, 1, 0.7, 0.2],
    prof: (xn) => 0.12 + 0.88 * Math.max(Math.exp(-Math.pow((xn - 0.2) / 0.11, 2)), 0.9 * Math.exp(-Math.pow((xn - 0.8) / 0.1, 2)), 0.42 * Math.exp(-Math.pow((xn - 0.5) / 0.07, 2)))
  },
  far: (hy, u, w) => [
    { seed: 641, base: hy, hmin: 3, hmax: 34, wmin: 5, wmax: 14, fog: "#3e6a80", fogA: 0.7, cell: 0.9, lit: 0.72, bright: 0.8, cluster: 0.5, st0: 0.35, x0: -0.02, x1: 1.02, haze: { col: "#4e8aa0", a: 0.6, h: 10, all: 0.12 } },
    { seed: 643, base: hy, hmin: 7, hmax: 150, pow: 1.7, wmin: 6, wmax: 18, fog: "#2a4a62", fogA: 0.48, cell: 1, lit: 0.74, bright: 0.92, cluster: 0.85, st0: 0.4, haze: { col: "#3a6a86", a: 0.5, h: 24, all: 0.05 } }
  ],
  near: (hy, u, w) => [
    { seed: 645, base: hy, hmin: 9, hmax: 250, pow: 2, wmin: 8, wmax: 25, fog: "#162a3c", fogA: 0.26, cell: 1.2, lit: 0.78, bright: 1.02, side: 0.15, cluster: 1, st0: 0.5, st1: 0.8, flick: 1, haze: { col: "#24485e", a: 0.5, h: 30 } },
    {
      seed: 647,
      base: hy,
      hmin: 3,
      hmax: 22,
      wmin: 10,
      wmax: 30,
      fog: "#0a1218",
      fogA: 0.1,
      cell: 1.4,
      lit: 0.62,
      bright: 0.95,
      up: 0.2,
      st0: 0.6,
      styles: [0, 1, 1.4, 0.2, 0.1],
      after: (c, lit) => {
        let R = r2a_rand(64.7), u2 = w / 1280;
        for (let X = 0; X < w; X += (3 + 8 * R()) * u2) lit(R() < 0.6 ? "#bfefff" : "#f2fbff", 0.85, X, hy - 1.4 * u2, 1.1 * u2, 1.1 * u2);
      }
    }
  ]
}, r7a_C64 = {
  hy: 0.62,
  city: r7a_city64,
  sky(s, w, hy, u) {
    vgrad(s, w, hy + 2, [[0, "#010307"], [0.45, "#03091a"], [0.8, "#08182c"], [1, "#123048"]]), s.save(), s.translate(w * 0.5, hy), s.scale(3.4, 1), glow(s, 0, 0, hy * 0.42, "#2a5a78", 0.3), s.restore(), r2b_stars(s, w, 0, hy * 0.7, Math.round(60 + 180 * u), 64, u, { mp: 8, fadeY: (y) => 1 - y / (hy * 0.7), a: 0.5 });
  },
  refl(C, w, hy, D) {
    return { RB: r6b_reflB(C, w, hy, D, 0.5, 0.25, 0.8, [1.3, 1.7]), RL: r6b_reflL(C, w, hy, D, 0.55, 0.25, 0.9, { len: 0.95, col: 3 }), rm: r5b_ripMask(256, Math.max(32, Math.ceil(D * 0.5)), 900, 64) };
  }
};
function r7a_rainTile(T, n, len, wd, a, slant, seed) {
  let c = r2a_cv(T, T), x = c.getContext("2d"), R = r2a_rand(seed);
  x.lineCap = "round";
  for (let i = 0; i < n; i++) {
    let X = R() * T, Y = R() * T, L = len * (0.6 + 0.8 * R()), dx = slant * L, al = a * (0.35 + 0.65 * R()), gr = x.createLinearGradient(0, 0, dx, L);
    gr.addColorStop(0, "rgba(220,245,255,0)"), gr.addColorStop(0.6, `rgba(220,245,255,${al})`), gr.addColorStop(1, "rgba(220,245,255,0)"), x.strokeStyle = gr, x.lineWidth = wd * (0.7 + 0.6 * R());
    for (let ox of [-T, 0, T]) for (let oy of [-T, 0, T])
      x.save(), x.translate(X + ox, Y + oy), x.beginPath(), x.moveTo(0, 0), x.lineTo(dx, L), x.stroke(), x.restore();
  }
  return c;
}
function r7a_rain(x, S, w, h, t, u, a) {
  if (!S.rp) {
    let T = Math.max(96, Math.round(300 * u));
    S.rp = [[r7a_rainTile(T, Math.round(90), 26 * u + 3, 0.7 * u + 0.35, 0.5, 0.16, 6.5), T, 1.15, 0.55], [r7a_rainTile(T, Math.round(34), 46 * u + 5, 1.1 * u + 0.45, 0.45, 0.16, 6.6), T * 1.6, 1.7, 0.5], [r7a_rainTile(T, 12, 80 * u + 8, 1.8 * u + 0.6, 0.3, 0.16, 6.7), T * 2.6, 2.6, 0.45]].map(([c, s, v, al]) => ({ p: x.createPattern(c, "repeat"), s: s / c.width, T: s, v, al }));
  }
  x.save(), x.globalCompositeOperation = "lighter";
  for (let L of S.rp) {
    let sp = L.v * h, oy = t * sp % L.T, ox = t * sp * 0.16 % L.T;
    x.save(), x.globalAlpha = a * L.al, x.translate(ox - L.T, oy - L.T), x.scale(L.s, L.s), x.fillStyle = L.p, x.fillRect(0, 0, (w + 2 * L.T) / L.s, (h + 2 * L.T) / L.s), x.restore();
  }
  x.restore(), x.globalAlpha = 1;
}
function r7a_rings(x, w, hy, D, t, u, n, a, lv) {
  x.save(), x.globalCompositeOperation = "lighter", x.strokeStyle = "#d8f6ff";
  let B = [[], [], [], []];
  for (let j = 0; j < n; j++) {
    let T = 0.75 + 0.55 * hash(j * 1.91), ph = hash(j * 3.7), c = Math.floor(t / T + ph), f = t / T + ph - c;
    if (f > 0.85) continue;
    let k = f / 0.85, h1 = hash(j * 7.3 + c * 1.13), h2 = hash(j * 5.1 + c * 2.39), dk = 0.08 + 0.92 * Math.pow(h2, 0.75), y = hy + D * dk, X = h1 * w, rx = (3 + 30 * dk * dk + 6 * dk) * u * (0.3 + 0.7 * Math.sqrt(k)), ry = rx * (0.16 + 0.2 * dk), al = a * (1 - k) * (1 - k) * (0.4 + 0.6 * dk) * (0.8 + 0.4 * lv);
    al < 0.02 || B[Math.min(3, al * 6 | 0)].push(X, y, rx, ry, dk);
  }
  for (let b = 0; b < 4; b++) {
    let L = B[b];
    if (L.length) {
      x.globalAlpha = (b + 0.6) / 6, x.beginPath();
      for (let i = 0; i < L.length; i += 5) {
        let X = L[i], y = L[i + 1], rx = L[i + 2], ry = L[i + 3];
        x.moveTo(X + rx, y), x.ellipse(X, y, rx, ry, 0, 0, TAU), rx > 6 * u && (x.moveTo(X + rx * 0.55, y), x.ellipse(X, y, rx * 0.55, ry * 0.55, 0, 0, TAU));
      }
      x.lineWidth = 0.8 * u + 0.3, x.stroke();
    }
  }
  x.restore(), x.globalAlpha = 1;
}
var r7a_city65 = {
  top: 300,
  P: {
    pal: r7a_PALC,
    lfMax: 0.7,
    noBand: 1,
    mergePx: 0,
    minPx: 1.4,
    flickN: 16,
    vp: 0.5,
    body: "#080d12",
    body2: "#0e1418",
    glass: "#08121a",
    rim: "#7ac0d0",
    tex: "#2c4654",
    texA: 0.45,
    bh: 120,
    soft: 0.42,
    styles: [0, 1.3, 1, 0.7, 0.2],
    prof: (xn) => 0.14 + 0.86 * Math.max(Math.exp(-Math.pow((xn - 0.24) / 0.12, 2)), 0.85 * Math.exp(-Math.pow((xn - 0.77) / 0.11, 2)), 0.35 * Math.exp(-Math.pow((xn - 0.52) / 0.07, 2)))
  },
  far: (hy, u, w) => [
    { seed: 651, base: hy, hmin: 3, hmax: 30, wmin: 5, wmax: 14, fog: "#4a7484", fogA: 0.78, cell: 0.9, lit: 0.7, bright: 0.75, cluster: 0.5, st0: 0.35, x0: -0.02, x1: 1.02, haze: { col: "#5a8a98", a: 0.7, h: 12, all: 0.16 } },
    { seed: 653, base: hy, hmin: 7, hmax: 140, pow: 1.7, wmin: 6, wmax: 18, fog: "#34586a", fogA: 0.6, cell: 1, lit: 0.72, bright: 0.9, cluster: 0.85, st0: 0.4, haze: { col: "#467080", a: 0.6, h: 30, all: 0.08 } }
  ],
  near: (hy, u, w) => [
    { seed: 655, base: hy, hmin: 9, hmax: 235, pow: 2, wmin: 8, wmax: 25, fog: "#1c3442", fogA: 0.4, cell: 1.2, lit: 0.76, bright: 1, side: 0.15, cluster: 1, st0: 0.5, st1: 0.8, flick: 1, haze: { col: "#2e5868", a: 0.6, h: 40, all: 0.04 } },
    {
      seed: 657,
      base: hy,
      hmin: 3,
      hmax: 20,
      wmin: 10,
      wmax: 30,
      fog: "#0c161c",
      fogA: 0.16,
      cell: 1.4,
      lit: 0.6,
      bright: 0.9,
      up: 0.25,
      st0: 0.6,
      styles: [0, 1, 1.4, 0.2, 0.1],
      after: (c, lit) => {
        let R = r2a_rand(65.7), u2 = w / 1280;
        for (let X = 0; X < w; X += (3 + 8 * R()) * u2) lit(R() < 0.6 ? "#bfefff" : "#f2fbff", 0.8, X, hy - 1.4 * u2, 1.1 * u2, 1.1 * u2);
      }
    }
  ]
}, r7a_C65 = {
  hy: 0.6,
  city: r7a_city65,
  sky(s, w, hy, u, S) {
    vgrad(s, w, hy + 2, [[0, "#020406"], [0.4, "#060c10"], [0.75, "#0e1c22"], [1, "#22383e"]]), s.save(), s.translate(w * 0.5, hy), s.scale(3.6, 1), glow(s, 0, 0, hy * 0.6, "#3a6670", 0.32), s.restore(), S.cl = [r2a_clouds(256, 40, 6.1, { sc: 5, sy: 1.2, cover: 0.75, soft: 1.3, top: "#0a1216", bot: "#3c5a62", a: 0.85, env: 0.6, lp: 1.4 }), r2a_clouds(256, 30, 9.3, { sc: 7, sy: 1, cover: 0.6, soft: 1.1, top: "#16262c", bot: "#5a7c84", a: 0.6, env: 0.8, lp: 1 })], S.mi = r2a_clouds(256, 24, 5.7, { sc: 6, sy: 1.2, cover: 0.6, soft: 1.2, top: "#8ab4bc", bot: "#a4c8ce", a: 0.55, env: 1 });
  },
  refl(C, w, hy, D) {
    return { RB: r6b_reflB(C, w, hy, D, 0.5, 0.25, 0.82, [1.4, 2, 2.8]), RL: r6b_reflL(C, w, hy, D, 0.5, 0.25, 1, { len: 1.25, col: 3.6, sm: 1.1 }), rm: r5b_ripMask(256, Math.max(32, Math.ceil(D * 0.5)), 1400, 65) };
  }
};
function r7a_init5(S, w, h, P, t) {
  let fresh = !1;
  if (S.k !== w + "x" + h) {
    S.k = w + "x" + h;
    let cw = Math.min(w, P.maxW || 1120);
    S.sc = w / cw, S.G = r5a_cityG(cw, h / S.sc, P), S.C = null, S.part = null, S.pend = null, S.n0 = 0, S.bf = 0, S.t1 = null, S.car = null, S.fc = 0, fresh = !0;
  }
  if (S.G || S.pend) {
    let t0 = performance.now(), B = w > 640 ? 75 : P.budget || 90;
    if (S.G) {
      let r;
      do
        r = S.G.next();
      while (!r.done && performance.now() - t0 < B);
      r.done ? (S.G = null, S.pend = r.value, S.part || (S.part = r.value)) : (S.part = r.value, S.n0 = S.part.L.length - 1);
    } else S.pend && (S.C = S.pend, S.pend = null, r5a_post(S.C, P), S.t1 = t, S.fc = 0);
  }
  return fresh;
}
function r7a_init(S, w, h, P, t) {
  let f = r7a_init5(S, w, h, P, t), C = S.C;
  return !C || f || (C._r6s ? C._r7 || (C._r7 = 1, P.fix && P.fix(C, S)) : S.t1 !== t && (C._r6s = 1, r6a_tame(C, P), r6a_hzDim(C, P))), f;
}
function r7a_rfSmear(C, n, step, a, y0) {
  let R = C.Rf;
  if (!R) return;
  let W = R.width, H = R.height, T = r3a_cv(W / 2, H / 2), tx = T.getContext("2d");
  tx.globalCompositeOperation = "lighter";
  for (let k = 0; k < n; k++)
    tx.globalAlpha = a * Math.pow(1 - k / n, 1.3), tx.drawImage(R, 0, H * step * k * (1 + k * 0.08) / 2, W / 2, H / 2);
  tx.globalAlpha = 1, tx.globalCompositeOperation = "destination-in";
  let gr = tx.createLinearGradient(0, y0 / 2, 0, H / 2);
  gr.addColorStop(0, "rgba(0,0,0,0)"), gr.addColorStop(0.25, "rgba(0,0,0,.6)"), gr.addColorStop(1, "rgba(0,0,0,1)"), tx.fillStyle = gr, tx.fillRect(0, 0, W / 2, H / 2);
  let B = r2a_down(T, 2), x = R.getContext("2d");
  x.save(), x.globalCompositeOperation = "destination-out";
  let g2 = x.createLinearGradient(0, y0, 0, H);
  g2.addColorStop(0, "rgba(0,0,0,0)"), g2.addColorStop(0.3, "rgba(0,0,0,.35)"), g2.addColorStop(1, "rgba(0,0,0,.6)"), x.fillStyle = g2, x.fillRect(0, y0, W, H - y0), x.globalCompositeOperation = "lighter", x.drawImage(B, 0, 0, W, H), x.globalAlpha = 0.6, x.drawImage(T, 0, 0, W, H), x.restore();
}
function r7a_wcBuild(C, o) {
  let w2 = Math.ceil(C.W / 2), h2 = Math.ceil(C.H / 2), c = r3a_cv(w2, h2), x = c.getContext("2d");
  if (x.scale(0.5, 0.5), x.save(), r4a_wpath(x, C), x.clip(), x.globalCompositeOperation = "lighter", o.sheen) {
    let gr = x.createLinearGradient(0, C.hy, 0, C.H);
    gr.addColorStop(0, rgba(o.sc || "#8090a0", o.sheen)), gr.addColorStop(0.35, rgba(o.sc || "#8090a0", o.sheen * 0.25)), gr.addColorStop(1, rgba(o.sc || "#8090a0", 0)), x.fillStyle = gr, x.fillRect(0, C.hy, C.W, C.H - C.hy);
  }
  if (o.smear) for (let k = 1; k <= 6; k++)
    x.globalAlpha = o.smear * Math.pow(1 - k / 7, 1.2), x.drawImage(C.b1, 0, C.H * 0.01 * k * k, C.W, C.H * (1 + 0.05 * k));
  if (o.ga) {
    let k = o.k || 1.6;
    x.translate(0, o.y0 * (1 + k)), x.scale(1, -k), x.globalAlpha = o.ga, x.drawImage(C.b1, 0, 0, C.W, C.H), x.globalAlpha = Math.min(1, o.ga * 1.3), x.drawImage(C.b2, 0, 0, C.W, C.H);
  }
  x.restore(), C.wc = c;
}
function r7a_ripple(g, R, y0, W, H, t, u, amp, a, N) {
  if (!R || !(a > 0)) return;
  let s = R.width / W;
  g.globalAlpha = a;
  let y0i = Math.max(0, Math.floor(y0)), y = y0i;
  for (let j = 0; j < N; j++) {
    let y1 = Math.min(H, y0i + (H - y0i) * Math.pow((j + 1) / N, 1.4)), sh = y1 - y;
    if (sh <= 0) continue;
    let dk = (y - y0i) / (H - y0i), dx = (Math.sin(t * 1.1 + j * 0.37) * 0.5 + Math.sin(t * 0.63 - j * 0.21) * 0.3 + Math.sin(t * 2.3 + j * 2.9) * 0.2) * amp * u * (0.3 + 1.4 * dk);
    g.drawImage(R, 0, y * s, R.width, sh * s, dx, y, W, sh + 0.5), y = y1;
  }
  g.globalAlpha = 1;
}
function r7a_water(g, C, t, cu, o) {
  C.wc && (g.save(), g.globalCompositeOperation = "lighter", g.drawImage(C.wc, 0, 0, C.W, C.H), g.restore()), !C.Rf2 && C.Rf && (C.Rf2 = r2a_down(C.Rf, 2)), r7a_ripple(g, C.Rf2, C.hy, C.W, C.H, t, cu, o.amp || 1.8, o.ra || 0.85, o.N || 30);
}
function r7a_mist(g, S, C, t, y0, y1, a, col, v) {
  if (!S.mistT) return;
  r5a_mist(g, S, C, t, y0, y1, 0, col, v);
  let m = S.mc;
  m && (g.save(), g.globalCompositeOperation = "screen", g.globalAlpha = a, g.drawImage(m, 0, 0, C.W, C.H), g.restore(), g.globalAlpha = 1);
}
var r7a_P61 = Object.assign({}, r6a_P52, {
  seed: 52,
  hzDim: null,
  tower: 520,
  clusters: [{ x: 1150, z: 2500, r: 480, h: 1.05 }, { x: 1e3, z: 1200, r: 300, h: 0.75 }, { x: 700, z: 3800, r: 520, h: 0.8 }, { x: 1500, z: 5200, r: 700, h: 0.75 }, { x: -900, z: 1150, r: 300, h: 0.7 }, { x: -1150, z: 2500, r: 440, h: 0.8 }, { x: -2300, z: 3500, r: 560, h: 0.65 }, { x: -1600, z: 5400, r: 700, h: 0.6 }],
  rblur: [6, 6],
  refl: { st: 2.2, n: 0.13, a: 0.26 },
  fix(C, S) {
    C.pr(0, 0, 1500, 44);
    let y0 = C.Q[45];
    r7a_rfSmear(C, 9, 0.022, 0.42, C.hy), r7a_wcBuild(C, { y0, k: 1.4, ga: 0.38, smear: 0.5, sheen: 0.07, sc: "#7088a8" });
  }
});
function r7a_draw61(g, w, h, t, S, A) {
  let P = r7a_P61;
  r7a_init(S, w, h, P, t) ? (S.moon = null, S.mistT = null) : S.C && !S.moon && (S.moon = r2a_moon(40, 4.1), S.mistT = r4a_fogTile(96, 3, 7.7, 0.55, 1.4, "#ffffff"), S.t2 = t);
  let fd = S.t2 != null ? clamp((t - S.t2) / 0.6, 0, 1) : 0, cu = (S.C || S.part).W / 1380, MX = 0.18;
  r5a_show(g, w, h, t, S, A, P, {
    under: (g2, C) => {
      r3a_sky(g2, C, S, t, [[0, "#010205"], [0.6, "#04070c"], [0.9, "#0b1018"], [1, "#121a24"]], 0.45 * fd);
      let mx = C.X0 + C.W * MX, mr = 19 * cu, my = C.hy - C.H * 0.17;
      g2.save(), g2.globalCompositeOperation = "lighter", glow(g2, mx, my, mr * 8, "#fff0d8", 0.09 + 0.02 * A.kick), glow(g2, mx, my, mr * 2.4, "#fff4e4", 0.16), g2.restore(), S.moon && (g2.globalAlpha = fd, g2.drawImage(S.moon, mx - mr, my - mr, mr * 2, mr * 2), g2.globalAlpha = 1);
    },
    water: (g2, C) => {
      let mx = C.X0 + C.W * MX;
      C.wc ? r7a_water(g2, C, t, cu, { amp: 0.8, ra: 0.5 }) : (C.pr(0, 0, 1500, 44), r4a_water(g2, C, t, cu, { y0: C.Q[45], k: 1.4, ga: 0.42, smear: 0.5, sheen: 0.08, sc: "#7088a8", amp: 0.9, ra: 0.42 })), g2.save(), r4a_wpath(g2, C), g2.clip(), r4a_moonPath(g2, C, mx, C.hy, t, cu, 1.05 * fd), g2.restore();
    },
    mid: (g2, C) => {
      r4a_brCars(g2, C, r6a_BR52, t, cu), r6a_horizon(g2, C, "#34445a", 0.22, 0.1, 0.15), C.pr(0, 0, 1500, 44);
      let ys = C.Q[45];
      r7a_mist(g2, S, C, t, ys - C.H * 0.1, ys + C.H * 0.14, 0.15 * fd, "#a8bcd4", 6 * cu);
    }
  });
}
var r7a_P62 = Object.assign({}, r6a_P53, {
  seed: 44,
  wat0: "#34404a",
  wat1: "#1e262e",
  wat2: "#10161a",
  ldark: 0.16,
  cdark: 0.38,
  fix(C, S) {
    r6a_wglBuild(C, 14, 0.045, 0.06), r6a_glintBuild(C, 170, 53.1), r7a_wcBuild(C, { y0: C.cy - C.H * 0.06, k: 1.25, ga: 0.8, smear: 0.65, sheen: 0.22, sc: "#6a7c86" });
  }
});
var r7a_E63 = r6a_E55, r7a_c63 = r7a_E63.c(1050), r7a_BR63 = { ax: r7a_c63 - 275, az: 1040, bx: r7a_c63 + 275, bz: 1066, dy: 30, ty: 160, t0: 0.21, t1: 0.79 };
var r7a_P63 = Object.assign({}, r6a_P55, {
  seed: 55,
  extra(E) {
    r4a_piers(E, r7a_E63.poly, r7a_E63.in, 55.4, 220, 4e3), r4a_suspBridge(E, r7a_BR63);
  },
  fix(C, S) {
    r6a_wglBuild(C, 10, 0.04, 0.05), r6a_glintBuild(C, 120, 55.1), r7a_wcBuild(C, { y0: C.cy - C.H * 0.05, k: 1.25, ga: 0.7, smear: 0.55, sheen: 0.14, sc: "#5a6a74" });
  }
});
function r7a_fwLayer(S, w, t, u) {
  let d = (S.dd || 1) * 0.5, bw = Math.ceil(w * d), bh = Math.ceil((S.hy + 2) * d);
  (!S.fwc || S.fwc.width !== bw || S.fwc.height !== bh) && (S.fwc = r2b_cv(bw, bh), S.fwx = S.fwc.getContext("2d"));
  let q = S.fwx;
  return q.setTransform(1, 0, 0, 1, 0, 0), q.globalCompositeOperation = "source-over", q.globalAlpha = 1, q.clearRect(0, 0, bw, bh), q.setTransform(d, 0, 0, d, 0, 0), r7a_fwDraw(q, S, t, u, S.hy), S.fwc;
}
function r7a_draw64(g, w, h, t, S, A) {
  let u = w / 1280, x = r3b_begin(g, w, h, S);
  if (r7a_bay(S, w, h, r7a_C64, t), !S.sky) {
    g.fillStyle = "#000", g.fillRect(0, 0, w, h);
    return;
  }
  let hy = S.hy, D = S.D, ready = S.st >= 5;
  ready && r7a_fwStep(S, t, A, w, h, u);
  let FW = ready ? r7a_fwLayer(S, w, t, u) : null;
  r3b_cam(x, w, h, t, 0.04, 0.025);
  let fd = r7a_bayDraw(x, w, h, t, S, A, {
    glows: [[0.2, 1], [0.8, 0.9]],
    gc: "#5ab0d0",
    ga: 0.2,
    hzc: "#2c5a70",
    hza: 0.3,
    w0: "#0a1a26",
    w1: "#06101a",
    w2: "#010306",
    k0: 0.3,
    k1: 0.6,
    k2: 0.4,
    rba: 0.6,
    amp: 2,
    brk: 0.2,
    ma: 0.7,
    la: 1.05,
    fza: 0.22,
    back: (x2, fd2) => {
      FW && (x2.save(), x2.globalCompositeOperation = "lighter", x2.globalAlpha = fd2, x2.drawImage(FW, 0, 0, w, hy + 2), x2.restore());
    },
    lights: (fd2) => FW ? [{ R: FW, a: 0.6 * fd2, amp: 2.6, sp: 0.8, brk: 0.35, fl: 1, fade: 0.3 }] : []
  });
  x.restore(), r5b_post(g, w, h, t, S, A, { col: r4b_vg([[0, "#2a6cff"], [0.45, "#22b4f0"], [0.62, "#1cc6e0"], [1, "#2a7cf0"]]), ga: 0.5, bga: 0.42, con: 0.22, cd: 0.3, bd: 0.26, bl: 0.55, bl2: 0.5, vig: 0.72, gr: 0.045 });
}
function r7a_draw65(g, w, h, t, S, A) {
  let u = w / 1280, x = r3b_begin(g, w, h, S);
  if (r7a_bay(S, w, h, r7a_C65, t), !S.sky) {
    g.fillStyle = "#000", g.fillRect(0, 0, w, h);
    return;
  }
  let hy = S.hy, D = S.D;
  r3b_cam(x, w, h, t, 0.035, 0.018), r7a_bayDraw(x, w, h, t, S, A, {
    glows: [[0.24, 1], [0.77, 0.9], [0.52, 0.5]],
    gc: "#6ab0c0",
    ga: 0.24,
    hzc: "#3a6670",
    hza: 0.42,
    w0: "#122228",
    w1: "#0a161c",
    w2: "#020507",
    k0: 0.3,
    k1: 0.62,
    k2: 0.45,
    rba: 0.65,
    amp: 3.4,
    sp: 0.55,
    brk: 0.32,
    ma: 0.8,
    la: 1.2,
    fza: 0.34,
    back: (x2, fd) => {
      r2a_tile(x2, S.cl[0], t * 2.5 * u, hy - h * 0.62, w * 1.5, h * 0.34, 0.8), r2a_tile(x2, S.cl[1], -t * 1.6 * u + w * 0.4, hy - h * 0.36, w * 1.3, h * 0.2, 0.7);
    },
    water: (x2, fd) => {
      fd > 0 && r7a_rings(x2, w, hy, D, t, u, 150, 0.4 * fd, A.level);
    },
    front: (x2, fd) => {
      x2.save(), x2.globalCompositeOperation = "screen", r2a_tile(x2, S.mi, t * 6 * u, hy - h * 0.075, w * 1.4, h * 0.1, 0.42), r2a_tile(x2, S.mi, -t * 4 * u + w * 0.5, hy - h * 0.04, w * 1.2, h * 0.08, 0.34), r2a_tile(x2, S.mi, t * 9 * u + w * 0.2, hy + D * 0.1, w * 1.6, h * 0.12, 0.16), x2.restore();
    }
  }), x.restore(), r7a_rain(x, S, w, h, t, u, 0.75), r5b_post(g, w, h, t, S, A, { col: r4b_vg([[0, "#2a8ad8"], [0.5, "#1cbcd0"], [0.62, "#1ac8d4"], [1, "#2a90d8"]]), ga: 0.55, bga: 0.45, con: 0.24, cd: 0.28, bd: 0.24, bl: 0.5, bl2: 0.48, vig: 0.74, gr: 0.05 });
}
function r7b_aurora(st, bw, bh, t, CU, o) {
  let { sin, pow, floor, min, max, round, exp } = Math, N1 = r2b_n1;
  if (!st.au || st.au.width !== bw || st.au.height !== bh) {
    st.au = r2b_cv(bw, bh), st.ax = st.au.getContext("2d"), st.aid = st.ax.createImageData(bw, bh);
    let n = bw * bh;
    st.R = new Float32Array(n), st.G = new Float32Array(n), st.B = new Float32Array(n);
    let LN2 = 128, vk = o.vi == null ? 0.3 : o.vi, eb = o.eb == null ? 0.22 : o.eb, s0 = (o.ga == null ? 0.2 : o.ga) / 1.3;
    st.L = new Float32Array(LN2 * 3);
    for (let i = 0; i < LN2; i++) {
      let dd = i / LN2 * 1.4, top = smooth(1.4, 0.85, dd), soft = s0 + (1 - s0) * pow(smooth(-0.03, eb, dd), 1.3), gr = (0.8 * exp(-dd * 2.6) + 0.5 * exp(-dd * 8)) * top * soft, mg = (o.mg == null ? 0.4 : o.mg) * exp(-pow((dd - 0.7) / 0.32, 2)) * top, vi = vk * exp(-pow((dd - 1.02) / 0.3, 2)) * top;
      st.L[i * 3] = 0.12 * gr + 0.85 * mg + 0.42 * vi, st.L[i * 3 + 1] = 1 * gr + 0.1 * mg + 0.04 * vi, st.L[i * 3 + 2] = 0.4 * gr + 0.68 * mg + 0.95 * vi;
    }
  }
  let R = st.R, G = st.G, B = st.B, L = st.L, LN = 128, gl = max(3, round(bh * (o.gl || 0.3))), gk = 1 / max(1, bh * (o.gk || 0.08)), ga = o.ga == null ? 0.2 : o.ga, gb = o.gb == null ? 0.5 : o.gb, fw = o.fw == null ? 0.3 : o.fw, hf = o.hf == null ? 0.6 : o.hf, ej2 = o.ej2 || 0, ej3 = o.ej3 || 0, sm = o.smax || 3;
  R.fill(0), G.fill(0), B.fill(0);
  for (let c of CU) {
    let Ns = max(round(bw * c.ns), min(round(c.rk * 5 * c.span), round(bw * sm * c.span))), dens = bw * c.span / Ns, sd = c.seed, cm = c.cm == null ? 0.5 : c.cm;
    for (let j = 0; j < Ns; j++) {
      let s = j / Ns, X = (c.x0 + s * c.span + c.fa * sin(s * c.fk + t * c.fw + sd) + c.fa2 * sin(s * c.fk2 - t * c.fw * 0.7 + sd * 2)) * bw;
      if (X < 0 || X >= bw - 1) continue;
      let env = smooth(0, 0.1, s) * smooth(1, 0.88, s) * (0.05 + 0.95 * pow(N1(s * c.ek + t * 0.035 + sd) * 0.5 + 0.5, 2.2)), fine = pow(N1(s * c.rk + t * 0.35 + sd * 3) * 0.5 + 0.5, 2.2), mid = pow(N1(s * c.rk * 0.31 - t * 0.12 + sd) * 0.5 + 0.5, 2), I0 = c.I * env * dens, I = I0 * (0.3 + fw * fine + 0.6 * mid);
      if (I < 2e-3) continue;
      let sc = s - cm, yb = bh * (c.base + (c.sl || 0) * (s - 0.5) + (c.cv || 0) * (sc * sc - 0.08) + c.amp * sin(s * c.bk + t * 0.05 + sd) + c.amp * 0.35 * N1(s * c.bk * 2.7 + t * 0.07 + sd * 1.7) + (c.ej || 0) * N1(s * c.rk * 0.09 + t * 0.18 + sd * 5) + ej2 * N1(s * c.rk * 0.33 - t * 0.22 + sd * 7) + ej3 * N1(s * c.rk * 1.3 + t * 0.4 + sd * 9)), H = bh * c.h * (0.5 + 0.5 * (N1(s * 3.3 - t * 0.06 + sd * 2) * 0.5 + 0.5)) * (0.6 + 0.9 * mid + hf * 0.4 * mid * fine), ix = X | 0, fx = X - ix, w0 = (1 - fx) * I, w1 = fx * I, y1 = min(bh - 1, floor(yb)), y0 = max(0, floor(yb - H * 1.4)), inv = LN / (H * 1.4);
      if (y1 >= 0) {
        let cov = yb - y1;
        for (let y = y1; y >= y0; y--) {
          let li = min(LN - 1, (yb - y) * inv | 0);
          if (li < 0) continue;
          let q = y * bw + ix, l = li * 3, k = y === y1 ? cov : 1, a0 = w0 * k, a1 = w1 * k;
          R[q] += L[l] * a0, G[q] += L[l + 1] * a0, B[q] += L[l + 2] * a0, R[q + 1] += L[l] * a1, G[q + 1] += L[l + 1] * a1, B[q + 1] += L[l + 2] * a1;
        }
      }
      if (ga > 0) {
        let Ig = I0 * (0.35 + 0.65 * mid), g0 = (1 - fx) * Ig, g1 = fx * Ig, yf = max(0, y1 + 1);
        for (let y = yf, ye = min(bh - 1, yf + gl); y <= ye; y++) {
          let k = ga * exp(-max(0, y - yb) * gk), q = y * bw + ix;
          R[q] += 0.1 * k * g0, G[q] += k * g0, B[q] += gb * k * g0, R[q + 1] += 0.1 * k * g1, G[q + 1] += k * g1, B[q + 1] += gb * k * g1;
        }
      }
    }
  }
  for (let p = 0; p < (o.hb || 0); p++) for (let A of [R, G, B]) for (let y = 0; y < bh; y++) {
    let r0 = y * bw, pv = A[r0];
    for (let i = 0; i < bw; i++) {
      let cu = A[r0 + i], nx = i + 1 < bw ? A[r0 + i + 1] : cu;
      A[r0 + i] = 0.25 * pv + 0.5 * cu + 0.25 * nx, pv = cu;
    }
  }
  let d = st.aid.data, k0 = o.k0 || 0.8;
  if (o.hp) {
    let gx = o.gx || 1;
    for (let i = 0, q = 0; i < R.length; i++, q += 4) {
      let r = R[i] * gx, gg = G[i] * gx, b = B[i] * gx, m = max(r, gg, b), s = 255 / (k0 + m);
      d[q] = r * s, d[q + 1] = gg * s, d[q + 2] = b * s, d[q + 3] = 255;
    }
  } else for (let i = 0, q = 0; i < R.length; i++, q += 4) {
    let r = R[i], gg = G[i], b = B[i];
    d[q] = 255 * r / (1 + r), d[q + 1] = 255 * gg / (k0 + gg), d[q + 2] = 255 * b / (1 + b), d[q + 3] = 255;
  }
  return st.ax.putImageData(st.aid, 0, 0), st.au;
}
function r7b_aurQ(S, bw, bh, t, CU, o, dt) {
  let P = S.P;
  (!P || P.bw !== bw || P.bh !== bh) && (P = S.P = { bw, bh, K: [{}, {}, {}, {}], ki: [NaN, NaN, NaN, NaN], C: r2b_cv(bw, bh), w: [0, 0, 0], F: [null, null, null] }, P.cx = P.C.getContext("2d"));
  let n = Math.floor(t / dt), u = t / dt - n, need = [n - 1, n, n + 1], F = P.F;
  for (let j = 0; j < 3; j++) {
    let id = need[j], s = P.ki.indexOf(id);
    s < 0 && (s = P.ki.findIndex((v) => !need.includes(v)), P.ki[s] = id, r7b_aurora(P.K[s], bw, bh, id * dt, CU, o)), F[j] = P.K[s];
  }
  let w = P.w;
  w[0] = (1 - u) * (1 - u) / 2, w[2] = u * u / 2, w[1] = 1 - w[0] - w[2];
  let c = P.cx;
  c.globalCompositeOperation = "source-over", c.globalAlpha = 1, c.clearRect(0, 0, bw, bh), c.globalCompositeOperation = "lighter";
  for (let j = 0; j < 3; j++)
    c.globalAlpha = w[j], c.drawImage(F[j].au, 0, 0);
  return c.globalAlpha = 1, c.globalCompositeOperation = "source-over", P.C;
}
function r7b_post(g, w, h, t, S, A, o) {
  let F = S.F, col = (c2, W, H) => typeof o.col == "function" ? o.col(c2, W, H) : o.col, key = w + "x" + h + o.cd + o.bd + o.vig;
  if (S.pk !== key) {
    S.pk = key;
    let d = Math.max(1, Math.min(2, S.dd || 1)), c2 = r2b_cv(Math.ceil(w * d / 2), Math.ceil(h * d / 2)), q = c2.getContext("2d");
    if (q.scale(c2.width / w, c2.height / h), o.cd) {
      let r = Math.min(w, h) * 0.62, rg = q.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
      rg.addColorStop(0, `rgba(0,0,0,${o.cd})`), rg.addColorStop(0.55, `rgba(0,0,0,${o.cd * 0.55})`), rg.addColorStop(1, "rgba(0,0,0,0)"), q.fillStyle = rg, q.fillRect(0, 0, w, h);
    }
    if (o.bd) {
      let lg = q.createLinearGradient(0, h * 0.6, 0, h);
      lg.addColorStop(0, "rgba(0,0,0,0)"), lg.addColorStop(1, `rgba(0,0,0,${o.bd})`), q.fillStyle = lg, q.fillRect(0, h * 0.6, w, h * 0.4);
    }
    vignette(q, w, h, o.vig || 0.68), S.ov = c2, S.Bc = r2b_cv(S.B1.width, S.B1.height), S.Bcx = S.Bc.getContext("2d"), S.Bcx.imageSmoothingEnabled = !0;
  }
  g.save(), g.globalCompositeOperation = "source-over", g.globalAlpha = 1, g.imageSmoothingEnabled = !0, g.drawImage(F, 0, 0, w, h), o.con && (g.globalCompositeOperation = "multiply", g.globalAlpha = o.con, g.drawImage(F, 0, 0, w, h)), g.globalCompositeOperation = "source-over", g.globalAlpha = 1, g.drawImage(S.ov, 0, 0, w, h), o.ga && (g.globalCompositeOperation = "color", g.globalAlpha = o.ga, g.fillStyle = col(g, w, h), g.fillRect(0, 0, w, h));
  let B = S.B1, b = S.B1x, bw = B.width, bh = B.height;
  b.globalCompositeOperation = "source-over", b.globalAlpha = 1, b.drawImage(F, 0, 0, bw, bh);
  for (let i = 0; i < 2; i++)
    S.Btx.drawImage(B, 0, 0), b.globalCompositeOperation = "multiply", b.drawImage(S.Bt, 0, 0);
  let bga = o.bga != null ? o.bga : Math.min(1, o.ga + 0.08);
  bga > 0 && (b.globalCompositeOperation = "color", b.globalAlpha = bga, b.fillStyle = col(b, bw, bh), b.fillRect(0, 0, bw, bh)), b.globalAlpha = 1, b.globalCompositeOperation = "source-over", S.B2x.drawImage(B, 0, 0, S.B2.width, S.B2.height);
  let k = 0.88 + 0.22 * A.kick + 0.12 * A.bass, a1 = o.bl * k, a2 = o.bl2 * k, am = Math.max(a1, a2, 1e-3), c = S.Bcx;
  c.globalCompositeOperation = "copy", c.globalAlpha = Math.min(1, a1 / am), c.drawImage(B, 0, 0), c.globalCompositeOperation = "lighter", c.globalAlpha = Math.min(1, a2 / am), c.drawImage(S.B2, 0, 0, bw, bh), c.globalAlpha = 1, c.globalCompositeOperation = "source-over", g.globalCompositeOperation = "lighter", r6b_add(g, S.Bc, 0, 0, w, h, am), g.restore(), grain(g, w, h, S, o.gr || 0.04);
}
function r7b_aurDraw(x, S, au, X, Y, W, H, a, soft) {
  let bw = au.width, bh = au.height;
  if (!S.a7 || S.a7.width !== bw || S.a7.height !== bh) {
    S.a7 = r2b_cv(bw, bh), S.a7x = S.a7.getContext("2d"), S.a7m = r2b_cv(Math.max(16, Math.round(bw / 3)), Math.max(9, Math.round(bh / 3))), S.a7mx = S.a7m.getContext("2d"), S.a7s = r2b_cv(Math.max(8, Math.round(bw / 9)), Math.max(5, Math.round(bh / 9))), S.a7sx = S.a7s.getContext("2d");
    for (let c2 of [S.a7x, S.a7mx, S.a7sx]) c2.imageSmoothingEnabled = !0;
  }
  let m = S.a7mx, s = S.a7sx, c = S.a7x;
  m.globalCompositeOperation = "copy", m.drawImage(au, 0, 0, S.a7m.width, S.a7m.height), s.globalCompositeOperation = "copy", s.drawImage(S.a7m, 0, 0, S.a7s.width, S.a7s.height), c.globalCompositeOperation = "copy", c.globalAlpha = 1, c.drawImage(au, 0, 0), c.globalCompositeOperation = "lighter", c.globalAlpha = Math.min(1, soft), c.drawImage(S.a7s, -bw * 0.02, -bh * 0.01, bw * 1.04, bh * 1.08), c.globalAlpha = Math.min(1, soft * 0.6), c.drawImage(S.a7s, -bw * 0.12, -bh * 0.1, bw * 1.24, bh * 1.3), c.globalAlpha = 1, c.globalCompositeOperation = "source-over", r6b_add(x, S.a7, X, Y, W, H, a);
}
function r7b_ripMask(W, H, n, seed) {
  let m = r5b_ripMask(W, H, n, seed), b = r6b_down(m, 4, 4), c = r2a_cv(W, H), x = c.getContext("2d");
  return x.imageSmoothingEnabled = !0, x.globalAlpha = 0.6, x.drawImage(m, 0, 0), x.globalAlpha = 1, x.globalCompositeOperation = "lighter", x.drawImage(b, 0, 0, W, H), c;
}
function r7b_veil(W, H, seed, P, thr, soft, fib) {
  let c = r2a_cv(W, H), x = c.getContext("2d"), id = x.createImageData(W, H), d = id.data, oy = seed * 17.3, A = new Float32Array(W * H), P7 = Math.round(P * 0.7);
  for (let j = 0; j < H; j++) {
    let v = j / H, env = smooth(0, 0.3, v) * smooth(1, 0.62, v);
    for (let i = 0; i < W; i++) {
      let u2 = i / W * P, wy = v * 3 + oy + 0.5 * r6b_tfbm(u2 * 0.7, v * 2 + oy, P7, 3), n = r6b_tfbm(u2, wy, P, 4), f = r6b_tn(u2 * 6, wy * 9 + 3, P * 6) * 0.5 + 0.5, a = clamp(smooth(thr, thr + soft, n) * env * (1 - fib + fib * f), 0, 1), q = j * W + i;
      A[q] = a, d[q * 4] = d[q * 4 + 1] = d[q * 4 + 2] = 255, d[q * 4 + 3] = 255 * a;
    }
  }
  return x.putImageData(id, 0, 0), { c, A, W, H };
}
function r7b_veilAt(L, X, Y, w, t, u) {
  let s = 0;
  for (let v of L) {
    if (!v.V || !(v.k > 0)) continue;
    let fy = (Y - v.y) / v.h;
    if (fy < 0 || fy >= 1) continue;
    let off = v.o * w + t * v.sp * u, o = (off % v.W + v.W) % v.W, fx = fract((X + o) / v.W), V = v.V, i = Math.min(V.W - 1, fx * V.W | 0), j = Math.min(V.H - 1, fy * V.H | 0);
    s += v.a * v.k * V.A[j * V.W + i];
  }
  return s;
}
function r7b_seaDraw(x, Q, w, h, hy, t, A, AU) {
  let { sin, cos, exp, sqrt, min, atan } = Math, bw = Q.bw, bh = Q.bh, d = Q.id.data, W = Q.wv, N = Q.N, xs = Q.xs, ga = Q.ga, v0 = Q.v0, mI = Q.mI * (0.9 + 0.15 * A.level), dx = xs[1] - xs[0], al = Q.al, gm = Q.gm, HZ = Q.hz, ZN = Q.zn, HC = Q.hc, MC = Q.mc, hk = Q.hk, [sn, cs, dS, dC, ca, cz] = Q.b, o = 0, f = Q.f, cx = Q.cx, nf = AU && AU.nf || 0, d0 = null, d1 = null, d2 = null, ab = 0, abh = 0, ag = 0, w0 = 0, w1 = 0, w2 = 0, sxk = 0, syk = 0, ay0 = 0, ah = 1;
  AU && (d0 = AU.D[0], d1 = AU.D[1], d2 = AU.D[2], ab = AU.ab, abh = AU.abh, ag = AU.gain / 255, w0 = AU.w[0], w1 = AU.w[1], w2 = AU.w[2], ay0 = AU.y0 || 0, ah = AU.h || hy, sxk = ab / w, syk = abh / ah);
  for (let r = 0; r < bh; r++) {
    let R = Q.row[r], z = R.z, na = 0;
    for (let i = 0; i < N; i++) {
      let q = W[i], k = R.fd[i];
      if (k <= 0) continue;
      let kz = q.kx * z, p0 = kz * xs[0] + q.kz * z + q.ph - q.om * t;
      sn[na] = sin(p0), cs[na] = cos(p0), dS[na] = sin(kz * dx), dC[na] = cos(kz * dx), ca[na] = q.cx * k, cz[na] = q.cz * k, na++;
    }
    let iv = 1 / (2 * R.v), nrm = v0 / R.v, F = R.F, be = R.be, ab2 = R.ab;
    for (let c = 0; c < bw; c++) {
      let sx = 0, sz = 0;
      for (let i = 0; i < na; i++) {
        let s0 = sn[i], c0 = cs[i];
        sx += ca[i] * s0, sz += cz[i] * s0, sn[i] = s0 * dC[i] + c0 * dS[i], cs[i] = c0 * dC[i] - s0 * dS[i];
      }
      let e = be + 2 * sz, az = ga[c] - sx * ab2, de = e - al, da = az - gm, dd = da * da + de * de, gl = exp(-(da / ab2 * (da / ab2) + de * de * 0.25) * iv) * nrm * mI, k = sqrt(clamp(e / 0.5, 0, 1)), halo = (0.55 * exp(-dd / 4e-3) + 0.14 * exp(-dd / 0.05)) * hk, ar = 0, agg = 0, abb = 0;
      if (d0 && e > 0) {
        let xs2 = xs[c] - sx * ab2 * (1 + xs[c] * xs[c]), X = (cx + f * xs2) * sxk - 0.5, Y = (hy - f * e - ay0) * syk - 0.5;
        if (X >= 0 && X < ab - 1 && Y >= 0 && Y < abh - 1) {
          let ix = X | 0, iy = Y | 0, fx = X - ix, fy = Y - iy, p = (iy * ab + ix) * 4, q = p + ab * 4, m = ag * F * (1 - nf * r / bh), k00 = (1 - fx) * (1 - fy) * m, k10 = fx * (1 - fy) * m, k01 = (1 - fx) * fy * m, k11 = fx * fy * m;
          for (let ch = 0; ch < 3; ch++) {
            let v = w0 * (d0[p + ch] * k00 + d0[p + 4 + ch] * k10 + d0[q + ch] * k01 + d0[q + 4 + ch] * k11) + w1 * (d1[p + ch] * k00 + d1[p + 4 + ch] * k10 + d1[q + ch] * k01 + d1[q + 4 + ch] * k11) + w2 * (d2[p + ch] * k00 + d2[p + 4 + ch] * k10 + d2[q + ch] * k01 + d2[q + 4 + ch] * k11);
            ch === 0 ? ar = v : ch === 1 ? agg = v : abb = v;
          }
        }
      }
      d[o] = clamp(((HZ[0] + (ZN[0] - HZ[0]) * k + halo * HC[0]) * F + gl * F * MC[0] + 6e-3 + ar) * 255, 0, 255), d[o + 1] = clamp(((HZ[1] + (ZN[1] - HZ[1]) * k + halo * HC[1]) * F + gl * F * MC[1] + 0.014 + agg) * 255, 0, 255), d[o + 2] = clamp(((HZ[2] + (ZN[2] - HZ[2]) * k + halo * HC[2]) * F + gl * F * MC[2] + 0.03 + abb) * 255, 0, 255), d[o + 3] = 255, o += 4;
    }
  }
  if (Q.x.putImageData(Q.id, 0, 0), x.save(), x.imageSmoothingEnabled = !0, Q.vs) {
    let ry = (h - hy) / bh * Q.vs, rx = w / bw * Q.vs;
    x.drawImage(Q.cv, 0, hy, w, h - hy), x.globalAlpha = 0.5, x.drawImage(Q.cv, -rx, hy + ry, w + 2 * rx, h - hy), x.globalAlpha = 1;
  } else x.drawImage(Q.cv, 0, hy, w, h - hy);
  if (Q.spa > 0) {
    x.globalCompositeOperation = "lighter", x.fillStyle = Q.spc;
    let u = w / 1280;
    for (let p of Q.sp) {
      let sx = 0, sz = 0, X = (p.x - cx) / f * p.z;
      for (let q of W) {
        let s = sin(q.kx * X + q.kz * p.z + q.ph - q.om * t);
        sx += q.cx * s, sz += q.cz * s;
      }
      let ab2 = al + p.be, e = p.be + 2 * sz, da = atan(X / p.z) - sx * ab2 - gm, de = e - al, G = exp(-(da / ab2 * (da / ab2) + de * de * 0.25) / (2 * v0 * 1.4));
      if (G < 0.3) continue;
      let len = (1.2 + 15 * p.s) * u * p.l, th = Math.max(0.6, (0.5 + 1.7 * p.s) * u);
      x.globalAlpha = min(1, (G - 0.3) * 1.6) * (0.45 + 0.4 * (1 - p.s)) * Q.spa, x.fillRect(p.x - len / 2, p.y - th / 2, len, th);
    }
  }
  x.restore();
}
var r7b_CU69 = [
  { x0: -0.12, span: 0.82, ns: 2, fa: 0.024, fk: 9, fa2: 0.05, fk2: 3.4, fw: 0.14, seed: 9.2, ek: 3.2, rk: 110, base: 0.55, sl: -0.3, cv: 0.75, cm: 0.36, amp: 0.06, bk: 2.2, ej: 0.04, h: 0.52, I: 3 },
  { x0: -0.08, span: 0.95, ns: 1.8, fa: 0.012, fk: 24, fa2: 0.035, fk2: 3.6, fw: -0.11, seed: 14.6, ek: 2.8, rk: 130, base: 0.32, sl: -0.22, cv: 0.6, cm: 0.45, amp: 0.06, bk: 2.2, ej: 0.035, h: 0.4, I: 0.9 },
  { x0: 0.02, span: 0.7, ns: 1.6, fa: 9e-3, fk: 31, fa2: 0.03, fk2: 6.5, fw: 0.18, seed: 2.2, ek: 3.2, rk: 150, base: 0.84, cv: 0.5, cm: 0.4, amp: 0.035, bk: 3.6, ej: 0.025, h: 0.3, I: 0.8 }
], r7b_CU70 = [
  { x0: -0.12, span: 1.3, ns: 2, fa: 0.03, fk: 7, fa2: 0.06, fk2: 2.6, fw: 0.12, seed: 4.4, ek: 2.8, rk: 100, base: 0.5, sl: -0.2, cv: 0.55, cm: 0.6, amp: 0.055, bk: 4, ej: 0.04, h: 0.57, I: 2.8 },
  { x0: -0.06, span: 1.2, ns: 1.8, fa: 0.014, fk: 16, fa2: 0.045, fk2: 3.2, fw: -0.1, seed: 11.3, ek: 2.4, rk: 120, base: 0.28, sl: -0.14, cv: 0.45, cm: 0.4, amp: 0.05, bk: 3.2, ej: 0.035, h: 0.44, I: 1 }
], r7b_GOLD = ["#ffc46e", "#ffb24e", "#ff9e3e", "#ff8c32", "#ffd28e", "#ffc47c", "#ffba66", "#ffe2b0"];
function r8a_fwStep(S, t, A, C, cu, mx, my, mr) {
  if (!S.fw || t < S.fwT - 0.25 || t - S.fwT > 1.5) {
    S.fw = [], S.fwR = r2a_rand(71 + (S.fwSeed = (S.fwSeed || 0) + 1)), S.nt = t + 0.5, S.lb = t - 1, S.lk = 1;
    let R2 = S.fwR;
    S.fw.push(r8a_fwNew(S, R2, t - 0.6, C, cu, 0, 0, mx, my, mr, 1), r8a_fwNew(S, R2, t - 1.6, C, cu, 0, 0, mx, my, mr, 0));
  }
  S.fwT = t;
  let R = S.fwR;
  S.fw = S.fw.filter((b) => t - b.t0 < b.life + 1.6);
  let alive = S.fw.filter((b) => t - b.t0 < b.life * 0.55).length;
  if (A.kick > 0.5 && A.kick - S.lk > 0.2 && A.bar === 0 && t - S.lb > 2.4 && alive < 3 && R() < 0.85 && (S.lb = t, S.fw.push(r8a_fwNew(S, R, t, C, cu, 1, 0, mx, my, mr))), t >= S.nt && (S.nt = t + 0.8 + 1.2 * R(), alive < 3)) {
    let tr = 0.9 + 0.5 * R();
    S.fw.push(r8a_fwNew(S, R, t + tr, C, cu, 0, tr, mx, my, mr));
  }
  S.lk = A.kick;
}
var r8a_FWC71 = [["#9fd8ff", "#4aa8ff"], ["#c8ecff", "#6ab8ff"], ["#7cc8ff", "#d8f2ff"], ["#5ab0ff", "#a8dcff"], ["#8ae4ff", "#4a90ff"], ["#b8e8ff", "#5fd0ff"]];
function r8a_fwNew(S, R, t0, C, cu, big, rocket, mx, my, mr, side) {
  let H = C.H, VW = C.W - 2 * C.X0, right = side != null ? !!side : R() < 0.72 ? !S.fwRt : !!S.fwRt;
  S.fwRt = right;
  let best = null, bd = -1;
  for (let k = 0; k < (right ? 1 : 4); k++) {
    let x = C.X0 + VW * (right ? 0.75 + 0.17 * R() : 0.11 + 0.16 * R()), y = C.hy - H * (big ? 0.01 + 0.04 * R() : 0.03 + 0.08 * R()), d = Math.hypot(x - mx, y - my);
    d > bd && (bd = d, best = [x, y]);
  }
  let b = r7a_burst(S, R, t0, best[0], best[1], big, cu, rocket), c = r8a_FWC71[R() * r8a_FWC71.length | 0];
  if (b.R = H * (big ? 0.15 + 0.03 * R() : 0.1 + 0.04 * R()), b.c1 = c[0], b.c2 = c[1], !right) {
    let room = bd - mr * 1.6;
    room < b.R && (b.R = Math.max(H * 0.08, room));
  }
  return b;
}
function r8a_fwLayer71(S, C, t, cu, ys) {
  let bw = Math.ceil(C.W / 2), bh = Math.ceil(ys / 2);
  (!S.fwc || S.fwc.width !== bw || S.fwc.height !== bh) && (S.fwc = r2b_cv(bw, bh), S.fwx = S.fwc.getContext("2d"));
  let q = S.fwx;
  return q.setTransform(1, 0, 0, 1, 0, 0), q.globalCompositeOperation = "source-over", q.globalAlpha = 1, q.clearRect(0, 0, bw, bh), q.setTransform(0.5, 0, 0, 0.5, 0, 0), r7a_fwDraw(q, S, t, cu, ys), S.fwc;
}
function r8a_fwRefl71(g, S, C, t, cu, FW, y0, k, a) {
  let bw = Math.ceil(C.W / 4), D = Math.min(C.H - y0, y0 * k), bh = Math.max(8, Math.ceil(D / 2));
  if (!(D > 4)) return;
  (!S.frq || S.frq.width !== bw || S.frq.height !== bh) && (S.frq = r2b_cv(bw, bh), S.frx = S.frq.getContext("2d"), S.frx.imageSmoothingEnabled = !0);
  let q = S.frx;
  q.setTransform(1, 0, 0, 1, 0, 0), q.globalCompositeOperation = "source-over", q.globalAlpha = 1, q.clearRect(0, 0, bw, bh), q.globalCompositeOperation = "lighter", r6b_rows(q, FW, bw, bh, t, 2.2 * cu * bw / C.W, 0.8, 1, 0.35, 0, 1, 0.25), q.globalCompositeOperation = "source-over", g.save(), g.globalCompositeOperation = "lighter", g.imageSmoothingEnabled = !0, r6b_add(g, S.frq, 0, y0, C.W, D, a), g.globalAlpha = Math.min(1, a * 0.5), g.drawImage(S.frq, -C.W * 0.02, y0, C.W * 1.04, D * 1.15), g.restore(), g.globalAlpha = 1;
}
var r8a_MX71 = 0.1, r8a_P71 = Object.assign({}, r7a_P61, { b2: r7a_P61.b2 + 0.14, b3: 0 });
function r8a_draw71(g, w, h, t, S, A) {
  let P = r8a_P71;
  r7a_init(S, w, h, P, t) ? (S.moon = null, S.mistT = null, S.fw = null) : S.C && !S.moon && (S.moon = r2a_moon(40, 4.1), S.mistT = r4a_fogTile(96, 3, 7.7, 0.55, 1.4, "#ffffff"), S.t2 = t);
  let fd = S.t2 != null ? clamp((t - S.t2) / 0.6, 0, 1) : 0, C0 = S.C || S.part, cu = C0.W / 1380, MX = r8a_MX71, mx = C0.X0 + C0.W * MX, mr = 19 * cu, my = C0.hy - C0.H * 0.17, FW = null, ys = 0;
  S.C && S.moon && (S.C.pr(0, 0, 1500, 44), ys = S.C.Q[45], r8a_fwStep(S, t, A, S.C, cu, mx, my, mr), FW = r8a_fwLayer71(S, S.C, t, cu, ys)), r5a_show(g, w, h, t, S, A, P, {
    under: (g2, C) => {
      r3a_sky(g2, C, S, t, [[0, "#010205"], [0.6, "#04070c"], [0.9, "#0b1018"], [1, "#121a24"]], 0.45 * fd), g2.save(), g2.globalCompositeOperation = "lighter", glow(g2, mx, my, mr * 8, "#fff0d8", 0.09 + 0.02 * A.kick), glow(g2, mx, my, mr * 2.4, "#fff4e4", 0.16), g2.restore(), S.moon && (g2.globalAlpha = fd, g2.drawImage(S.moon, mx - mr, my - mr, mr * 2, mr * 2), g2.globalAlpha = 1);
    },
    water: (g2, C) => {
      C.wc ? r7a_water(g2, C, t, cu, { amp: 0.8, ra: 0.5, N: 18 }) : (C.pr(0, 0, 1500, 44), r4a_water(g2, C, t, cu, { y0: C.Q[45], k: 1.4, ga: 0.42, smear: 0.5, sheen: 0.08, sc: "#7088a8", amp: 0.9, ra: 0.42 })), g2.save(), r4a_wpath(g2, C), g2.clip(), r4a_moonPath(g2, C, mx, C.hy, t, cu, 1.05 * fd), FW && r8a_fwRefl71(g2, S, C, t, cu, FW, ys + 2 * cu, 0.46, 0.6 * fd), g2.restore();
    },
    mid: (g2, C) => {
      r4a_brCars(g2, C, r6a_BR52, t, cu), r6a_horizon(g2, C, "#34445a", 0.22, 0.1, 0.15), C.pr(0, 0, 1500, 44);
      let ys2 = C.Q[45];
      r7a_mist(g2, S, C, t, ys2 - C.H * 0.1, ys2 + C.H * 0.14, 0.15 * fd, "#a8bcd4", 6 * cu), FW && (g2.save(), g2.globalCompositeOperation = "lighter", r6b_add(g2, FW, 0, 0, C.W, ys2, 1.25 * fd), g2.restore());
    }
  });
}
function r8a_draw72(g, w, h, t, S, A) {
  let u = w / 1280, y0 = Math.round(h * 0.63), D = h - y0, sx = w * 0.7, sr = h * 0.04, sy = y0 - sr * 0.75, x = r3b_begin(g, w, h, S), d = S.dd;
  if (S.k !== w + "x" + h) {
    S.k = w + "x" + h;
    let [sk, s] = r2b_layer(w, y0 + 2, d);
    vgrad(s, w, y0 + 2, [[0, "#030820"], [0.3, "#0a1640"], [0.5, "#1a2266"], [0.62, "#362474"], [0.74, "#70287c"], [0.84, "#c43a7c"], [0.92, "#f45a68"], [0.97, "#ff8460"], [1, "#ffa86a"]]), s.save(), s.globalCompositeOperation = "lighter", s.translate(sx, y0), s.scale(3, 1), glow(s, 0, 0, h * 0.42, "#ff3e66", 0.3), glow(s, 0, 0, h * 0.16, "#ffa870", 0.38), s.restore(), s.save(), s.globalCompositeOperation = "lighter", s.translate(w * 0.22, y0), s.scale(3.5, 1), glow(s, 0, 0, h * 0.2, "#d0407a", 0.16), s.restore(), S.sky = sk;
    let sd = Math.ceil(sr * 4 * d), sc = r2b_cv(sd, sd), q = sc.getContext("2d"), rg = q.createRadialGradient(sd / 2, sd / 2, 0, sd / 2, sd / 2, sd / 2);
    rg.addColorStop(0, "rgba(255,236,214,.95)"), rg.addColorStop(0.26, "rgba(255,206,166,.9)"), rg.addColorStop(0.42, "rgba(255,146,112,.6)"), rg.addColorStop(0.62, "rgba(255,96,100,.22)"), rg.addColorStop(1, "rgba(255,100,100,0)"), q.fillStyle = rg, q.fillRect(0, 0, sd, sd), S.sun = sc, S.cl = [r2a_clouds(320, 40, 4.1, { sc: 5, sy: 1.2, cover: 0.8, soft: 1.3, top: "#060a22", bot: "#2a2456", a: 0.9, env: 0.55, lp: 1.3 }), r2a_clouds(320, 28, 8.7, { sc: 8, sy: 1, cover: 0.5, soft: 1, top: "#3a2a5a", bot: "#e08a90", a: 0.6, env: 1, lp: 0.9 })], S.gl = r4b_glints(200, sx, y0, h, sr * 1.3, 0.34, 17), S.wv = r4b_crests(w, D, u, sx, 520, "#ffcfb4", "#7a6a9e", 23), S.t1 = null, S.C = null;
  } else if (S.t1 == null) {
    S.t1 = t, S.n1 = 0;
    let prof = (xn) => (1 - 0.8 * Math.exp(-Math.pow((xn - 0.7) / 0.035, 2))) * (0.18 + 0.82 * Math.max(Math.exp(-Math.pow((xn - 0.3) / 0.12, 2)), 0.8 * Math.exp(-Math.pow((xn - 0.82) / 0.09, 2)), 0.35 * Math.exp(-Math.pow((xn - 0.56) / 0.06, 2))));
    S.C = r6b_city(w, Math.max(0, Math.floor(y0 - 340 * u)), y0 + 1, u, { d, lfMax: 0.74, noBand: 1, flickN: 24, vp: 0.58, body: "#0d0a14", body2: "#1a1424", glass: "#0c0c20", rim: "#f0a8c8", tex: "#6a5a88", texA: 0.45, bh: 170, prof, soft: 0.4, mergePx: 0, minPx: 1.5, styles: [0.06, 1.3, 1.1, 0.6, 0.12], layers: [
      { seed: 51, base: y0, hmin: 8, hmax: 90, wmin: 7, wmax: 17, fog: "#a07098", fogA: 0.8, cell: 1, lit: 0.58, bright: 0.58, cluster: 0.5, st0: 0.5, st1: 0.5, haze: { col: "#d07898", a: 0.8, h: 30, all: 0.18 } },
      { seed: 53, base: y0, hmin: 12, hmax: 165, pow: 1.6, wmin: 8, wmax: 22, fog: "#6c5084", fogA: 0.62, cell: 1.2, lit: 0.6, bright: 0.72, cluster: 0.7, st0: 0.45, st1: 0.55, haze: { col: "#b06890", a: 0.7, h: 40, all: 0.08 } },
      { seed: 57, base: y0, hmin: 14, hmax: 245, pow: 1.8, wmin: 10, wmax: 28, fog: "#423466", fogA: 0.42, cell: 1.45, lit: 0.7, bright: 0.98, side: 0.15, cluster: 0.9, st0: 0.35, st1: 0.6, haze: { col: "#804874", a: 0.6, h: 46, all: 0.04 } },
      { seed: 63, base: y0, hmin: 16, hmax: 330, pow: 2.1, wmin: 12, wmax: 36, fog: "#241e3a", fogA: 0.22, cell: 1.8, lit: 0.76, bright: 1.15, side: 0.2, cluster: 1, st0: 0.5, st1: 0.9, flick: 1, haze: { col: "#4e2a52", a: 0.5, h: 52 } },
      {
        seed: 67,
        base: y0,
        hmin: 5,
        hmax: 40,
        wmin: 14,
        wmax: 42,
        fog: "#120e1c",
        fogA: 0.08,
        cell: 2,
        lit: 0.6,
        bright: 1,
        up: 0.3,
        st0: 0.6,
        styles: [0.05, 1, 1.4, 0.2, 0.1],
        after: (c, lit) => {
          let R = r2a_rand(6.7);
          for (let X = 0; X < w; X += (4 + 9 * R()) * u) lit(R() < 0.65 ? "#ffc477" : "#f4f0ff", 0.85, X, y0 - 1.6 * u, 1.3 * u, 1.3 * u);
        }
      }
    ] }), S.RB = r6b_reflB(S.C, w, y0, D, 0.5, 0.5, 0.76, [1.3, 1.8]), S.RL = r6b_reflL(S.C, w, y0, D, 0.55, 0.5, 1, { m1: 0.9, sm: 0.95, len: 0.95, col: 2.2 }), S.rm = r7b_ripMask(256, Math.max(32, Math.ceil(D * 0.5)), 1500, 72);
    let rw = Math.ceil(w * 0.4), rh = Math.ceil(D * 0.35), SR = r2b_cv(rw, rh), q = SR.getContext("2d"), ks = rh / D;
    q.setTransform(rw / w, 0, 0, -ks, 0, y0 * ks), q.drawImage(S.sky, 0, 0, w, y0 + 2), q.drawImage(S.sun, sx - sr * 2, sy - sr * 2, sr * 4, sr * 4), S.SR = r6b_down(SR, 2), S.mi = r2a_clouds(256, 24, 5.3, { sc: 6, sy: 1.2, cover: 0.62, soft: 1.2, top: "#c86890", bot: "#f088a0", a: 0.55, env: 1 });
  }
  S.cl && !S.cl[2] && S.C && S.n1 > 2 && (S.cl[2] = r2a_clouds(320, 36, 2.9, { sc: 6, sy: 1.1, cover: 0.7, soft: 1.2, top: "#0a1030", bot: "#3a3470", a: 0.8, env: 0.7, lp: 1.2 }));
  let fd = r3b_fade(S, t), sb = 0.94 + 0.08 * A.bass;
  r3b_cam(x, w, h, t, 0.045, 0.025), x.drawImage(S.sky, 0, 0, w, y0 + 2), S.cl && (r2a_tile(x, S.cl[0], t * 2.4 * u, -h * 0.06, w * 1.6, h * 0.34, 0.95), S.cl[2] && r2a_tile(x, S.cl[2], -t * 1.5 * u + w * 0.3, h * 0.16, w * 1.4, h * 0.2, 0.75 * fd), r2a_tile(x, S.cl[1], -t * 2 * u + w * 0.3, y0 - h * 0.3, w * 1.3, h * 0.1, 0.6)), x.save(), x.globalCompositeOperation = "lighter", x.translate(sx, y0), x.scale(2.6, 1), glow(x, 0, 0, h * 0.34, "#ff4a6c", 0.32 * sb), glow(x, 0, -sr * 0.4, h * 0.12, "#ffa87c", 0.36 * sb), x.restore(), x.save(), x.beginPath(), x.rect(0, 0, w, y0), x.clip(), x.globalCompositeOperation = "lighter", x.globalAlpha = 0.75, x.drawImage(S.sun, sx - sr * 2.4, sy - sr * 2.4, sr * 4.8, sr * 4.8), x.restore(), x.globalAlpha = 1, S.cl && r2a_tile(x, S.cl[1], t * 1.5 * u + w * 0.7, y0 - h * 0.12, w * 1.1, h * 0.055, 0.5 * fd);
  let hz = x.createLinearGradient(0, y0 - h * 0.2, 0, y0);
  hz.addColorStop(0, "rgba(240,90,120,0)"), hz.addColorStop(1, "rgba(255,120,130,.5)"), x.fillStyle = hz, x.fillRect(0, y0 - h * 0.2, w, h * 0.2), S.C && (r5b_drawCity(x, S.C, w, fd, 0.34, 0.6, 0.4), x.globalAlpha = fd, r2a_flicker(x, S.C, t), x.globalAlpha = 1, r2a_beacons(x, S.C, t, u, fd * 0.7), x.save(), x.globalCompositeOperation = "screen", r2a_tile(x, S.mi, t * 5 * u, y0 - h * 0.07, w * 1.4, h * 0.08, 0.42 * fd), r2a_tile(x, S.mi, -t * 3 * u + w * 0.5, y0 - h * 0.04, w * 1.2, h * 0.06, 0.36 * fd), x.restore());
  let wg = x.createLinearGradient(0, y0, 0, h);
  wg.addColorStop(0, "#5a2a64"), wg.addColorStop(0.12, "#2c1846"), wg.addColorStop(0.45, "#100a28"), wg.addColorStop(1, "#030208"), x.fillStyle = wg, x.fillRect(0, y0, w, D + 2), S.SR && r6b_water(x, S, w, y0, D, t, u, { rx: 0.5, ry: 0.6, maxR: 190, base: [{ R: S.SR, a: 0.5 * fd, amp: 5.2, sp: 0.6 }, { R: S.RB, a: fd, amp: 5, sp: 0.6 }], light: [{ R: S.RL, a: fd, amp: 5.6, sp: 0.6, brk: 0.5 }], mask: S.rm, ma: 0.85, la: 1.5 }), x.save(), x.globalCompositeOperation = "lighter", x.save(), x.translate(sx, y0), x.scale(0.26, 1), glow(x, 0, D * 0.25, D * 1.15, "#ff8a6c", 0.3 * sb), x.restore(), S.wv && r3b_wob(x, S.wv, y0, h, w, t, u, 4, 30, 0.7, 0.5 * fd), r4b_drawGlints(x, S.gl, t * 1.2, u, "#ffc49a", 0.42, 0.8 + 0.2 * A.bass), x.restore(), fd > 0 && r7a_rings(x, w, y0, D, t, u, 130, 0.36 * fd, A.level);
  let fz = x.createLinearGradient(0, y0 - 2, 0, y0 + D * 0.26);
  fz.addColorStop(0, "rgba(210,110,170,.32)"), fz.addColorStop(1, "rgba(60,20,80,0)"), x.fillStyle = fz, x.fillRect(0, y0 - 2, w, D * 0.26), x.save(), x.globalCompositeOperation = "screen", S.mi && r2a_tile(x, S.mi, t * 8 * u + w * 0.2, y0 + D * 0.06, w * 1.6, h * 0.1, 0.14 * fd), x.restore(), x.restore(), r7a_rain(x, S, w, h, t, u, 0.58), r7b_post(g, w, h, t, S, A, { col: r4b_vg([[0, "#3a58e8"], [0.35, "#5056f0"], [0.53, "#b84cd8"], [0.62, "#ff4a86"], [0.68, "#ff5a7a"], [0.76, "#c050d0"], [1, "#4a50d8"]]), ga: 0.5, bga: 0.42, con: 0.24, cd: 0.24, bd: 0.32, bl: 0.46, bl2: 0.5, vig: 0.72, gr: 0.05 });
}
function r8a_flake() {
  if (r8a_flake.c) return r8a_flake.c;
  let c = r2a_cv(32, 32), x = c.getContext("2d"), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  return gr.addColorStop(0, "rgba(255,255,255,1)"), gr.addColorStop(0.3, "rgba(255,255,255,.9)"), gr.addColorStop(0.55, "rgba(255,255,255,.35)"), gr.addColorStop(1, "rgba(255,255,255,0)"), x.fillStyle = gr, x.fillRect(0, 0, 32, 32), r8a_flake.c = c;
}
function r8a_snowTile(T, n, r0, r1, a, seed) {
  let c = r2a_cv(T, T), x = c.getContext("2d"), R = r2a_rand(seed), sp = r8a_flake();
  for (let i = 0; i < n; i++) {
    let X = R() * T, Y = R() * T, r = r0 + (r1 - r0) * Math.pow(R(), 2), al = a * (0.4 + 0.6 * R());
    for (let ox of [-T, 0, T]) for (let oy of [-T, 0, T]) {
      let px = X + ox, py = Y + oy;
      px < -r || px > T + r || py < -r || py > T + r || r2a_dot(x, sp, px, py, r, al);
    }
  }
  return x.globalAlpha = 1, c;
}
function r8a_snowInit(S, w, h, u) {
  let R = r2a_rand(73.3), F = [], add = (n, r0, r1, v0, v1, a0, a1, sw) => {
    for (let i = 0; i < n; i++) {
      let k = R();
      F.push({ x: R(), y: R(), r: (r0 + (r1 - r0) * k) * u, v: (v0 + (v1 - v0) * k) * h, a: a0 + (a1 - a0) * R(), sw: sw * (0.5 + R()) * u, f: 0.25 + 0.5 * R(), ph: R() * TAU });
    }
  };
  add(Math.round(60 + 50 * u), 1.8, 3, 0.035, 0.06, 0.5, 0.9, 10), add(Math.round(20 + 12 * u), 3.4, 5.4, 0.07, 0.1, 0.45, 0.75, 16);
  let n0 = F.length;
  add(9, 10, 17, 0.11, 0.15, 0.14, 0.24, 26);
  for (let i = n0; i < F.length; i++) F[i].bk = 1;
  S.sf = F;
  let T = Math.max(96, Math.round(260 * u));
  S.snT = [{ c: r8a_snowTile(T, Math.round(120), 1 * u + 0.5, 1.8 * u + 0.6, 0.7, 73.1), T, v: 0.018, sw: 5 }, { c: r8a_snowTile(T, Math.round(80), 1.5 * u + 0.6, 2.6 * u + 0.7, 0.9, 73.2), T: T * 1.5, v: 0.028, sw: 8 }].map((L) => Object.assign(L, { s: L.T / L.c.width }));
}
function r8a_snow(x, S, w, h, t, u, a, mx, my) {
  S.sf || r8a_snowInit(S, w, h, u);
  let { sin, exp, hypot } = Math, wind = 0.012 * w;
  x.save(), x.globalCompositeOperation = "lighter";
  for (let L of S.snT) {
    L.p || (L.p = x.createPattern(L.c, "repeat"));
    let oy = t * L.v * h % L.T, ox = ((sin(t * 0.21 + L.T) * L.sw * u + t * wind * 0.6) % L.T + L.T) % L.T;
    x.save(), x.globalAlpha = a, x.translate(ox - L.T, oy - L.T), x.scale(L.s, L.s), x.fillStyle = L.p, x.fillRect(0, 0, (w + 2 * L.T) / L.s, (h + 2 * L.T) / L.s), x.restore();
  }
  let sp = r8a_flake(), bk = r2a_sprite("#eef4ff", "disc"), cx = w / 2, cy = h / 2, R0 = Math.min(w, h) * 0.3;
  for (let f of S.sf) {
    let m = f.r * 2 + 4, Y = (f.y * (h + 2 * m) + t * f.v) % (h + 2 * m) - m, X0 = f.x * (w + 2 * m) + t * wind * (f.v / h) * 14 + sin(t * f.f + f.ph) * f.sw, X = (X0 % (w + 2 * m) + w + 2 * m) % (w + 2 * m) - m, lm = 0.55 + 0.9 * exp(-hypot(X - mx, Y - my) / (w * 0.32)), dc = hypot((X - cx) * 0.75, Y - cy), cz = 0.35 + 0.65 * smooth(R0 * 0.6, R0 * 1.5, dc);
    r2a_dot(x, f.bk ? bk : sp, X, Y, f.r, a * f.a * lm * cz);
  }
  x.restore(), x.globalAlpha = 1;
}
function r8a_draw73(g, w, h, t, S, A) {
  let u = w / 1280, hy = Math.round(h * 0.6), mx = w * 0.775, my = h * 0.19, mr = 22 * u, D = h - hy, x = r3b_begin(g, w, h, S), d = S.dd;
  if (S.k !== w + "x" + h) {
    S.k = w + "x" + h, S.sf = null, S.mi = null;
    let [sk, s] = r2b_layer(w, hy + 2, d);
    vgrad(s, w, hy + 2, [[0, "#020610"], [0.4, "#06122c"], [0.75, "#102648"], [1, "#22426a"]]), glow(s, mx, my, w * 0.36, "#2e5286", 0.32), s.save(), s.translate(w * 0.4, hy), s.scale(3.2, 1), glow(s, 0, 0, h * 0.22, "#5a7098", 0.34), s.restore(), r2b_stars(s, w, 0, hy * 0.8, Math.round(50 + 140 * u), 37, u, { mp: 6, skip: (X, Y) => Math.hypot(X - mx, Y - my) < mr * 6, fadeY: (Y) => 1 - 0.85 * Y / hy, a: 0.4 }), S.sky = sk, S.moon = r2b_moon(mr * d), S.sea = r5b_seaInit(w, h, hy, mx, my, d, { hz: [0.08, 0.15, 0.27], zn: [0.01, 0.022, 0.05], hk: 0.7, mI: 3, sp: 700 }), S.gl = r4b_glints(170, mx, hy, h, 8 * u, 0.26, 5), S.V = [
      { sp0: [384, 36, 3.1, 10, -0.22, 0.4, 0.4], y: my - h * 0.1, h: h * 0.2, W: w * 2.4, o: 0.1, sp: 7, a0: 0.85 },
      { sp0: [384, 32, 7.7, 11, 0.08, 0.28, 0.5], y: h * 0, h: h * 0.17, W: w * 2.6, o: 0.55, sp: 1.5, a0: 0.75 },
      { sp0: [320, 30, 12.4, 9, 0.12, 0.3, 0.55], y: h * 0.3, h: h * 0.14, W: w * 2.3, o: 0.3, sp: 3.2, a0: 0.7 },
      { sp0: [352, 28, 19.9, 10, 0.1, 0.3, 0.5], y: my + h * 0.02, h: h * 0.1, W: w * 2.5, o: 0.8, sp: 2.8, a0: 0.5 }
    ];
    {
      let m = S.moon, D2 = Math.ceil(m.width * 2.2), P = r2b_cv(D2, D2), c = r2b_cv(D2, D2), q = c.getContext("2d"), o2 = (D2 - m.width) / 2;
      P.getContext("2d").drawImage(m, o2, o2), q.imageSmoothingEnabled = !0, q.drawImage(r6b_down(P, 8, 8), 0, 0, D2, D2), q.globalAlpha = 0.65, q.drawImage(r6b_down(P, 2, 2), 0, 0, D2, D2), q.globalAlpha = 1, q.drawImage(r6b_down(P, 4, 4), 0, 0, D2, D2), S.moonB = c;
    }
    let mk = (v) => {
      let a = v.sp0;
      v.V = r7b_veil(a[0], a[1], a[2], a[3], a[4], a[5], a[6]), v.c = v.V.c;
    };
    mk(S.V[0]), mk(S.V[1]), S.t1 = null, S.C = null;
  } else if (S.t1 == null) {
    S.t1 = t, S.n1 = 0;
    for (let v of S.V) if (!v.V) {
      let a = v.sp0;
      v.V = r7b_veil(a[0], a[1], a[2], a[3], a[4], a[5], a[6]), v.c = v.V.c, v.late = 1;
    }
    let prof = (xn) => 0.15 + 0.85 * Math.max(Math.exp(-Math.pow((xn - 0.26) / 0.11, 2)), 0.78 * Math.exp(-Math.pow((xn - 0.55) / 0.08, 2)), 0.4 * Math.exp(-Math.pow((xn - 0.94) / 0.05, 2)));
    S.C = r6b_city(w, Math.max(0, Math.floor(hy - 320 * u)), hy + 1, u, { d, lfMax: 0.7, noBand: 1, mergePx: 0, minPx: 1.4, flickN: 20, vp: 0.45, body: "#0a0e16", body2: "#141824", glass: "#0a121e", rim: "#b4cae8", tex: "#3a4c70", texA: 0.5, bh: 120, prof, soft: 0.36, styles: [0, 1.3, 1, 0.7, 0.2], layers: [
      { seed: 81, base: hy, hmin: 3, hmax: 28, wmin: 5, wmax: 14, fog: "#5a6e92", fogA: 0.78, cell: 0.9, lit: 0.66, bright: 0.75, cluster: 0.5, st0: 0.35, x0: -0.02, x1: 1.02, haze: { col: "#7a92ba", a: 0.7, h: 12, all: 0.16 } },
      { seed: 83, base: hy, hmin: 7, hmax: 145, pow: 1.7, wmin: 6, wmax: 18, fog: "#40527a", fogA: 0.56, cell: 1, lit: 0.7, bright: 0.88, cluster: 0.85, st0: 0.4, haze: { col: "#5a72a0", a: 0.6, h: 30, all: 0.08 } },
      { seed: 85, base: hy, hmin: 9, hmax: 240, pow: 2, wmin: 8, wmax: 25, fog: "#24304c", fogA: 0.34, cell: 1.2, lit: 0.74, bright: 1, side: 0.15, cluster: 1, st0: 0.5, st1: 0.8, flick: 1, haze: { col: "#3e5478", a: 0.55, h: 36, all: 0.03 } },
      {
        seed: 87,
        base: hy,
        hmin: 3,
        hmax: 24,
        wmin: 10,
        wmax: 30,
        fog: "#101622",
        fogA: 0.14,
        cell: 1.4,
        lit: 0.6,
        bright: 0.95,
        up: 0.25,
        st0: 0.6,
        styles: [0, 1, 1.4, 0.2, 0.1],
        after: (c, lit) => {
          let R = r2a_rand(8.7);
          for (let X = 0; X < w; X += (3 + 8 * R()) * u) lit(R() < 0.6 ? "#ffc47a" : "#eef2ff", 0.85, X, hy - 1.4 * u, 1.1 * u, 1.1 * u);
        }
      }
    ] }), S.RB = r6b_reflB(S.C, w, hy, D, 0.5, 0.4, 0.8, [1.25, 1.6]), S.RL = r6b_reflL(S.C, w, hy, D, 0.55, 0.4, 0.95, { m1: 0.75, len: 0.8, col: 1.8, sm: 0.7 }), S.rm = r7b_ripMask(256, Math.max(32, Math.ceil(D * 0.5)), 900, 73);
  }
  !S.mi && S.C && S.n1 > 1 && (S.mi = r2a_clouds(256, 24, 7.3, { sc: 6, sy: 1.2, cover: 0.6, soft: 1.3, top: "#a8c0e0", bot: "#c8d8f0", a: 0.6, env: 1 }));
  let fd = r3b_fade(S, t);
  r3b_cam(x, w, h, t, 0.05, 0.03), x.drawImage(S.sky, 0, 0, w, hy + 2), x.save(), x.globalCompositeOperation = "lighter", glow(x, mx, my, mr * 10, "#5a78aa", 0.18 + 0.04 * A.bass), glow(x, mx, my, mr * 3, "#c8d6ee", 0.2 + 0.04 * A.bass), x.restore();
  for (let v of S.V)
    v.k = v.V ? v.late ? fd : 1 : 0, v.a = v.a0 * v.k;
  let vd = (r7b_veilAt(S.V, mx - mr * 0.6, my, w, t, u) + r7b_veilAt(S.V, mx, my, w, t, u) + r7b_veilAt(S.V, mx + mr * 0.6, my, w, t, u) + r7b_veilAt(S.V, mx, my - mr * 0.6, w, t, u) + r7b_veilAt(S.V, mx, my + mr * 0.6, w, t, u)) / 5, sf = clamp(vd * 2.4, 0, 1);
  {
    let mw = S.moon.width / d, bw2 = S.moonB.width / d;
    x.globalAlpha = 0.94 * (1 - 0.75 * sf), x.drawImage(S.moon, mx - mw / 2, my - mw / 2, mw, mw), x.globalAlpha = 0.78 * sf, x.drawImage(S.moonB, mx - bw2 / 2, my - bw2 / 2, bw2, bw2), x.globalAlpha = 1, x.save(), x.globalCompositeOperation = "lighter", glow(x, mx, my, mr * 4.5, "#b4c6e8", 0.15 * sf), x.restore();
  }
  S.V && (r6b_veils(x, S, w, hy, t, u, mx, my, S.V, [[0, "rgba(236,242,255,1)"], [0.05, "rgba(214,226,246,1)"], [0.14, "rgba(150,172,212,1)"], [0.32, "rgba(84,104,146,1)"], [0.6, "rgba(52,70,108,1)"], [1, "rgba(40,56,90,1)"]], 0.62 * fd), x.save(), x.globalCompositeOperation = "lighter", glow(x, mx, my, mr * 5, "#a8bce0", 0.16 * fd), x.restore()), x.save(), x.globalCompositeOperation = "lighter";
  for (let [cx, k] of [[0.26, 1], [0.55, 0.8], [0.94, 0.4]])
    x.save(), x.translate(w * cx, hy), x.scale(3, 1), glow(x, 0, 0, h * 0.11 * k + h * 0.03, "#9ab0d8", 0.2 * fd * (0.95 + 0.1 * A.bass)), x.restore();
  x.restore();
  let hz = x.createLinearGradient(0, hy - h * 0.09, 0, hy + h * 0.03);
  hz.addColorStop(0, "rgba(70,92,126,0)"), hz.addColorStop(0.7, "rgba(90,112,148,.4)"), hz.addColorStop(1, "rgba(70,92,126,0)"), x.fillStyle = hz, x.fillRect(0, hy - h * 0.09, w, h * 0.12), r5b_seaDraw(x, S.sea, w, h, hy, t, A), S.C && (r5b_drawCity(x, S.C, w, fd, 0.22, 0.45, 0.32), x.globalAlpha = fd, r2a_flicker(x, S.C, t), x.globalAlpha = 1, r2a_beacons(x, S.C, t, u, fd * 0.7), r6b_water(x, S, w, hy, D, t, u, { ry: 0.55, maxR: 180, base: [{ R: S.RB, a: 0.55 * fd, amp: 2.4 }], light: [{ R: S.RL, a: fd, amp: 2.6, brk: 0.28 }], mask: S.rm, ma: 0.7, la: 1.05 })), x.save(), x.globalCompositeOperation = "lighter", x.save(), x.translate(mx, hy), x.scale(0.16, 1), glow(x, 0, D * 0.25, D * 1.05, "#9ab4e0", 0.14 + 0.04 * A.bass), x.restore(), r4b_drawGlints(x, S.gl, t * 2, u, "#f4f8ff", 0.74, 0.7 + 0.25 * A.hat), x.restore();
  let fz = x.createLinearGradient(0, hy - 1, 0, hy + D * 0.2);
  fz.addColorStop(0, "rgba(110,130,170,.34)"), fz.addColorStop(1, "rgba(50,70,100,0)"), x.fillStyle = fz, x.fillRect(0, hy - 1, w, D * 0.2), S.mi && (x.save(), x.globalCompositeOperation = "screen", r2a_tile(x, S.mi, t * 4 * u, hy - h * 0.05, w * 1.4, h * 0.08, 0.3 * fd), r2a_tile(x, S.mi, -t * 2.6 * u + w * 0.5, hy - h * 0.015, w * 1.2, h * 0.07, 0.34 * fd), r2a_tile(x, S.mi, t * 6 * u + w * 0.2, hy + D * 0.12, w * 1.6, h * 0.12, 0.16 * fd), x.restore()), x.restore(), S.C && (S.sf || S.n1 > 2) && r8a_snow(x, S, w, h, t, u, 0.85 * fd, mx, my), r7b_post(g, w, h, t, S, A, { col: r4b_vg([[0, "#2a7cff"], [0.55, "#2c96ff"], [1, "#2470f0"]]), ga: 0.6, bga: 0.55, con: 0.22, cd: 0.22, bd: 0.26, bl: 0.55, bl2: 0.5, vig: 0.7, gr: 0.045 });
}
var r8b_P74 = Object.assign({}, r7a_P61, { seed: 52, b3: 0, b2: 0.75, cam: { f: 0.95, p: 0.14, h: 320, y: 0.13 } });
var SCENES = [
  {
    n: 61,
    name: "Moonlit Span",
    line: "A lit suspension bridge spans a moonlit strait between two city shores, long soft reflections and low mist on the water, graded blue.",
    draw(g, w, h, t, S, A) {
      r7a_draw61(g, w, h, t, S, A);
    }
  },
  {
    n: 64,
    name: "Fireworks Bay",
    line: "Soft fireworks bloom over a teal and blue skyline across a calm bay, bigger bursts landing on the strong kicks, all mirrored in the water.",
    draw(g, w, h, t, S, A) {
      r7a_draw64(g, w, h, t, S, A);
    }
  },
  {
    n: 65,
    name: "Rain Bay",
    line: "A teal city across the bay on a rainy night: fine rain, rings dotting the water, blurred reflections and low mist drifting by.",
    draw(g, w, h, t, S, A) {
      r7a_draw65(g, w, h, t, S, A);
    }
  },
  {
    n: 66,
    name: "Coral Tide",
    line: "A coral sun sinks between the towers of a detailed skyline, its rose glow mirrored in rippling water under a deep blue night.",
    draw(g, w, h, t, S, A) {
      let u = w / 1280, y0 = Math.round(h * 0.63), D = h - y0, sx = w * 0.7, sr = h * 0.04, sy = y0 - sr * 0.75, x = r3b_begin(g, w, h, S), d = S.dd;
      if (S.k !== w + "x" + h) {
        S.k = w + "x" + h;
        let [sk, s] = r2b_layer(w, y0 + 2, d);
        vgrad(s, w, y0 + 2, [[0, "#020620"], [0.3, "#081446"], [0.5, "#18206e"], [0.62, "#38227e"], [0.74, "#7a2884"], [0.84, "#d23a80"], [0.92, "#ff5a68"], [0.97, "#ff8a5e"], [1, "#ffb26e"]]), s.save(), s.globalCompositeOperation = "lighter", s.translate(sx, y0), s.scale(3, 1), glow(s, 0, 0, h * 0.4, "#ff3e66", 0.3), glow(s, 0, 0, h * 0.15, "#ffb070", 0.42), s.restore(), s.save(), s.globalCompositeOperation = "lighter", s.translate(w * 0.22, y0), s.scale(3.5, 1), glow(s, 0, 0, h * 0.2, "#d0407a", 0.14), s.restore(), r2b_stars(s, w, 0, y0 * 0.4, Math.round(60 + 180 * u), 71, u, { mp: 8, fadeY: (y) => 1 - y / (y0 * 0.4), a: 0.5 }), S.sky = sk;
        let sd = Math.ceil(sr * 4 * d), sc = r2b_cv(sd, sd), q = sc.getContext("2d"), rg = q.createRadialGradient(sd / 2, sd / 2, 0, sd / 2, sd / 2, sd / 2);
        rg.addColorStop(0, "rgba(255,246,226,1)"), rg.addColorStop(0.3, "rgba(255,214,170,1)"), rg.addColorStop(0.42, "rgba(255,150,110,.75)"), rg.addColorStop(0.6, "rgba(255,96,96,.25)"), rg.addColorStop(1, "rgba(255,100,100,0)"), q.fillStyle = rg, q.fillRect(0, 0, sd, sd), S.sun = sc, S.cl = [r2a_clouds(320, 40, 4.1, { sc: 6, sy: 1.3, cover: 0.5, soft: 1, top: "#0a0a2a", bot: "#4a2050", a: 0.75, env: 1, lp: 1.2 }), r2a_clouds(320, 28, 8.7, { sc: 8, sy: 1, cover: 0.42, soft: 0.9, top: "#4a2460", bot: "#ffa08a", a: 0.62, env: 1, lp: 0.9 })], S.gl = r4b_glints(240, sx, y0, h, sr * 1.2, 0.32, 17), S.wv = r4b_crests(w, D, u, sx, 560, "#ffcfb4", "#7a6a9e", 23), S.t1 = null, S.C = null;
      } else if (S.t1 == null) {
        S.t1 = t, S.n1 = 0;
        let prof = (xn) => (1 - 0.8 * Math.exp(-Math.pow((xn - 0.7) / 0.035, 2))) * (0.18 + 0.82 * Math.max(Math.exp(-Math.pow((xn - 0.3) / 0.12, 2)), 0.8 * Math.exp(-Math.pow((xn - 0.82) / 0.09, 2)), 0.35 * Math.exp(-Math.pow((xn - 0.56) / 0.06, 2))));
        S.C = r6b_city(w, Math.max(0, Math.floor(y0 - 340 * u)), y0 + 1, u, { d, lfMax: 0.74, noBand: 1, flickN: 24, vp: 0.58, body: "#0d0a14", body2: "#1a1424", glass: "#0c0c20", rim: "#f0a8c8", tex: "#6a5a88", texA: 0.45, bh: 170, prof, soft: 0.32, mergePx: 0, minPx: 1.5, styles: [0.06, 1.3, 1.1, 0.6, 0.12], layers: [
          { seed: 51, base: y0, hmin: 8, hmax: 90, wmin: 7, wmax: 17, fog: "#946a98", fogA: 0.72, cell: 1, lit: 0.6, bright: 0.62, cluster: 0.5, st0: 0.5, st1: 0.5, haze: { col: "#d07898", a: 0.7, h: 26, all: 0.12 } },
          { seed: 53, base: y0, hmin: 12, hmax: 165, pow: 1.6, wmin: 8, wmax: 22, fog: "#644c80", fogA: 0.52, cell: 1.2, lit: 0.62, bright: 0.75, cluster: 0.7, st0: 0.45, st1: 0.55, haze: { col: "#b06890", a: 0.6, h: 34, all: 0.05 } },
          { seed: 57, base: y0, hmin: 14, hmax: 245, pow: 1.8, wmin: 10, wmax: 28, fog: "#3c3062", fogA: 0.32, cell: 1.45, lit: 0.72, bright: 1, side: 0.15, cluster: 0.9, st0: 0.35, st1: 0.6, haze: { col: "#804874", a: 0.5, h: 40 } },
          { seed: 63, base: y0, hmin: 16, hmax: 330, pow: 2.1, wmin: 12, wmax: 36, fog: "#1e1a32", fogA: 0.12, cell: 1.8, lit: 0.78, bright: 1.2, side: 0.2, cluster: 1, st0: 0.5, st1: 0.9, flick: 1, haze: { col: "#4e2a52", a: 0.4, h: 46 } },
          {
            seed: 67,
            base: y0,
            hmin: 5,
            hmax: 40,
            wmin: 14,
            wmax: 42,
            fog: "#100c18",
            fogA: 0.04,
            cell: 2,
            lit: 0.6,
            bright: 1,
            up: 0.3,
            st0: 0.6,
            styles: [0.05, 1, 1.4, 0.2, 0.1],
            after: (c, lit) => {
              let R = r2a_rand(6.7);
              for (let X = 0; X < w; X += (4 + 9 * R()) * u) lit(R() < 0.65 ? "#ffc477" : "#f4f0ff", 0.85, X, y0 - 1.6 * u, 1.3 * u, 1.3 * u);
            }
          }
        ] }), S.RB = r6b_reflB(S.C, w, y0, D, 0.5, 0.5, 0.74, [1.12]), S.RL = r6b_reflL(S.C, w, y0, D, 0.55, 0.5, 1, { m1: 0.9, sm: 0.55, len: 0.55, col: 1.1 }), S.rm = r7b_ripMask(256, Math.max(32, Math.ceil(D * 0.5)), 1100, 56);
        let rw = Math.ceil(w * 0.4), rh = Math.ceil(D * 0.35), SR = r2b_cv(rw, rh), q = SR.getContext("2d"), ks = rh / D;
        q.setTransform(rw / w, 0, 0, -ks, 0, y0 * ks), q.drawImage(S.sky, 0, 0, w, y0 + 2), q.drawImage(S.sun, sx - sr * 2, sy - sr * 2, sr * 4, sr * 4), S.SR = r6b_down(SR, 1), S.mi = r2a_clouds(256, 24, 5.3, { sc: 6, sy: 1.2, cover: 0.6, soft: 1.2, top: "#c86890", bot: "#f088a0", a: 0.5, env: 1 });
      }
      let fd = r3b_fade(S, t), sb = 0.94 + 0.08 * A.bass;
      r3b_cam(x, w, h, t, 0.05, 0.03), x.drawImage(S.sky, 0, 0, w, y0 + 2), S.cl && (r2a_tile(x, S.cl[0], t * 3 * u, y0 - h * 0.5, w * 1.5, h * 0.16, 0.75 * fd), r2a_tile(x, S.cl[1], -t * 2 * u + w * 0.3, y0 - h * 0.3, w * 1.3, h * 0.1, 0.72 * fd)), x.save(), x.globalCompositeOperation = "lighter", x.translate(sx, y0), x.scale(2.6, 1), glow(x, 0, 0, h * 0.32, "#ff4a6c", 0.32 * sb), glow(x, 0, -sr * 0.4, h * 0.11, "#ffb07c", 0.42 * sb), x.restore(), x.save(), x.beginPath(), x.rect(0, 0, w, y0), x.clip(), x.globalCompositeOperation = "lighter", x.drawImage(S.sun, sx - sr * 2, sy - sr * 2, sr * 4, sr * 4), x.restore(), S.cl && r2a_tile(x, S.cl[1], t * 1.5 * u + w * 0.7, y0 - h * 0.11, w * 1.1, h * 0.05, 0.42 * fd);
      let hz = x.createLinearGradient(0, y0 - h * 0.16, 0, y0);
      hz.addColorStop(0, "rgba(240,90,120,0)"), hz.addColorStop(1, "rgba(255,120,120,.4)"), x.fillStyle = hz, x.fillRect(0, y0 - h * 0.16, w, h * 0.16), S.C && (r5b_drawCity(x, S.C, w, fd, 0.32, 0.58, 0.38), x.globalAlpha = fd, r2a_flicker(x, S.C, t), x.globalAlpha = 1, r2a_beacons(x, S.C, t, u, fd * 0.8), x.save(), x.globalCompositeOperation = "screen", r2a_tile(x, S.mi, t * 5 * u, y0 - h * 0.06, w * 1.4, h * 0.07, 0.35 * fd), r2a_tile(x, S.mi, -t * 3 * u + w * 0.5, y0 - h * 0.035, w * 1.2, h * 0.05, 0.3 * fd), x.restore());
      let wg = x.createLinearGradient(0, y0, 0, h);
      wg.addColorStop(0, "#5e2a66"), wg.addColorStop(0.12, "#2e1848"), wg.addColorStop(0.45, "#100a28"), wg.addColorStop(1, "#030208"), x.fillStyle = wg, x.fillRect(0, y0, w, D + 2), S.SR && r6b_water(x, S, w, y0, D, t, u, { rx: 0.5, ry: 0.6, maxR: 190, base: [{ R: S.SR, a: 0.45 * fd, amp: 3.2 }, { R: S.RB, a: fd, amp: 3 }], light: [{ R: S.RL, a: fd, amp: 3.2, sp: 0.8, brk: 0.34 }], mask: S.rm, ma: 0.75, la: 1.5 }), x.save(), x.globalCompositeOperation = "lighter", x.save(), x.translate(sx, y0), x.scale(0.22, 1), glow(x, 0, D * 0.2, D * 1.1, "#ff8a6c", 0.34 * sb), x.restore(), S.wv && r3b_wob(x, S.wv, y0, h, w, t, u, 3, 30, 0.8, 0.6 * fd), r4b_drawGlints(x, S.gl, t * 1.4, u, "#ffc49a", 0.3, 1.1 + 0.2 * A.bass), x.restore();
      let fz = x.createLinearGradient(0, y0 - 2, 0, y0 + D * 0.22);
      fz.addColorStop(0, "rgba(200,100,170,.26)"), fz.addColorStop(1, "rgba(60,20,80,0)"), x.fillStyle = fz, x.fillRect(0, y0 - 2, w, D * 0.22), x.restore(), r7b_post(g, w, h, t, S, A, { col: r4b_vg([[0, "#3a58e8"], [0.35, "#5056f0"], [0.53, "#b84cd8"], [0.62, "#ff4a86"], [0.68, "#ff5a7a"], [0.76, "#c050d0"], [1, "#4a50d8"]]), ga: 0.5, bga: 0.42, con: 0.26, cd: 0.22, bd: 0.32, bl: 0.46, bl2: 0.5, vig: 0.7, gr: 0.05 });
    }
  },
  {
    n: 67,
    name: "Veiled Moon",
    line: "A small moon softens and brightens as thin silver cloud veils drift across it, above a wide glittering city on a calm blue bay.",
    draw(g, w, h, t, S, A) {
      let u = w / 1280, hy = Math.round(h * 0.6), mx = w * 0.775, my = h * 0.19, mr = 22 * u, D = h - hy, x = r3b_begin(g, w, h, S), d = S.dd;
      if (S.k !== w + "x" + h) {
        S.k = w + "x" + h;
        let [sk, s] = r2b_layer(w, hy + 2, d);
        vgrad(s, w, hy + 2, [[0, "#01040c"], [0.4, "#04102a"], [0.75, "#0c2246"], [1, "#1a3a62"]]), glow(s, mx, my, w * 0.34, "#2a4c80", 0.3), s.save(), s.translate(w * 0.4, hy), s.scale(3.2, 1), glow(s, 0, 0, h * 0.2, "#5a6a90", 0.3), s.restore(), r2b_stars(s, w, 0, hy * 0.9, Math.round(110 + 330 * u), 37, u, { mp: 7, skip: (X, Y) => Math.hypot(X - mx, Y - my) < mr * 5, fadeY: (Y) => 1 - 0.75 * Y / hy, a: 0.75 }), S.sky = sk, S.moon = r2b_moon(mr * d), S.sea = r5b_seaInit(w, h, hy, mx, my, d, { hz: [0.08, 0.15, 0.27], zn: [0.01, 0.022, 0.05], hk: 0.7, mI: 3.2, sp: 700 }), S.gl = r4b_glints(200, mx, hy, h, 8 * u, 0.26, 5), S.V = [
          { sp0: [384, 36, 3.1, 10, -0.22, 0.4, 0.4], y: my - h * 0.1, h: h * 0.2, W: w * 2.4, o: 0.1, sp: 7, a0: 0.85 },
          { sp0: [384, 32, 7.7, 11, 0.08, 0.28, 0.5], y: h * 0, h: h * 0.17, W: w * 2.6, o: 0.55, sp: 1.5, a0: 0.75 },
          { sp0: [320, 30, 12.4, 9, 0.12, 0.3, 0.55], y: h * 0.3, h: h * 0.14, W: w * 2.3, o: 0.3, sp: 3.2, a0: 0.7 },
          { sp0: [352, 28, 19.9, 10, 0.1, 0.3, 0.5], y: my + h * 0.02, h: h * 0.1, W: w * 2.5, o: 0.8, sp: 2.8, a0: 0.5 }
        ];
        {
          let m = S.moon, D2 = Math.ceil(m.width * 2.2), P = r2b_cv(D2, D2), c = r2b_cv(D2, D2), q = c.getContext("2d"), o2 = (D2 - m.width) / 2;
          P.getContext("2d").drawImage(m, o2, o2), q.imageSmoothingEnabled = !0, q.drawImage(r6b_down(P, 8, 8), 0, 0, D2, D2), q.globalAlpha = 0.65, q.drawImage(r6b_down(P, 2, 2), 0, 0, D2, D2), q.globalAlpha = 1, q.drawImage(r6b_down(P, 4, 4), 0, 0, D2, D2), S.moonB = c;
        }
        let mk = (v) => {
          let a = v.sp0;
          v.V = r7b_veil(a[0], a[1], a[2], a[3], a[4], a[5], a[6]), v.c = v.V.c;
        };
        mk(S.V[0]), mk(S.V[1]), S.t1 = null, S.C = null;
      } else if (S.t1 == null) {
        S.t1 = t, S.n1 = 0;
        for (let v of S.V) if (!v.V) {
          let a = v.sp0;
          v.V = r7b_veil(a[0], a[1], a[2], a[3], a[4], a[5], a[6]), v.c = v.V.c, v.late = 1;
        }
        let prof = (xn) => 0.15 + 0.85 * Math.max(Math.exp(-Math.pow((xn - 0.26) / 0.11, 2)), 0.78 * Math.exp(-Math.pow((xn - 0.55) / 0.08, 2)), 0.4 * Math.exp(-Math.pow((xn - 0.94) / 0.05, 2)));
        S.C = r6b_city(w, Math.max(0, Math.floor(hy - 320 * u)), hy + 1, u, { d, lfMax: 0.7, noBand: 1, mergePx: 0, minPx: 1.4, flickN: 20, vp: 0.45, body: "#090c14", body2: "#121620", glass: "#08101c", rim: "#9ab4e0", tex: "#34466a", texA: 0.5, bh: 120, prof, soft: 0.3, styles: [0, 1.3, 1, 0.7, 0.2], layers: [
          { seed: 81, base: hy, hmin: 3, hmax: 28, wmin: 5, wmax: 14, fog: "#4a5e84", fogA: 0.68, cell: 0.9, lit: 0.7, bright: 0.8, cluster: 0.5, st0: 0.35, x0: -0.02, x1: 1.02, haze: { col: "#6a84b0", a: 0.6, h: 10, all: 0.12 } },
          { seed: 83, base: hy, hmin: 7, hmax: 145, pow: 1.7, wmin: 6, wmax: 18, fog: "#34466a", fogA: 0.46, cell: 1, lit: 0.72, bright: 0.92, cluster: 0.85, st0: 0.4, haze: { col: "#4a6290", a: 0.5, h: 24, all: 0.05 } },
          { seed: 85, base: hy, hmin: 9, hmax: 240, pow: 2, wmin: 8, wmax: 25, fog: "#1c2842", fogA: 0.26, cell: 1.2, lit: 0.76, bright: 1.02, side: 0.15, cluster: 1, st0: 0.5, st1: 0.8, flick: 1, haze: { col: "#34486c", a: 0.5, h: 30 } },
          {
            seed: 87,
            base: hy,
            hmin: 3,
            hmax: 24,
            wmin: 10,
            wmax: 30,
            fog: "#0e1420",
            fogA: 0.1,
            cell: 1.4,
            lit: 0.6,
            bright: 0.95,
            up: 0.25,
            st0: 0.6,
            styles: [0, 1, 1.4, 0.2, 0.1],
            after: (c, lit) => {
              let R = r2a_rand(8.7);
              for (let X = 0; X < w; X += (3 + 8 * R()) * u) lit(R() < 0.6 ? "#ffc47a" : "#eef2ff", 0.85, X, hy - 1.4 * u, 1.1 * u, 1.1 * u);
            }
          }
        ] }), S.RB = r6b_reflB(S.C, w, hy, D, 0.5, 0.4, 0.8, [1.2]), S.RL = r6b_reflL(S.C, w, hy, D, 0.55, 0.4, 0.95, { m1: 0.75, len: 0.8, col: 1.8 }), S.rm = r7b_ripMask(256, Math.max(32, Math.ceil(D * 0.5)), 900, 57);
      }
      let fd = r3b_fade(S, t);
      r3b_cam(x, w, h, t, 0.05, 0.03), x.drawImage(S.sky, 0, 0, w, hy + 2), x.save(), x.globalCompositeOperation = "lighter", glow(x, mx, my, mr * 9, "#5a78aa", 0.16 + 0.04 * A.bass), glow(x, mx, my, mr * 3, "#c8d6ee", 0.2 + 0.04 * A.bass), x.restore();
      for (let v of S.V)
        v.k = v.V ? v.late ? fd : 1 : 0, v.a = v.a0 * v.k;
      let vd = (r7b_veilAt(S.V, mx - mr * 0.6, my, w, t, u) + r7b_veilAt(S.V, mx, my, w, t, u) + r7b_veilAt(S.V, mx + mr * 0.6, my, w, t, u) + r7b_veilAt(S.V, mx, my - mr * 0.6, w, t, u) + r7b_veilAt(S.V, mx, my + mr * 0.6, w, t, u)) / 5, sf = clamp(vd * 2.4, 0, 1);
      {
        let mw = S.moon.width / d, bw2 = S.moonB.width / d;
        x.globalAlpha = 0.94 * (1 - 0.75 * sf), x.drawImage(S.moon, mx - mw / 2, my - mw / 2, mw, mw), x.globalAlpha = 0.78 * sf, x.drawImage(S.moonB, mx - bw2 / 2, my - bw2 / 2, bw2, bw2), x.globalAlpha = 1, x.save(), x.globalCompositeOperation = "lighter", glow(x, mx, my, mr * 4.5, "#b4c6e8", 0.15 * sf), x.restore();
      }
      S.V && (r6b_veils(x, S, w, hy, t, u, mx, my, S.V, [[0, "rgba(236,242,255,1)"], [0.05, "rgba(214,226,246,1)"], [0.14, "rgba(150,172,212,1)"], [0.32, "rgba(84,104,146,1)"], [0.6, "rgba(52,70,108,1)"], [1, "rgba(40,56,90,1)"]], 0.62 * fd), x.save(), x.globalCompositeOperation = "lighter", glow(x, mx, my, mr * 5, "#a8bce0", 0.16 * fd), x.restore()), x.save(), x.globalCompositeOperation = "lighter";
      for (let [cx, k] of [[0.26, 1], [0.55, 0.8], [0.94, 0.4]])
        x.save(), x.translate(w * cx, hy), x.scale(3, 1), glow(x, 0, 0, h * 0.11 * k + h * 0.03, "#9ab0d8", 0.2 * fd * (0.95 + 0.1 * A.bass)), x.restore();
      x.restore();
      let hz = x.createLinearGradient(0, hy - h * 0.07, 0, hy + h * 0.03);
      hz.addColorStop(0, "rgba(60,80,112,0)"), hz.addColorStop(0.7, "rgba(70,92,126,.34)"), hz.addColorStop(1, "rgba(60,80,112,0)"), x.fillStyle = hz, x.fillRect(0, hy - h * 0.07, w, h * 0.1), r5b_seaDraw(x, S.sea, w, h, hy, t, A), S.C && (r5b_drawCity(x, S.C, w, fd, 0.22, 0.45, 0.32), x.globalAlpha = fd, r2a_flicker(x, S.C, t), x.globalAlpha = 1, r2a_beacons(x, S.C, t, u, fd * 0.8), r6b_water(x, S, w, hy, D, t, u, { ry: 0.55, maxR: 180, base: [{ R: S.RB, a: 0.55 * fd, amp: 2.4 }], light: [{ R: S.RL, a: fd, amp: 2.6, brk: 0.28 }], mask: S.rm, ma: 0.7, la: 1.05 })), x.save(), x.globalCompositeOperation = "lighter", x.save(), x.translate(mx, hy), x.scale(0.16, 1), glow(x, 0, D * 0.25, D * 1.05, "#9ab4e0", 0.14 + 0.04 * A.bass), x.restore(), r4b_drawGlints(x, S.gl, t * 2, u, "#f4f8ff", 0.72, 0.8 + 0.25 * A.hat), x.restore();
      let fz = x.createLinearGradient(0, hy - 1, 0, hy + D * 0.12);
      fz.addColorStop(0, "rgba(90,110,150,.28)"), fz.addColorStop(1, "rgba(40,60,90,0)"), x.fillStyle = fz, x.fillRect(0, hy - 1, w, D * 0.12), x.restore(), r7b_post(g, w, h, t, S, A, { col: r4b_vg([[0, "#2a7cff"], [0.55, "#2c96ff"], [1, "#2470f0"]]), ga: 0.6, bga: 0.55, con: 0.24, cd: 0.2, bd: 0.26, bl: 0.55, bl2: 0.5, vig: 0.7, gr: 0.045 });
    }
  },
  {
    n: 69,
    name: "Teal Strait",
    line: "Teal northern lights and a small moon over the open sea, a glowing city on the far shore and the aurora shimmering across the waves.",
    draw(g, w, h, t, S, A) {
      let u = w / 1280, hy = Math.round(h * 0.6), mx = w * 0.8, my = h * 0.17, mr = 34 * u, D = h - hy, x = r3b_begin(g, w, h, S), d = S.dd;
      if (S.k !== w + "x" + h) {
        S.k = w + "x" + h;
        let [sk, s] = r2b_layer(w, hy + 2, d);
        vgrad(s, w, hy + 2, [[0, "#01040a"], [0.45, "#03101c"], [0.8, "#0a2232"], [1, "#173848"]]), glow(s, mx, my, w * 0.26, "#244a6a", 0.28);
        {
          let ag = s.createLinearGradient(0, hy * 0.3, 0, hy);
          ag.addColorStop(0, "rgba(30,110,100,0)"), ag.addColorStop(0.6, "rgba(30,110,100,.1)"), ag.addColorStop(1, "rgba(40,120,110,.22)"), s.fillStyle = ag, s.fillRect(0, 0, w, hy + 2);
        }
        r2b_stars(s, w, 0, hy * 0.92, Math.round(260 + 700 * u), 43, u, { mp: 7, skip: (X, Y) => Math.hypot(X - mx, Y - my) < mr * 4, fadeY: (Y) => 1 - 0.6 * Y / hy, a: 0.85 }), S.sky = sk, S.moon = r2b_moon(mr * d), S.sea = r5b_seaInit(w, h, hy, mx, my, d, { res: 0.3, max: 400, sp: 520, hz: [0.1, 0.22, 0.3], zn: [0.016, 0.042, 0.066], hk: 0.95, mI: 3.6 }), S.sea.vs = 0.7, S.aur = {}, S.ab = clamp(Math.round(w * d * 0.26), 128, 320), S.abh = Math.max(16, Math.round(S.ab * hy / w)), S.afh = Math.max(4, Math.ceil(S.abh * D / hy)), S.af = r2b_cv(S.ab, S.afh), S.afx = S.af.getContext("2d"), S.t1 = null, S.C = null;
      } else if (S.t1 == null) {
        S.t1 = t, S.n1 = 0;
        let prof = (xn) => 0.16 + 0.84 * Math.max(Math.exp(-Math.pow((xn - 0.3) / 0.11, 2)), 0.72 * Math.exp(-Math.pow((xn - 0.58) / 0.08, 2)), 0.45 * Math.exp(-Math.pow((xn - 0.9) / 0.05, 2)));
        S.C = r6b_city(w, Math.max(0, Math.floor(hy - 300 * u)), hy + 1, u, { d, lfMax: 0.78, noBand: 1, mergePx: 0, minPx: 1.45, flickN: 16, vp: 0.5, body: "#080c12", body2: "#10161c", glass: "#08121a", rim: "#8ac4d4", tex: "#2c4a5a", texA: 0.5, bh: 110, prof, soft: 0.3, styles: [0, 1.3, 1, 0.6, 0.2], layers: [
          { seed: 91, base: hy, hmin: 3, hmax: 30, wmin: 5, wmax: 13, fog: "#3c6478", fogA: 0.58, cell: 0.95, lit: 0.76, bright: 1, cluster: 0.6, st0: 0.35, x0: -0.02, x1: 1.02, haze: { col: "#5a8aa0", a: 0.6, h: 11, all: 0.1 } },
          { seed: 93, base: hy, hmin: 6, hmax: 175, pow: 1.7, wmin: 7, wmax: 20, fog: "#28465a", fogA: 0.34, cell: 1.15, lit: 0.8, bright: 1.2, cluster: 1, st0: 0.45, flick: 1, haze: { col: "#3a6074", a: 0.5, h: 24 } },
          { seed: 95, base: hy, hmin: 8, hmax: 235, pow: 2.1, wmin: 9, wmax: 24, fog: "#162a36", fogA: 0.16, cell: 1.3, lit: 0.8, bright: 1.3, side: 0.15, cluster: 1, st0: 0.6, st1: 0.9, flick: 1, haze: { col: "#2c5062", a: 0.4, h: 28 } },
          {
            seed: 97,
            base: hy,
            hmin: 2,
            hmax: 18,
            wmin: 8,
            wmax: 24,
            fog: "#0c1418",
            fogA: 0.08,
            cell: 1.4,
            lit: 0.66,
            bright: 1.1,
            up: 0.25,
            st0: 0.6,
            styles: [0, 1, 1.4, 0.2, 0.1],
            after: (c, lit) => {
              let R = r2a_rand(9.1);
              for (let X = 0; X < w; X += (2.5 + 7 * R()) * u)
                R() > 0.35 + 0.65 * prof(X / w) || lit(R() < 0.6 ? "#ffc47a" : "#eef2ff", 0.95, X, hy - 1.3 * u, 1.2 * u, 1.2 * u);
            }
          }
        ] }), S.RB = r6b_reflB(S.C, w, hy, D, 0.5, 0.4, 0.8, [1.2]), S.RL = r6b_reflL(S.C, w, hy, D, 0.5, 0.4, 1, { m1: 0.8, len: 0.32, col: 0.45, sm: 0.6 }), S.rm = r7b_ripMask(256, Math.max(32, Math.ceil(D * 0.5)), 800, 59), S.LM = r2b_cv(S.RL.width, S.RL.height), S.lmx = S.LM.getContext("2d");
      }
      let fd = r3b_fade(S, t), br = 1 + 0.12 * A.bass;
      r3b_cam(x, w, h, t, 0.05, 0.03), x.drawImage(S.sky, 0, 0, w, hy + 2);
      let au = r7b_aurQ(S.aur, S.ab, S.abh, t * 1.3, r7b_CU69, { vi: 0.4, mg: 0.25, gl: 0.45, gk: 0.16, ga: 0.18, eb: 0.3, ej2: 0.04, ej3: 0.015, fw: 0.25, hf: 0.4, smax: 2.2, hb: 2, hp: 1, k0: 0.8, gx: 1.25 }, 0.06), P = S.aur.P;
      x.save(), x.globalCompositeOperation = "lighter", r7b_aurDraw(x, S, au, 0, 0, w, hy, 0.95 * br, 0.7), glow(x, mx, my, mr * 6, "#5a8aa8", 0.16 + 0.04 * A.bass), glow(x, mx, my, mr * 2.4, "#cce0ee", 0.2), x.restore();
      {
        let mw = S.moon.width / d;
        x.globalAlpha = 0.85, x.drawImage(S.moon, mx - mw / 2, my - mw / 2, mw, mw), x.globalAlpha = 1;
      }
      x.save(), x.globalCompositeOperation = "lighter";
      for (let [cx, k] of [[0.3, 1], [0.58, 0.75], [0.9, 0.5]])
        x.save(), x.translate(w * cx, hy), x.scale(3, 1), glow(x, 0, 0, h * 0.11 * k + h * 0.025, "#9ac8d8", 0.24 * fd * (0.95 + 0.1 * A.bass)), x.restore();
      x.restore();
      let hz = x.createLinearGradient(0, hy - h * 0.06, 0, hy + h * 0.03);
      hz.addColorStop(0, "rgba(50,90,104,0)"), hz.addColorStop(0.7, "rgba(60,104,118,.3)"), hz.addColorStop(1, "rgba(50,90,104,0)"), x.fillStyle = hz, x.fillRect(0, hy - h * 0.06, w, h * 0.09), r7b_seaDraw(x, S.sea, w, h, hy, t, A, { D: [P.F[0].aid.data, P.F[1].aid.data, P.F[2].aid.data], w: P.w, ab: S.ab, abh: S.abh, gain: 2.4 * br, nf: 0.65 });
      {
        let af = S.afx, ab = S.ab, abh = S.abh, afh = S.afh;
        af.globalCompositeOperation = "source-over", af.setTransform(1, 0, 0, 1, 0, 0), af.clearRect(0, 0, ab, afh), af.setTransform(1, 0, 0, -1, 0, abh), af.globalAlpha = 0.8, af.drawImage(au, 0, 0, ab, abh), af.globalAlpha = 1, af.globalCompositeOperation = "lighter", S.auM && (af.drawImage(S.auM, 0, 0, ab, abh), af.globalAlpha = 0.6, af.drawImage(S.auM, 0, 0, ab, abh), af.globalAlpha = 1), af.globalCompositeOperation = "source-over", af.setTransform(1, 0, 0, 1, 0, 0), af.globalCompositeOperation = "destination-in";
        let fg = af.createLinearGradient(0, 0, 0, afh);
        fg.addColorStop(0, "rgba(0,0,0,.95)"), fg.addColorStop(0.5, "rgba(0,0,0,.7)"), fg.addColorStop(1, "rgba(0,0,0,.4)"), af.fillStyle = fg, af.fillRect(0, 0, ab, afh), af.globalCompositeOperation = "source-over";
      }
      if (S.C) {
        r5b_drawCity(x, S.C, w, fd, 0.3, 0.6, 0.42), x.globalAlpha = fd, r2a_flicker(x, S.C, t), x.globalAlpha = 1, r2a_beacons(x, S.C, t, u, fd * 0.85);
        let lm = S.lmx;
        lm.globalCompositeOperation = "copy", lm.globalAlpha = fd, lm.drawImage(S.RL, 0, 0), lm.globalCompositeOperation = "lighter", r6b_add(lm, S.af, 0, 0, S.LM.width, S.LM.height, 1.5 * br * fd), lm.globalAlpha = 1, lm.globalCompositeOperation = "source-over", r6b_water(x, S, w, hy, D, t, u, { rx: 0.5, ry: 0.5, maxR: 170, base: [{ R: S.RB, a: 0.5 * fd, amp: 2.2 }], light: [{ R: S.LM, a: 1, amp: 3.4, sp: 0.65, brk: 0.28 }], mask: S.rm, ma: 0.6, la: 1.1 });
      }
      x.restore(), r7b_post(g, w, h, t, S, A, { col: r4b_vg([[0, "#18dcc6"], [0.55, "#1ab8dc"], [1, "#1a88f0"]]), ga: 0.66, bga: 0.62, con: 0.28, cd: 0.22, bd: 0.22, bl: 0.5, bl2: 0.46, vig: 0.7, gr: 0.045 });
    }
  },
  {
    n: 70,
    name: "Gilded Bay",
    line: "A soft curved aurora in teal and violet over a still bay, a city of glowing amber windows mirrored in the calm water.",
    draw(g, w, h, t, S, A) {
      let u = w / 1280, hy = Math.round(h * 0.6), D = h - hy, x = r3b_begin(g, w, h, S), d = S.dd;
      if (S.k !== w + "x" + h) {
        S.k = w + "x" + h, S.cw = Math.ceil(w * d / 2), S.ch = Math.ceil(hy * d / 2), S.grad = r2b_cv(S.cw, S.ch);
        {
          let q2 = S.grad.getContext("2d");
          q2.scale(S.cw / w, S.ch / hy), vgrad(q2, w, hy, [[0, "#06030f"], [0.35, "#0a0820"], [0.7, "#101a34"], [1, "#1c3444"]]);
          let ag = q2.createLinearGradient(0, hy * 0.3, 0, hy);
          ag.addColorStop(0, "rgba(40,110,120,0)"), ag.addColorStop(1, "rgba(60,130,140,.22)"), q2.globalCompositeOperation = "lighter", q2.fillStyle = ag, q2.fillRect(0, 0, w, hy), q2.save(), q2.translate(w * 0.5, hy), q2.scale(3.4, 1), glow(q2, 0, 0, h * 0.2, "#4a7a96", 0.3), q2.restore();
        }
        S.SK = r2b_cv(S.cw, S.ch), S.skx = S.SK.getContext("2d");
        let [st, sx] = r2b_layer(w, hy, d);
        r2b_stars(sx, w, 0, hy * 0.8, Math.round(300 + 800 * u), 59, u, { mp: 7, fadeY: (y) => 1 - Math.pow(y / (hy * 0.8), 1.5), a: 0.8 }), S.stars = st, S.aur = {}, S.ab = clamp(Math.round(w * d * 0.26), 130, 340), S.abh = Math.max(16, Math.round(S.ab * hy / w)), S.t1 = null, S.C = null;
      } else if (S.t1 == null) {
        S.t1 = t, S.n1 = 0;
        let prof = (xn) => 0.2 + 0.8 * Math.max(Math.exp(-Math.pow((xn - 0.32) / 0.12, 2)), 0.85 * Math.exp(-Math.pow((xn - 0.74) / 0.1, 2)));
        S.C = r6b_city(w, Math.max(0, Math.floor(hy - 280 * u)), hy + 1, u, { d, pal: r7b_GOLD, lfMax: 0.9, noBand: 1, mergePx: 0, minPx: 2.5, flickN: 20, vp: 0.52, body: "#0c141c", body2: "#141c24", glass: "#0c1622", rim: "#a8d4e0", rimA: 1.6, tex: "#3a6270", texA: 0.7, bh: 130, prof, soft: 0.25, styles: [0, 1.3, 1.1, 0.6, 0.2], layers: [
          { seed: 21, base: hy, hmin: 4, hmax: 56, wmin: 6, wmax: 15, fog: "#4a7a8c", fogA: 0.6, cell: 1.3, lit: 0.8, bright: 1.25, cluster: 0.5, st0: 0.35, x0: -0.02, x1: 1.02, haze: { col: "#4e8a98", a: 0.6, h: 14, all: 0.1 } },
          { seed: 23, base: hy, hmin: 8, hmax: 150, pow: 1.7, wmin: 8, wmax: 21, fog: "#30566a", fogA: 0.4, cell: 1.9, lit: 0.86, bright: 1.5, up: 0.2, cluster: 0.85, st0: 0.4, haze: { col: "#346a78", a: 0.5, h: 26, all: 0.04 } },
          { seed: 25, base: hy, hmin: 10, hmax: 250, pow: 2, wmin: 10, wmax: 28, fog: "#1c3446", fogA: 0.2, cell: 2.4, lit: 0.9, bright: 1.8, up: 0.3, side: 0.15, cluster: 1, st0: 0.5, st1: 0.8, flick: 1, haze: { col: "#264c5c", a: 0.45, h: 32 } },
          {
            seed: 27,
            base: hy,
            hmin: 3,
            hmax: 24,
            wmin: 10,
            wmax: 30,
            fog: "#0e161e",
            fogA: 0.08,
            cell: 2.2,
            lit: 0.75,
            bright: 1.5,
            up: 0.45,
            st0: 0.6,
            styles: [0, 1, 1.4, 0.2, 0.1],
            after: (c, lit) => {
              let R = r2a_rand(2.7);
              for (let X = 0; X < w; X += (3 + 8 * R()) * u) lit(R() < 0.7 ? "#ffc47a" : "#fff0d8", 0.95, X, hy - 1.6 * u, Math.max(1.6 * u, 1.2), Math.max(1.6 * u, 1.2));
            }
          }
        ] }), S.RB = r6b_reflB(S.C, w, hy, D, 1, 0.5, 0.45, [1.06]), S.RL = r6b_reflL(S.C, w, hy, D, 0.8, 0.5, 1, { m1: 0.9, sm: 0.6, len: 0.7, col: 1.8 });
      }
      let fd = r3b_fade(S, t), br = 1 + 0.12 * A.bass, au = r7b_aurQ(S.aur, S.ab, S.abh, t * 1.2, r7b_CU70, { vi: 0.7, mg: 0.3, gl: 0.5, gk: 0.18, ga: 0.18, eb: 0.3, ej2: 0.04, ej3: 0.015, fw: 0.25, hf: 0.4, smax: 2.4, hb: 2, hp: 1, k0: 0.75, gx: 1.25 }, 0.06), q = S.skx, cw = S.cw, ch = S.ch;
      q.setTransform(1, 0, 0, 1, 0, 0), q.globalCompositeOperation = "source-over", q.globalAlpha = 1, q.drawImage(S.grad, 0, 0), q.globalCompositeOperation = "lighter", q.imageSmoothingEnabled = !0, r7b_aurDraw(q, S, au, 0, 0, cw, ch, 0.95 * br, 0.85), q.globalCompositeOperation = "color", q.globalAlpha = 0.55, q.fillStyle = r4b_vg([[0, "#8a5cf6"], [0.2, "#6a6af0"], [0.42, "#2ad8bc"], [0.85, "#22d0c6"], [1, "#2ab4d6"]])(q, cw, ch), q.fillRect(0, 0, cw, ch), q.globalAlpha = 1, q.globalCompositeOperation = "source-over", r3b_cam(x, w, h, t, 0.04, 0.03), x.drawImage(S.SK, 0, 0, cw, ch, 0, 0, w, hy), x.save(), x.globalCompositeOperation = "lighter", x.drawImage(S.stars, 0, 0, w, hy);
      for (let [cx, k] of [[0.32, 1], [0.74, 0.85]])
        x.save(), x.translate(w * cx, hy), x.scale(3, 1), glow(x, 0, 0, h * 0.1 * k + h * 0.03, "#7ab8c8", 0.18 * fd * (0.95 + 0.1 * A.bass)), glow(x, 0, 0, h * 0.05 * k + h * 0.012, "#ffc890", 0.2 * fd), x.restore();
      x.restore();
      let hz = x.createLinearGradient(0, hy - h * 0.08, 0, hy);
      hz.addColorStop(0, "rgba(50,110,120,0)"), hz.addColorStop(1, "rgba(60,124,134,.3)"), x.fillStyle = hz, x.fillRect(0, hy - h * 0.08, w, h * 0.08);
      let wg = x.createLinearGradient(0, hy, 0, h);
      wg.addColorStop(0, "#10202a"), wg.addColorStop(1, "#020508"), x.fillStyle = wg, x.fillRect(0, hy, w, D + 2), S.C && (r5b_drawCity(x, S.C, w, fd, 0.85, 1.05, 0.6), x.globalAlpha = fd, r2a_flicker(x, S.C, t), x.globalAlpha = 1, r2a_beacons(x, S.C, t, u, fd * 0.8)), r6b_water(x, S, w, hy, D, t, u, { rx: 0.6, ry: 0.6, maxR: 220, base: [{ R: S.SK, a: 1, amp: 0.5, sp: 0.6, fl: D / hy, fade: 0.2 }, { R: S.RB, a: 0.94 * fd, amp: 0.7, sp: 0.6 }], light: [{ R: S.RL, a: fd, amp: 0.8, sp: 0.6, brk: 0.22 }], la: 1.1 });
      let lg = x.createLinearGradient(0, hy, 0, h);
      lg.addColorStop(0, "rgba(2,4,10,0)"), lg.addColorStop(0.6, "rgba(2,4,10,.12)"), lg.addColorStop(1, "rgba(1,2,6,.3)"), x.fillStyle = lg, x.fillRect(0, hy, w, D + 2), x.save(), x.globalCompositeOperation = "lighter", x.fillStyle = "#a0e8f0";
      for (let i = 0; i < 10; i++) {
        let k = hash(i * 4.3 + 2), y = hy + D * (0.05 + 0.9 * Math.pow(k, 1.6)), x0 = w * (0.05 + 0.8 * hash(i * 6.1)), L = (40 + 160 * k) * u;
        x.globalAlpha = (0.035 + 0.03 * Math.sin(t * 0.6 + i)) * br, x.fillRect(x0 + Math.sin(t * 0.25 + i) * 10 * u, y, L, Math.max(0.6, 0.8 * u));
      }
      x.restore(), x.globalAlpha = 1, x.restore(), r7b_post(g, w, h, t, S, A, { col: r4b_vg([[0, "#8a5cf6"], [0.12, "#6a6af0"], [0.26, "#2ad8bc"], [0.62, "#22d0c6"], [0.82, "#2ab4d6"], [1, "#6a62f0"]]), ga: 0.2, bga: 0.1, con: 0.16, cd: 0.2, bd: 0.3, bl: 0.55, bl2: 0.5, vig: 0.7, gr: 0.045 });
    }
  },
  {
    n: 71,
    name: "Starburst Strait",
    line: "Soft fireworks bloom on both sides above the lit suspension bridge and moonlit strait, bigger bursts on the strong kicks, mirrored in the water.",
    draw(g, w, h, t, S, A) {
      r8a_draw71(g, w, h, t, S, A);
    }
  },
  {
    n: 72,
    name: "Coral Rain",
    line: "Fine rain falls at dusk over the coral sunset skyline, rings dot the bay and the rose glow smears through rippled reflections under a deep blue sky.",
    draw(g, w, h, t, S, A) {
      r8a_draw72(g, w, h, t, S, A);
    }
  },
  {
    n: 73,
    name: "Snowlit Bay",
    line: "Soft snow drifts at several depths over the bay city, flakes catching the light of a veiled moon above a faint frost haze on the water.",
    draw(g, w, h, t, S, A) {
      r8a_draw73(g, w, h, t, S, A);
    }
  }
];
export {
  SCENES,
  music
};
