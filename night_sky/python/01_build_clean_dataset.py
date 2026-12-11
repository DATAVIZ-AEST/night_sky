"""
01 · Build the clean Globe at Night dataset for "What the City Takes from the Sky".

Input  (data/raw/):
  GaN2010.csv, GaN2015.csv, GaN2020.csv, GaN2025.csv   Globe at Night reports (NOIRLab), whole world
  upsai.csv                                             HUD Urbanization Perceptions Small Area Index (by 2010 census tract)
  2019_Gaz_tracts_national.zip                          Census Gazetteer: internal point (lat/lon) of each tract

Output (data/):
  globe_at_night_clean.csv   one row per observation near New York, Chicago, Los Angeles, Phoenix (≤150 km)
                             plus the reference city Flagstaff, AZ (≤25 km)

Run from the project root:  python python/01_build_clean_dataset.py
"""
import zipfile
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[1]
RAW, OUT = ROOT / "data" / "raw", ROOT / "data"

CITIES = {  # name: (lat, lon, radius_km)
    "New York": (40.7128, -74.0060, 150), "Chicago": (41.8781, -87.6298, 150),
    "Los Angeles": (34.0522, -118.2437, 150), "Phoenix": (33.4484, -112.0740, 150),
    "Flagstaff": (35.1983, -111.6513, 25),   # reference: first International Dark Sky City
}
BANDS = [0, 10, 25, 50, 100, 150]
BAND_LABELS = ["0-10", "10-25", "25-50", "50-100", "100-150"]


def haversine(la1, lo1, la2, lo2):
    la1, lo1, la2, lo2 = map(np.radians, [la1, lo1, la2, lo2])
    a = np.sin((la2 - la1) / 2) ** 2 + np.cos(la1) * np.cos(la2) * np.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * np.arcsin(np.sqrt(a))


# 1 · load the four years
frames = []
for year in (2010, 2015, 2020, 2025):
    d = pd.read_csv(RAW / f"GaN{year}.csv", low_memory=False)
    d["Year"] = year
    frames.append(d)
raw = pd.concat(frames, ignore_index=True)
print("raw observations:", len(raw))

# 2 · keep observations near each city; an observation near two cities goes to the closest
rows = []
for city, (la, lo, r) in CITIES.items():
    d = raw.copy()
    d["DistanceKm"] = haversine(la, lo, d.Latitude, d.Longitude)
    d = d[d.DistanceKm <= r]
    d["City"] = city
    rows.append(d)
s = pd.concat(rows, ignore_index=True).sort_values("DistanceKm").drop_duplicates("ID", keep="first")

# 3 · urban / suburban / rural from HUD UPSAI, via the nearest 2010 census-tract internal point
with zipfile.ZipFile(RAW / "2019_Gaz_tracts_national.zip") as z:
    gaz = pd.read_csv(z.open(z.namelist()[0]), sep="\t", dtype={"GEOID": str})
gaz.columns = [c.strip() for c in gaz.columns]
ups = pd.read_csv(RAW / "upsai.csv", dtype={"GEOID": str})
tracts = gaz.merge(ups[["GEOID", "UPSAI_Cat_Controlled"]], on="GEOID").dropna(subset=["UPSAI_Cat_Controlled"])
xyz = lambda la, lo: np.c_[np.cos(np.radians(la)) * np.cos(np.radians(lo)), np.cos(np.radians(la)) * np.sin(np.radians(lo)), np.sin(np.radians(la))]
dist, idx = cKDTree(xyz(tracts.INTPTLAT.values, tracts.INTPTLONG.values)).query(xyz(s.Latitude.values, s.Longitude.values))
s["TractGEOID2010"] = tracts.GEOID.values[idx]
s["PlaceType"] = pd.Series(tracts.UPSAI_Cat_Controlled.values[idx]).map({1: "Urban", 2: "Suburban", 3: "Rural"}).values
s.loc[dist * 6371 > 10, ["PlaceType", "TractGEOID2010"]] = np.nan   # no tract within 10 km → unknown

# 4 · cleaning rules
s["Hour"] = pd.to_numeric(s.LocalTime.astype(str).str[:2], errors="coerce")
s["LimitingMag"] = s.LimitingMag.where(s.LimitingMag.between(1, 7))           # drops -9999, -999 and 0 (2025 missing)
s["ValidForMagnitude"] = (s.ObsType.eq("GAN")                                  # naked eye only
                          & s.LimitingMag.notna()
                          & s.CloudCover.isin(["clear", "1/4 of sky"])         # clear or ≤ ¼ cloud
                          & ((s.Hour >= 18) | (s.Hour <= 4)))                  # 6 pm – 5 am
s["DistanceBand"] = pd.cut(s.DistanceKm, BANDS, labels=BAND_LABELS, include_lowest=True).astype(str)
s["Within100km"] = s.DistanceKm <= 100
s["SiteID"] = s.Latitude.round(2).astype(str) + "," + s.Longitude.round(2).astype(str)   # ~1 km spot
for col in ["SkyComment", "LocationComment"]:
    s[col] = s[col].astype(str).str.strip().replace({"nan": np.nan, "": np.nan})
s = s[s.ValidForMagnitude | s.SkyComment.notna() | s.LocationComment.notna()]

cols = ["ID", "Year", "City", "LocalDate", "LocalTime", "Latitude", "Longitude", "DistanceKm", "DistanceBand", "Within100km",
        "PlaceType", "TractGEOID2010", "SiteID", "ObsType", "Constellation", "CloudCover", "LimitingMag",
        "ValidForMagnitude", "SkyComment", "LocationComment"]
s = s[cols].sort_values(["City", "Year", "LocalDate", "LocalTime"])
s["DistanceKm"] = s.DistanceKm.round(2)
s.to_csv(OUT / "globe_at_night_clean.csv", index=False)
print("rows:", len(s), "· valid for magnitude:", int(s.ValidForMagnitude.sum()))
print(s[s.ValidForMagnitude].groupby(["City", "Year"]).size().unstack())
