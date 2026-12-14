// What the City Takes from the Sky: final page. Loads the data, then starts each section.
import { drawSky, drawCity, drawCityDeep, starsVisible } from "./sky.js";

const [story, sky] = await Promise.all([fetch("data/story.json").then(r => r.json()), fetch("data/sky.json").then(r => r.json())]);
await document.fonts.ready;
const fmt = d3.format(",");
const ring = (c, b) => story.rings.find(r => r.City === c && r.DistanceBand === b);
const core = c => story.cores.find(r => r.City === c);

const KEY = ["Ori", "Tau", "Gem", "Aur", "CMa", "CMi", "Per", "Lep"], KEYN = ["Orion", "Taurus", "Gemini", "Auriga", "Canis Major", "Perseus"];
// ?test=A|B|C compares contour styles (Dec 10); default = B

/* ---------- 0 · hook: New York seen from far away (100–150 km), one still image ---------- */
{
  const canvas = document.getElementById("hookSky"), L = ring("New York", "100-150").mag;
  const paint = () => {
    const s = drawSky(canvas, sky, { limit: L, center: [80, 12], fov: 95, lines: true, lostLines: true, labels: true, grid: true, only: KEY, onlyNames: KEYN }); if (!s) return;
    const W = s.w / s.dpr, H = s.h / s.dpr, cw = W * 0.14;
    const wg = s.ctx.createLinearGradient(0, (H - 70) * s.dpr, 0, s.h); wg.addColorStop(0, "rgba(10,12,30,.85)"); wg.addColorStop(1, "#05070F");
    s.ctx.fillStyle = wg; s.ctx.fillRect(0, (H - 70) * s.dpr, s.w, s.h);
    drawCityDeep(s.ctx, s.dpr, "New York", (W - cw) / 2, H - 70, cw, { lights: 0.3, reflect: true, vScale: 0.6, L, ctxScale: 1.5 });   // smaller frame: the statue stays in scale with the city
  };
  addEventListener("resize", paint); paint();
}

/* ---------- 1 · magnitude scale: the same real patch at L = 1 … 7 ---------- */
{
  const host = document.getElementById("magscale");
  for (let L = 1; L <= 7; L++) {
    const fig = document.createElement("figure"), c = document.createElement("canvas");
    c.className = "sky"; fig.append(c);
    const cap = document.createElement("figcaption"); cap.innerHTML = `${L}<span>≈ ${fmt(starsVisible(sky, Math.min(L, 6.5)))} stars</span>`;
    fig.append(cap); host.append(fig);
    requestAnimationFrame(() => drawSky(c, sky, { limit: L, center: [80, 6], fov: 48, lines: false, horizon: 0.6, starScale: 0.9 }));
  }
}

/* ---------- 2 · dataset funnel ---------- */
{
  const F = [[83431, "Globe at Night reports worldwide, 2010 · 2015 · 2020 · 2025"], [5891, "within 150 km of New York, Chicago, Los Angeles or Phoenix"], [4845, "naked-eye reports only"],
    [3841, "with a real limiting magnitude (1–7)"], [3344, "on clear nights (≤ ¼ cloud)"], [3207, "at night, 6 pm – 5 am → our dataset"]];
  const x = d3.scaleSqrt().domain([0, 83431]).range([0, 100]);
  document.getElementById("funnel").innerHTML = F.map(([n, t]) => `<div class="row"><div class="num">${fmt(n)}</div><div class="bar" style="width:${Math.max(52, x(n)).toFixed(1)}%">${t}</div></div>`).join("");
}

/* ---------- 3 · urban / suburban / rural skies ---------- */
{
  const T = [["Urban", "New York", "Typically downtowns, apartment blocks, busy commercial streets."], ["Suburban", "suburb", "Typically houses, shopping centers and office parks around the city."], ["Rural", "desert", "Typically open land, small towns, farms and desert."]];
  const host = document.getElementById("typeSkies");
  T.forEach(([type, sk, desc]) => {
    const r = story.slider_all.find(q => q.PlaceType === type && q.Year === 2010);
    const sites = story.sites_by_type.filter(q => q.PlaceType === type).map(q => `${q.City} ${q.sites}`).join(" · ");
    const fig = document.createElement("figure"), c = document.createElement("canvas"); c.className = "sky";
    fig.append(c);
    fig.insertAdjacentHTML("beforeend", `<h3>${type}</h3><p>${desc}</p><p class="note">2010 average: magnitude ${r.mag.toFixed(2)} · ≈ ${fmt(starsVisible(sky, r.mag))} stars · ${r.n} sites<br>Sites (≤100 km, all years): ${sites}</p>`);
    host.append(fig);
    requestAnimationFrame(() => {
      const { ctx, dpr, w, h } = drawSky(c, sky, { limit: r.mag, center: [84, 0], fov: 70, lines: true, only: KEY });
      drawCity(ctx, dpr, sk, 0, h / dpr, w / dpr, { lights: type === "Rural" ? 0.05 : type === "Suburban" ? 0.35 : 0.7, vScale: sk === "New York" ? 0.55 : 1 });
    });
  });
}

/* ---------- flip cards: a button turns the card to show its other face ---------- */
document.querySelectorAll("[data-flip]").forEach(b => b.onclick = () => document.getElementById(b.dataset.flip).classList.toggle("flipped"));
