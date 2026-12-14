// History of the stars: press play and the story travels sideways through time while the real sky pans to each era's stars
// and the horizon changes to the place where it happened. Ends with the heritage table (which of those stars survive downtown).
import { drawSky, drawCity, drawSil, hasSil, starsVisible } from "./sky.js";
const HSIL = { desert: "dunes", giza: "giza2", greece: "hesiod", rhodes: "rhodes2", plains: "pawnee", padua: "padua2" };   // Sara's drawings, Dec 11

const [story, sky] = await Promise.all([fetch("data/story.json").then(r => r.json()), fetch("data/sky.json").then(r => r.json())]);
await document.fonts.ready;
const fmt = d3.format(",");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const core = c => story.cores.find(r => r.City === c);
const PRISTINE = 6;                                   // naked-eye limit before electric light

/* Eras: when, where (name, coordinates, horizon), what, the stars it used. Facts verified Dec 6, 2026; sources in `src`. */
const ERAS = [
  { when: "Before electric light", place: ["Everywhere", "", "desert"], title: "For 5,000 years, the sky was an instrument",
    text: "A calendar, a clock, a map and a compass. Every culture that looked up wrote its own stories on the same stars.",
    center: [84, 8], fov: 110, only: ["Ori", "Tau", "CMa", "Gem", "Aur"], targets: [], src: "Sky drawn from the real star catalog at limiting magnitude 6, the naked-eye limit under a dark sky." },
  { when: "c. 3000–2500 BC", place: ["Giza, Egypt", "29.98° N · 31.13° E", "giza"], title: "Sirius opens the year",
    text: "After about 70 days hidden in the Sun’s glare, Sirius, the goddess Sopdet, reappeared at dawn just before the Nile flooded. Its return was linked to the Egyptian New Year.",
    center: [100, -14], fov: 70, only: ["CMa", "Ori"], targets: [{ p: [101.29, -16.72], r: 22, label: "Sirius · Sopdet" }],
    src: "The Metropolitan Museum of Art, “Telling Time in Ancient Egypt”; Sky & Telescope." },
  { when: "c. 700 BC", place: ["Ascra, Boeotia, Greece", "38.3° N · 23.1° E", "greece"], title: "Hesiod’s farming almanac",
    text: "“When the Pleiades, daughters of Atlas, are rising, begin your harvest, and your ploughing when they are going to set.” The same stars told sailors when the sea was safe.",
    center: [62, 20], fov: 58, only: ["Tau", "Ori"], targets: [{ p: [56.75, 24.12], r: 30, label: "The Pleiades" }],
    src: "Hesiod, Works and Days, lines 383–384, trans. H. G. Evelyn-White (1914)." },
  { when: "c. 130 BC", place: ["Rhodes, Greece", "36.4° N · 28.2° E", "rhodes"], title: "Hipparchus measures the stars",
    text: "Hipparchus ranked the stars by brightness, from 1st magnitude to 6th, the faintest the eye can see. Ptolemy’s Almagest kept the scale. It is the same scale Globe at Night and this project use today.",
    center: [84, 2], fov: 50, only: ["Ori"], mags: true, targets: [],
    src: "Britannica, “Hipparchus” and “Almagest”; Hearnshaw (1996)." },
  { when: "c. 1600s", place: ["Loup River, Nebraska · today in Chicago", "41.4° N · 98.4° W", "plains"], title: "The Skidi Pawnee star chart",
    text: "A star chart painted on hide, kept in a sacred bundle and now at the Field Museum in Chicago. The Pawnee called Polaris the Chief Star and Corona Borealis the Council of Chiefs.",
    center: [-128, 30], fov: 55, only: ["CrB", "Boo"], targets: [{ p: [-126.33, 26.71], r: 34, label: "Council of Chiefs · Corona Borealis" }],
    src: "Field Museum; Live Science; University of Nebraska State Museum." },
  { when: "1610", place: ["Padua, Italy", "45.41° N · 11.88° E", "padua"], title: "Galileo looks through a telescope",
    text: "In the Sidereus Nuncius he reported that the pale band of the Milky Way is made of countless stars, too faint to see one by one.",
    center: [78, 30], fov: 100, only: [], mw: 2.6, targets: [],
    src: "Galileo, Sidereus Nuncius (1610); Smithsonian Libraries." },
  { when: "1930", place: ["Lowell Observatory, Flagstaff", "35.20° N · 111.66° W", "flagstaff"], title: "Pluto, found under a dark sky",
    text: "Clyde Tombaugh found Pluto on photographs of Gemini. In 1958 the observatory urged Flagstaff to pass the world’s first outdoor-lighting ordinance.",
    center: [108, 24], fov: 55, only: ["Gem"], targets: [{ p: [110.03, 21.98], r: 26, label: "δ Geminorum · where Pluto was found" }],
    src: "Lowell Observatory, “Historic Research”." },
  { when: "1967", place: ["Longway Planetarium, Flint, Michigan", "43.02° N · 83.69° W", "forest"], title: "Birds that read the stars",
    text: "Stephen Emlen showed that indigo buntings migrate by the stars around Polaris. When he blacked out the sky within about 35° of it, the birds lost their way.",
    center: [40, 70], fov: 95, only: ["UMi", "UMa", "Cas"], polarCircle: 35, targets: [{ p: [37.95, 89.26], r: 14, label: "Polaris" }],
    src: "Emlen (1967), The Auk 84; Smithsonian Migratory Bird Center." },
  { when: "1976", place: ["Pacific Ocean · Hawaiʻi → Tahiti", "≈ 2,500 miles", "ocean"], title: "Hōkūleʻa crosses the Pacific",
    text: "Navigator Mau Piailug guided the canoe with no instruments, reading where stars rise and set, the swells and the birds. Hōkūleʻa is the Hawaiian name of Arcturus.",
    center: [-150, 22], fov: 70, only: ["Boo"], targets: [{ p: [-146.08, 19.18], r: 20, label: "Arcturus · Hōkūleʻa" }],
    src: "Polynesian Voyaging Society; PBS Wayfinders." },
  { when: "1994", place: ["Los Angeles", "34.05° N · 118.24° W", "Los Angeles"], title: "A blackout shows the Milky Way",
    text: "After the Northridge earthquake cut the power, residents reportedly called Griffith Observatory to ask about the strange sky. Many were seeing the Milky Way for the first time.",
    center: [86, 28], fov: 100, only: [], mw: 2.6, dark: true, targets: [],
    src: "Reported by the Los Angeles Times (1994), as retold in later articles (anecdote)." },
  { when: "Today", place: ["Manhattan, New York", "40.71° N · 74.01° W", "New York"], title: "Now the sky is fading",
    text: "The Milky Way is hidden from more than a third of humanity, and from nearly 80% of North Americans. The stars are the same. The light is not.",
    center: [84, 8], fov: 110, only: ["Ori", "Tau", "CMa", "Gem", "Aur"], L: core("New York").mag, targets: [],
    src: "Falchi et al. (2016), Science Advances. Sky drawn at downtown New York’s average limiting magnitude, 2.10 (our data)." },
];
const N = ERAS.length, HOLD = 7500, MOVE = 1800;

/* ---------- build panels + controls ---------- */
const canvas = document.getElementById("histSky"), track = document.getElementById("hTrack"), nav = document.getElementById("hNav"), playBtn = document.getElementById("hPlay"), placeEl = document.getElementById("hPlace");
track.innerHTML = ERAS.map(e => `<article class="era"><div class="when">${e.when}</div><h3>${e.title}</h3><p>${e.text}</p><div class="src">${e.src}</div></article>`).join("");
track.style.width = `${N * 100}vw`;
nav.innerHTML = ERAS.map((e, k) => `<button data-k="${k}" style="left:${8 + k * 84 / (N - 1)}%"><i></i><span>${k ? e.when : "Start"}</span></button>`).join("");
const TRAIL = [], r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
for (let i = 0; i < 520; i++) TRAIL.push({ u: r() * 1.04 - 0.02, dy: (r() + r() + r() - 1.5) * 14, m: sky.stars[Math.floor(r() * 900)][2] });

/* ---------- horizons: where it happened ---------- */
const INK = "#05070F", RIM = "rgba(201,138,168,.28)";
function horizon(ctx, D, kind, W, G, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = INK; ctx.strokeStyle = RIM; ctx.lineWidth = D(1);
  const poly = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(D(x), D(y)) : ctx.moveTo(D(x), D(y))); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  const dunes = (amp, seed) => { const pts = [[0, G + 40]]; for (let x = 0; x <= W; x += 20) pts.push([x, G - amp * (0.5 + 0.5 * Math.sin(x / 140 + seed) * Math.sin(x / 57 + seed * 2))]); pts.push([W, G + 40]); poly(pts); };
  if (HSIL[kind] && hasSil(HSIL[kind])) {
    ctx.fillStyle = "#06081A"; ctx.fillRect(0, D(G), D(W), D(240));   // solid night ground under the drawing
    drawSil(ctx, D(1), HSIL[kind], 0, G + 2, W, { tile: false, lights: 0, solid: true, squash: 0.8 });   // night: the land is a black cut-out, no greys or texture
  } else if (kind === "giza") {
    dunes(10, 1);
    for (const [cx, b, hgt] of [[0.56, 210, 140], [0.68, 200, 132], [0.77, 96, 64]]) poly([[W * cx - b / 2, G], [W * cx, G - hgt], [W * cx + b / 2, G]]);
  } else if (kind === "greece") {
    poly([[0, G], [W * 0.45, G], [W * 0.6, G - 70], [W * 0.78, G - 82], [W * 0.95, G - 30], [W, G - 26], [W, G + 40], [0, G + 40]]);
    const x0 = W * 0.62, y0 = G - 76; poly([[x0 - 6, y0], [x0 + 196, y0], [x0 + 196, y0 - 6], [x0 - 6, y0 - 6]]);
    for (let k = 0; k < 8; k++) poly([[x0 + k * 26, y0 - 6], [x0 + k * 26 + 9, y0 - 6], [x0 + k * 26 + 9, y0 - 58], [x0 + k * 26, y0 - 58]]);
    poly([[x0 - 8, y0 - 58], [x0 + 198, y0 - 58], [x0 + 198, y0 - 66], [x0 - 8, y0 - 66]]); poly([[x0 - 8, y0 - 66], [x0 + 95, y0 - 92], [x0 + 198, y0 - 66]]);
  } else if (kind === "rhodes") {
    poly([[W * 0.5, G], [W * 0.62, G - 46], [W * 0.7, G - 58], [W * 0.82, G - 30], [W, G - 22], [W, G], [W * 0.5, G]]);
    ctx.fillStyle = "#0A0F2A"; ctx.fillRect(0, D(G), D(W), D(60)); ctx.strokeStyle = "rgba(244,241,232,.06)"; for (let y = G + 4; y < G + 60; y += 5) { ctx.beginPath(); ctx.moveTo(0, D(y)); ctx.lineTo(D(W), D(y)); ctx.stroke(); }
  } else if (kind === "plains") {
    dunes(6, 3);
    for (const [cx, rw, rh] of [[0.58, 70, 34], [0.66, 56, 28], [0.73, 64, 31]]) { ctx.beginPath(); ctx.ellipse(D(W * cx), D(G), D(rw), D(rh), 0, Math.PI, 2 * Math.PI); ctx.fill(); ctx.stroke(); ctx.fillRect(D(W * cx - 9), D(G - rh - 6), D(18), D(8)); }
    ctx.strokeStyle = INK; for (let x = 0; x < W; x += 6) { ctx.beginPath(); ctx.moveTo(D(x), D(G + 2)); ctx.lineTo(D(x + 2), D(G - 6 - (x * 7919 % 9))); ctx.stroke(); }
  } else if (kind === "padua") {
    dunes(3, 5); const x0 = W * 0.5;
    const roofs = [[0, 60, 46], [62, 48, 58], [112, 70, 40], [184, 54, 64], [240, 66, 50], [308, 44, 38], [354, 70, 54]];
    for (const [dx, bw, bh] of roofs) poly([[x0 + dx, G], [x0 + dx, G - bh], [x0 + dx + bw / 2, G - bh - 12], [x0 + dx + bw, G - bh], [x0 + dx + bw, G]]);
    poly([[x0 + 120, G], [x0 + 120, G - 150], [x0 + 116, G - 150], [x0 + 131, G - 182], [x0 + 146, G - 150], [x0 + 142, G - 150], [x0 + 142, G]]);
    ctx.fillRect(D(x0 + 236), D(G - 92), D(64), D(92)); ctx.beginPath(); ctx.arc(D(x0 + 268), D(G - 92), D(34), Math.PI, 0); ctx.fill(); ctx.stroke();
    poly([[x0 + 263, G - 126], [x0 + 273, G - 126], [x0 + 273, G - 140], [x0 + 268, G - 148], [x0 + 263, G - 140]]);
  } else if (kind === "flagstaff" && hasSil("flagstaff")) {
    drawSil(ctx, D(1), "flagstaff", W * 0.22, G + 2, W * 0.8, { height: 120, lights: 0 });
  } else if (kind === "forest" && hasSil("forest")) {
    drawSil(ctx, D(1), "forest", W * 0.3, G + 2, W * 0.72, { height: 110, lights: 0 });
  } else if (kind === "flagstaff") {
    dunes(14, 2);
    for (let k = 0; k < 26; k++) { const x = W * (0.3 + k * 0.027) + (k * 37 % 11), hh = 40 + (k * 53 % 38); poly([[x - 9, G - 4], [x, G - 4 - hh], [x + 9, G - 4]]); }
    const ox = W * 0.66, R = 44; ctx.fillRect(D(ox - R), D(G - 34), D(2 * R), D(34)); ctx.beginPath(); ctx.arc(D(ox), D(G - 34), D(R), Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(201,138,168,.45)"; ctx.beginPath(); ctx.moveTo(D(ox - 5), D(G - 34)); ctx.lineTo(D(ox - 5), D(G - 34 - R + 2)); ctx.moveTo(D(ox + 5), D(G - 34)); ctx.lineTo(D(ox + 5), D(G - 34 - R + 2)); ctx.stroke();
  } else if (kind === "forest") {
    dunes(8, 4);
    for (let k = 0; k < 40; k++) { const x = W * (0.42 + k * 0.015), hh = 50 + (k * 61 % 46); poly([[x - 10, G], [x, G - hh], [x + 10, G]]); }
  } else if (kind === "ocean") {
    ctx.fillStyle = "#0A0F2A"; ctx.fillRect(0, D(G - 4), D(W), D(70)); ctx.strokeStyle = "rgba(244,241,232,.07)"; for (let y = G; y < G + 66; y += 5) { ctx.beginPath(); ctx.moveTo(0, D(y)); ctx.lineTo(D(W), D(y)); ctx.stroke(); }
    ctx.fillStyle = INK; ctx.strokeStyle = RIM; const cx = W * 0.64;
    // far islands on the horizon (the voyage ended in Tahiti) and faint starlight on the swell
    const isle = (x0, x1, hh) => { ctx.beginPath(); ctx.moveTo(D(x0), D(G)); ctx.bezierCurveTo(D(x0 + (x1 - x0) * 0.25), D(G - hh * 0.9), D(x0 + (x1 - x0) * 0.45), D(G - hh * 1.1), D(x0 + (x1 - x0) * 0.6), D(G - hh * 0.7)); ctx.bezierCurveTo(D(x0 + (x1 - x0) * 0.75), D(G - hh * 0.45), D(x0 + (x1 - x0) * 0.9), D(G - hh * 0.3), D(x1), D(G)); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = "rgba(14,16,40,.85)"; isle(W * 0.02, W * 0.2, 26); isle(W * 0.16, W * 0.3, 14); isle(W * 0.86, W * 0.97, 12);
    { let q = 9; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { const y = G + 6 + r() * 60, x = r() * W, l = 4 + r() * 14; ctx.fillStyle = `rgba(214,220,255,${0.05 + 0.12 * r()})`; ctx.fillRect(D(x), D(y), D(l), D(0.8)); } }
    if (hasSil("canoe")) drawSil(ctx, D(1), "canoe", cx - 150, G + 4, 300, { height: 300 * 654 / 1538, lights: 0, solid: true });   // Sara's double-hulled canoe, side view
    else {
    poly([[cx - 110, G - 8], [cx + 110, G - 8], [cx + 92, G + 4], [cx - 96, G + 4]]);
    const claw = (bx, hgt, wid) => { ctx.beginPath(); ctx.moveTo(D(bx), D(G - 10)); ctx.lineTo(D(bx - wid * 0.55), D(G - hgt)); ctx.quadraticCurveTo(D(bx - wid * 0.05), D(G - hgt * 0.55), D(bx + wid * 0.45), D(G - hgt * 0.95)); ctx.closePath(); ctx.fill(); ctx.stroke(); };
    claw(cx - 30, 160, 110); claw(cx + 50, 140, 96);
    }
  } else if (kind === "desert") { dunes(16, 0); }
  else if (kind === "Los Angeles" && hasSil("la1")) {          // Sara's Los Angeles, lights out: the 1994 blackout
    ctx.fillStyle = "#06081A"; ctx.fillRect(0, D(G), D(W), D(240));
    drawSil(ctx, D(1), "la1", W * 0.3, G + 2, W * 0.68, { tile: false, lights: 0, solid: true });
  }
  else { drawCity(ctx, D(1), kind, W * 0.3, G, W * 0.66, { lights: kind === "Los Angeles" ? 0 : 0.9, vScale: 0.5, context: true, ctxScale: 1.55 }); }
  ctx.restore();
}

/* ---------- draw one frame at position f (0 … N−1) ---------- */
let f = 0;
function frame() {
  const i = Math.min(N - 2, Math.floor(f)), t = f - i, a = ERAS[i], b = ERAS[i + 1], near = t < 0.5 ? a : b;
  track.style.transform = `translateX(${-f * 100}vw)`;
  const center = d3.geoInterpolate(a.center, b.center)(t), fov = a.fov + (b.fov - a.fov) * t;
  const La = a.L ?? PRISTINE, Lb = b.L ?? PRISTINE, L = La + (Lb - La) * t;
  const mw = (a.mw || 1.6) + ((b.mw || 1.6) - (a.mw || 1.6)) * t;
  const s = drawSky(canvas, sky, { limit: L, center, fov, lines: true, only: near.only, shift: [0.16, -0.08], mwBoost: mw, starScale: 1.05 });
  if (!s) return;
  const { ctx, dpr, w, h, proj } = s, D = v => v * dpr, path = d3.geoPath(proj, ctx), W = w / dpr, H = h / dpr, G = H - 118;
  const fade = 1 - Math.min(t, 1 - t) * 2;
  if (near.polarCircle) { ctx.save(); ctx.setLineDash([D(3), D(5)]); ctx.strokeStyle = `rgba(233,169,58,${0.7 * fade})`; ctx.lineWidth = D(1); ctx.beginPath(); path(d3.geoCircle().center([37.95, 89.26]).radius(near.polarCircle)()); ctx.stroke(); ctx.restore(); }
  if (near.mags) {
    ctx.font = `${D(13)}px Michroma`; ctx.fillStyle = `rgba(233,169,58,${0.9 * fade})`; ctx.textAlign = "left";
    for (const [ra, dec, m] of sky.stars) { if (m > 4.2) break; if (Math.abs(ra - 84) > 14 || dec < -12 || dec > 14) continue; const q = proj([ra, dec]); if (q) ctx.fillText(Math.max(1, Math.round(m)), q[0] + D(7), q[1] - D(5)); }
  }
  for (const tg of near.targets) { const q = proj(tg.p); if (q) ring(ctx, D, q, tg.r, tg.label, fade); }
  // the place: two horizons cross-fade, then the ground
  horizon(ctx, D, a.place[2], W, G, 1 - t); horizon(ctx, D, b.place[2], W, G, t);
  const gr = ctx.createLinearGradient(0, D(G), 0, h); gr.addColorStop(0, "rgba(5,7,15,.92)"); gr.addColorStop(1, "#04050C");
  ctx.fillStyle = gr; ctx.fillRect(0, D(G + (["rhodes", "ocean"].includes(near.place[2]) ? 62 : 0)), w, h);
  // the time line: a trail of stars under the era buttons
  const Y = H - 52;
  for (const d of TRAIL) { const x = W * (0.08 + d.u * 0.84); ctx.fillStyle = `rgba(244,241,232,${0.18 + 0.45 * clamp((6 - d.m) / 4, 0, 1)})`; ctx.beginPath(); ctx.arc(D(x), D(Y + d.dy), D(clamp(1.6 - 0.22 * d.m, 0.4, 1.4)), 0, 2 * Math.PI); ctx.fill(); }
  const cur = Math.round(f);
  placeEl.innerHTML = `<b>${ERAS[cur].place[0]}</b>${ERAS[cur].place[1] ? `<span>${ERAS[cur].place[1]}</span>` : ""}`;
  nav.querySelectorAll("button").forEach((btn, k) => btn.classList.toggle("on", k === cur));
  thenBtn.hidden = !(cur === N - 1 && Math.abs(f - cur) < 0.05);
  if (thenBtn.hidden && flipEl.classList.contains("open")) toggleThen(false);
}
/** thin amber ring + label, like an instrument callout */
function ring(ctx, D, q, rad, label, a) {
  if (a <= 0.02) return;
  ctx.strokeStyle = `rgba(233,169,58,${0.85 * a})`; ctx.lineWidth = D(1); ctx.beginPath(); ctx.arc(q[0], q[1], D(rad), 0, 2 * Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(q[0] + D(rad * 0.71), q[1] - D(rad * 0.71)); ctx.lineTo(q[0] + D(rad * 0.71 + 26), q[1] - D(rad * 0.71 + 26)); ctx.lineTo(q[0] + D(rad * 0.71 + 60), q[1] - D(rad * 0.71 + 26)); ctx.stroke();
  ctx.fillStyle = `rgba(244,241,232,${a})`; ctx.font = `${D(14)}px Questrial`; ctx.textAlign = "left"; ctx.fillText(label, q[0] + D(rad * 0.71 + 66), q[1] - D(rad * 0.71 + 22));
}

/* ---------- then and now: the last era turns over to show the table ---------- */
const thenBtn = document.getElementById("hThen"), flipEl = document.getElementById("hFlip");
function toggleThen(open = !flipEl.classList.contains("open")) {
  flipEl.classList.toggle("open", open); flipEl.setAttribute("aria-hidden", String(!open));
  track.style.opacity = open ? 0 : 1; document.getElementById("history").classList.toggle("thenopen", open); thenBtn.textContent = open ? "Back to the sky ↻" : "Then and now ↻";
}
thenBtn.onclick = () => toggleThen();

/* ---------- playback: ▶ plays through by itself; arrows and the time line jump ---------- */
let target = 0, anim = null, hold = null, playing = false;
function go(k) {
  target = clamp(k, 0, N - 1); anim?.stop(); clearTimeout(hold);
  const from = f, dist = Math.abs(target - from), dur = Math.min(MOVE * Math.max(1, dist * 0.6), 4000);
  anim = d3.timer(e => { const u = Math.min(1, e / dur); f = from + (target - from) * d3.easeCubicInOut(u); frame(); if (u === 1) { anim.stop(); anim = null; if (playing) schedule(); } });
}
function schedule() { clearTimeout(hold); hold = setTimeout(() => { if (!playing) return; if (target >= N - 1) { setPlaying(false); return; } go(target + 1); }, HOLD); }
function setPlaying(v) { playing = v; playBtn.textContent = v ? "❚❚ Pause" : target >= N - 1 ? "↺ Replay" : "▶ Play"; playBtn.classList.toggle("on", v);
  if (v) { if (target >= N - 1) { f = 0; target = 0; frame(); } if (!anim) schedule(); } else clearTimeout(hold); }
playBtn.onclick = () => { const start = !playing && target === 0 && f === 0; setPlaying(!playing); if (start) go(1); };
document.getElementById("hPrev").onclick = () => { setPlaying(false); go(Math.round(f) - 1); };
document.getElementById("hNext").onclick = () => { setPlaying(false); go(Math.round(f) + 1); };
nav.querySelectorAll("button").forEach(btn => btn.onclick = () => { setPlaying(false); go(+btn.dataset.k); });
document.getElementById("history").addEventListener("keydown", e => { if (e.key === "ArrowRight") document.getElementById("hNext").click(); if (e.key === "ArrowLeft") document.getElementById("hPrev").click(); });
new IntersectionObserver(es => { if (!es[0].isIntersecting && playing) setPlaying(false); }, { threshold: 0.2 }).observe(canvas);
addEventListener("resize", frame);
frame();

/* ---------- heritage table: which of their stars can you still see downtown? ---------- */
{
  const COLS = [["New York", "New York"], ["Chicago", "Chicago"], ["Los Angeles", "Los Angeles"], ["Phoenix", "Phoenix"], ["Flagstaff", "Flagstaff"]];
  const ROWS = [
    ["Sirius", "Egypt’s new year", -1.5], ["Arcturus", "Hōkūleʻa’s star", 0], ["Polaris", "sailors, buntings, the Pawnee Chief Star", 2.0],
    ["The Big Dipper", "Emlen’s buntings · all seven stars", 3.5], ["The Pleiades", "Hesiod · the Pawnee", 4.3], ["The Milky Way", "Galileo · L.A. 1994", 5],
  ];
  const host = document.getElementById("heritage");
  const head = `<tr><th>What they looked for</th><th class="n">Sky needed</th>${COLS.map(([c]) => `<th${c === "Flagstaff" ? ' class="amber"' : ""}>${c}<span>${core(c).mag.toFixed(2)}${core(c).n < 10 ? ` · ${core(c).n} sites` : ""}</span></th>`).join("")}<th>Their sky<span>≈ 6</span></th></tr>`;
  const body = ROWS.map(([name, who, need]) => `<tr><td><b>${name}</b><span>${who}</span></td><td class="n">${need <= 0 ? "any" : need >= 5 ? "≈ 5" : need.toFixed(1)}</td>${COLS.map(([c]) => {
    const L = core(c).mag, ok = L >= need, edge = ok && L - need < 0.2, thin = core(c).n < 10;
    return `<td><i class="${ok ? "yes" : "no"}${thin ? " thin" : ""}" title="${ok ? "visible" : "lost"}"></i>${edge ? "<small>barely</small>" : ""}${c === "Flagstaff" && !ok && need >= 5 ? "<small>almost · 7 saw it</small>" : ""}</td>`; }).join("")}<td><i class="yes"></i></td></tr>`).join("");
  host.innerHTML = `<div class="kicker">Then and now</div><h2>Which of their stars can you still see downtown?</h2>
    <p class="lede">Hipparchus could count about <b>${fmt(starsVisible(sky, 6))}</b> stars above the horizon. In downtown New York today: about <b>${fmt(starsVisible(sky, core("New York").mag))}</b>.</p>
    <table class="heritage"><thead>${head}</thead><tbody>${body}</tbody></table>
    <p class="note"><i class="yes"></i> visible &nbsp; <i class="no"></i> lost &nbsp;·&nbsp; Downtown = average sky 0–10 km from each center (site averages, all years; dashed = fewer than 10 sites). Sky needed: star catalog magnitudes and the Bortle scale (approximate).</p>`;
}
