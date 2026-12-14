# What the City Takes from the Sky

A scrolling data story about light pollution around **New York, Chicago, Los Angeles and Phoenix** (with **Flagstaff**, the first International Dark Sky City, as a counterpoint), built from citizen-science sky observations made between 2010 and 2025.

Sara María Vergara · PGDV 5100 · Hybrid project (Illustrator + D3)

## View it

- **Online:** open the GitHub Pages link for this repository (Settings → Pages).
- **Locally:** the page loads its data with `fetch`, so it needs a local server. In VS Code, use Live Server on `index.html`, or run `python3 -m http.server` in this folder and open `http://localhost:8000`.

## What the story covers

1. **Idea:** New York's night sky seen from 100–150 km away.
2. **History of the stars:** moments, from Giza to Manhattan today, when people read the night sky.
3. **The problem and five questions.**
4. **Methodology:** how a sky is measured (limiting magnitude, seven reference skies) and how the dataset was built and averaged.
5. **Q1 · How far do we need to go to see the stars?** Sky quality from each city center out to 150 km.
6. **Q2 · How is the sky changing?** Urban, suburban and rural skies from 2010 to 2025, and each city year by year.
7. **Further from the city:** drive away from each city and watch the stars return.
8. **Q3 · What do you want to see?** Orion, the Pleiades, the Milky Way and how dark the sky must be for each.
9. **Q4 · Why it matters:** people, wildlife, energy and heritage.
10. **Q5 · Solutions, Flagstaff, proposals for the four cities (with what cities already did with LED lighting) and closing.**

## Data and methods

- **Globe at Night** (globeatnight.org), 2010–2025: citizen observations of the limiting magnitude of the sky. Reports were cleaned, assigned to the four metro areas and grouped by distance band from downtown (0–10, 10–25, 25–50, 50–100, 100–150 km) and by place type (urban, suburban, rural, using the nearest census tract).
- **Thin data is marked** Values from fewer than 10 sites have a dashed amber edge, and values from fewer than 3 sites are not drawn. Nothing is interpolated.
- **Real stars:** the skies are drawn from the Hipparcos (XHIP) catalog via d3-celestial. The number of stars shown for each limiting magnitude is the number of catalog stars at least that bright.
- **External facts** (e.g. Falchi et al. 2016, Science Advances; Kyba et al. 2023, Science) are labeled where they appear and listed in the Sources section of the page.

The Python scripts that build the data are in `python/` (pandas, NumPy, SciPy). The raw Globe at Night files are not included here because of their size; they can be downloaded from globeatnight.org.

## Tools

HTML, CSS and JavaScript · **D3.js v7** (projections, scales, transitions) · Canvas 2D for the skies and skylines · Python for the data pipeline · Illustrator for the moodboard, style guide, storyboard and the landscape silhouettes.

## Files

```
index.html        the story
css/              layout and styles
js/               main.js (hook, types), history.js (history of the stars),
                  sections.js (methodology to proposals), closing.js,
                  sky.js (star renderer and skylines), skylines.js (city shapes)
data/             story.json (aggregated Globe at Night data), sky.json (star catalog subset)
img/sil/          landscape and city silhouettes
python/           data pipeline
```
