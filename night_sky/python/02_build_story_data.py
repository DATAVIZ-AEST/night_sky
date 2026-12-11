"""
02 · Turn the clean dataset into the numbers the website draws (web/data/story.json).

Rule used everywhere: average each observation site (SiteID) first, then average the sites,
so one school group reporting 40 times from one spot counts once. Every value carries n = number of sites.
Thin data: n < 3 → not drawn · 3–9 → drawn faded with n.

Run from the project root:  python python/02_build_story_data.py
"""
import json
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
c = pd.read_csv(ROOT / "data" / "globe_at_night_clean.csv", low_memory=False)
v = c[c.ValidForMagnitude == True].copy()
METROS = ["New York", "Chicago", "Los Angeles", "Phoenix"]


def site_mean(df, keys):
    """mean limiting magnitude per group, averaging sites first; n = sites"""
    s = df.groupby(keys + ["SiteID"]).LimitingMag.mean().reset_index()
    out = s.groupby(keys).agg(mag=("LimitingMag", "mean"), n=("SiteID", "count")).reset_index()
    out["mag"] = out.mag.round(2)
    return out.to_dict("records")


m4 = v[v.City.isin(METROS)]
story = {
    # Q1 · distance rings: all years, by distance band
    "rings": site_mean(m4, ["City", "DistanceBand"]),
    # Q2 · urban / suburban / rural by year, per city and all metros together (within 100 km)
    "slider_by_city": site_mean(m4[m4.Within100km & m4.PlaceType.notna()], ["City", "PlaceType", "Year"]),
    "slider_all": site_mean(m4[m4.Within100km & m4.PlaceType.notna()], ["PlaceType", "Year"]),
    "sites_by_type": (m4[m4.Within100km & m4.PlaceType.notna()].groupby(["PlaceType", "City"]).SiteID.nunique()
                      .reset_index(name="sites").to_dict("records")),
    # Q2 · four cities × four years, within 50 km
    "grid": site_mean(m4[m4.DistanceKm <= 50], ["City", "Year"]),
    # reference city
    "flagstaff_core": site_mean(v[(v.City == "Flagstaff") & (v.DistanceKm <= 10)], ["City"]),
    "flagstaff_by_year": site_mean(v[v.City == "Flagstaff"], ["Year"]),
    "cores": site_mean(v[v.DistanceKm <= 10], ["City"]),
}

# What people saw · unique sky comments within 150 km of the four metros
t = c[c.City.isin(METROS) & c.SkyComment.notna()].drop_duplicates(["City", "SkyComment"]).copy()
low = t.SkyComment.str.lower()
KEYWORDS = {"Milky Way": r"milky way", "Orion": r"orion", "Moon": r"\bmoon", "planets": r"jupiter|venus|mars|saturn|planet",
            "no stars": r"\bno stars|could not see any|couldn.t see any", "streetlights": r"street ?light|streetlamp|lamp ?post",
            "light pollution": r"light pollution", "glow": r"glow", "airplanes": r"plane|aircraft"}
story["comments_total"] = int(len(t))
story["keywords"] = [{"word": k, "count": int(low.str.contains(p, regex=True).sum())} for k, p in KEYWORDS.items()]
story["comments"] = (t.assign(km=t.DistanceKm.round(0).astype(int))[["City", "Year", "km", "SkyComment"]]
                     .rename(columns={"SkyComment": "text"}).to_dict("records"))   # the site filters these by keyword

(ROOT / "web" / "data").mkdir(parents=True, exist_ok=True)
with open(ROOT / "web" / "data" / "story.json", "w") as f:
    json.dump(story, f, ensure_ascii=False)
print({k: (len(x) if isinstance(x, list) else x) for k, x in story.items()})
print("valid observations (4 metros):", len(m4))
