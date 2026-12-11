"""
03 · Compact sky catalog for the website (web/data/sky.json).

Input (data/sky_raw/, from d3-celestial by Olaf Frohn, BSD license; stars from XHIP / Hipparcos):
  stars.6.json  constellations.lines.json  constellations.json  starnames.json  mw.json
Output: web/data/sky.json
  stars:  [[ra, dec, mag, bv], ...]  every naked-eye star (mag ≤ 6), ra/dec in degrees
  lines:  {"Ori": [[[ra,dec],...], ...], ...}          constellation stick figures
  names:  [[ra, dec, "Orion", rank], ...]              constellation labels (rank 1–2)
  stars_named: [[ra, dec, "Betelgeuse", mag], ...]     proper names of bright stars (mag ≤ 2.6)
  mw:     [[ra, dec], ...] rings for the 5 Milky Way brightness levels (simplified)
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "sky_raw"
r2 = lambda x: round(x, 2)

stars = json.load(open(RAW / "stars.6.json"))["features"]
S = []
for f in stars:
    p, (ra, dec) = f["properties"], f["geometry"]["coordinates"]
    try: bv = round(float(p.get("bv") or 0.6), 2)
    except ValueError: bv = 0.6
    S.append([r2(ra), r2(dec), round(p["mag"], 2), bv])
S.sort(key=lambda s: s[2])

lines = {f["id"]: [[[r2(a), r2(b)] for a, b in seg] for seg in f["geometry"]["coordinates"]]
         for f in json.load(open(RAW / "constellations.lines.json"))["features"]}
names = [[r2(f["geometry"]["coordinates"][0]), r2(f["geometry"]["coordinates"][1]), f["properties"]["name"], int(f["properties"]["rank"])]
         for f in json.load(open(RAW / "constellations.json"))["features"] if int(f["properties"]["rank"]) <= 2]

starnames = json.load(open(RAW / "starnames.json"))
named = []
for f in stars:
    nm = starnames.get(str(f["id"]), {}).get("name", "")
    if nm and f["properties"]["mag"] <= 2.6:
        ra, dec = f["geometry"]["coordinates"]
        named.append([r2(ra), r2(dec), nm, round(f["properties"]["mag"], 2)])

def simplify(ring, step):                      # keep every n-th vertex; enough for a soft glow
    return [[r2(a), r2(b)] for a, b in ring[::step]]
mw = []
for f in json.load(open(RAW / "mw.json"))["features"]:
    mw.append([simplify(ring, 6) for poly in f["geometry"]["coordinates"] for ring in poly if len(ring) > 12])

out = {"stars": S, "lines": lines, "names": names, "stars_named": named, "mw": mw,
       "source": "d3-celestial (Frohn 2015, BSD); stars: XHIP (Anderson & Francis 2012), Hipparcos"}
dest = ROOT / "web" / "data" / "sky.json"
json.dump(out, open(dest, "w"), separators=(",", ":"), ensure_ascii=False)
print(len(S), "stars ·", len(lines), "constellations ·", len(named), "named ·", sum(len(m) for m in mw), "mw rings ·", dest.stat().st_size // 1024, "KB")
