// Vector skylines (browser module) built from real landmarks of each city (own drawing, simplified).
// Units: width 100, y up from ground (0). Returns { main: outline polygon, extras: [polygons] }.
const R = (x, w, h, y0 = 0) => [[x, y0], [x + w, y0], [x + w, y0 + h], [x, y0 + h]];
const C = (cx, w, h, y0 = 0) => R(cx - w / 2, w, h, y0);                        // centered rect
const TRAP = (cx, wb, wt, h, y0 = 0) => [[cx - wb / 2, y0], [cx + wb / 2, y0], [cx + wt / 2, y0 + h], [cx - wt / 2, y0 + h]];
const TRI = (cx, w, h, y0) => [[cx - w / 2, y0], [cx + w / 2, y0], [cx, y0 + h]];
const DOME = (cx, r, y0, ry = r) => { const p = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; p.push([cx + r * Math.cos(a), y0 + ry * Math.sin(a)]); } return p; };
const STEPS = (cx, tiers, y0 = 0) => tiers.map(([w, h], i) => C(cx, w, h - (i ? tiers[i - 1][1] : 0) + 0.01, (i ? tiers[i - 1][1] : 0) + y0 - 0.005));
const PALM = (x, h, lean = 0.6) => {
  const t = [[x - 0.18, 0], [x + 0.18, 0], [x + lean + 0.12, h], [x + lean - 0.12, h]];
  const cx = x + lean, cy = h, f = [];
  [[-150, 3.2], [-120, 3], [-60, 3], [-30, 3.2], [-175, 2.6], [-5, 2.6], [90, 1.6], [150, 2.2], [30, 2.2]].forEach(([deg, L]) => {
    const a = deg * Math.PI / 180, ex = cx + L * Math.cos(a), ey = cy + L * Math.sin(a) * 0.75 + (Math.abs(deg) > 90 || deg < 0 ? 0 : 0);
    const droop = deg < 0 ? -0.6 : 0;
    const nx = -Math.sin(a) * 0.32, ny = Math.cos(a) * 0.32;
    f.push([[cx, cy], [(cx + ex) / 2 + nx, (cy + ey) / 2 + ny + 0.25], [ex, ey + droop], [(cx + ex) / 2 - nx * 0.3, (cy + ey) / 2 - ny * 0.3]]);
  });
  return [t, ...f];
};
const SAGUARO = (x, h) => [C(x, 0.7, h), R(x - 1.6, 0.6, h * 0.35, h * 0.3), R(x - 1.6, 1.3, 0.55, h * 0.3), R(x + 1.0, 0.6, h * 0.45, h * 0.45), R(x + 0.3, 1.3, 0.55, h * 0.45),
  DOME(x, 0.35, h), DOME(x - 1.3, 0.3, h * 0.65), DOME(x + 1.3, 0.3, h * 0.9)];

function nyc() {
  const s = [], extras = [];
  // Liberty Island + Statue of Liberty (drawn as separate shapes so the arm and torch keep their shape)
  s.push(R(1, 12, 1.2));
  const L = (px, py) => [7 + px * 23, 1.2 + py * 23];
  const P = pts => pts.map(([px, py]) => L(px, py));
  const lib = [
    P([[-0.17, 0], [0.17, 0], [0.17, 0.07], [-0.17, 0.07]]),
    P([[-0.11, 0.07], [0.11, 0.07], [0.1, 0.35], [-0.1, 0.35]]),
    P([[-0.125, 0.35], [0.125, 0.35], [0.125, 0.38], [-0.125, 0.38]]),
    P([[-0.075, 0.38], [0.075, 0.38], [0.05, 0.64], [-0.045, 0.64]]),
    P([[-0.05, 0.63], [0.055, 0.63], [0.045, 0.68], [-0.04, 0.68]]),
    P([[-0.022, 0.675], [0.022, 0.675], [0.024, 0.72], [0.0, 0.735], [-0.024, 0.72]]),
    P([[0.025, 0.64], [0.05, 0.645], [0.075, 0.86], [0.055, 0.865]]),
    P([[0.045, 0.86], [0.09, 0.86], [0.083, 0.885], [0.052, 0.885]]),
    P([[0.05, 0.885], [0.085, 0.885], [0.07, 0.93]]),
    P([[-0.085, 0.53], [-0.05, 0.525], [-0.045, 0.62], [-0.08, 0.625]]),
  ];
  [-70, -40, -12, 15, 42, 70].forEach(d => { const a = (90 - d) * Math.PI / 180, cx = Math.cos(a), cy = Math.sin(a);
    lib.push(P([[cx * 0.018 - cy * 0.006, 0.705 + cy * 0.018 + cx * 0.006], [cx * 0.018 + cy * 0.006, 0.705 + cy * 0.018 - cx * 0.006], [cx * 0.05, 0.705 + cy * 0.05]])); });
  extras.push(...lib);
  // Manhattan
  s.push(R(16, 84, 1.6));
  const fill = [[17, 2.2, 7], [19.4, 2.6, 11], [22.2, 1.8, 9], [28.4, 2.4, 14], [31, 2.6, 18], [33.8, 2, 12], [36, 3, 16], [39.2, 2.2, 10], [41.6, 2.6, 13],
    [44.4, 3.2, 19], [47.8, 2.2, 11], [50.2, 2.4, 15], [60.4, 2.2, 13], [66.6, 2.4, 16], [69.2, 2, 11], [75.4, 2.6, 18], [78.2, 2.2, 13], [80.6, 3, 20], [83.8, 2.4, 12],
    [86.4, 2.6, 15], [89.2, 2.2, 10], [91.6, 3, 17], [94.8, 2.4, 11], [97.4, 2.6, 8]];
  fill.forEach(([x, w, h]) => s.push(R(x, w, h)));
  // One World Trade Center
  s.push(C(26, 3.6, 5), TRAP(26, 3.6, 2.2, 26, 5), C(26, 1.4, 1, 31), C(26, 0.16, 8, 32));
  // Empire State Building
  s.push(...STEPS(55, [[5.4, 7], [4, 22], [3, 25], [2.2, 27], [1.4, 28.5], [0.7, 30.5]]), C(55, 0.16, 4.5, 30.5));
  // Chrysler Building
  s.push(C(63.6, 3.2, 20), C(63.6, 2.6, 1.2, 20));
  for (let i = 0; i < 5; i++) s.push(DOME(63.6, 1.3 - i * 0.24, 21 + i * 0.75, 0.9));
  s.push(TRI(63.6, 0.5, 4.2, 24.2));
  // 432 Park Ave + Central Park Tower
  s.push(C(72.4, 1.6, 31));
  return { main: s, extras };
}

function chicago() {
  const s = [R(0, 100, 1.6)];
  const fill = [[1, 3, 9], [4.4, 2.6, 14], [7.4, 3, 7], [10.8, 2.6, 16], [13.8, 3.2, 11], [17.4, 2.4, 19], [20.2, 3, 10], [23.6, 2.6, 22], [27, 3, 13],
    [30.4, 2.4, 17], [45.6, 2.6, 18], [48.6, 2.4, 14], [58.6, 2.2, 16], [66.2, 2.6, 15], [69.2, 2.2, 12], [79.6, 2.6, 13], [82.6, 3, 18], [86, 2.6, 9], [89, 3, 14], [92.4, 2.6, 8], [95.4, 3, 11]];
  fill.forEach(([x, w, h]) => s.push(R(x, w, h)));
  // Willis Tower: bundled tubes, stepped, two antennas
  s.push(C(39, 7.2, 20), R(35.4, 4.8, 26), R(37.8, 4.8, 30.5), R(37.8, 2.4, 33));
  s.push(C(38.5, 0.22, 7, 33), C(41.4, 0.22, 6.2, 30.5));
  // Trump International Hotel & Tower: setbacks + spire
  s.push(...STEPS(54.6, [[5.2, 17], [4.4, 22], [3.6, 26]]), C(54.6, 0.2, 5.5, 26));
  // Aon Center
  s.push(C(62.2, 3.6, 27.5));
  // John Hancock Center: tapered, two antennas
  s.push(TRAP(74.5, 6, 3.8, 28.5), C(73.6, 0.2, 7, 28.5), C(75.4, 0.2, 6, 28.5));
  return { main: s, extras: [] };
}

function losAngeles() {
  const s = [R(0, 100, 1.4)];
  const fill = [[1, 3.2, 4], [4.6, 2.4, 6], [7.4, 4, 3.5], [30.2, 3, 11], [33.6, 2.6, 15], [36.6, 3, 19], [39.8, 2.6, 23], [61.6, 3, 21], [64.8, 2.6, 17], [67.8, 3.4, 13], [71.6, 3, 9], [75, 4, 5]];
  fill.forEach(([x, w, h]) => s.push(R(x, w, h)));
  // Los Angeles City Hall: base, tower, pyramid
  s.push(C(20, 9, 5), C(20, 3.4, 14, 5), C(20, 2.6, 2.4, 19), TRAP(20, 2.2, 0.4, 3.6, 21.4), C(20, 0.14, 1.4, 25));
  // Aon Center / Two California Plaza
  s.push(C(44.8, 3.6, 24.5));
  // U.S. Bank Tower: round, stepped crown
  s.push(C(50.2, 5, 29), C(50.2, 4, 1.2, 29), C(50.2, 3, 1.2, 30.2), C(50.2, 1.8, 1, 31.4));
  // Wilshire Grand Center: sail top + spire
  s.push(C(57, 5, 28), [[54.5, 28], [59.5, 28], [59.5, 31.5]], C(58.8, 0.18, 5.5, 31));
  // Griffith Observatory
  s.push(C(88, 13, 2.2, 1.4), C(88, 5, 2.4, 3.6), DOME(88, 2.4, 6), C(88, 0.4, 0.6, 8.3), C(82.6, 2.2, 1.8, 3.6), DOME(82.6, 1.1, 5.4), C(93.4, 2.2, 1.8, 3.6), DOME(93.4, 1.1, 5.4));
  return { main: s, extras: [...PALM(11, 9, 0.5), ...PALM(26.5, 11, -0.5), ...PALM(77.5, 8.5, 0.6)] };
}

function phoenix() {
  const s = [R(0, 100, 1.4)];
  // Arizona State Capitol: wings, dome, Winged Victory
  s.push(C(9, 13, 4.5), C(9, 5, 1.6, 4.5), DOME(9, 1.9, 6.1, 1.7), C(9, 0.3, 1.4, 7.7), TRI(9, 1, 0.8, 9));
  // St. Mary's Basilica: two bell towers with domed caps, gable
  s.push(C(25, 6, 5.5), TRI(25, 4, 2.2, 5.5), C(22.6, 1.4, 9.5), DOME(22.6, 0.75, 9.5, 1), C(22.6, 0.12, 1.2, 10.4), C(27.4, 1.4, 9.5), DOME(27.4, 0.75, 9.5, 1), C(27.4, 0.12, 1.2, 10.4));
  // Downtown towers
  const fill = [[31.6, 3, 8], [35, 4, 20], [39.6, 4.2, 24], [44.4, 3, 14], [64.4, 4.4, 22], [69.4, 3.2, 12], [73, 4, 17], [77.6, 3, 9]];
  fill.forEach(([x, w, h]) => s.push(R(x, w, h)));
  s.push(C(37, 2.6, 1.2, 20), C(41.7, 3, 1.4, 24));                  // Renaissance Square caps
  // Chase Tower (tallest) with rooftop structure
  s.push(C(51.5, 6, 29), C(51.5, 3.2, 1.6, 29), C(50.2, 0.2, 3, 30.6));
  // Wells Fargo Plaza / 44 Monroe
  s.push(C(59.6, 4.6, 25), C(59.6, 3.6, 1, 25));
  // Phoenix Convention Center (low, long)
  s.push(R(81, 14, 3.4), DOME(84, 1.2, 3.4, 0.8), DOME(92, 1.2, 3.4, 0.8));
  return { main: s, extras: [...PALM(15.5, 9, 0.5), ...PALM(18, 7.5, -0.4), ...SAGUARO(97, 6), ...SAGUARO(2, 5)] };
}

function generic() {
  // a standard city, no landmarks: varied blocks, a few setbacks and two antennas
  const s = [R(0, 100, 1.4)], hs = [9, 14, 7, 18, 12, 22, 10, 16, 26, 13, 8, 20, 30, 15, 11, 24, 17, 9, 21, 12, 7, 15, 10, 6];
  let x = 0.5;
  hs.forEach((h, i) => { const w = 2.6 + (i * 7 % 5) * 0.5; s.push(R(x, w, h)); if (h > 19) s.push(C(x + w / 2, w * 0.6, 3, h)); if (h === 30 || h === 26) s.push(C(x + w / 2, 0.2, 5, h + 3)); x += w + 0.35; });
  return { main: s, extras: [] };
}
function suburb() {
  const s = [R(0, 100, 0.8)];
  for (let i = 0; i < 12; i++) { const x = 1.5 + i * 8.25, w = 5 + (i % 3) * 0.6; s.push(R(x, w, 3.2), [[x - 0.6, 3.2], [x + w + 0.6, 3.2], [x + w / 2, 5.4 + (i % 2) * 0.4]]); }
  return { main: s, extras: [] };
}
function desert() {
  const s = [[[0, 0], [100, 0], [100, 2], [88, 3.6], [76, 2.2], [60, 4.4], [48, 2.6], [36, 3.2], [22, 1.6], [10, 3], [0, 1.8]]];
  return { main: s, extras: [...SAGUARO(14, 6), ...SAGUARO(67, 7.5), ...SAGUARO(86, 5)] };
}

// ---------- outline of the union (upper envelope sampled along x) ----------
function heightAt(poly, x) {
  let top = -1;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length];
    if ((x >= Math.min(x1, x2)) && (x <= Math.max(x1, x2)) && x1 !== x2) { const y = y1 + (y2 - y1) * (x - x1) / (x2 - x1); if (y > top) top = y; }
  }
  return top;
}
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]]; let dm = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]; const d = Math.abs((b[1] - a[1]) * x - (b[0] - a[0]) * y + b[0] * a[1] - b[1] * a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d > dm) { dm = d; idx = i; }
  }
  if (dm > eps) return rdp(pts.slice(0, idx + 1), eps).slice(0, -1).concat(rdp(pts.slice(idx), eps));
  return [a, b];
}
function outline(polys) {
  const xs = polys.flat().map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), step = 0.01, pts = [];
  for (let x = x0; x <= x1 + 1e-9; x += step) { let h = 0; for (const p of polys) h = Math.max(h, heightAt(p, x)); pts.push([+x.toFixed(3), h]); }
  // keep vertical walls crisp: insert corner points where height jumps
  const out = [[x0, 0]];
  for (let i = 0; i < pts.length; i++) {
    if (i && Math.abs(pts[i][1] - pts[i - 1][1]) > 0.08 && Math.abs(pts[i][1] - pts[i - 1][1]) / step > 30) out.push([pts[i][0], pts[i - 1][1]]);
    out.push(pts[i]);
  }
  out.push([x1, 0]);
  return rdp(out, 0.012);
}
const SKY = { generic, "New York": nyc, "Chicago": chicago, "Los Angeles": losAngeles, "Phoenix": phoenix, suburb, desert };
const _memo = {};
function skyline(name) { if (_memo[name]) return _memo[name]; const s = SKY[name](); return (_memo[name] = { outline: outline(s.main), parts: s.main, extras: s.extras, height: Math.max(...s.main.flat().map(p => p[1]), ...s.extras.flat().map(p => p[1])) }); }

/** SVG path data for a skyline drawn `width` px wide, standing on y = 0 (negative y is up). */
export function skylinePaths(name, width, vScale = 1) {
  const sk = skyline(name), sc = width / 100;
  const d = poly => "M" + poly.map(([x, y]) => `${(x * sc).toFixed(2)},${(-y * sc * vScale).toFixed(2)}`).join("L") + "Z";
  return { paths: [d(sk.outline), ...sk.extras.map(d)], height: sk.height * sc * vScale };
}
export { skyline };
