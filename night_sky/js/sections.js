// Lab page: sections 4–12, each built on the real-sky renderer (sky.js) and the story data.
import { drawSky, drawCity, drawCityDeep, drawSil, hasContext, starsVisible, bvColor, skyTone } from "./sky.js";

const [story, sky] = await Promise.all([fetch("data/story.json").then(r => r.json()), fetch("data/sky.json").then(r => r.json())]);
await document.fonts.ready;

/* ---------- shared ---------- */
const $ = s => document.querySelector(s);
const fmt = d3.format(",");
const CITIES = ["New York", "Chicago", "Los Angeles", "Phoenix"];
const BANDS = ["0-10", "10-25", "25-50", "50-100", "100-150"];
const BKM = { "0-10": [0, 10], "10-25": [10, 25], "25-50": [25, 50], "50-100": [50, 100], "100-150": [100, 150] };
const YEARS = [2010, 2015, 2020, 2025];
const GOAL = 3.5;
const tone = L => { const t = Math.pow(clamp((L - 2) / 2.7, 0, 1), 0.8); return [0, 1, 2].map(i => Math.round([132, 92, 130][i] + ([12, 15, 40][i] - [132, 92, 130][i]) * t)); };
const ring = (c, b) => story.rings.find(r => r.City === c && r.DistanceBand === b);
const bandOf = km => BANDS.find(b => km < BKM[b][1]) || "100-150";
const bandTxt = b => b.replace("-", "–") + " km";
const thin = n => n < 10;
const nStars = L => fmt(starsVisible(sky, L));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const rng = seed => { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const firstAbove = L => { let i = 0; while (i < sky.stars.length && sky.stars[i][2] <= L) i++; return i; };
const KEY = ["Ori", "Tau", "Gem", "Aur", "CMa", "CMi", "Per", "Lep"];
const SKYLINE = { "New York": "New York", Chicago: "Chicago", "Los Angeles": "Los Angeles", Phoenix: "Phoenix" };
const WATER = { "New York": true, Chicago: true };

const redraws = [];
let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => redraws.forEach(run), 150); });
const run = f => { try { f(); } catch (e) { console.error(e); } };
const later = f => { redraws.push(f); requestAnimationFrame(f); };
function fit(c) {
  const dpr = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  return { ctx: c.getContext("2d"), dpr, W, H, w: c.width, h: c.height };
}
function el(tag, attrs = {}, html = "") { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.innerHTML = html; return e; }
/** one catalog star as a dot (same size/colour rules as the sky) */
function dot(ctx, x, y, s, dpr, a = 1, scale = 0.8) {
  const r = clamp(3.4 - 0.55 * s[2], 0.55, 3.6) * dpr * scale, c = bvColor(s[3]);
  ctx.fillStyle = rgb(c, a); ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
}
/** thin data: a pale veil, so a faded sky never reads as a darker (better) sky */
function veil(ctx, w, h) { ctx.fillStyle = "rgba(154,160,184,.17)"; ctx.fillRect(0, 0, w, h); }
/** animate a number from a to b, calling f(v) each frame */
function tween(a, b, ms, f) { if (a === null || a === b) { f(b); return; } const t = d3.timer(e => { const k = Math.min(1, e / ms); f(a + (b - a) * d3.easeCubicInOut(k)); if (k === 1) t.stop(); }); }
/** small sky tile: sky + optional skyline, faded when data are thin */
function tile(c, L, n, { city = "generic", lights = 0.5, center = [84, 4], fov = 70, vScale = 0.7, lines = true } = {}) {
  c.classList.toggle("thin", thin(n));
  later(() => {
    const r = drawSky(c, sky, { limit: L, center, fov, lines, only: KEY, starScale: clamp(c.clientWidth / 520, 0.45, 0.9) }); if (!r) return;
    if (city) drawCity(r.ctx, r.dpr, city, 0, r.h / r.dpr, r.w / r.dpr, { lights, vScale });
    if (thin(n)) veil(r.ctx, r.w, r.h);
  });
}

/* ---------- 04 · HOW FAR DO WE NEED TO GO? ---------- */
{
  const c = $("#farCanvas"), tb = $("#farTable tbody"), btn = $("#farPlay");
  // arms laid out like a map, north up: Chicago to the north, New York east, Phoenix south, Los Angeles west
  const DIR = { Chicago: -Math.PI / 2, "New York": 0, Phoenix: Math.PI / 2, "Los Angeles": Math.PI };
  const STOP = Object.fromEntries(CITIES.map(city => {
    const b = BANDS.find(b => ring(city, b).mag >= GOAL);
    return [city, b ? { band: b, km: (BKM[b][0] + BKM[b][1]) / 2, ...ring(city, b) } : null];
  }));
  // stars in each sector, fixed positions: u = 0…1 across the band's area, a = −1…1 across the sector's angle
  const SPAN = 0.62;                                   // half-angle of each city's sector (rad)
  const DOTS = {};
  CITIES.forEach((city, ci) => {
    const r = rng(101 + ci * 31); DOTS[city] = [];
    for (const b of BANDS) {
      const L = ring(city, b).mag, k = firstAbove(L), [a, z] = BKM[b];
      const area = SPAN * ((z / 150) ** 2 - (a / 150) ** 2);   // share of a reference disc
      const n = Math.round(starsVisible(sky, L) * area * 1.1);
      for (let i = 0; i < n; i++) { const u = r(), km = Math.sqrt(a * a + u * (z * z - a * a)); DOTS[city].push({ km, ang: (r() * 2 - 1) * 0.94, s: sky.stars[Math.floor(r() * k)] }); }
    }
  });
  tb.innerHTML = CITIES.map(city => { const s = STOP[city];
    return `<tr data-c="${city}"><td><b>${city.toUpperCase()}</b></td><td class="hi">${s ? `≈ ${s.km} km` : "not within 150 km"}</td><td>${s ? `${s.mag.toFixed(2)} · ≈ ${nStars(s.mag)} stars` : (() => { const b = BANDS.reduce((a, x) => ring(city, x).mag > ring(city, a).mag ? x : a), r = ring(city, b); return `best ${r.mag.toFixed(2)} (${b === "0-10" ? "downtown" : bandTxt(b)}, ${r.n} sites)`; })()}</td><td>${s ? s.n : "n/a"}</td></tr>`; }).join("");
  let km = 0;
  function draw() {
    const { ctx, dpr, W, H } = fit(c), D = v => v * dpr;
    ctx.fillStyle = "#080B20"; ctx.fillRect(0, 0, c.width, c.height);
    const cx = W / 2, cy = H / 2, R = Math.min(H / 2 - 44, W / 2 - 215), r0 = 6, EXT = 70;   // EXT: how far the "keep going" line runs past 150 km
    const rad = k => r0 + (k / 150) * (R - r0);
    const XY = (k, th) => [D(cx + Math.cos(th) * rad(k)), D(cy + Math.sin(th) * rad(k))];
    for (const city of CITIES) {
      const th = DIR[city], stop = STOP[city], tip = Math.min(km, stop ? stop.km : 150);
      // the sky in each band, as a soft annular sector
      ctx.save(); ctx.filter = `blur(${D(5)}px)`;
      for (const b of BANDS) {
        const [a, z] = BKM[b]; if (a >= tip) break;
        const r = ring(city, b), e = Math.min(z, tip);
        ctx.beginPath(); ctx.arc(D(cx), D(cy), D(rad(e)), th - SPAN, th + SPAN); ctx.arc(D(cx), D(cy), D(rad(a)), th + SPAN, th - SPAN, true); ctx.closePath();
        ctx.fillStyle = rgb(tone(r.mag)); ctx.fill();
        if (thin(r.n)) { ctx.fillStyle = "rgba(154,160,184,.15)"; ctx.fill(); }
      }
      ctx.restore();
      for (const b of BANDS) { const [a, z] = BKM[b], r = ring(city, b); if (!thin(r.n) || a >= tip) continue;     // thin data: dashed outline
        ctx.beginPath(); ctx.arc(D(cx), D(cy), D(rad(Math.min(z, tip))), th - SPAN, th + SPAN); ctx.arc(D(cx), D(cy), D(rad(a)), th + SPAN, th - SPAN, true); ctx.closePath();
        ctx.setLineDash([D(3), D(3)]); ctx.strokeStyle = "rgba(233,169,58,.65)"; ctx.lineWidth = D(1); ctx.stroke(); ctx.setLineDash([]); }
      for (const d of DOTS[city]) if (d.km <= tip) { const [x, y] = XY(d.km, th + d.ang * SPAN); dot(ctx, x, y, d.s, dpr, 0.92, 0.72); }
      // amber drive line + tip
      const [x0, y0] = XY(0, th), [x1, y1] = XY(tip, th);
      ctx.strokeStyle = "#E9A93A"; ctx.lineWidth = D(1.6); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      const reached = stop && km >= stop.km, done = !stop && km >= 150;
      if (stop || km < 150) { ctx.fillStyle = "#E9A93A"; ctx.beginPath(); ctx.arc(x1, y1, D(3.2), 0, 2 * Math.PI); ctx.fill(); }
      if (done) {   // no data past 150 km: the line keeps going and fades out; no end point, because we can't say where the stars come back
        const [xe, ye] = [x1 + D(Math.cos(th) * EXT), y1 + D(Math.sin(th) * EXT)], gl = ctx.createLinearGradient(x1, y1, xe, ye);
        gl.addColorStop(0, "rgba(233,169,58,.9)"); gl.addColorStop(1, "rgba(233,169,58,0)");
        ctx.strokeStyle = gl; ctx.setLineDash([D(4), D(4)]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(xe, ye); ctx.stroke(); ctx.setLineDash([]);
      }
      if (reached) { ctx.strokeStyle = "#E9A93A"; ctx.lineWidth = D(1); ctx.beginPath(); ctx.arc(x1, y1, D(9), 0, 2 * Math.PI); ctx.stroke(); }
      // labels outside the 150 km ring
      const ux = Math.cos(th), uy = Math.sin(th), side = Math.abs(ux) > 0.5, ext = !stop ? EXT : 0, [lx, ly] = [D(cx + ux * (rad(150) + ext)), D(cy + uy * (rad(150) + ext))];
      ctx.textAlign = side ? (ux > 0 ? "left" : "right") : "center";
      const ox = side ? (ux > 0 ? D(14) : -D(14)) : 0, oy = side ? -D(4) : uy < 0 ? -D(30) : D(22);
      ctx.fillStyle = "#F4F1E8"; ctx.font = `${D(13)}px Michroma`; ctx.fillText(city.toUpperCase(), lx + ox, ly + oy);
      ctx.font = `${D(15)}px Questrial`; ctx.fillStyle = reached ? "#E9A93A" : "#9AA0B8";
      ctx.fillText(reached ? `stars return ≈ ${stop.km} km` : done ? "not within 150 km" : `${Math.round(tip)} km`, lx + ox, ly + oy + D(18));
      tb.querySelector(`tr[data-c="${city}"]`).classList.toggle("on", !!(reached || done));
    }
    // instrument rings on top, faint
    ctx.font = `${D(11)}px Michroma`; ctx.textAlign = "left";
    for (const k of [10, 25, 50, 100, 150]) {
      ctx.strokeStyle = "rgba(200,212,255,.16)"; ctx.setLineDash([D(2), D(4)]); ctx.lineWidth = D(0.8);
      ctx.beginPath(); ctx.arc(D(cx), D(cy), D(rad(k)), 0, 2 * Math.PI); ctx.stroke();
      const a = -Math.PI / 4; ctx.fillStyle = "rgba(154,160,184,.8)"; ctx.fillText(k === 150 ? "150 km" : String(k), D(cx + Math.cos(a) * rad(k) + 4), D(cy + Math.sin(a) * rad(k) - 3));
    }
    ctx.setLineDash([]);
    { const nx = cx - rad(150) * Math.cos(Math.PI / 4) - 40, ny = cy - rad(150) * Math.sin(Math.PI / 4) - 10;   // north arrow, top left of the dial (the ring labels sit top right)
      ctx.strokeStyle = "rgba(244,241,232,.7)"; ctx.fillStyle = "rgba(244,241,232,.8)"; ctx.lineWidth = D(1.2);
      ctx.beginPath(); ctx.moveTo(D(nx), D(ny + 16)); ctx.lineTo(D(nx), D(ny - 8)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(D(nx - 4), D(ny - 2)); ctx.lineTo(D(nx), D(ny - 10)); ctx.lineTo(D(nx + 4), D(ny - 2)); ctx.fill();
      ctx.font = `${D(12)}px Michroma`; ctx.textAlign = "center"; ctx.fillText("N", D(nx), D(ny - 16)); }
    const g = ctx.createRadialGradient(D(cx), D(cy), 0, D(cx), D(cy), D(R * 0.22));
    g.addColorStop(0, "rgba(233,169,58,.75)"); g.addColorStop(0.4, "rgba(233,169,58,.18)"); g.addColorStop(1, "rgba(233,169,58,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(D(cx), D(cy), D(R * 0.22), 0, 2 * Math.PI); ctx.fill();
  }
  let timer;
  function play() { timer?.stop(); km = 0; timer = d3.timer(e => { km = Math.min(150, e / 9000 * 150); draw(); if (km >= 150) timer.stop(); }); }
  btn.onclick = play;
  redraws.push(draw); draw();
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { play(); o.disconnect(); } }, { threshold: 0.5 }).observe(c);
}

/* ---------- 05 · EVOLUTION OF THE NIGHT SKY ---------- */
{
  const sec = $("#evolution");
  sec.querySelectorAll(".menu .btn").forEach(b => b.onclick = () => {
    sec.querySelectorAll(".menu .btn").forEach(x => x.classList.toggle("on", x === b));
    $("#evoType").hidden = b.dataset.view !== "type"; $("#evoCity").hidden = b.dataset.view !== "city";
    redraws.forEach(run);
  });
  sec.querySelectorAll("[data-show]").forEach(b => b.onclick = () => {
    const v = document.getElementById(b.dataset.show), show = v.hidden;
    v.hidden = !show; b.textContent = show ? "Go back" : "Show data";
    const skies = b.dataset.show === "evoTypeData" ? [$("#evoStack"), $("#evoYears")] : [$("#evoGrid")];
    skies.forEach(s => s.hidden = show);
    redraws.forEach(run);
  });

  // (a) by type: three skies, one line through the years
  const TYPES = [["Urban", "urban", 0.8, 0.75], ["Suburban", "suburb", 0.4, 1], ["Rural", "desert", 0.08, 1]];
  const val = (t, y) => story.slider_all.find(r => r.PlaceType === t && r.Year === y);
  const stack = $("#evoStack"), handle = $("#evoHandle"), yearsEl = $("#evoYears"), range = $("#evoRange");
  const rows = TYPES.map(([t, skl, lights, vs]) => {
    const row = el("div", { class: "evorow" }, `<div class="lbl"><h3>${t}</h3><div class="m"></div><div class="d"></div></div><canvas></canvas>`);
    stack.append(row); return { t, skl, lights, vs, row, c: row.querySelector("canvas"), L: null };
  });
  YEARS.forEach((y, i) => { const b = el("button", {}, y); b.onclick = () => setYear(i); yearsEl.append(b); });
  let yi = 0;
  const xOf = i => { const cw = stack.clientWidth - 170; return 170 + cw * (i + 0.5) / 4; };
  function paintRow(r, L) {
    const s = drawSky(r.c, sky, { limit: L, center: [84 - 0, 4], fov: 100, lines: true, only: KEY, grid: true }); if (!s) return;
    drawCity(s.ctx, s.dpr, r.skl, 0, s.h / s.dpr, s.w / s.dpr, { lights: r.lights, vScale: r.vs * 0.55, seed: 11 });
    if (r.thin) veil(s.ctx, s.w, s.h);
  }
  function setYear(i) {
    yi = i; range.value = i;
    yearsEl.querySelectorAll("button").forEach((b, k) => { b.classList.toggle("on", k === i); b.style.left = `${xOf(k) - 170}px`; });
    handle.style.left = `${xOf(i)}px`;
    for (const r of rows) {
      const v = val(r.t, YEARS[i]);
      r.row.classList.toggle("thin", (r.thin = thin(v.n)));
      r.row.querySelector(".m").textContent = v.mag.toFixed(2);
      r.row.querySelector(".d").innerHTML = `${YEARS[i]} · ≈ ${nStars(v.mag)} stars<br><span class="${thin(v.n) ? "thinlbl" : ""}">${v.n} sites${thin(v.n) ? " · thin data" : ""}</span>`;
      tween(r.L, v.mag, 650, L => paintRow(r, (r.L = L)));
    }
  }
  const pick = e => { const x = e.clientX - stack.getBoundingClientRect().left, cw = stack.clientWidth - 170; setYear(clamp(Math.floor((x - 170) / cw * 4), 0, 3)); };
  stack.addEventListener("pointerdown", e => { stack.setPointerCapture(e.pointerId); pick(e); });
  stack.addEventListener("pointermove", e => { if (e.buttons) { const before = yi; const x = e.clientX - stack.getBoundingClientRect().left, cw = stack.clientWidth - 170, i = clamp(Math.floor((x - 170) / cw * 4), 0, 3); if (i !== before) setYear(i); } });
  range.oninput = () => setYear(+range.value);
  redraws.push(() => { for (const r of rows) if (r.L) paintRow(r, r.L); setYear(yi); });
  requestAnimationFrame(() => setYear(0));

  /** dot columns: one dot = one star; stars lost since 2010 stay as dim dots */
  function dotChart(c, vals) {
    const { ctx, dpr, W, H } = fit(c), D = v => v * dpr; ctx.clearRect(0, 0, c.width, c.height); if (W < 240) return;
    const base = vals[0] ? starsVisible(sky, vals[0].mag) : 0, colW = W / 4, sz = 7, per = Math.floor((colW - 36) / sz);
    const maxN = Math.max(...vals.map(v => v && v.n >= 3 ? Math.max(base, starsVisible(sky, v.mag)) : 0)), need = Math.ceil(maxN / per) * sz + 80;
    if (Math.abs(c.clientHeight - need) > 2) { c.style.height = need + "px"; return dotChart(c, vals); }
    vals.forEach((v, i) => {
      const x0 = i * colW + 10, yb = H - 34;
      ctx.font = `${D(13)}px Michroma`; ctx.fillStyle = "#9AA0B8"; ctx.textAlign = "left"; ctx.fillText(YEARS[i], D(x0), D(H - 14));
      if (!v || v.n < 3) { ctx.fillStyle = "#9AA0B8"; ctx.font = `${D(14)}px Questrial`; ctx.fillText(v ? `${v.n} site${v.n > 1 ? "s" : ""}, not drawn` : "no data", D(x0), D(yb - 6)); return; }
      const n = starsVisible(sky, v.mag), tot = Math.max(n, base), faded = thin(v.n);
      for (let k = 0; k < tot; k++) {
        const cx = x0 + (k % per) * sz + sz / 2, cy = yb - Math.floor(k / per) * sz - sz / 2;
        ctx.fillStyle = k < n ? `rgba(244,241,232,${faded ? 0.5 : 0.95})` : "rgba(154,160,184,.16)";
        ctx.beginPath(); ctx.arc(D(cx), D(cy), D(sz * 0.3), 0, 2 * Math.PI); ctx.fill();
      }
      const top = yb - Math.ceil(tot / per) * sz - 8;
      ctx.font = `${D(15)}px Michroma`; ctx.fillStyle = faded ? "#E9A93A" : "#F4F1E8"; ctx.fillText(fmt(n), D(x0), D(top - 16));
      ctx.font = `${D(13)}px Questrial`; ctx.fillStyle = faded ? "#E9A93A" : "#9AA0B8";
      ctx.fillText(`mag ${v.mag.toFixed(2)} · ${v.n} sites${i && n < base ? ` · −${fmt(base - n)} since 2010` : ""}`, D(x0), D(top - 2));
    });
  }
  const typeData = $("#evoTypeData");
  TYPES.forEach(([t]) => { const r = el("div", { class: "dotrow" }, `<h3>${t}</h3><canvas></canvas>`); typeData.append(r);
    const c = r.querySelector("canvas"), vals = YEARS.map(y => val(t, y)); 
    redraws.push(() => { if (!typeData.hidden) dotChart(c, vals); }); });

  // (b) by city: 4 × 4 grid of skies (≤ 50 km)
  const grid = $("#evoGrid"), cityData = $("#evoCityData");
  grid.append(el("div"), ...YEARS.map(y => el("div", { class: "hd" }, y)));
  for (const city of CITIES) {
    grid.append(el("div", { class: "city" }, city));
    for (const y of YEARS) {
      const v = story.grid.find(r => r.City === city && r.Year === y);
      const f = el("figure", {}, `<canvas></canvas><figcaption class="${thin(v.n) ? "thinlbl" : ""}">${v.mag.toFixed(2)}<span>≈ ${nStars(v.mag)} stars · ${v.n} sites</span></figcaption>`);
      grid.append(f);
      tile(f.querySelector("canvas"), v.mag, v.n, { city: "generic", lights: 0.6, vScale: 0.45, fov: 90 });
    }
    const r = el("div", { class: "dotrow" }, `<h3>${city}</h3><canvas></canvas>`); cityData.append(r);
    const c = r.querySelector("canvas"), vals = YEARS.map(y => story.grid.find(q => q.City === city && q.Year === y));
    redraws.push(() => { if (!cityData.hidden) dotChart(c, vals); });
  }
}

/** Low dry hills around Los Angeles: two rolling ridges, scattered chaparral and a few oaks, all on one ground line. */
function scrubHills(ctx, dpr, W, gy, h) {
  let q = 77; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const ridge = (amp, base, col, f1, f2) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, gy * dpr);
    for (let x = 0; x <= W; x += 6) ctx.lineTo(x * dpr, (gy - base - amp * (0.5 + 0.3 * Math.sin(x / f1 + 1.3) + 0.2 * Math.sin(x / f2 + 0.4))) * dpr);
    ctx.lineTo(W * dpr, gy * dpr); ctx.closePath(); ctx.fill(); };
  ridge(h * 0.9, h * 0.15, "rgba(58,48,82,.75)", 160, 47);           // far hills, hazy
  ridge(h * 0.45, 0, "rgba(14,14,34,.95)", 90, 31);                  // near slopes
  ctx.fillStyle = "#06081A";
  for (let x = 0; x < W; x += 8 + r() * 26) { const s = (2 + r() * 4) * (h / 30); ctx.beginPath(); ctx.ellipse(x * dpr, (gy - s * 0.3) * dpr, s * 1.3 * dpr, s * dpr, 0, Math.PI, 0); ctx.fill(); }   // chaparral
  for (let i = 0; i < 9; i++) {                                         // a few scattered live oaks
    const x0 = W * (0.03 + 0.94 * r()), th = h * (0.35 + 0.3 * r());
    ctx.fillRect((x0 - 0.6) * dpr, (gy - th * 0.6) * dpr, 1.2 * dpr, th * 0.6 * dpr);
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc((x0 + (r() - 0.5) * th * 0.7) * dpr, (gy - th * (0.6 + 0.3 * r())) * dpr, th * (0.18 + 0.12 * r()) * dpr, 0, 2 * Math.PI); ctx.fill(); }
  }
}

/* ---------- 06 · FURTHER FROM THE CITY ---------- */
{
  const QUOTES = {
    "New York": [["not many clouds. I cant see the orion stars at all", 2010, 9], ["Clear Sky with no or little unnoticable clouds. Orion easily spotted, with all seven stars clearly visible.", 2010, 39], ["It was pretty clear. I could see a lot of stars and some planets. I could see Mars and Orion's belt very easily.", 2010, 122]],
    Chicago: [["It's not so much cloudy, as it is the fact that I am close to the city and there is a lot of light polution.", 2010, 5], ["There were some lights on around the neighborhood so the stars werent as easliy seen", 2010, 40], ["great clear sky, nice view of the big dipper, pleiades, and Orion's sword", 2010, 119]],
    "Los Angeles": [["Due to the pollution, it was mildly difficult to observe the night sky", 2020, 7], ["its beautiful and clear u can see some stars bright and some stars not so bright", 2010, 40], ["Completely clear. The best it can get in my area. light pollution usually comes from the west as a pink glow.", 2015, 143]],
    Phoenix: [["There is quite a bit of light pollution so its a little hard to see, though i could see orion clearly.", 2015, 0], ["Minimal haze, small cloud coverage and could see the stars better than usual.", 2015, 37], ["All of the stars are shining bright, including the Orion Stars.", 2010, 150]],
  };
  const c = $("#furtherSky"), range = $("#furtherRange"), read = $("#furtherRead"), qEl = $("#furtherQuote"), menu = $("#furtherMenu"), play = $("#furtherPlay");
  // slider ticks placed on the same linear scale as the range input
  document.querySelectorAll("#further .ticks span").forEach((s, i) => s.style.left = `${[0, 10, 25, 50, 100, 150][i] / 150 * 100}%`);
  let city = "New York", L = null, lastBand = null, lastQ = null;
  CITIES.forEach(k => { const b = el("button", { class: "btn" + (k === city ? " on" : "") }, k); b.onclick = () => { city = k; menu.querySelectorAll(".btn").forEach(x => x.classList.toggle("on", x === b)); lastBand = null; lastQ = null; drive(); }; menu.append(b); });
  function paint() {
    const km = +range.value, s = drawSky(c, sky, { limit: L, center: [80, 12], fov: 95, lines: true, lostLines: true, labels: true, grid: true, only: KEY, onlyNames: ["Orion", "Taurus", "Gemini", "Auriga", "Canis Major", "Perseus"] });
    if (!s) return;
    const W = s.w / s.dpr, H = s.h / s.dpr, near = Math.exp(-km / 40), cw = W * (0.08 + 0.64 * near);
    const gy = WATER[city] ? H - 60 : H - 26;
    if (city === "Phoenix" && !hasContext("Phoenix")) drawCity(s.ctx, s.dpr, "desert", 0, gy, W, { lights: 0, vScale: 0.5 });
    // driving out, the land around the city fills the horizon: a tree line (cacti around Phoenix) that grows as the city shrinks
    { const far = 1 - near, ctx = s.ctx, dpr = s.dpr;
      if (!WATER[city]) { ctx.fillStyle = "#06081A"; ctx.fillRect(0, (gy - 1) * dpr, W * dpr, (H - gy + 1) * dpr); }   // one continuous ground
      if (far > 0.04) { ctx.save(); ctx.globalAlpha = Math.min(1, far * 1.4);
        if (city === "Los Angeles") scrubHills(ctx, dpr, W, gy, 10 + 26 * far);       // dry hills, chaparral and a few oaks, not a forest
        else drawSil(ctx, dpr, city === "Phoenix" ? "desert" : "forest", 0, gy + 1, W, { lights: 0, height: 12 + 22 * far });
        ctx.restore(); } }
    drawCityDeep(s.ctx, s.dpr, SKYLINE[city], (W - cw) / 2, gy, cw, { ctxScale: 1.4, ctxAlpha: Math.min(1, cw / (W * 0.12)), lights: 0.25 + 0.75 * near, reflect: !!WATER[city], vScale: 0.6, L: L ?? 3 });
    if (!WATER[city]) { s.ctx.fillStyle = "#05070F"; s.ctx.fillRect(0, gy * s.dpr, s.w, s.h); }
  }
  function update() {
    const km = +range.value, b = bandOf(km), r = ring(city, b);
    read.innerHTML = `<div class="place">${km === 0 ? "Downtown" : `${km} km from`} ${city}</div><div class="big">≈ ${nStars(r.mag)}</div><div class="note">stars · limiting magnitude ${r.mag.toFixed(2)}<br>band ${bandTxt(b)} · <span class="${thin(r.n) ? "thinlbl" : ""}">${r.n} sites${thin(r.n) ? " · thin data" : ""}</span></div>`;
    const q = QUOTES[city].reduce((a, x) => Math.abs(x[2] - km) < Math.abs(a[2] - km) ? x : a);
    if (q !== lastQ) { qEl.style.opacity = 0; setTimeout(() => { qEl.innerHTML = `“${q[0]}”<cite>${city.toUpperCase()} · ${q[1]} · ${q[2]} KM FROM THE CENTER</cite>`; qEl.style.opacity = 1; }, 250); lastQ = q; }
    if (b !== lastBand) { tween(L, r.mag, 700, v => { L = v; paint(); }); lastBand = b; } else paint();
  }
  // ▶ drives out to 150 km, pauses, then returns to the city and stops. A new city starts again from downtown.
  let t, back;
  const stop = () => { t?.stop(); clearTimeout(back); };
  function drive() {
    stop(); range.value = 0; update(); play.textContent = "❚❚ Driving…";
    t = d3.timer(e => { range.value = Math.min(150, Math.round(e / 12000 * 150)); update();
      if (+range.value >= 150) { t.stop(); back = setTimeout(() => { const from = 150; t = d3.timer(e2 => { const u = Math.min(1, e2 / 1600); range.value = Math.round(from * (1 - d3.easeCubicInOut(u))); update(); if (u === 1) { t.stop(); play.textContent = "▶ Drive out again"; } }); }, 1800); } });
  }
  range.oninput = () => { stop(); play.textContent = "▶ Drive out"; update(); };
  play.onclick = () => { if (play.textContent.startsWith("❚❚")) { stop(); play.textContent = "▶ Drive out"; } else drive(); };
  redraws.push(paint); update();
}

/* ---------- 07 · TELL ME WHAT YOU WANT TO SEE ---------- */
{
  const SEE = [
    { k: "Moon", need: 0, why: "The Moon is so bright it shows through any city glow.", saw: "71 people in our four cities reported seeing it.", view: { L: 2.1, center: [84, 10], fov: 70, city: "New York" },
      q: [["Clear no clouds, moon shining brightly", "Chicago", 2020, 26], ["Saw stars and moon", "Chicago", 2020, 5]] },
    { k: "Planets", need: 0, why: "Venus, Jupiter and Saturn outshine almost every star.", saw: "About 15 people reported a planet.", view: { L: 2.3, center: [84, 10], fov: 70, city: "Los Angeles" },
      q: [["The sky was completely clear where I was at. Jupiter and Saturn were very bright out.", "Los Angeles", 2020, 64], ["the planets were bigger than stars and brighter", "Los Angeles", 2015, 33]] },
    { k: "Orion", need: 2.3, why: "Its belt stars are magnitude 1.7–2.2: a city sky is just enough.", saw: "44 people reported seeing Orion.", view: { L: 2.3, center: [84, 0], fov: 42, only: ["Ori"], names: ["Orion"] },
      q: [["No clouds, many stars, and I found Orion when I was facing west.", "Chicago", 2015, 44], ["Quite a lot of light pollution tonight, Orion was one of the only things I could make out.", "Los Angeles", 2025, 127]] },
    { k: "Big Dipper", need: 3.5, why: "Its faintest star, Megrez, is magnitude 3.3: you need a sky of about 3.5 to see all seven.", saw: "6 people mentioned it.", view: { L: 3.5, center: [178, 54], fov: 46, only: ["UMa"], names: ["Ursa Major"] },
      q: [["Sky is really clear and I am able to see the stars pretty well. I am able to point out the big dipper and little dipper", "Phoenix", 2025, 30], ["AMAZING views. I was able to see the Big Dipper, 7 Sisters, Orions Belt and a lot of shooting stars.", "Phoenix", 2025, 54]] },
    { k: "Pleiades", need: 4.3, why: "The Seven Sisters: its brighter stars run from magnitude 2.9 to 4.3.", saw: "Only 2 people mentioned it.", view: { L: 4.3, center: [56.8, 24.1], fov: 4.5, only: [], scale: 2.2 },
      q: [["Able to see constellation very clearly. Also able to see \"The Seven Sisters\"", "New York", 2015, 48], ["great clear sky, nice view of the big dipper, pleiades, and Orion's sword", "Chicago", 2010, 119]] },
    { k: "Milky Way", need: 5, why: "Our galaxy is a faint glow: it disappears in suburban skies and needs about magnitude 5 or darker.", saw: "Only 2 people in our four cities saw it (plus 3 app reports), but 7 in Flagstaff, from inside the city.", view: { L: 5.4, center: [95, 12], fov: 95, only: KEY, mw: 3.5 },
      q: [["I could even see parts of the Milky Way!", "Phoenix", 2020, 58], ["The Sky was super clear, with a decent amount of visible stars. The Milky Way was also visible!", "Flagstaff", 2020, 4]] },
  ];
  const menu = $("#seeMenu"), c = $("#seeSky"), info = $("#seeInfo"), FLAG = story.flagstaff_core[0];
  let cur = SEE[2];
  SEE.forEach(o => { const b = el("button", { class: "btn" }, `${o.k}<small>${o.need ? `sky ≥ ${o.need}` : "any sky"}</small>`); b.onclick = () => show(o, b); o.btn = b; menu.append(b); });
  menu.classList.add("seemenu");
  const where = (city, need) => BANDS.find(b => ring(city, b).mag >= need);
  function paint() {
    const v = cur.view, s = drawSky(c, sky, { limit: v.L, center: v.center, fov: v.fov, lines: true, only: v.only ?? KEY, labels: !!v.names, onlyNames: v.names, starScale: v.scale || 1, mwBoost: v.mw, grid: true }); if (!s) return;
    const { ctx, dpr, w, h, proj } = s, D = x => x * dpr;
    ctx.font = `italic ${D(12)}px Questrial`; ctx.fillStyle = "rgba(230,235,255,.75)";
    if (cur.k === "Moon") {
      const x = w * 0.62, y = h * 0.3, r = D(34);
      const halo = ctx.createRadialGradient(x, y, r, x, y, r * 5); halo.addColorStop(0, "rgba(244,241,232,.22)"); halo.addColorStop(1, "rgba(244,241,232,0)");
      ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); g.addColorStop(0, "#FBF8EF"); g.addColorStop(1, "#D9D3C2");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      ctx.save(); ctx.clip(); ctx.filter = `blur(${D(3)}px)`; ctx.fillStyle = "rgba(120,124,140,.13)";
      for (const [dx, dy, a, b] of [[-0.3, -0.25, 0.32, 0.22], [0.15, -0.35, 0.22, 0.16], [0.25, 0.05, 0.28, 0.2], [-0.1, 0.2, 0.18, 0.12], [-0.45, 0.15, 0.14, 0.2]]) { ctx.beginPath(); ctx.ellipse(x + dx * r, y + dy * r, a * r, b * r, 0.4, 0, 2 * Math.PI); ctx.fill(); }
      ctx.restore();
    }
    if (cur.k === "Planets") {
      for (const [ra, dec, r, col, name] of [[60, 20, 4.2, "#F6EBCB", "Jupiter"], [100, 23, 2.8, "#EAD6A2", "Saturn"]]) {
        const p = proj([ra, dec]); if (!p) continue;
        const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], D(r * 6)); g.addColorStop(0, col + "88"); g.addColorStop(1, col + "00");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], D(r * 6), 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0], p[1], D(r), 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = "rgba(230,235,255,.8)"; ctx.fillText(name, p[0] + D(10), p[1] + D(4));
      }
      ctx.font = `${D(12)}px Questrial`; ctx.fillStyle = "rgba(154,160,184,.8)"; ctx.fillText("planet positions illustrative", D(12), h - D(14));
    }
    if (cur.k === "Big Dipper") { const p = proj([183.86, 57.03]); if (p) ctx.fillText("Megrez · 3.3", p[0] + D(8), p[1] - D(6)); }
    if (cur.k === "Pleiades") { const p = proj([56.8, 24.1]); if (p) { const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], D(90)); g.addColorStop(0, "rgba(150,175,255,.16)"); g.addColorStop(1, "rgba(150,175,255,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); } ctx.fillStyle = "rgba(230,235,255,.75)"; ctx.font = `${D(12)}px Michroma`; ctx.textAlign = "center"; ctx.fillText("P L E I A D E S", w / 2, h * 0.66); ctx.textAlign = "left"; }
    if (v.city) drawCity(ctx, dpr, v.city, 0, h / dpr, w / dpr, { lights: 0.8, vScale: 0.55 });
  }
  function show(o, b) {
    cur = o; SEE.forEach(x => x.btn.classList.toggle("on", x === o));
    const rows = CITIES.map(city => {
      const b = o.need ? where(city, o.need) : "0-10", i = b ? BANDS.indexOf(b) : -1;
      const bars = BANDS.map((bb, j) => { const r = ring(city, bb), ok = r.mag >= o.need; return `<i style="background:${ok ? "#E9A93A" : rgb(skyTone(r.mag))};opacity:${ok ? (thin(r.n) ? 0.5 : 0.9) : 0.9}" title="${bandTxt(bb)}: ${r.mag.toFixed(2)} (${r.n} sites)"></i>`; }).join("");
      return `<div class="r"><b>${city.toUpperCase()}</b><div class="bars">${bars}</div><div class="t ${b ? "ok" : ""}">${b ? (i === 0 ? "right downtown" : `${bandTxt(b)} out`) : "not within 150 km"}${b && thin(ring(city, b).n) ? ` <span class="thinlbl">(${ring(city, b).n} sites)</span>` : ""}</div></div>`;
    }).join("");
    const fOk = FLAG.mag >= o.need, almost = !fOk && o.k === "Milky Way";
    info.innerHTML = `<div class="need">${o.need ? `You need a sky of magnitude ${o.need} or darker.` : "Any sky works."}</div><p>${o.why}</p>
      <div class="where"><div class="axis"><span></span><div class="bars">${BANDS.map(b => `<span>${b.replace("-", "–")}</span>`).join("")}</div><span>km from the center</span></div>${rows}
      <div class="r"><b class="amber">FLAGSTAFF</b><div class="bars"><i style="background:${fOk ? "#E9A93A" : rgb(skyTone(FLAG.mag))}"></i></div><div class="t ok">${fOk ? "right downtown (4.52)" : almost ? "almost: 4.52 downtown; 7 people saw it there" : ""}</div></div></div>
      <div class="quotes">${o.q.map(([t, cc, y, k]) => `<div><p>“${t}”</p><span>${cc} · ${y} · ${k} km from the center</span></div>`).join("")}</div>
      <p class="note" style="margin-top:18px">${o.saw}</p>`;
    paint();
  }
  redraws.push(paint); show(cur);
}

/* ---------- 08 · WHY IT MATTERS: one night scene with points to open ---------- */
{
  const LA = Math.max(...BANDS.map(b => ring("Los Angeles", b).mag));
  // x, y in % of the scene; each point: what the light reaches, the number, the source
  const PTS = [
    { x: 14, y: 22, k: "THE SKY ITSELF", big: "≈ 80%", t: "of North Americans can no longer see the Milky Way from where they live, and the night sky is getting brighter by about 9.6% a year.", src: "Falchi et al. 2016, Science Advances · Kyba et al. 2023, Science" },
    { x: 40, y: 30, k: "BIRDS", big: "Up to 1 billion", t: "birds die each year in the U.S. hitting buildings. Night migrants steer by the stars; lit towers pull them off course. Chicago ranks as the riskiest U.S. city in migration season.", src: "Loss et al. 2014, The Condor · Horton et al. 2019 · Emlen 1967" },
    { x: 17, y: 90, k: "SEA TURTLES", big: "Toward the wrong light", t: "Hatchlings find the sea by heading for the brightest, lowest horizon. Beachfront lights pull them inland, into parking lots, pools and roads.", src: "Florida Fish and Wildlife Conservation Commission · U.S. National Park Service" },
    { x: 73.5, y: 70, k: "HEALTH", big: "≤ 3000 K", t: "Bright, blue-rich white light at night can disrupt sleep and melatonin. The American Medical Association recommends warmer streetlights, shielded and dimmed.", src: "American Medical Association, CSAPH Report 2-A-16 (2016)" },
    { x: 56, y: 46, k: "MONEY + CLIMATE", big: "$3.3 billion · 21 million t CO₂", t: "a year in the U.S. on outdoor light that is wasted, most of it shining sideways or up from unshielded fixtures.", src: "DarkSky International" },
    { x: 93, y: 58, k: "SCIENCE", big: "1958", t: "Observatories need darkness. Lowell Observatory, where Pluto was found, urged Flagstaff to pass the world’s first outdoor-lighting ordinance.", src: "Lowell Observatory" },
    { x: 77, y: 52, k: "OUR DATA · SPILL-OVER", big: "150 km", t: `Around Los Angeles the sky never reaches magnitude 3.5 within 150 km (best band ${LA.toFixed(2)}). City light doesn’t stay in the city.`, src: "Globe at Night 2010–2025, our analysis", ours: true },
  ];
  const c = $("#whyCanvas"), dots = $("#whyDots"), card = $("#whyCard");
  let cur = 0;
  dots.innerHTML = PTS.map((p, i) => `<button class="hot${p.ours ? " ours" : ""}" style="left:${p.x}%;top:${p.y}%" aria-label="${p.k}" data-i="${i}"><span></span></button>`).join("");
  const show = i => { cur = i; const p = PTS[i]; dots.querySelectorAll(".hot").forEach((b, k) => b.classList.toggle("on", k === i));
    card.innerHTML = `<div class="k">${p.k}</div><div class="big">${p.big}</div><p>${p.t}</p><div class="src">${p.src}</div><div class="nav"><button data-d="-1">←</button><span>${i + 1} / ${PTS.length}</span><button data-d="1">→</button></div>`;
    card.querySelectorAll("[data-d]").forEach(b => b.onclick = () => show((cur + +b.dataset.d + PTS.length) % PTS.length)); };
  dots.querySelectorAll(".hot").forEach(b => { b.onclick = () => show(+b.dataset.i); b.onmouseenter = () => show(+b.dataset.i); });
  function paint() {
    const s = drawSky(c, sky, { limit: 2.6, center: [84, 14], fov: 110, lines: true, only: ["Ori"], horizon: 1 }); if (!s) return;
    const { ctx, dpr, w, h } = s, W = w / dpr, H = h / dpr, D = v => v * dpr, G = H * 0.82, r = rng(9);
    // glow dome over the city: light going up
    const dome = ctx.createRadialGradient(D(W * 0.5), D(G), 0, D(W * 0.5), D(G), D(W * 0.42)); dome.addColorStop(0, "rgba(233,169,58,.34)"); dome.addColorStop(0.45, "rgba(201,138,168,.13)"); dome.addColorStop(1, "rgba(201,138,168,0)");
    ctx.fillStyle = dome; ctx.fillRect(0, 0, w, h);
    // hill with the observatory, far right
    ctx.fillStyle = "#070917"; ctx.beginPath(); ctx.moveTo(D(W * 0.8), D(G)); ctx.bezierCurveTo(D(W * 0.86), D(G - H * 0.04), D(W * 0.9), D(G - H * 0.12), D(W), D(G - H * 0.13)); ctx.lineTo(D(W), D(H)); ctx.lineTo(D(W * 0.8), D(H)); ctx.fill();
    const ox = W * 0.93, R = H * 0.04;
    // sit the observatory on the hill: sample the hill curve at x = ox (plus a little, so the base is buried)
    let oy = G; for (let t = 0; t <= 1; t += 0.002) { const u = 1 - t, bx = u*u*u*W*0.8 + 3*u*u*t*W*0.86 + 3*u*t*t*W*0.9 + t*t*t*W, by = u*u*u*G + 3*u*u*t*(G - H*0.04) + 3*u*t*t*(G - H*0.12) + t*t*t*(G - H*0.13); if (bx >= ox - R) { oy = by + 3; break; } }
    ctx.fillStyle = "#0B0E20"; ctx.fillRect(D(ox - R), D(oy - R * 0.9), D(2 * R), D(R * 0.9)); ctx.beginPath(); ctx.arc(D(ox), D(oy - R * 0.9), D(R), Math.PI, 0); ctx.fill();
    ctx.strokeStyle = "rgba(201,138,168,.4)"; ctx.lineWidth = D(1); ctx.beginPath(); ctx.arc(D(ox), D(oy - R * 0.9), D(R), Math.PI, 0); ctx.stroke();
    ctx.fillStyle = "#04060F"; ctx.fillRect(D(ox - R * 0.12), D(oy - R * 1.9), D(R * 0.24), D(R * 0.95));
    // city and suburbs
    drawCityDeep(ctx, dpr, "New York", W * 0.27, G, W * 0.42, { lights: 0.95, vScale: 1.05, L: 2.6, dome: false, ctxScale: 1.75 });
    drawCity(ctx, dpr, "suburb", W * 0.66, G, W * 0.15, { lights: 0.5, vScale: 2.2, seed: 8 });
    // a lit bedroom window
    const wx = W * 0.735, wy = G - H * 0.06;
    const bw = ctx.createRadialGradient(D(wx), D(wy), 0, D(wx), D(wy), D(H * 0.07)); bw.addColorStop(0, "rgba(205,222,255,.4)"); bw.addColorStop(1, "rgba(205,222,255,0)"); ctx.fillStyle = bw; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(220,232,255,.95)"; ctx.fillRect(D(wx - 4), D(wy - 6), D(8), D(11));
    // ground
    const gr = ctx.createLinearGradient(0, D(G), 0, D(H)); gr.addColorStop(0, "#090B18"); gr.addColorStop(1, "#04050C"); ctx.fillStyle = gr; ctx.fillRect(0, D(G), w, h);
    // the sea on the left, with a curved beach lit by the city
    const sea = ctx.createLinearGradient(0, D(G), 0, D(H)); sea.addColorStop(0, "#10142E"); sea.addColorStop(1, "#06081A");
    ctx.fillStyle = sea; ctx.beginPath(); ctx.moveTo(0, D(G)); ctx.lineTo(D(W * 0.26), D(G)); ctx.bezierCurveTo(D(W * 0.2), D(G + (H - G) * 0.4), D(W * 0.1), D(G + (H - G) * 0.6), D(W * 0.05), D(H)); ctx.lineTo(0, D(H)); ctx.fill();
    { ctx.save(); ctx.clip();   // inside the sea: only a soft glow where the city's light falls on the water
      const rf = ctx.createRadialGradient(D(W * 0.24), D(G), 0, D(W * 0.24), D(G), D(W * 0.22)); rf.addColorStop(0, "rgba(233,169,58,.16)"); rf.addColorStop(1, "rgba(233,169,58,0)");
      ctx.fillStyle = rf; ctx.fillRect(0, D(G), D(W * 0.3), D(H - G)); ctx.restore(); }
    const sand = ctx.createLinearGradient(D(W * 0.05), 0, D(W * 0.4), 0); sand.addColorStop(0, "#3A3036"); sand.addColorStop(1, "#14121C");
    ctx.fillStyle = sand; ctx.beginPath(); ctx.moveTo(D(W * 0.26), D(G)); ctx.lineTo(D(W * 0.32), D(G)); ctx.bezierCurveTo(D(W * 0.3), D(G + (H - G) * 0.5), D(W * 0.27), D(G + (H - G) * 0.8), D(W * 0.26), D(H)); ctx.lineTo(D(W * 0.05), D(H)); ctx.bezierCurveTo(D(W * 0.1), D(G + (H - G) * 0.6), D(W * 0.2), D(G + (H - G) * 0.4), D(W * 0.26), D(G)); ctx.fill();
    // hatchlings crawling up the beach, toward the city lights instead of the sea
    for (let i = 0; i < 18; i++) { const k = 0.35 + r() * 0.6, y = G + (H - G) * k, x = W * (0.2 - 0.12 * k) + r() * W * 0.08;
      ctx.strokeStyle = "rgba(14,12,20,.55)"; ctx.lineWidth = D(1); ctx.beginPath(); ctx.moveTo(D(x - 16), D(y + 6)); ctx.lineTo(D(x), D(y)); ctx.stroke();
      ctx.fillStyle = "#0E0C14"; ctx.beginPath(); ctx.ellipse(D(x), D(y), D(3), D(1.8), -0.35, 0, 2 * Math.PI); ctx.fill(); }
    // night migrants circling the tallest lit tower
    const tx = W * 0.4, ty = H * 0.36;
    const beam = ctx.createRadialGradient(D(tx), D(ty + H * 0.1), 0, D(tx), D(ty + H * 0.1), D(H * 0.22)); beam.addColorStop(0, "rgba(233,169,58,.2)"); beam.addColorStop(1, "rgba(233,169,58,0)"); ctx.fillStyle = beam; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(10,12,30,.95)"; ctx.lineWidth = D(1.3); ctx.lineCap = "round";
    for (let i = 0; i < 40; i++) { const a = r() * 2 * Math.PI, rad = H * (0.05 + r() * 0.14), x = tx + Math.cos(a) * rad * 1.5, y = ty + Math.sin(a) * rad * 0.7, s = 3 + r() * 3;
      ctx.beginPath(); ctx.moveTo(D(x - s), D(y - s * 0.3)); ctx.quadraticCurveTo(D(x - s * 0.4), D(y - s * 0.6), D(x), D(y)); ctx.quadraticCurveTo(D(x + s * 0.4), D(y - s * 0.6), D(x + s), D(y - s * 0.3)); ctx.stroke(); }
  }
  redraws.push(paint); paint(); show(0);
}

/* ---------- 09 · WHAT CITIES DID (LED) ---------- */
{
  const LED = [["Los Angeles", 2009, 2013, "140,000 streetlights to LED · completed 2013"], ["New York", 2013, 2017, "250,000 streetlights to LED · announced 2013, ~72% done by 2017"],
    ["Chicago", 2017, 2022, "270,000 lights to LED · 2017–2022"], ["Phoenix", 2017, 2020, "~100,000 streetlights to LED · completed January 2020"]];
  const W = 1140, rowH = 92, top = 40, H = top + LED.length * rowH + 10, x = d3.scaleLinear([2008.5, 2026], [150, W - 20]);
  const svg = d3.select("#ledChart").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", "LED conversion programs and our sky values per city");
  svg.selectAll(".yr").data(YEARS).join("g").call(g => {
    g.append("line").attr("x1", d => x(d)).attr("x2", d => x(d)).attr("y1", top - 8).attr("y2", H).attr("stroke", "rgba(200,212,255,.16)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("x", d => x(d)).attr("y", top - 16).attr("text-anchor", "middle").attr("fill", "#9AA0B8").attr("font-family", "Michroma").attr("font-size", 13.5).text(d => d);
  });
  LED.forEach(([city, a, b, label], i) => {
    const y = top + i * rowH + 18, g = svg.append("g");
    g.append("text").attr("x", 0).attr("y", y + 5).attr("fill", "#F4F1E8").attr("font-family", "Michroma").attr("font-size", 13.5).attr("letter-spacing", 1.5).text(city.toUpperCase());
    g.append("rect").attr("x", x(a)).attr("y", y - 4).attr("width", x(b) - x(a)).attr("height", 8).attr("fill", "#E9A93A").attr("opacity", 0.85);
    g.append("text").attr("x", x(a)).attr("y", y - 10).attr("fill", "#EBCFB2").attr("font-family", "Questrial").attr("font-size", 15).text(label);
    YEARS.forEach(yr => {
      const v = story.grid.find(r => r.City === city && r.Year === yr), cx = x(yr), cy = y + 34;
      g.append("rect").attr("x", cx - 22).attr("y", cy - 13).attr("width", 44).attr("height", 26).attr("fill", rgb(skyTone(v.mag))).attr("opacity", thin(v.n) ? 0.5 : 1)
        .attr("stroke", thin(v.n) ? "#E9A93A" : "rgba(200,212,255,.2)").attr("stroke-dasharray", thin(v.n) ? "3 3" : null);
      g.append("text").attr("x", cx).attr("y", cy + 5).attr("text-anchor", "middle").attr("fill", thin(v.n) ? "#E9A93A" : "#F4F1E8").attr("font-family", "Michroma").attr("font-size", 13.5).text(v.mag.toFixed(2));
    });
  });
}

/* ---------- 10 · SOLUTIONS ---------- */
function kelvin(K) {
  const t = K / 100, r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332), g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755), b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  return [r, g, b].map(v => clamp(Math.round(v), 0, 255));
}
/** a street lamp: mode glare (unshielded), half, cutoff (full shielding), up (floodlight), off */
function lamp(ctx, dpr, x, top, ground, mode, col, a = 1) {
  const D = v => v * dpr;
  ctx.strokeStyle = "#04060F"; ctx.lineWidth = D(2); ctx.beginPath(); ctx.moveTo(D(x), D(ground)); ctx.lineTo(D(x), D(top)); ctx.stroke();
  if (mode === "off" || a <= 0) { ctx.fillStyle = "#04060F"; ctx.fillRect(D(x - 7), D(top - 3), D(14), D(4)); return; }
  const H = ground - top;
  if (mode === "cutoff" || mode === "half") {        // light poured onto the ground
    const g = ctx.createLinearGradient(0, D(top), 0, D(ground));
    g.addColorStop(0, rgb(col, 0.32 * a)); g.addColorStop(1, rgb(col, 0.04 * a));
    ctx.save(); ctx.filter = `blur(${D(4)}px)`; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(D(x - 6), D(top)); ctx.lineTo(D(x + 6), D(top)); ctx.lineTo(D(x + H * 0.38), D(ground)); ctx.lineTo(D(x - H * 0.38), D(ground)); ctx.fill(); ctx.restore();
    const pool = ctx.createRadialGradient(D(x), D(ground), 0, D(x), D(ground), D(H * 0.5)); pool.addColorStop(0, rgb(col, 0.35 * a)); pool.addColorStop(1, rgb(col, 0));
    ctx.fillStyle = pool; ctx.fillRect(D(x - H * 0.5), D(ground - 6), D(H), D(12));
  }
  if (mode === "glare") { const pool = ctx.createRadialGradient(D(x), D(ground), 0, D(x), D(ground), D(H * 0.6)); pool.addColorStop(0, rgb(col, 0.3 * a)); pool.addColorStop(1, rgb(col, 0)); ctx.fillStyle = pool; ctx.fillRect(D(x - H * 0.6), D(ground), D(H * 1.2), D(H * 0.3)); }
  if (mode === "glare" || mode === "half") {         // light escaping sideways and up
    const R = (mode === "glare" ? 1 : 0.5) * H * 0.55, g = ctx.createRadialGradient(D(x), D(top), 0, D(x), D(top), D(R));
    g.addColorStop(0, rgb(col, 0.55 * a)); g.addColorStop(0.25, rgb(col, 0.16 * a)); g.addColorStop(1, rgb(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(D(x), D(top), D(R), 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = rgb([255, 255, 255], 0.9 * a); ctx.beginPath(); ctx.arc(D(x), D(top), D(2.4), 0, 2 * Math.PI); ctx.fill();
  }
  if (mode === "up") {                               // floodlight aimed at the sky
    const g = ctx.createLinearGradient(0, D(top), 0, D(top - H * 1.6));
    g.addColorStop(0, rgb(col, 0.45 * a)); g.addColorStop(1, rgb(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(D(x - 4), D(top)); ctx.lineTo(D(x + 4), D(top)); ctx.lineTo(D(x + H * 0.5), D(top - H * 1.6)); ctx.lineTo(D(x - H * 0.5), D(top - H * 1.6)); ctx.fill();
    ctx.fillStyle = rgb([255, 255, 255], 0.9 * a); ctx.fillRect(D(x - 4), D(top - 2), D(8), D(3));
  }
  ctx.fillStyle = "#04060F"; if (mode !== "glare" && mode !== "up") ctx.fillRect(D(x - 7), D(top - 3), D(14), D(4));
}
{
  const c = $("#solCanvas"), K = $("#solK"), I = $("#solI"), dirEl = $("#solDir"), read = $("#solRead"), flag = $("#solFlag");
  let up = 1, Lcur = null;
  const model = () => {
    const k = +K.value, i = +I.value / 100, blue = 0.55 + 0.45 * (k - 2200) / 2800, glow = i * (0.35 + 0.65 * up) * blue;
    return { k, i, glow, L: 4.7 - 2.6 * glow };
  };
  function paint(L) {
    const m = model(), col = kelvin(m.k);
    const s = drawSky(c, sky, { limit: L, center: [84, 8], fov: 85, lines: true, lostLines: true, only: ["Ori", "Tau", "CMa", "Gem", "CMi"], labels: true, onlyNames: ["Orion", "Taurus", "Gemini"], horizon: 0.9 }); if (!s) return;
    const { ctx, dpr, w, h } = s, W = w / dpr, H = h / dpr, ground = H * 0.8, D = v => v * dpr;
    const sg = ctx.createLinearGradient(0, h, 0, h * 0.2); sg.addColorStop(0, rgb(col, 0.45 * m.glow)); sg.addColorStop(1, rgb(col, 0));
    ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
    drawCity(ctx, dpr, "suburb", 0, ground, W, { lights: 0.15 + 0.5 * m.i, seed: 5 });
    const road = ctx.createLinearGradient(0, ground * dpr, 0, h); road.addColorStop(0, "#0B0D1A"); road.addColorStop(1, "#04050C"); ctx.fillStyle = road; ctx.fillRect(0, ground * dpr, w, h);
    ctx.strokeStyle = "rgba(244,241,232,.08)"; ctx.setLineDash([D(18), D(14)]); ctx.lineWidth = D(1.5); ctx.beginPath(); ctx.moveTo(0, (ground + (H - ground) * 0.55) * dpr); ctx.lineTo(w, (ground + (H - ground) * 0.55) * dpr); ctx.stroke(); ctx.setLineDash([]);
    const mode = m.i === 0 ? "off" : up > 0.9 ? "glare" : up > 0.3 ? "half" : "cutoff";
    for (const f of [0.18, 0.5, 0.82]) lamp(ctx, dpr, W * f, ground - H * 0.3, ground + H * 0.06, mode, col, 0.25 + 0.75 * m.i);
  }
  function update() {
    const m = model();
    $("#solKv").textContent = `${m.k} K${m.k <= 3000 ? " · warm" : m.k >= 4000 ? " · cool white" : ""}`; $("#solIv").textContent = `${Math.round(m.i * 100)}%`;
    read.innerHTML = `Sky above this street<div class="big">≈ ${nStars(m.L)} stars</div>limiting magnitude ≈ ${m.L.toFixed(1)} · illustrative`;
    flag.hidden = m.i > 0;
    tween(Lcur, m.L, 350, v => { Lcur = v; paint(v); });
  }
  dirEl.querySelectorAll("button").forEach(b => b.onclick = () => { up = +b.dataset.v; dirEl.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); update(); });
  dirEl.querySelector("button").classList.add("on");
  K.oninput = update; I.oninput = update;
  I.onchange = () => { if (+I.value === 0) setTimeout(() => $("#flagstaff").scrollIntoView({ behavior: "smooth" }), 900); };
  redraws.push(() => paint(Lcur)); update();
}

/* ---------- 11 · FLAGSTAFF: one example, not a comparison ---------- */
{
  const core = story.flagstaff_core[0], yrs = story.flagstaff_by_year, big = story.cores.filter(r => r.City !== "Flagstaff");
  const lo = d3.min(big, r => r.mag), hi = d3.max(big, r => r.mag);
  // the sky itself: downtown Flagstaff, all years
  $("#flagSkyCap").innerHTML = `Downtown Flagstaff: <b>≈ ${nStars(core.mag)} stars</b> on an average night, 2010–2025`;
  const fc = $("#flagSky");
  const paintSky = () => { const r = drawSky(fc, sky, { limit: core.mag, center: [84, 4], fov: 80, lines: true, only: KEY, starScale: 0.9 }); if (!r) return;
    drawCity(r.ctx, r.dpr, "flagtown", 0, r.h / r.dpr, r.w / r.dpr, { lights: 0.2 }); };
  later(paintSky); redraws.push(paintSky);
  // A · the rules, as a plain timeline (no data axis)
  const host = $("#flagChart");
  {
    const W = 1100, H = 190, x = d3.scaleLinear([1952, 2006], [40, 650]), Y = 70;
    const svg = d3.select(host).append("svg").attr("class", "flagrules").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
      .attr("aria-label", "Flagstaff's lighting rules: 1958 searchlight ban, 1989 lighting code, 2001 first International Dark Sky City. From 1989 to 2003 its light grew 17 percent instead of the 43 percent expected without the code.");
    svg.append("text").attr("x", 40).attr("y", 18).attr("class", "fl-h").text("SIX DECADES OF RULES");
    svg.append("line").attr("x1", x(1950)).attr("x2", x(2010)).attr("y1", Y).attr("y2", Y).attr("stroke", "rgba(154,160,184,.45)").attr("stroke-width", 1.5);
    const EV = [[1958, "Searchlights banned", "to protect Lowell Observatory"], [1989, "Lighting code", "shielded, warm, capped"], [2001, "Dark Sky City", "the first in the world"]];
    EV.forEach(([yr, a1, a2]) => { const g = svg.append("g").attr("transform", `translate(${x(yr)},${Y})`);
      g.append("circle").attr("r", 7).attr("fill", "#E9A93A");
      g.append("text").attr("y", -18).attr("text-anchor", "middle").attr("class", "fl-yr").text(yr);
      g.append("text").attr("y", 32).attr("text-anchor", "middle").attr("class", "fl-t").text(a1);
      g.append("text").attr("y", 52).attr("text-anchor", "middle").attr("class", "fl-s").text(a2); });
    // what the 1989 code did: light growth 1989–2003, actual vs expected
    const bx = 720, bw = d3.scaleLinear([0, 45], [0, 340]);
    svg.append("text").attr("x", bx).attr("y", 18).attr("class", "fl-h").text("DID IT WORK? NEW LIGHT, 1989–2003");
    [["With the code", 17, "#E9A93A", "+17%"], ["Expected without it", 43, "none", "+43%"]].forEach(([lab, v, fill, t], i) => {
      const yy = 48 + i * 52;
      svg.append("text").attr("x", bx).attr("y", yy - 8).attr("class", "fl-s").text(lab);
      svg.append("rect").attr("x", bx).attr("y", yy).attr("width", bw(v)).attr("height", 20).attr("fill", fill === "none" ? "rgba(154,160,184,.12)" : fill).attr("stroke", fill === "none" ? "#9AA0B8" : "none").attr("stroke-dasharray", fill === "none" ? "4 3" : null);
      svg.append("text").attr("x", bx + bw(v) + 10).attr("y", yy + 16).attr("class", "fl-v").text(t); });
  }
  // B · the data, in stars: Flagstaff's measured years vs the four big downtowns
  {
    const W = 1100, rowH = 58, top = 46, rows = yrs.length, H = top + (rows + 1) * rowH + 40, L = 250;
    const x = d3.scaleLinear([0, 620], [L, W - 70]);
    const svg = d3.select(host).append("svg").attr("class", "flagstars").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
      .attr("aria-label", `Stars visible in downtown Flagstaff: ${yrs.map(r => `${r.Year} about ${nStars(r.mag)}`).join(", ")}. Downtown New York, Chicago, Los Angeles and Phoenix: about ${nStars(lo)} to ${nStars(hi)}.`);
    svg.append("text").attr("x", 0).attr("y", 18).attr("class", "fl-h").text("STARS YOU CAN SEE DOWNTOWN");
    yrs.forEach((r, i) => { const yy = top + i * rowH, v = starsVisible(sky, r.mag);
      svg.append("text").attr("x", L - 16).attr("y", yy + 24).attr("text-anchor", "end").attr("class", "fl-t").text(`Flagstaff ${r.Year}`);
      svg.append("rect").attr("x", x(0)).attr("y", yy + 6).attr("width", x(v) - x(0)).attr("height", 26).attr("fill", "#F4F1E8").attr("opacity", 0.92);
      svg.append("text").attr("x", x(v) + 12).attr("y", yy + 26).attr("class", "fl-v").text(`≈ ${nStars(r.mag)}`); });
    const yy = top + rows * rowH + 10, v0 = starsVisible(sky, lo), v1 = starsVisible(sky, hi);
    svg.append("text").attr("x", L - 16).attr("y", yy + 18).attr("text-anchor", "end").attr("class", "fl-t").text("Big-city downtowns");
    svg.append("text").attr("x", L - 16).attr("y", yy + 38).attr("text-anchor", "end").attr("class", "fl-s").text("NY · Chicago · LA · Phoenix");
    svg.append("rect").attr("x", x(0)).attr("y", yy + 6).attr("width", x(v1) - x(0)).attr("height", 26).attr("fill", "rgba(154,160,184,.35)");
    svg.append("text").attr("x", x(v1) + 12).attr("y", yy + 26).attr("class", "fl-v fl-mute").text(`≈ ${nStars(lo)}–${nStars(hi)}`);
    const f0 = starsVisible(sky, yrs[0].mag), f1 = starsVisible(sky, yrs[yrs.length - 1].mag);
    svg.append("text").attr("x", W - 4).attr("y", top + (rows - 1) * rowH + 26).attr("text-anchor", "end").attr("class", "fl-call")
      .text(`${Math.round((1 - f1 / f0) * 100)}% fewer stars since ${yrs[0].Year}`);
  }
}

/* ---------- 12 · PROPOSALS PER CITY ---------- */
{
  const WHITE = [214, 226, 255], WARM = [255, 190, 110], AMB = [233, 169, 58];
  const SC = {
    towers: { sky: c => c, lights: [1, 0.12] },
    screens: { sky: c => c, lights: [0.7, 0.4], fx(ctx, dpr, W, H, g, a) {
      const sign = (txt, x, y, size, col, opt = {}) => { ctx.save(); ctx.font = `${opt.w || 700} ${size * dpr}px ${opt.f || "Questrial, Arial, sans-serif"}`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        if (opt.legs) { ctx.strokeStyle = "rgba(40,44,70,.95)"; ctx.lineWidth = dpr * 1.5; const tw = ctx.measureText(txt).width / dpr;
          for (let i = 0; i <= 4; i++) { const lx = x - tw / 2 + tw * i / 4; ctx.beginPath(); ctx.moveTo(dpr * lx, dpr * (y + 2)); ctx.lineTo(dpr * lx, dpr * (y + opt.legs)); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(dpr * (x - tw / 2), dpr * (y + opt.legs * 0.45)); ctx.lineTo(dpr * (x + tw / 2), dpr * (y + opt.legs * 0.45)); ctx.stroke(); }
        if (a) { ctx.fillStyle = "rgba(60,64,90,.9)"; } else { ctx.shadowColor = col; ctx.shadowBlur = dpr * size * 0.9; ctx.fillStyle = col; }
        ctx.fillText(txt, dpr * x, dpr * y); if (!a) { ctx.shadowBlur = dpr * size * 0.3; ctx.fillText(txt, dpr * x, dpr * y); } ctx.restore(); };
      // each sign stands on its own building, so nothing floats
      const block = (x, top, bw, seed) => { ctx.fillStyle = "#0b0e1e"; ctx.fillRect(dpr * x, dpr * top, dpr * bw, dpr * (g - top));
        for (let r = 0; r < 40; r++) for (let c = 0; c < 6; c++) { const wy = top + 10 + r * 11; if (wy > g - 8) break;
          if (((r * 5 + c * 3 + seed) % 4) === 0 || (a && ((r + c + seed) % 3))) continue;
          ctx.fillStyle = "rgba(255,214,140,.8)"; ctx.fillRect(dpr * (x + 5 + c * (bw - 10) / 6), dpr * wy, dpr * 2.2, dpr * 3.2); } };
      { const bw = W * 0.13, x = W * 0.2 - bw / 2, top = g - H * 0.36; block(x, top, bw, 1);
        sign("HOTEL", W * 0.2, top - H * 0.055, H * 0.07, "#ff3b3b", { legs: H * 0.055 }); }
      { const bw = W * 0.11, x = W * 0.86 - bw / 2, top = g - H * 0.27; block(x, top, bw, 2);
        sign("STUDIOS", W * 0.86, top - H * 0.045, H * 0.045, "#ff4f6d", { legs: H * 0.045 }); }
      // theatre: vertical blade sign + marquee with bulbs
      { const x = W * 0.47, top = g - H * 0.44, bw = W * 0.032, bh = H * 0.27;
        ctx.fillStyle = a ? "rgba(20,22,40,.95)" : "rgba(30,20,40,.95)"; ctx.fillRect(dpr * (x - bw / 2), dpr * top, dpr * bw, dpr * bh);
        "THEATRE".split("").forEach((ch, i) => sign(ch, x, top + bh * (i + 0.85) / 7.2, H * 0.03, "#ffd36b"));
        const mx = x - W * 0.07, my = top + bh, mw = W * 0.14, mh = H * 0.05;
        ctx.fillStyle = a ? "rgba(20,22,40,.95)" : "rgba(255,245,220,.92)"; if (!a) { ctx.shadowColor = "#ffe6a8"; ctx.shadowBlur = dpr * 30; }
        ctx.fillRect(dpr * mx, dpr * my, dpr * mw, dpr * mh); ctx.shadowBlur = 0;
        ctx.fillStyle = a ? "rgba(60,64,90,.9)" : "#1a1030"; ctx.font = `700 ${H * 0.028 * dpr}px Questrial, Arial, sans-serif`; ctx.textAlign = "center"; ctx.fillText("TONIGHT · 8 PM", dpr * (mx + mw / 2), dpr * (my + mh * 0.68)); ctx.textAlign = "left";
        for (let i = 0; i <= 22; i++) { const bx = mx + mw * i / 22; for (const by of [my - 3, my + mh + 3]) { ctx.beginPath(); ctx.arc(dpr * bx, dpr * by, dpr * 1.6, 0, 7); ctx.fillStyle = a ? "rgba(70,74,100,.9)" : "#fff1c2"; ctx.fill(); } } }
      sign("DINER", W * 0.08, g - H * 0.12, H * 0.045, "#3bd0ff");
      if (a) { ctx.font = `${12 * dpr}px Michroma`; ctx.fillStyle = "#F4F1E8"; ctx.textAlign = "right"; ctx.fillText("signs off after midnight", dpr * (W - 12), dpr * (H - 14)); ctx.textAlign = "left"; } } },
    blinds: { sky: c => c, lights: [0.95, 0.3] },
    floodlights: { sky: c => c, lights: [0.5, 0.4], fx(ctx, dpr, W, H, g, a) { for (const f of [0.08, 0.3, 0.7, 0.92]) lamp(ctx, dpr, W * f, g - H * 0.22, g, a ? "cutoff" : "up", a ? WARM : WHITE, 0.9); } },
    lakefront: { sky: c => c, lights: [0.8, 0.3], ground: 0.74, reflect: true, fx(ctx, dpr, W, H, g, a) { if (!a) for (const f of [0.22, 0.48, 0.7]) lamp(ctx, dpr, W * f, g - 2, g, "up", WHITE, 0.8); } },
    homes: { sky: () => "suburb", lights: [0.5, 0.3], fx(ctx, dpr, W, H, g, a) { for (const f of [0.1, 0.28, 0.46, 0.64, 0.82, 0.96]) lamp(ctx, dpr, W * f, g - H * 0.1, g, a ? "cutoff" : "glare", a ? WARM : WHITE, 0.9); } },
    stadium: { sky: c => c, lights: [0.6, 0.4], fx(ctx, dpr, W, H, g, a) { const x = W * 0.72, y = g - H * 0.05;
      const bowl = ctx.createRadialGradient(dpr * x, dpr * y, 0, dpr * x, dpr * y, dpr * W * 0.3); bowl.addColorStop(0, `rgba(225,235,255,${a ? 0.15 : 0.6})`); bowl.addColorStop(1, "rgba(225,235,255,0)"); ctx.fillStyle = bowl; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      if (!a) for (const [dx, ang] of [[-0.05, -0.35], [0.05, 0.25]]) { ctx.save(); ctx.translate(dpr * (x + W * dx), dpr * y); ctx.rotate(ang); const b = ctx.createLinearGradient(0, 0, 0, -dpr * H); b.addColorStop(0, "rgba(230,238,255,.5)"); b.addColorStop(1, "rgba(230,238,255,0)"); ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(-dpr * 2, 0); ctx.lineTo(dpr * 2, 0); ctx.lineTo(dpr * 14, -dpr * H); ctx.lineTo(-dpr * 14, -dpr * H); ctx.fill(); ctx.restore(); } } },
    lots: { sky: () => "suburb", lights: [0.5, 0.3], fx(ctx, dpr, W, H, g, a) { for (const f of [0.2, 0.45, 0.7, 0.92]) lamp(ctx, dpr, W * f, g - H * 0.3, g, a ? "cutoff" : "glare", a ? AMB : WHITE, 1); } },
    timers: { sky: () => "desert", lights: [0.1, 0.05], fx(ctx, dpr, W, H, g, a) { for (const f of [0.15, 0.4, 0.65]) lamp(ctx, dpr, W * f, g - H * 0.32, g, a ? "off" : "glare", WHITE, 1);
} },
  };
  // [scene, title, lever, text, city used in the picture]. Every measure applies to all four cities.
  const MEASURES = [
    ["towers", "Lights-out for office towers", "INTENSITY", "A lighting curfew after midnight for corporate skyscrapers and empty lobbies.", "New York"],
    ["screens", "Screens and billboards", "INTENSITY", "Night brightness limits and switch-off hours for LED billboards, storefronts and lit façades.", "New York"],
    ["stadium", "Stadiums, events and searchlights", "DIRECTION", "Aim event lighting at the field, limit skyward searchlights, and coordinate rules with neighboring cities so light isn’t trapped over the whole region.", "Chicago"],
    ["lakefront", "Façades and waterfronts", "INTENSITY · DIRECTION", "Turn off façade floodlights on landmarks and bridges after midnight; shield waterfront lights so the water doesn’t mirror them.", "Chicago"],
    ["homes", "Neighborhood-scale rules", "COLOR · DIRECTION", "Shielded fixtures and warm bulbs (≤2700K) for homes, yards and pools: millions of houses add up.", "Los Angeles"],
    ["blinds", "Automatic blinds", "DIRECTION", "Night shading in tall homes and offices keeps indoor light from leaking into the sky.", "Los Angeles"],
    ["floodlights", "Industrial parks and rail yards", "DIRECTION", "Swap open floodlights at warehouses, rail terminals and loading zones for full-cutoff fixtures aimed at the ground.", "Phoenix"],
    ["lots", "Light caps for strip malls and dealerships", "INTENSITY · COLOR", "Maximum lumens per area for strip malls, car dealerships and new subdivisions.", "Phoenix"],
    ["timers", "Timers for lots and fields", "INTENSITY", "Sensors and automatic switch-off when parking lots and sports fields close, as a buffer around parks and nature preserves.", "Phoenix"],
  ];
  const body = $("#propBody");
  function scene(c, city, key, after) {
    const sc = SC[key], skl = sc.sky(city);
    const s = drawSky(c, sky, { limit: after ? 3.4 : 2.3, center: [84, 14], fov: 70, lines: true, only: ["Ori", "Tau"], starScale: 0.7 }); if (!s) return;
    const { ctx, dpr, w, h } = s, W = w / dpr, H = h / dpr, g = H * (sc.ground || 0.94);
    (skl === city ? drawCityDeep : drawCity)(ctx, dpr, skl, 0, g, W, { lights: sc.lights[after ? 1 : 0], vScale: skl === city ? 0.8 : 1.2, reflect: !!sc.reflect, seed: 3, L: after ? 3.4 : 2.3, dome: false });
    if (!sc.reflect) { ctx.fillStyle = "#05070F"; ctx.fillRect(0, g * dpr, w, h); }
    sc.fx?.(ctx, dpr, W, H, g, after);
  }
  // one measure at a time: buttons grouped by lever, one large scene, a line to drag between before and after
  const SHORT = { towers: "Towers", screens: "Billboards", lakefront: "Waterfronts", lots: "Malls", timers: "Timers", stadium: "Stadiums", blinds: "Blinds", floodlights: "Industry", homes: "Homes" };
  const GROUPS = [["Intensity", ["towers", "screens", "lakefront", "timers"]], ["Direction", ["stadium", "blinds", "floodlights"]], ["Color", ["homes"]]];
  const btns = $("#propBtns"), cb = $("#propBefore"), ca = $("#propAfter"), stage = $("#propBA"), dv = $("#propDiv"), txt = $("#propText");
  btns.innerHTML = GROUPS.map(([g, keys]) => `<div class="pgrp" data-g="${g}"><span>${g}</span>${keys.map(k => `<button class="btn" data-k="${k}">${SHORT[k]}</button>`).join("")}</div>`).join("");
  let cur = "towers", split = 0.5, timer = null, raf = null;
  const clock = $("#propClock");
  const setSplit = v => { split = Math.max(0, Math.min(1, v)); if (!stage.classList.contains("anim")) ca.style.clipPath = `inset(0 0 0 ${split * 100}%)`; dv.style.left = `${split * 100}%`; };
  const stopAnim = () => { clearInterval(timer); timer = null; cancelAnimationFrame(raf); raf = null; stage.classList.remove("anim"); clock.classList.remove("small"); ca.style.opacity = ""; ca.style.clipPath = `inset(0 0 0 ${split * 100}%)`; clock.textContent = ""; };
  // timers: no slider; the scene switches by itself between 8 PM (lit) and 2 AM (timers off, darker sky)
  function runTimers(city) {
    scene(cb, city, "timers", false); scene(ca, city, "timers", true);
    stage.classList.add("anim"); ca.style.clipPath = "none";
    let night = false; const tick = () => { night = !night; ca.style.opacity = night ? 1 : 0; clock.textContent = night ? "2 AM" : "8 PM"; };
    night = true; tick(); timer = setInterval(tick, 2600);
  }
  // blinds: no slider; close-up of one tower whose blinds lower by themselves at night, then reopen
  function runBlinds() {
    const s0 = drawSky(cb, sky, { limit: 3.0, center: [84, 14], fov: 60, lines: true, only: ["Ori", "Tau"], starScale: 0.8 }); if (!s0) return;
    const { ctx, dpr, w, h } = s0, W = w / dpr, H = h / dpr;
    const bg = document.createElement("canvas"); bg.width = w; bg.height = h; bg.getContext("2d").drawImage(cb, 0, 0);
    stage.classList.add("anim"); clock.classList.add("small"); ca.style.opacity = 0; ca.style.clipPath = "none";
    const bx = W * 0.3, bw = W * 0.4, by = H * 0.14, cols = 8, rows = 9, gx = bw / cols, gy = (H - by) / rows;
    const t0 = performance.now(), CYCLE = 7000;
    const frame = now => {
      const t = ((now - t0) % CYCLE) / CYCLE;   // 0–.15 open · .15–.45 closing · .45–.8 closed · .8–1 reopening
      const p = t < 0.15 ? 0 : t < 0.45 ? (t - 0.15) / 0.3 : t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
      // light spilling into the sky above the tower
      const gl = ctx.createRadialGradient(dpr * (bx + bw / 2), dpr * by, 0, dpr * (bx + bw / 2), dpr * by, dpr * bw * 1.1);
      gl.addColorStop(0, `rgba(255,214,150,${0.45 * (1 - p)})`); gl.addColorStop(1, "rgba(255,214,150,0)"); ctx.fillStyle = gl; ctx.fillRect(0, 0, w, h);
      // neighbours, dark
      ctx.fillStyle = "#0d1022"; ctx.fillRect(0, dpr * H * 0.42, dpr * W * 0.24, h); ctx.fillRect(dpr * W * 0.76, dpr * H * 0.3, w, h);
      // the tower
      ctx.fillStyle = "#151933"; ctx.fillRect(dpr * bx, dpr * by, dpr * bw, h);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = bx + c * gx + gx * 0.15, y = by + r * gy + gy * 0.18, ww = gx * 0.7, hh = gy * 0.6;
        const lit = ((r * 7 + c * 3) % 5) !== 0;
        ctx.fillStyle = lit ? "#ffd98a" : "#2a2f4d"; if (lit) { ctx.shadowColor = "#ffcf7a"; ctx.shadowBlur = dpr * 14 * (1 - p); }
        ctx.fillRect(dpr * x, dpr * y, dpr * ww, dpr * hh); ctx.shadowBlur = 0;
        if (lit && p > 0) { const bh = hh * p; ctx.fillStyle = "#6b6380"; ctx.fillRect(dpr * x, dpr * y, dpr * ww, dpr * bh);
          ctx.fillStyle = "rgba(255,217,138,.9)"; ctx.fillRect(dpr * x, dpr * (y + bh), dpr * ww, dpr * Math.min(1.2, hh - bh));
          ctx.strokeStyle = "rgba(20,18,40,.55)"; ctx.lineWidth = dpr; for (let k = 3; k < bh; k += 4) { ctx.beginPath(); ctx.moveTo(dpr * x, dpr * (y + k)); ctx.lineTo(dpr * (x + ww), dpr * (y + k)); ctx.stroke(); } }
      }
      clock.textContent = p > 0.5 ? "blinds closed" : "blinds open";
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }
  const draw = () => { const [, , , , city] = MEASURES.find(mm => mm[0] === cur); stopAnim();
    if (cur === "timers") return runTimers(city); if (cur === "blinds") return runBlinds();
    scene(cb, city, cur, false); scene(ca, city, cur, true); };
  const pick = k => { cur = k; const [, title, lever, text, city] = MEASURES.find(mm => mm[0] === k);
    btns.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.k === k));
    const how = k === "timers" ? "It switches by itself between 8 PM and 2 AM." : k === "blinds" ? "Watch the blinds close by themselves." : "Drag the line to compare.";
    txt.innerHTML = `<div class="tag">${lever}</div><h3>${title}</h3><p>${text}</p><p class="shown">${how} Pictured: ${city}. Applies to all four cities.</p>`;
    later(draw); };
  // mockup: the lever boxes of step 1 filter the measures of step 2
  // the lever boxes of step 1 filter the measures of step 2 (click the same lever again to see all)
  let lever = null;
  const showLever = g => { lever = g; document.querySelectorAll(".solctl .ctl").forEach(c => c.classList.toggle("lev", c.dataset.g === g));
    btns.querySelectorAll(".pgrp").forEach(p => p.style.display = (!g || p.dataset.g === g) ? "" : "none");
    const first = GROUPS.find(([gg]) => gg === g); if (first && !first[1].includes(cur)) pick(first[1][0]); };
  document.querySelectorAll(".solctl .ctl").forEach(c => c.addEventListener("click", e => { if (e.target.closest("input")) { if (lever !== c.dataset.g) showLever(c.dataset.g); return; } showLever(lever === c.dataset.g ? null : c.dataset.g); }));
  btns.onclick = e => { const b = e.target.closest("button"); if (b) pick(b.dataset.k); };
  const fromEvent = e => { if (stage.classList.contains("anim")) return; const r = stage.getBoundingClientRect(); setSplit((e.clientX - r.left) / r.width); };
  stage.addEventListener("pointerdown", e => { if (stage.classList.contains("anim")) return; stage.setPointerCapture(e.pointerId); fromEvent(e); stage.onpointermove = fromEvent; });
  stage.addEventListener("pointerup", () => { stage.onpointermove = null; });
  stage.addEventListener("keydown", e => { if (e.key === "ArrowLeft") setSplit(split - 0.05); if (e.key === "ArrowRight") setSplit(split + 0.05); });
  setSplit(0.5); pick(cur); redraws.push(draw);
  // what cities already did (the LED programs) sits behind the proposals, one click away
  const swap = $("#propSwap"), front = $("#propFront"), back = $("#propBack"), ttl = $("#propTitle");
  swap.onclick = () => { const toBack = back.hidden; back.hidden = !toBack; front.hidden = toBack;
    swap.textContent = toBack ? "Back to our proposals ↻" : "What cities already did ↻"; ttl.textContent = toBack ? "What did cities do with their lights?" : "What every city could do"; };
}
