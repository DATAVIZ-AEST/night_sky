// Closing: a dark desert sky (Flagstaff's downtown average) over Phoenix with its lights almost off.
import { drawSky, drawCity } from "./sky.js";
const [story, sky] = await Promise.all([fetch("data/story.json").then(r => r.json()), fetch("data/sky.json").then(r => r.json())]);
await document.fonts.ready;
const c = document.getElementById("closingSky"), L = story.flagstaff_core[0].mag;
function paint() {
  const s = drawSky(c, sky, { limit: L, center: [84, 10], fov: 110, lines: true, only: ["Ori", "Tau", "Gem", "CMa"], grid: true, mwBoost: 2 }); if (!s) return;
  const W = s.w / s.dpr, H = s.h / s.dpr;
  drawCity(s.ctx, s.dpr, "desert", 0, H - 10, W, { lights: 0, vScale: 0.6 });
  drawCity(s.ctx, s.dpr, "Phoenix", W * 0.2, H - 10, W * 0.6, { lights: 0.12, vScale: 0.5 });
}
addEventListener("resize", paint); paint();
