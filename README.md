# India 3D travel map

An interactive 3D map of India for choosing places, stepping inside them and planning a trip.

- **121 headline places** in every state and union territory, each with a walk-through 3D scene on real terrain,
  an estimate of how busy it is hour by hour, a visitor guide (climate by month, what to pack, tickets, how to get
  there, permits, tips), a rating for visits with children and a clear "Extra care with toddlers" sign where a visit is demanding with a small child (a caution with its reason, never a ban).
- **About 10,400 local sights** around them (temples, forts, museums, lakes, waterfalls, parks, viewpoints), shown
  as "Worth visiting nearby", as dots when you zoom in, in search, and addable to a trip. They carry facts and
  links, and each can be stepped inside as well: not a model of the sight itself, which nobody has surveyed, but a
  **typical place of its kind** (a typical fort, lake, church) built by the page on the real lie of the land there,
  and labelled as such everywhere.
- **A trip planner**: pick places, get them put in order, a day-by-day plan with travel legs, a budget, a packing
  list, permits to arrange, and exports (text, calendar file, Google Maps route).

## Run it

It is a static site. Serve the folder over HTTP (opening `index.html` straight from disk does not work, because
browsers block JavaScript modules on `file://`).

```bash
python3 -m http.server 8123
```

Then open `http://localhost:8123`. Any static web server or host works the same way; there is no build step.

## What is real, what is estimated

| Shown | Where it comes from |
|---|---|
| "≈ N there now", busy levels | **Estimated.** India has no public live counter for its tourist places. The last published yearly count for a place is spread over months, weekdays and opening hours with assumed patterns (`js/crowd.js`). Each place links the source of its count (`js/footfall.js`). Where only a town, district, state or monument-circle total exists, it is shown as context and never turned into a number for the place. |
| "People exploring this map now" | **Live**, but only when the page runs as a shared Claude artifact: it counts people who have the page open. |
| Walk-through scenes | **Models, not scans.** Simplified 3D reconstructions from each place's known layout and style (`js/scenes.js`), standing on real elevation data. |
| Step inside a local sight | **A typical model, not a likeness.** The row is sorted into a kind of place from its own name and description (`js/gen/index.js`); a faith is shown only where those words name it, otherwise a plain place of worship or visitor site stands in. The buildings follow the region's usual style and are generated in the browser (`js/gen/`). The land is real but coarse: one height every 600 m (`assets/lt`). The first stop reads out the row's own description with its source; nothing else said inside is a fact about that sight. Weather is borrowed from the nearest headline place within 120 km and 400 m of height, and says so; where there is none, a clear day is shown. The people are there for scale: no visitor estimate exists for these sights. |
| Weather in the walk-through | **Typical, not forecast.** The month's climate averages are turned into clear sky, cloud, rain, snow or mist with a rule of thumb (`typical()` in `js/guide.js`). Sound is synthesised in the browser; the guide is read by the device's own voice. |
| Climate by month | Long-run averages, mostly 1991 to 2020. For 69 places: India Meteorological Department station normals as given in Wikipedia climate tables (`js/climate_obs.js`), not checked against the Department's own publications; six tables cover older years and three carry a caveat on the card. For the rest: NASA POWER, corrected for altitude and nudged towards nearby NOAA GHCN stations (`js/climate.js`); hill and mountain places without a station nearby are marked as rough estimates. |
| Tickets, permits, age rules | Collected by web search in December 2026 and read from search-result text, because the official sites could not be opened from the build machine. Each carries its source (`data/*.json`, `js/fees.js`). **Not checked at the counter: confirm before you go.** |
| "Good with children", "Extra care with toddlers" | **This map's own judgement** (`js/kids.js`), plus warnings worked out from height and climate. Published rules are quoted with their source where one was found. Not medical advice. |
| Road distances | Real routes on OpenStreetMap roads between the headline places (OSRM). Driving **times are assumptions**: 25 km/h for the first 15 km of a drive, then 54 km/h on the plains or 34 km/h in the hills. Train and flight legs are rough estimates. |
| Airports and stations | OurAirports and a 2016 list of Indian Railways stations. Newer ones may be missing, and a listed airport may have few flights. |
| Local sights | Wikivoyage "See" and "Do" listings and Wikidata items with an English Wikipedia article, written by volunteers. Before publishing, every entry's text was read once and 280 were left out: businesses and adverts, places outside India, pins standing in the sea or in the wrong state, military zones, and reefs and islands closed to visitors (the last by this map's own judgement). Contact details and rude or loaded wording were cut from about 150 more (`data/local_review.json`, applied by `tools/clean_local.mjs`). **Not checked place by place:** opening times, tickets, permits, and whether a sight is open to visitors at all. Hours and prices are shown "as written on Wikivoyage". Coverage is thinner in the North-East, Ladakh and small towns. |

## Real photographs and 360° photos

`js/photos.js` lists 340 freely licensed photographs and six 360° photographs on Wikimedia Commons chosen for the
places, with author and licence for each. They were chosen from metadata. Their titles, captions and credits were
read once, and seven that plainly do not show their place were left out (`data/photo_review.json`), but nobody has
looked at the pictures themselves yet. **None is bundled**:
Wikimedia asks automated downloads to carry a contact address, and none was given at build time. Until then each
place links out to its Commons photos, Street View and Google Maps.

To bundle them (the page then shows a photo gallery and a look-around 360° viewer, both already built in `js/pano.js`):

```bash
WIKIMEDIA_CONTACT="you@example.org or https://your.site" python3 tools/bake_photos.py
```

```bash
node tools/clean_photos.mjs
```

```bash
python3 tools/bake_small.py
```

Look at the downloaded pictures before publishing, and keep the credits: most files are CC BY-SA.

As a Claude artifact the page declares two capabilities: `room` (the count of people exploring the map) and
`downloads` (the calendar file). Looking around a 360° photo by moving the phone will also need `motion` once
panoramas are bundled.

## Settings

`config.js`, all optional:

- `LIVE_FEED_URL`: a URL returning `{"taj": 4210, ...}` (people on site now by place id). Those numbers then replace
  the estimates and are labelled Live.
- `GOOGLE_MAPS_EMBED_KEY`: shows Street View inside the page instead of linking out. Not tested.
- `LIVE_WEATHER: true`: asks Open-Meteo for the weather now and a 3-day outlook when a place is opened. Works only
  on your own copy (a hosted Claude artifact cannot call other sites).

## Layout

```
index.html, css/app.css, config.js
js/app.js        the page: finder, place card, planner, walk controls
js/map.js        the 3D map of India        js/walk.js   walk-through engine (light, weather, people)
js/scenes.js     42 scene builders          js/kit.js    building blocks for them
js/places.js     the 121 places             js/crowd.js  the visitor estimate
js/guide.js      visitor guide sections     js/trip.js   routing, schedule, budget, exports
js/nearby.js     local-sights layer         js/pano.js   360° viewer and photo gallery
js/gen/          typical walk-throughs of local sights: index.js (sorting, style, terrain), common.js (helpers),
                 base.js and ten pack files of builders, README.md (the guide for writing one)
js/sound.js      synthetic ambience and spoken guide
js/footfall.js climate.js climate_obs.js access.js fees.js kids.js local.js photos.js   data
assets/          relief and height maps, state outlines, terrain per place, road matrix, thumbnails
data/            research notes behind js/fees.js, with sources
tools/           scripts that rebuild the data (below)
vendor/three.min.js
```

## Rebuilding the data

Each script says in its header what it reads and needs. All use open data and no API keys.

| Script | Writes | From |
|---|---|---|
| `tools/bake_map.py`, `tools/bake_terrain.py` | `assets/relief.jpg`, `height.png`, `india.json`, `terrain/*.png` | Terrain Tiles on AWS, Natural Earth, DataMeet state boundaries |
| `tools/bake_climate.py` | `js/climate.js` | NASA POWER, NOAA GHCN-Daily |
| `tools/bake_climate_obs.py` | `js/climate_obs.js` | Wikipedia climate tables (IMD normals) |
| `tools/bake_access.py` | `js/access.js` | OurAirports, DataMeet railways |
| `tools/bake_roads.py` | `assets/roads.json` | public OSRM server (OpenStreetMap) |
| `tools/build_info.py` | `js/fees.js` | `data/*.json` |
| `tools/bake_local.py`, then `node tools/clean_local.mjs` | `js/local.js` | Wikivoyage, Wikidata; the second step applies the read-through decisions in `data/local_review.json` |
| `tools/bake_photos.py`, then `node tools/clean_photos.mjs` | `js/photos.js`, `assets/photos`, `assets/pano` | Wikimedia Commons; the second step tidies credits and captions and applies `data/photo_review.json` |
| `tools/bake_thumbs.mjs`, `tools/bake_small.py` | `assets/thumbs` | the walk-through scenes (needs Playwright and the local server) |

Checks: `node tools/check_scenes.mjs` builds every scene and reports broken geometry; `node tools/check_trip.mjs`
checks the visitor model against the published counts and plans the ready-made routes.

## Typical walk-throughs of local sights

`js/gen/index.js` sorts every row of `js/local.js` into one of 47 kinds of place, picks one of ten regional building
styles from its state, reads its terrain from `assets/lt` and hands it to a builder from the registry (`js/gen/base.js`
and the pack files beside it). A kind without a builder of its own falls back to a plain visitor site, a place of
worship of unstated faith to a plain hall and court, so every row can be entered. `js/gen/README.md` is the guide for
writing builders. Two tools go with it:

```bash
node tools/check_local.mjs
```

builds every row without a browser and checks it: nothing throws, two builds are identical, every stop can be walked
to, the words are there, the budgets hold. `--arch fort`, `--rows 12,340` and `--sample 500` narrow it down.

```bash
NODE_PATH=$(npm root -g) node tools/shot_local.mjs http://localhost:8123 shots arch:lake:3 name:"Lonar Lake" --stops --above
```

renders chosen rows through the walk-through engine to JPEG files (needs Playwright and the local server). It waits its
turn when two renders are already running on the machine.

## Credits and licences

- Elevation: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). Land colour, coast, rivers:
  [Natural Earth](https://www.naturalearthdata.com/) (public domain).
- State boundaries and railway stations: [DataMeet](https://github.com/datameet), CC BY 4.0.
- Climate: [NASA POWER](https://power.larc.nasa.gov/); [NOAA GHCN-Daily](https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily);
  India Meteorological Department normals as given in [Wikipedia](https://en.wikipedia.org/) climate tables, CC BY-SA 4.0.
- Airports: [OurAirports](https://ourairports.com/data/) (public domain).
- Roads: [OSRM](https://project-osrm.org/) on data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
- Local sights: [Wikivoyage](https://en.wikivoyage.org/), CC BY-SA 4.0, and [Wikidata](https://www.wikidata.org/), CC0.
- Photographs: [Wikimedia Commons](https://commons.wikimedia.org/), each under its own licence, credited where shown.
- 3D: [three.js](https://threejs.org/), MIT.

## Known limits

- No place has a live visitor feed; every on-site figure is modelled.
- The scenes are stylised. For the real look of a place use the photo and Street View links.
- A local sight's walk-through shows a typical place of its kind, not the sight. The kind is read from the row's own
  words by rules, so now and then it is wrong or too plain; the land is real only at 600 m detail.
- Sound has been checked for levels and errors only, not by ear.
- Fees and rules come from search-result text and can be out of date.
- Local sights added by a new bake have not been read by anyone: read them before publishing again.
- Tested in headless Chromium at phone, tablet and desktop sizes. Not tested on real phones, Safari or Firefox.
