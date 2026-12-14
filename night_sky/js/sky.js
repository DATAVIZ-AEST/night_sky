// Realistic night sky on <canvas>, drawn from the real star catalog (d3-celestial / Hipparcos).
// The limiting magnitude decides which real stars are visible: the data controls the sky.

/** Number of catalog stars visible above the horizon at limiting magnitude L (half the sky). */
export function starsVisible(sky, L) {
  let n = 0; for (const s of sky.stars) { if (s[2] <= L) n++; else break; }   // stars are sorted by magnitude
  return Math.round(n / 2);
}

// B–V color index → star color (blue-white hot stars, yellow-orange cool stars)
const BV = [[-0.3, [155, 176, 255]], [0, [202, 216, 255]], [0.4, [248, 247, 255]], [0.8, [255, 244, 232]], [1.2, [255, 210, 161]], [1.7, [255, 181, 108]]];
export function bvColor(bv) {
  if (bv <= BV[0][0]) return BV[0][1];
  for (let i = 1; i < BV.length; i++) if (bv <= BV[i][0]) { const [a, ca] = BV[i - 1], [b, cb] = BV[i], t = (bv - a) / (b - a); return ca.map((v, k) => Math.round(v + (cb[k] - v) * t)); }
  return BV[BV.length - 1][1];
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// sky palette (style guide): night ink → navy; city glow → glow pink / haze
const NIGHT = [8, 11, 32], NIGHT_TOP = [14, 19, 48], BRIGHT_TOP = [44, 48, 96], GLOW = [201, 138, 168], HAZE = [235, 207, 178], AMBER = [233, 169, 58];

/** 0 = city-bright sky (L ≈ 2), 1 = dark sky (L ≈ 4.7) */
export const darkness = L => clamp((L - 2) / 2.7, 0, 1);

/** Mid-sky colour for limiting magnitude L (same tones as drawSky), as [r,g,b]. */
export const skyTone = L => mix(mix(BRIGHT_TOP, GLOW, 0.3), NIGHT_TOP, darkness(L));

const noiseCache = new Map();
function noise(w, h, dpr) {                         // unresolved faint stars + grain, drawn once per size
  const key = `${w}x${h}`; if (noiseCache.has(key)) return noiseCache.get(key);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"), n = Math.round(w * h / (900 * dpr));
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(220,225,255,${Math.random() * 0.5})`; g.fillRect(Math.random() * w, Math.random() * h, dpr * 0.8, dpr * 0.8); }
  noiseCache.set(key, c); return c;
}

/**
 * Draw a sky.
 * opts: limit (limiting magnitude), center [ra, dec], fov (degrees across the width),
 *       lines (constellation lines), labels, grid, horizon (0–1, height of the city glow), lostLines (show lines of stars you can no longer see)
 */
export function drawSky(canvas, sky, opts) {
  const dpr = window.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
  const L = opts.limit, t = darkness(L), [ra0, dec0] = opts.center || [84, 8], fov = opts.fov || 70;

  // 1 · sky background: darker and cleaner as L rises; glow climbs higher as L falls
  const top = mix(BRIGHT_TOP, NIGHT_TOP, t), mid = mix(mix(BRIGHT_TOP, GLOW, 0.25), NIGHT, t);
  const horizon = mix(mix(GLOW, HAZE, 0.35), mix([43, 50, 98], NIGHT, 0.5), t);
  const reach = (opts.horizon ?? 1) * (0.85 - 0.5 * t);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgb(top)); g.addColorStop(clamp(1 - reach, 0, 0.98), rgb(mid)); g.addColorStop(1, rgb(horizon));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  const proj = d3.geoStereographic().reflectX(true).rotate([-ra0, -dec0]).translate([w * (0.5 + (opts.shift?.[0] || 0)), h * (0.5 + (opts.shift?.[1] || 0))])
    .scale(w / (4 * Math.tan((fov * Math.PI / 180) / 4))).clipAngle(110);
  const path = d3.geoPath(proj, ctx);

  // 2 · Milky Way haze, only where the sky is dark enough
  const mwA = clamp((L - 4.2) / 1.6, 0, 1) * 0.05 * (opts.mwBoost || 1);
  if (mwA > 0) {
    ctx.save(); ctx.filter = `blur(${14 * dpr}px)`; ctx.fillStyle = `rgba(190,200,255,${mwA})`;
    for (const level of sky.mw) {                 // one path per brightness level, so the levels stack gently
      ctx.beginPath(); for (const ring of level) path({ type: "Polygon", coordinates: [ring] }); ctx.fill("evenodd");
    }
    ctx.restore();
  }
  // 3 · faint grain of unresolved stars, stronger in dark skies
  ctx.globalAlpha = 0.15 + 0.6 * t; ctx.drawImage(noise(w, h, dpr), 0, 0); ctx.globalAlpha = 1;

  // 4 · grid (the "instrument" layer)
  if (opts.grid) {
    ctx.strokeStyle = "rgba(170,180,220,0.10)"; ctx.lineWidth = dpr * 0.6; ctx.beginPath();
    path(d3.geoGraticule().step([15, 10])()); ctx.stroke();
  }
  // 5 · constellation lines: solid where both ends are visible, faint dotted where the stars are lost
  if (opts.lines || opts.lostLines) {
    const vis = new Map(); for (const s of sky.stars) vis.set(s[0] + "," + s[1], s[2]);
    for (const [cid, segs] of Object.entries(sky.lines)) { if (opts.only && !opts.only.includes(cid)) continue; for (const seg of segs) for (let i = 1; i < seg.length; i++) {
      const a = seg[i - 1], b = seg[i], ma = vis.get(a.join(",")) ?? 3, mb = vis.get(b.join(",")) ?? 3, seen = Math.max(ma, mb) <= L;
      if (!seen && !opts.lostLines) continue;
      ctx.beginPath(); path({ type: "LineString", coordinates: [a, b] });
      ctx.setLineDash(seen ? [] : [2 * dpr, 4 * dpr]);
      ctx.strokeStyle = seen ? "rgba(200,212,255,0.34)" : "rgba(200,212,255,0.14)"; ctx.lineWidth = dpr * 0.8; ctx.stroke();
    } }
    ctx.setLineDash([]);
  }
  // 6 · stars: size and brightness from magnitude, color from B–V, fading out at the limit
  for (const [ra, dec, mag, bv] of sky.stars) {
    if (mag > L + 0.35) break;
    const p = proj([ra, dec]); if (!p || p[0] < -20 || p[0] > w + 20 || p[1] < -20 || p[1] > h + 20) continue;
    const a = clamp((L + 0.35 - mag) / 0.7, 0, 1) * (0.55 + 0.45 * t);
    const r = clamp(3.4 - 0.55 * mag, 0.55, 3.6) * dpr * (opts.starScale || 1), c = bvColor(bv);
    if (mag < 1.6) {                                   // halo for the brightest stars
      const hg = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 5);
      hg.addColorStop(0, rgb(c, 0.35 * a)); hg.addColorStop(1, rgb(c, 0));
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(p[0], p[1], r * 5, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.fillStyle = rgb(c, a); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 2 * Math.PI); ctx.fill();
  }
  // 7 · labels: constellation names (spaced caps) and bright star names (italic)
  if (opts.labels) {
    ctx.textAlign = "center"; ctx.fillStyle = "rgba(230,235,255,0.55)";
    ctx.font = `${11.5 * dpr}px Michroma, sans-serif`;
    for (const [ra, dec, name, rank] of sky.names) { if (rank > 1 || (opts.onlyNames && !opts.onlyNames.includes(name))) continue; const p = proj([ra, dec]); if (p && p[0] > 0 && p[0] < w && p[1] > 0 && p[1] < h * 0.8) ctx.fillText(name.toUpperCase().split("").join(" "), p[0], p[1]); }
    ctx.textAlign = "left"; ctx.font = `italic ${11.5 * dpr}px Questrial, sans-serif`; ctx.fillStyle = "rgba(230,235,255,0.6)";
    for (const [ra, dec, name, mag] of sky.stars_named) { if (mag > Math.min(L, 1.6)) continue; const p = proj([ra, dec]); if (p && p[0] > 0 && p[0] < w - 60 * dpr && p[1] > 0 && p[1] < h * 0.8) ctx.fillText(name, p[0] + 6 * dpr, p[1] + 3 * dpr); }
  }
  return { proj, ctx, dpr, w, h };
}

// ---------- cityscape: real landmark skylines with lit windows and a reflection ----------
import { skyline } from "./skylines.js";

// ---------- painted silhouettes (cities, suburb, desert, farm, forest, Flagstaff, canoe, history) ----------
// Each one is two alpha masks traced from a layered black-and-grey drawing: "all" = every shape, "dark" = how near it is
// (black = front row, grey = rows further back). Front rows take the city colour, back rows a hazy violet.
// Cities also carry a "win" layer (the lit windows Sara drew), whose brightness follows `lights`.
const SIL = {};
try {
  const meta = await fetch(new URL("../img/sil/sil.json", import.meta.url)).then(r => r.json());
  const load = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  await Promise.all(Object.keys(meta).map(async n => {
    const tags = meta[n].glow ? ["all", "dark", "win"] : ["all", "dark"];
    const [a, d, w] = await Promise.all(tags.map(t => load(new URL(`../img/sil/${n}_${t}.png`, import.meta.url))));
    if (a && d) SIL[n] = { ...meta[n], a, d, winImg: w };
  }));
} catch (e) { /* no silhouettes: drawCity falls back to the vector shapes */ }
export const hasSil = n => !!SIL[n];
// cities: three drawings each (near, middle, far). The one used depends on how wide the city is on screen.
const CITY_SIL = {};                                       // (web_v11 used drawn cities here; dropped: the coded buildings keep their windows)
// context around each city, drawn by Sara: landmarks, trees, water and hills on both sides, the centre left free for the buildings
const CTX = { "New York": "ctx_ny", "Los Angeles": "ctx_la", "Chicago": "ctx_chi", "Phoenix": "ctx_phx" };
export const hasContext = n => !!(CTX[n] && SIL[CTX[n]]);
function drawContext(ctx, dpr, name, x, ground, width, scale = 2.6) {
  const id = CTX[name]; if (!id || !SIL[id]) return;
  const CW = ctx.canvas.width / dpr, w = Math.min(width * scale, CW), x0 = x + width / 2 - w / 2;
  // drawn on its own layer, then faded at both ends so a bridge or a tree never ends in a hard cut
  const off = document.createElement("canvas"); off.width = ctx.canvas.width; off.height = ctx.canvas.height;
  const o = off.getContext("2d");
  drawSil(o, dpr, id, x0, ground + 1, w, { tile: false, lights: 0 });
  const L = Math.max(0, x0), R = Math.min(CW, x0 + w), g = o.createLinearGradient(L * dpr, 0, R * dpr, 0);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.07, "rgba(0,0,0,1)"); g.addColorStop(0.93, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
  o.globalCompositeOperation = "destination-in"; o.fillStyle = g; o.fillRect(0, 0, off.width, off.height);
  ctx.drawImage(off, 0, 0);
}
const OLD_H = { suburb: 5.8, desert: 7.5, urban: 14 };
const OVERLAP = { urban: 0.16 };
const ALT = { urban: "urban2" };                           // Sara's two long city drawings, used in turn                            // tiles of the long urban skyline overlap so their low ends don't leave gaps                 // heights of the old vector versions, in skyline units
const baseCache = new Map();
function tinted(name, color, solid = false) {                // the drawing coloured once, at its own resolution
  const key = name + "|" + color.join() + "|" + solid;
  if (baseCache.has(key)) return baseCache.get(key);
  const s = SIL[name], W = s.w, H = s.h;
  const off = document.createElement("canvas"); off.width = W; off.height = H;
  const o = off.getContext("2d"), tmp = document.createElement("canvas"); tmp.width = W; tmp.height = H; const t = tmp.getContext("2d");
  o.drawImage(s.a, 0, 0); o.globalCompositeOperation = "source-in";
  const fg = o.createLinearGradient(0, 0, 0, H); if (solid) { fg.addColorStop(0, "rgba(40,40,80,0.28)"); fg.addColorStop(1, "rgba(20,22,50,0.5)"); } else { fg.addColorStop(0, "rgba(92,78,124,0.8)"); fg.addColorStop(1, "rgba(48,40,74,0.95)"); } o.fillStyle = fg; o.fillRect(0, 0, W, H);
  t.drawImage(s.d, 0, 0); t.globalCompositeOperation = "source-in";
  const ng = t.createLinearGradient(0, 0, 0, H); ng.addColorStop(0, rgb(solid ? color : mix(color, [40, 44, 80], 0.35))); ng.addColorStop(1, rgb(color)); t.fillStyle = ng; t.fillRect(0, 0, W, H);
  o.globalCompositeOperation = "source-over"; o.drawImage(tmp, 0, 0);
  baseCache.set(key, off); return off;
}
/** Draw a painted silhouette standing on y = ground, `width` css px wide. Tiles (mirrored) if the box is much wider than the drawing. */
export function drawSil(ctx, dpr, name, x, ground, width, { lights = 0.3, vScale = 1, seed = 7, color = [6, 8, 22], height = null, reflect = false, tile: canTile = true, solid = false, squash = 1 } = {}) {
  const s = SIL[name]; if (!s) return false;
  const h = height ?? (OLD_H[name] ? OLD_H[name] * width / 100 * vScale * 1.5 : width * s.h / s.w);
  const tw = h * s.w / s.h, n = canTile ? Math.max(1, Math.round(width / (tw * 1.15))) : 1, tile = width / n;
  const hh = h * squash, img = tinted(name, color, solid), Y = (ground - hh) * dpr;
  const paint = (im, alpha = 1) => {
    if (alpha <= 0.01) return;
    ctx.save(); ctx.globalAlpha *= alpha;
    for (let i = 0; i < n; i++) { ctx.save(); if (i % 2) { ctx.translate((x + (i + 1) * tile) * dpr, Y); ctx.scale(-1, 1); } else ctx.translate((x + i * tile) * dpr, Y); const ov = (OVERLAP[name] || 0) * tile * dpr; ctx.drawImage(im, -ov / 2, 0, tile * dpr + ov, hh * dpr); ctx.restore(); }
    ctx.restore();
  };
  if (ALT[name] && SIL[ALT[name]]) {          // long skylines: alternate two different drawings instead of repeating one
    const seq = [ALT[name], name, ALT[name], name, ALT[name]], hs = h * squash, ws = seq.map(n => hs * SIL[n].w / SIL[n].h * 0.9);   // 10 % overlap
    let k = 1; while (ws.slice(0, k).reduce((a, b) => a + b, 0) < width && k < seq.length) k++;
    const sum = ws.slice(0, k).reduce((a, b) => a + b, 0), f = width / sum; let px = x;
    for (let i = 0; i < k; i++) {
      const n = seq[i], s2 = SIL[n], w2 = ws[i] * f, flip = i === 2, ov = w2 / 0.9 * 0.1;
      ctx.save(); if (flip) { ctx.translate((px + w2) * dpr, 0); ctx.scale(-1, 1); } else ctx.translate(px * dpr, 0);
      const Y2 = (ground - hs) * dpr;
      ctx.drawImage(tinted(n, color, solid), -ov / 2 * dpr, Y2, (w2 + ov) * dpr, hs * dpr);
      if (s2.winImg && lights > 0.01) { ctx.globalAlpha *= Math.min(1, lights * 1.15); ctx.drawImage(s2.winImg, -ov / 2 * dpr, Y2, (w2 + ov) * dpr, hs * dpr); }
      ctx.restore(); px += w2;
    }
    return true;
  }
  paint(img);
  if (s.win && s.win.length) {                        // houses: individual windows, lit at random
    const r = (q => () => (q = (q * 16807) % 2147483647) / 2147483647)(seed + 3);
    for (let i = 0; i < n; i++) for (const [wx, wy, ww, wh] of s.win) {
      const p = r(), c = r(); if (p > lights) continue;
      const fx = i % 2 ? 1 - wx - ww : wx;
      ctx.fillStyle = c < 0.75 ? `rgba(${AMBER.join(",")},${0.6 + 0.35 * p})` : `rgba(235,240,255,${0.5 + 0.4 * p})`;
      ctx.fillRect((x + i * tile + fx * tile) * dpr, Y + wy * h * dpr, ww * tile * dpr, wh * h * dpr);
    }
  }
  if (s.winImg) paint(s.winImg, Math.min(1, lights * 1.15));   // drawn windows fade with the lights
  if (reflect) { ctx.save(); ctx.translate(0, 2 * ground * dpr); ctx.scale(1, -1); ctx.globalAlpha *= 0.18; paint(img); ctx.restore(); }
  return true;
}
/** A real city from Sara's drawings: near / middle / far version picked (and cross-faded) by on-screen width. */
function drawCitySil(ctx, dpr, name, x, ground, width, { lights = 0.6, reflect = false, color = [6, 8, 22], hScale = 0.8 } = {}) {
  const id = CITY_SIL[name];
  // 1 = near (≥ 640 px), 2 = middle (≈ 300–640 px), 3 = far (< 300 px), with a soft band between them
  const lvl = width >= 640 ? 1 : width >= 300 ? 1 + (640 - width) / 340 : 2 + Math.min(1, (300 - width) / 120);
  const a = Math.floor(lvl), f = lvl - a, sm = t => t * t * (3 - 2 * t), band = sm(Math.min(1, Math.max(0, (f - 0.6) / 0.4)));
  const one = (k, alpha) => {
    if (alpha <= 0.01 || !SIL[id + k]) return;
    const s = SIL[id + k]; ctx.save(); ctx.globalAlpha *= alpha;
    drawSil(ctx, dpr, id + k, x, ground, width, { lights, color, reflect, height: width * s.h / s.w * hScale, tile: false });
    ctx.restore();
  };
  one(Math.min(3, a), 1 - band); if (a < 3) one(a + 1, band);
}
const winCache = new Map();
/** Draw a city standing on y = ground (css px), `width` css px wide. lights 0–1, reflect = water below. */
export function drawCity(ctx, dpr, name, x, ground, width, { lights = 0.6, vScale = 1, reflect = false, seed = 7, color = [6, 8, 22], line = false, fill = true, context = false, ctxScale = 2.6, ctxAlpha = 1, lineColor = "rgba(244,241,232,0.62)", lineW = 0.9, detail = null } = {}) {
  if (context && ctxAlpha > 0.01) { ctx.save(); ctx.globalAlpha *= ctxAlpha; drawContext(ctx, dpr, name, x, ground, width, ctxScale); ctx.restore(); }
  if (CITY_SIL[name] && SIL[CITY_SIL[name] + "1"]) { drawCitySil(ctx, dpr, name, x, ground, width, { lights, reflect, color }); return; }
  if (SIL[name]) { drawSil(ctx, dpr, name, x, ground, width, { lights, vScale, seed, color, reflect }); return; }
  const sk = skyline(name), sc = width * dpr / 100, X = px => x * dpr + px * sc, Y = py => ground * dpr - py * sc * vScale;
  const shape = new Path2D(), body = new Path2D();     // body = buildings only (no statue, trees, cacti): windows go here
  for (const [k, poly] of [sk.outline, ...(context && hasContext(name) ? [] : sk.extras)].entries()) for (const P of k ? [shape] : [shape, body]) { P.moveTo(X(poly[0][0]), Y(poly[0][1])); for (const [a, b] of poly.slice(1)) P.lineTo(X(a), Y(b)); P.closePath(); }
  const topY = Y(sk.height), g = ctx.createLinearGradient(0, topY, 0, ground * dpr);
  g.addColorStop(0, rgb(mix(color, [40, 44, 80], 0.35))); g.addColorStop(1, rgb(color));
  if (fill) {
  ctx.fillStyle = g; ctx.fill(shape);
  ctx.save(); ctx.clip(shape);                                         // rim light from the sky glow
  ctx.strokeStyle = "rgba(201,138,168,0.25)"; ctx.lineWidth = 1.2 * dpr; ctx.stroke(shape);
  // engraved detail: building edges, floors, pilasters and window frames, only when the city is seen up close.
  // d goes 0 → 1 as the drawing scale grows (css px per skyline unit 4 → 8): far away the detail is lost.
  const d = detail ?? Math.max(0, Math.min(1, (width / 100 - 4) / 4));
  if (line && d > 0.02) drawDetail(ctx, sk, X, Y, sc * vScale, sc, dpr, g, d, seed);
  // windows on a regular grid inside the buildings, lit at random (seeded)
  const key = `${name}|${width}|${vScale}|${dpr}`;
  if (!winCache.has(key)) {
    const pts = [], stepX = 3.2 * dpr, stepY = 5 * dpr, r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(seed);
    for (let yy = topY; yy < ground * dpr - 6 * dpr; yy += stepY) for (let xx = x * dpr; xx < x * dpr + width * dpr; xx += stepX)
      if (ctx.isPointInPath(body, xx, yy) && ctx.isPointInPath(body, xx, yy - 4 * dpr) && ctx.isPointInPath(body, xx - 3 * dpr, yy) && ctx.isPointInPath(body, xx + 3 * dpr, yy) && yy < ground * dpr - 3 * sc) pts.push([xx, yy, r(), r()]);
    winCache.set(key, pts);
  }
  for (const [xx, yy, p, c] of winCache.get(key)) if (p < lights * 0.45) {
    ctx.fillStyle = c < 0.7 ? `rgba(${AMBER.join(",")},${0.55 + 0.4 * p})` : `rgba(235,240,255,${0.5 + 0.4 * p})`;
    ctx.fillRect(xx, yy, 1.4 * dpr, 2.2 * dpr);
  }
  ctx.restore();
  }
  if (line) {                                                         // a fine drawn contour over the dark body (Dec 10 test)
    ctx.save(); ctx.strokeStyle = lineColor; ctx.lineWidth = Math.max(1, lineW * dpr); ctx.lineJoin = "miter"; ctx.stroke(shape); ctx.restore();
  }
  if (reflect) {                                                      // water with a soft, broken reflection
    const depth = Math.min(ctx.canvas.height - ground * dpr, (sk.height * sc * vScale) * 0.6);
    ctx.save(); ctx.translate(0, 2 * ground * dpr); ctx.scale(1, -1); ctx.globalAlpha = 0.22; ctx.fillStyle = "rgba(233,169,58,0.6)"; ctx.fill(shape); ctx.restore();
    const wg = ctx.createLinearGradient(0, ground * dpr, 0, ground * dpr + depth);
    wg.addColorStop(0, "rgba(6,8,22,0.35)"); wg.addColorStop(1, "rgba(6,8,22,0.95)");
    ctx.fillStyle = wg; ctx.fillRect(0, ground * dpr, ctx.canvas.width, depth);
    ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = dpr;
    for (let yy = ground * dpr + 3 * dpr; yy < ground * dpr + depth; yy += 4 * dpr) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(ctx.canvas.width, yy); ctx.stroke(); }
  }
}

function drawDetail(ctx, sk, X, Y, scY, scX, dpr, fillStyle, d, seed) {
  const r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(seed * 31 + 5);
  ctx.save(); ctx.lineWidth = Math.max(0.5, 0.55 * dpr); ctx.lineJoin = "miter";
  const ink = a => `rgba(244,241,232,${a * d})`;
  for (const poly of sk.parts) {
    const xs = poly.map(p => X(p[0])), ys = poly.map(p => Y(p[1]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0;
    const path = new Path2D(); path.moveTo(xs[0], ys[0]); for (let i = 1; i < xs.length; i++) path.lineTo(xs[i], ys[i]); path.closePath();
    ctx.fillStyle = fillStyle; ctx.fill(path);                       // later parts cover the lines of the ones behind
    ctx.strokeStyle = ink(0.42); ctx.stroke(path);
    const kind = r(), rect = poly.length === 4 && w > 9 * dpr && h > 12 * dpr;
    if (!rect) continue;
    ctx.save(); ctx.clip(path); ctx.strokeStyle = ink(0.24); ctx.beginPath();
    const m = Math.max(2 * dpr, w * 0.12);
    if (kind < 0.3) {                                                // pilasters: vertical lines
      const n = Math.max(2, Math.round(w / (3.2 * dpr)));
      for (let i = 1; i < n; i++) { const xx = x0 + w * i / n; ctx.moveTo(xx, y0 + m); ctx.lineTo(xx, y1); }
    } else if (kind < 0.55) {                                        // floors: horizontal bands
      for (let yy = y0 + m; yy < y1 - 2 * dpr; yy += 4.5 * dpr) { ctx.moveTo(x0 + m * 0.6, yy); ctx.lineTo(x1 - m * 0.6, yy); }
    } else if (kind < 0.85) {                                        // window frames on a grid
      const cw = 2.6 * dpr, ch = 3.6 * dpr, gx = 4.2 * dpr, gy = 6 * dpr;
      const cols = Math.floor((w - 2 * m + (gx - cw)) / gx), x00 = x0 + (w - (cols * gx - (gx - cw))) / 2;
      for (let yy = y0 + m; yy + ch < y1 - 3 * dpr; yy += gy) for (let c = 0; c < cols; c++) ctx.rect(x00 + c * gx, yy, cw, ch);
    }
    ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

/**
 * A city with depth (test, Dec 10): light dome behind it, a hazier far skyline, the city itself, and street haze at its base.
 * The dome and the haze grow brighter as the sky gets brighter (lower limiting magnitude L).
 */
export function drawCityDeep(ctx, dpr, name, x, ground, width, { lights = 0.6, vScale = 1, reflect = false, L = 3, near = "fill", farLine = false, dome = true, nearLineColor, nearLineW = 0.9, farLineColor = "rgba(214,200,235,0.45)" , ctxScale = 2.6, ctxAlpha = 1 } = {}) {
  const k = 0.25 + 0.75 * (1 - darkness(L));                 // 1 = very bright city sky, ~0.3 = dark sky
  const cx = (x + width / 2) * dpr, gy = ground * dpr;
  const ellipse = (R, sy, stops) => {                         // soft elliptical light centred on the city's base
    ctx.save(); ctx.translate(cx, gy); ctx.scale(1, sy);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R); for (const [o, c] of stops) g.addColorStop(o, c);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, Math.PI, 2 * Math.PI); ctx.fill(); ctx.restore();
  };
  // 1 · light dome rising from behind the buildings
  if (dome) ellipse(width * 1.5 * dpr, 0.6, [[0, `rgba(233,169,58,${0.42 * k})`], [0.3, `rgba(201,138,168,${0.24 * k})`], [1, "rgba(201,138,168,0)"]]);
  const drawn = CITY_SIL[name] && SIL[CITY_SIL[name] + "1"];      // Sara's drawings already carry their own back rows
  if (!drawn) {
  // 2 · far skyline, lifted toward the sky colour (atmospheric perspective), fading out at both ends
  ctx.save();
  const fade = ctx.createLinearGradient((x - width * 0.45) * dpr, 0, (x + width * 1.45) * dpr, 0);
  fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(0.25, "rgba(0,0,0,1)"); fade.addColorStop(0.75, "rgba(0,0,0,1)"); fade.addColorStop(1, "rgba(0,0,0,0)");
  const off = document.createElement("canvas"); off.width = ctx.canvas.width; off.height = ctx.canvas.height;
  const o = off.getContext("2d");
  drawCity(o, dpr, "generic", x - width * 0.45, ground, width * 1.9, farLine ? { lights: 0, vScale: vScale * 0.4, seed: 23, fill: false, line: true, lineColor: farLineColor } : { lights: 0, vScale: vScale * 0.4, seed: 23, color: [58, 48, 82], line: false });
  o.globalCompositeOperation = "destination-in"; o.fillStyle = fade; o.fillRect(0, 0, off.width, off.height);
  ctx.globalAlpha = 0.9; ctx.drawImage(off, 0, 0); ctx.restore();
  // haze between the far skyline and the city
  ellipse(width * 1.1 * dpr, 0.18, [[0, `rgba(150,120,160,${0.35 * k})`], [1, "rgba(150,120,160,0)"]]);
  // 2b · middle row of buildings, between the far skyline and the city: darker, a few faint windows
  ctx.save(); ctx.globalAlpha = 0.85;
  drawCity(ctx, dpr, "generic", x - width * 0.12, ground, width * 1.24, { lights: lights * 0.25, vScale: vScale * 0.62, seed: 41, color: [30, 26, 54] });
  ctx.restore();
  ellipse(width * 0.9 * dpr, 0.12, [[0, `rgba(150,120,160,${0.28 * k})`], [1, "rgba(150,120,160,0)"]]);
  }
  // 3 · the city itself
  drawCity(ctx, dpr, name, x, ground, width, { context: true, ctxScale, ctxAlpha,  lights, vScale, reflect: reflect && near !== "line", seed: 7, line: near !== "fill", fill: near !== "line", lineW: nearLineW, ...(nearLineColor ? { lineColor: nearLineColor } : {}) });
  // 4 · warm street haze along its base
  ellipse(width * 0.75 * dpr, 0.08, [[0, `rgba(233,169,58,${0.35 * k})`], [1, "rgba(233,169,58,0)"]]);
}
