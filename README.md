# India 3D travel map

An interactive 3D map of India for choosing places, stepping inside them and planning a trip.

- **171 headline places** in every state and union territory, each with a walk-through 3D scene on real terrain,
  an estimate of how busy it is hour by hour, a visitor guide (climate by month, what to pack, tickets, how to get
  there, permits, tips), real photographs where freely licensed ones were found, advice for visits with children.
  Places of worship, resting places and memorials (`SACRED` in `js/kids.js`) never carry a children's rating or a
  warning sign: they show calm "Tips for families". Elsewhere only good ratings are shown ("Good with children",
  "Children love it"), and "Extra care with toddlers" gives its reason.
- **21,500 local sights** around them (temples, forts, museums, lakes, waterfalls, parks, viewpoints), shown as
  "Worth visiting nearby", as dots when you zoom in, in search, and addable to a trip. They carry facts and links,
  and every one of them can be stepped inside as well: not a model of the sight itself, which nobody has surveyed,
  but a **typical place of its kind** (a typical hill fort, lake, Kerala church) built by the page on the real lie
  of the land there, and labelled as such everywhere.
  About 300 well-known ones that the open data lacked or ranked low (Patnitop, Ardhkuwari, Sasan Gir) come from
  `data/nearby_extra.json`, built into `js/local_more.js` by `tools/bake_local_more.py`, and head the list of each place.
- **"Visit together"** on places of pilgrimage: the shrine that tradition joins to the visit, such as Bhairavnath
  Temple with Vaishno Devi, told as a custom and not as a rule (`WITH` in `js/nearby.js`).
- Each local sight has its name by its dot and a picture card (a picture of the typical model). Sights too close together to tell
  apart share a numbered dot with the best-known name and how many more there are; a press comes closer or lists them.
- **Stepping inside is one tap.** A guided tour of all the stops of the place starts by itself (the first three times, and
  never where the device asks for reduced motion), walks from stop to stop and reads the words; any touch hands the
  walk to the visitor. Month, time of day, weather, sound and "Save a picture" are under Options.
- **Satellite and Street** (`js/tiles.js`): two more faces of the same map, picked with the switch at the top. Real map tiles load
  while you look, down to single buildings, tilted or flat (2D). See "Satellite and street layers" below.
- **Real photo tour** (`js/view3d.js`; "3D view" at first, and still so in file names), a feature of its own beside Walk in 3D ("Step inside" at first): a guided visit of famous places in **real
  photographs**, from the entrance on, on the whole screen. Look around, zoom, go on to the next viewpoint, or let the
  tour play with the voice guide. A share link such as `/#taj/3d` opens it directly. See "The real photo tour" below.
- **Themed tours**: ten ready-made tours of India (World Heritage, Rajasthan's forts, the Himalaya, the coast,
  wildlife, sacred places of many faiths, the south, the north-east, waterfalls and lakes, good with children) that
  fly from place to place and can be added to a trip in one go.
- **A trip planner**: pick places, get them put in order, a day-by-day plan with travel legs, a budget, a packing
  list, permits to arrange, and exports (text, calendar file, Google Maps route). A trip can start from any of 517
  Indian cities (21 main ones, Surat among them, head the list), or at its first stop (then no journey from home is
  counted, and none back). Long journeys go by train unless the visitor chooses flights or whichever is quickest.
- **Ten Indian languages** besides English: Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Urdu, Kannada, Odia and
  Malayalam, chosen with the "A अ" button. The guide speaks with recorded Indian voices (see The guide's voice below).
- **People** in the walk-throughs have photographed faces, skin and clothes and walk with recorded human movement. Women
  mostly wear western clothes, and saris or salwar suits at temples and other religious places. Dress follows the region:
  Punjabi and Rajasthani turbans, dhotis in the south, cream-and-gold saris in Kerala and Assam, Himachali caps, warm
  jackets in the hills. The nearest are drawn in detail, the rest in a lighter version.
- **Trains first**: long legs go by train where a train makes sense, with the stations, the hours a direct train took in
  the 2016 timetable and a link to look up today's trains. Air stays a choice for every leg.
- **Saved trips** (`js/trips.js`): any number of trips, each under a name of the visitor's own, kept in that browser.
  Changes to a saved trip are kept as they are made, and an unsaved trip is saved before another one opens.
- **Email this trip** opens the visitor's own mail app or Gmail with the plan filled in. The page sends nothing itself.
- **Opened as a Claude artifact** the page can also answer a question about a place from a web search, turn a trip
  described in one sentence into a route, and show how many people have the map
  open. Opened anywhere else those parts stay hidden.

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
| Walk-through scenes of the 171 places | **Models, not scans.** Simplified 3D reconstructions from each place's known layout and style (`js/scenes.js`), standing on real elevation data. |
| Mountains on the map | Real heights (Terrain Tiles on AWS), **drawn taller than they are** so that they can be seen: 13 to 21 times in the view of all India, half of that close up (`TOP` in `js/look.js`). In high ranges the peaks and gorges keep about a third of their difference from the land around them, so that they don't turn into needles. The peaks of India wear snow from about 5,000 m up, by height and slope and not from a snow survey. |
| Towns at night | **Not a photograph of lights.** They stand where ESA WorldCover 2021 shows built-up ground; how bright they are follows from how much is built there. |
| Clouds, haze and waves on the map | Drawn, not today's weather. |
| Walk in 3D at a local sight | **A typical model, not a likeness.** The row is sorted into a kind of place from its own name and description (`js/gen/index.js`); a faith is shown only where those words name it, otherwise a plain place of worship or visitor site stands in. The buildings follow the region's usual style and are generated in the browser (`js/gen/`). The land is real but coarse: one height every 600 m (`assets/lt`). The first stop reads out the row's own description with its source; nothing else said inside is a fact about that sight. Where the description speaks of ruin or abandonment and the model shows a whole building, the note inside says so. Weather is borrowed from the nearest headline place within 120 km and 400 m of height, and says so; where there is none, a clear day is shown. The people are there for scale: no visitor estimate exists for these sights. Animals other than birds appear only where the row's own text names them. |
| Photographs and 360° photographs | **Real**, from Wikimedia Commons, each with its author and licence on screen. See below for how they were chosen. |
| Weather in the walk-through | **Typical, not forecast.** The month's climate averages are turned into clear sky, cloud, rain, snow or mist with a rule of thumb (`typical()` in `js/guide.js`). Sound is synthesised in the browser; the guide's lines were prepared in advance with a computer voice trained on Indian speakers (see The guide's voice). |
| Climate by month | Long-run averages, mostly 1991 to 2020. For 69 places: India Meteorological Department station normals as given in Wikipedia climate tables (`js/climate_obs.js`), not checked against the Department's own publications; six tables cover older years and three carry a caveat on the card. For the rest: NASA POWER, corrected for altitude and nudged towards nearby NOAA GHCN stations (`js/climate.js`); hill and mountain places without a station nearby are marked as rough estimates. |
| Tickets, permits, age rules | Collected by web search in December 2026 and read from search-result text, because the official sites could not be opened from the build machine. Each carries its source (`data/*.json`, `js/fees.js`). **Not checked at the counter: confirm before you go.** |
| "Good with children", "Extra care with toddlers", "Tips for families" | **This map's own judgement** (`js/kids.js`), plus warnings worked out from height and climate. Published rules are quoted with their source where one was found. Not medical advice. |
| Themed tours | **This map's own pick** of places to start with, not a ranking. The children's tour is drawn from the same judgement as the rating. |
| Answers to a question about a place, a trip from one sentence | Written by Claude when the visitor asks, from a web search where the page may search, with its sources listed. Shown as plain text. Not checked by anyone: treat it as a starting point. |
| Road distances | Real routes on OpenStreetMap roads between the headline places (OSRM). Driving **times are assumptions**: 25 km/h (22 in the hills) for the first 15 km of a drive, then 54 km/h on the plains or 34 km/h in the hills. A local sight counts as hill country when a headline hill place lies within 25 km. Flight legs are rough estimates. Inside the Andaman and the Lakshadweep islands, two stops more than 12 km apart that no routed road joins become a **"boat or road" leg**: the straight-line distance, at an assumed 20 km/h plus an hour at the jetties. The map has no ferry timetable, and the plan says so. |
| Train journeys | The quickest direct train between two station areas in **DataMeet's copy of the 2016 timetable** (`tools/bake_trains.py`, `assets/trains.json`), or one change with two hours between trains. Where the data holds none, an estimate from the distance, marked as such. A few stations opened later are added by hand. Trains have changed since: the plan says to check and book on IRCTC. |
| Vande Bharat trains | End-to-end times from Wikipedia's table of services, read in December 2026 (`data/vande_bharat.json`, `tools/bake_vande.py`), used where they beat the 2016 timetable. Stops in between are not in that table. |
| Airports and stations | OurAirports and a 2016 list of Indian Railways stations. Newer ones may be missing, and a listed airport may have few flights. |
| Local sights | Wikivoyage "See" and "Do" listings and Wikidata items in India of the kinds a visitor looks for (with or without an English Wikipedia article), written by volunteers. A listing without coordinates stands at its town's point and says so on its card. See below for what was left out. **Not checked place by place:** opening times, tickets, permits, and whether a sight is open to visitors at all. Hours and prices are shown "as written on Wikivoyage". Coverage is thinner in the North-East, Ladakh and small towns, and village-level sights that only OpenStreetMap records are not in the list. |

## Local sights: what is in, what was left out

`tools/bake_local.py --wide` gathered 22,438 rows. Its rules had already left out 716: reefs and shoals, single
graves and catalogue items (an inscription, a sculpture) without a heritage designation, things that are not places
(locomotives, festivals), places abroad, doubles of the same sight within 150 m, and Wikivoyage listings without
coordinates that are events, activities with no fixed place, or by their own words 10 km or more from the town they
were filed under.

Every remaining entry's text was then read once, and 938 more were left out (`data/local_review.json`, applied by
`tools/clean_local.mjs`): businesses and adverts; places that are not sights (power stations, housing blocks,
clinics, offices); places closed to visitors, inside military areas or in tribal reserves; places outside India or on
a disputed border; pins standing in the sea or in the wrong state; places that no longer exist; and a few entries
whose name is a slur today. The last three groups, and islands and reefs closed to visitors, are this map's own
judgement. Contact details and rude or loaded wording were cut from 229 more entries, 37 fields were blanked (24
descriptions, 7 image names, 4 prices and 2 opening hours), and the kind of 243 rows was corrected. That leaves 21,500.

Each row records where its description comes from (a Wikivoyage listing or the Wikidata item), and the walk-through
says it. A sight added by a new bake has not been read by anyone: read it before publishing again.

How the page handles what the list does not know:

- **A sight without a spot of its own** (1,665 rows stand at their town's point) is never given a distance: lists
  and cards say "in or around <town>", the trip plan and the calendar file name the town and leave out the map
  point, the Google Maps link searches by name and town, and the question box tells Claude that the spot is not
  recorded.
- **Sights that share one exact position** (2,463 rows on 724 points) are one dot on the map, with a double ring and
  a count; it opens the list of the sights there.
- **A sight's state** is read from the outlines in `assets/india.json`, which are coarse. The small territories are
  tried before the states around them, and a few boxes stand in for what the outlines miss (Diu, the Lakshadweep
  islands, Mahe and Yanam towns, the village of Dadra, the north of Daman): `territory()` in `js/nearby.js` and
  `js/gen/index.js`. One sight that Wikivoyage files under Mahe (Kallappalli Mosque) stands 300 m outside the box
  and reads Kerala; which side it is on was not confirmed.
- **Doubles of a headline place** are hidden from the lists only when they are the same Wikidata item or carry the
  same full name within 2.5 km (three rows today).

## Real photographs and 360° photographs

`js/photos.js` lists the freely licensed photographs on Wikimedia Commons chosen for the places, with author and
licence for each. **257 photographs and two 360° photographs are bundled** (`assets/photos`, long side 1280 px;
`assets/pano`, 4096 x 2048). 167 of the 171 places have photographs (none that is
freely licensed and shows the place was found for Pallu, Chintpurni, Sanwaliya Seth and Vindhyachal), and each also
links out to Commons, Street View and Google Maps.

How they were chosen: candidates were picked from metadata; titles, captions and credits were read; then **every
downloaded picture was looked at** twice by independent checkers (does it show the place and is it a good picture;
people, privacy and sensitive scenes), every flagged picture a third time, and the contact sheets once more.
The 19 photographs added with the pilgrimage places on 2026-12-27 were looked at by Claude alone. `pos` in a row says which part of a
tall picture the card must not cut, in percent from the top.
Anything doubtful was left out: 212 files in all (`data/photo_review.json`). 68 captions were rewritten after
looking at the picture, where the uploader's text was wrong, unclear or a file number. In one 360° photograph
(Hemis) the lowest part of the view is covered, because it showed the photographer and a signature
(`tools/pano_cover.py`); in the other (Gateway of India) one passer-by's face is blurred. The viewer says so with the
credit. The 57 pictures added later were looked at once, not twice. Most files are CC BY-SA: keep the credits.

To download them again (Wikimedia asks automated downloads to carry a contact address; it is read from the
environment and written nowhere):

```bash
WIKIMEDIA_CONTACT="you@example.org or https://your.site" python3 tools/bake_photos.py
```

```bash
node tools/clean_photos.mjs
```

```bash
python3 tools/pano_cover.py
```

```bash
python3 tools/bake_small.py
```

Look at any newly downloaded picture before publishing.

## Satellite and street layers

- **Tiles**: 256 x 256 px in Web Mercator (EPSG:3857), zoom 3 to 19, positioned absolutely on a plane that carries
  `perspective(1400px) rotateX(24deg) rotateZ(turn)`; 2D sets the tilt to 0. Only what the screen shows is asked for, and what
  leaves the screen is taken away. Where Esri has no picture that close, the nearest coarser one is shown larger.
- **Markers** stand in an untilted layer at the spot worked out with the same sum, so they stay upright and sharp at any turn.
- **One map**: while a layer is open, `TileMap.take()` answers the calls the page makes to the 3D map (go, home, zoom, north), so
  search, filters, trips and place cards work as before. Changing the layer keeps the spot, zoom, turn and markers.
- **Nothing is loaded from the providers until a visitor picks a layer.** The hosted Claude page hides the switch, because it
  cannot load pictures from other sites.
- **Rules of the providers** (read on 29 December 2026; check them again before the use grows):
  - Satellite: Esri World Imagery. [Esri's web terms](https://www.esri.com/en-us/legal/terms/web-site-service) (2.2) allow the
    open address for noncommercial use with credit: no charge and no income from it. For a site that earns money, put a key of
    ArcGIS Location Platform into `ESRI_API_KEY` in `config.js`.
  - Street: the [tile policy of OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/): visible credit, the Referer
    header, normal browser caching, no bulk or advance loading, no robots, no promise of service. If the site gets many visitors,
    change `LAYERS.street` to a paid or own tile server.
  - OpenStreetMap draws the borders it finds in use on the ground. The outline of India from the 3D map's own data is drawn over both layers.
- `node tools/check_tiles.mjs mouse|mouse2|touch` tests all controls and `node tools/check_tiles_page.mjs flow|net|layout` the layers
  together with the rest of the page, both with stand-in tiles, so they ask nothing of the providers.

## The real photo tour

`js/journeys.js` lists the viewpoints of each place in walking order; the photographs lie in `assets/view/<place>/`. Both are
made by `tools/bake_view.py` from `data/view_picks.json`, where the choice is kept: which Commons file stands for which stop
of the guide, what kind of picture it is, where one looks first and where the way goes on. The words are those of the guide
(`js/guides.js`, `js/guides_more.js`), with their translations and recordings; viewpoints the guide does not have take
theirs from `js/view_stops.js`.

- **Real pictures only.** Every picture is a freely licensed photograph from Wikimedia Commons, chosen and looked at by
  Claude, with author and licence on screen. A stop without a certain, good, free photograph is left out, and so are
  rooms where photography is not allowed (the tomb chamber of the Taj Mahal, sanctums).
- **Each picture says what it is**: "Photograph", "Panorama" (stitched, shown on a curved wall) or "Real 360° photo". An
  ordinary photograph can be looked around in only as far as it goes.
- **The movement in depth is estimated.** MiDaS 3.1 (MIT licence) guessed how near each part of a photograph is; the page
  uses that to shift near things against far ones. No pixel is drawn or changed. How many degrees wide a photograph is, is estimated too.
- **The route sketch** shows how the viewpoints lie to each other, roughly and not to scale.
- **Loading**: a copy of 1280 px comes first (about 150 KB), the large one follows once the picture stands (not where the
  visitor saves data), the next viewpoint is fetched ahead, and pictures left behind are let go. Nothing of the 3D view
  is loaded before it is opened.
- **Quick panorama** (where good panoramas exist): a second way to look, beside the guided route. It holds only panoramas and real
  360° photos (`"quick": true` in `data/view_picks.json`), to turn in by dragging, with the buttons or by themselves.
  "Whole photo" shows any photograph from edge to edge.
- **Never an empty screen**: grids and shader are made once and stay for the whole visit. If the device draws nothing or takes the
  drawing away, the viewer starts it once more, and after that shows the photograph on the page itself, still to be dragged.
- `node tools/check_view.mjs` opens every 3D view, goes through all viewpoints and reports what fails.

## Languages

On a first visit a small box asks for the language (`ask` in `js/i18n.js`). The choice is kept in the browser, and the box does not come back.

The page is written in English and can be read in the ten most spoken languages of India (2011 census): Hindi, Bengali,
Marathi, Telugu, Tamil, Gujarati, Urdu, Kannada, Odia and Malayalam. The round "A अ" button beside the Explore and Plan
tabs chooses the language, and so does "Language" in a walk-through's Options. The choice is remembered on the device. On
a first visit the page starts in the device's own language if it is one of the ten.

**How the translations were made.** By Claude, working from a term list for each language, and then read entry by entry
against the English by a second, independent Claude pass that corrected what it found. Every table was also checked by
script: nothing missing, the same holes, the same numbers, the right script. In December 2026 every text was read once
more for words that nobody says (English jargon spelled in local letters, word-for-word phrases) and for respect
towards places of worship; the Hindi by two readers. All of them were Claude: **no native speaker has read them.** Treat
them as a careful machine translation, and tell us where one reads wrong.

**What is translated.** The page's own controls and messages; the names and descriptions of the 171 headline places; the
visitor guide on each card (tickets, hours, families, how to get there); the guide's lines in the walk-throughs, with the
full text of every stop (since December 2026 in all ten languages); and the
sentences of the typical models of local sights. `js/lang/index.js` says how much of each part a language has. A text
without a translation stays in English.

**What stays as it was written.** The names and descriptions of the local sights (from Wikivoyage and Wikidata, in
Latin letters); the names of the 517 start cities; photo captions, authors and licences; names of websites and
sources; and what Claude answers in "Ask the guide" (Claude is asked to answer in the page's language). Digits stay
Western. Urdu is set right to left line by line; the layout of the page is not mirrored.

**The spoken guide** has recordings in English and nine of the ten languages; Urdu is read by the Claude voice or the
device. See The guide's voice.

**Hours** are written the way each language says them (रात 10:24 बजे, not "10:24 pm"): `DAY` in `js/i18n.js`.

**How it works.** The rest of the code knows nothing about languages and goes on writing English. `js/i18n.js` watches
the page and looks every text up in the chosen language's table (`js/lang/<code>.js`, in the order of
`js/lang/keys.js`; the models' sentences in `gen_<code>.js`, loaded when a local sight is entered). Texts that the code
puts together from pieces are taken apart the same way: sentences, lists, a name in a hole. An element marked
`data-notr` is left alone. Letters: Mukta and Rozha One carry Devanagari; the other scripts load a Noto family from
Google Fonts when their language is chosen (`css/lang.css`).

**Rebuilding.**

```
npm i --no-save acorn                 # the collector parses the code
node tools/i18n_extract.mjs           # every text of the page -> data/i18n/src.json
                                      #   (translations live in data/i18n/<code>.json: English text -> translation)
node tools/i18n_build.mjs             # -> js/lang/keys.js, keys_gen.js, <code>.js, gen_<code>.js, index.js
node tools/check_i18n.mjs --lang hi   # opens every card, route, tour and walk-through and lists what stayed English
```

A text that is new or reworded in the code has no translation until one is added to `data/i18n/<code>.json` and the
tables are built again; until then that text shows in English.

## The guide's voice

The guide is read aloud only when the visitor turns sound on.

**The recordings.** The guide's lines were prepared in advance with [Indic-TTS](https://github.com/AI4Bharat/Indic-TTS)
by AI4Bharat at IIT Madras (MIT licence, copyright 2023 AI4Bharat): a computer voice trained on recordings of Indian
speakers, one female voice for each language. **It is not a live person**, and nobody has listened to every line: a
sample of clips was checked with speech recognition.

- Every language with recordings: the names and the lines of the headline places (`head`). `python tools/bake_voice.py add` prints how
  many lines each language has; `js/sound.js` finds out line by line, so a language may be ahead of another.
- English and Hindi also: the sentences of the typical models of local sights (`gen`).
- The full texts of the stops ("more") are recorded in all ten: English, Hindi, Bengali, Marathi, Tamil, Telugu,
  Gujarati, Malayalam, Kannada and Odia. Where a recording is missing, the voice reads the name and the line of the stop,
  and the longer text is read on the screen.

There is no Urdu voice in that project.

A version of the page may hold 256 MiB, so `pack` stores each line without the silence at its end (`js/sound.js` waits instead) and leaves out
the rarest lines of local sights (`data/voice_use.json` counts how many of the 21,500 sights speak each); those stops are read by the next voice.
Sentences put together from templates are in `data/voice_extra.json`.

They sit in `assets/voice`: one long MP3 a language for the headline places, `local1.mp3` and on for the
local sights of all languages together, and `index.json`, which says where each line lies.
`js/clips.js` fetches only the bytes of the lines it needs. A line is found by a hash of its English text, so a line
that is reworded in the code simply has no recording until it is made again:

```
node tools/voice_units.mjs WORK                       # the lines; spoken forms (numbers in words) from data/i18n/spoken
python tools/bake_voice.py say WORK MODELS hi head    # one MP3 a line; head: the headline places, gen: the typical models
python tools/bake_voice.py add WORK assets/voice head  # new lines go into new files (hi_2.mp3 ...); what is there stays as it is
python tools/bake_voice.py pack WORK OUT [bytes] [parts]  # everything afresh, in the room there is (for the Claude page)
```

**Lines without a recording** (`js/sound.js`, checked by `node tools/check_voice.mjs` with made-up device voices) are read
by a good Indian voice of the device for that language, else by the Claude voice where the page runs as a Claude artifact
that offers it, else by any voice of the device for the language; an English line may also be read by a Hindi voice. What a
local sight's first stop quotes from Wikivoyage or Wikidata stands on the screen and is not read by the recorded voice.
Options in a walk-through lets the visitor pick another voice; the choice is remembered.

## On its own web address

`index.html` carries a description, a link preview (`site/preview.jpg`), icons and `manifest.json`, so the map can be added to a
phone's home screen (it still needs the internet). `places/` holds one plain page for each of the 171 places, for search engines and
for readers without 3D; `sitemap.xml` lists them. They name `india.addrawtech.com`: change `SITE` in `tools/build_pages.mjs` and the
addresses in `index.html` for another one. The hosted Claude artifact does not use these parts: `node tools/artifact_index.mjs <file>`
writes its `index.html` without them.

## As a Claude artifact

The page declares four capabilities, and works without any of them:

- `room`: the count of people who have the map open.
- `downloads`: the calendar file of a trip, and "Save a picture" in the walk-through.
- `sample` (with web search): "Ask about this place" and "Describe your trip" (`js/ask.js`). Nothing is sent until
  the visitor presses the button.
- `tts`: lines of the guide that have no recording, read in a Claude voice (`js/sound.js`).

Looking around a 360° photograph by moving the phone would need `motion`. It is left undeclared on purpose, because a
page that declares it may not be shareable by public link; the viewer is dragged with a finger instead.

**Limits of a hosted page.** One version may hold at most 512 files, and one upload may name at most 256 paths
(files and removals together) and 64 MiB. That is why small things are packed: the list pictures of the 171 places
are cut from seven sheets (`assets/thumbs/s/<k>.jpg`, mapped by `js/thumbs.js`), the terrain of the 171 places sits
eight to a file (`assets/terrain/<k>.png`, mapped by `assets/terrain.json`), and the terrain of the local sights
512 to a file (`assets/lt`). The page as built holds up to 512 files, the most one version may have. Count before adding any (`find . -type f` over the
page's folders), and put a new per-place asset into a pack rather than into files of its own.

## Settings

`config.js`, all optional:

- `LIVE_FEED_URL`: a URL returning `{"taj": 4210, ...}` (people on site now by place id). Those numbers then replace
  the estimates and are labelled Live.
- `GOOGLE_MAPS_EMBED_KEY`: shows Street View inside the page instead of linking out. Not tested.
- `LIVE_WEATHER: true`: asks Open-Meteo for the weather now and a 3-day outlook when a place is opened. Works only
  on your own copy (a hosted Claude artifact cannot call other sites).

## Layout

```
index.html, config.js
css/app.css intro.css tour.css trails.css ask.css lang.css
js/app.js        the page: finder, place card, planner, walk controls
js/map.js        the 3D map of India        js/look.js      its light, water, clouds, towns at night and finer mountains (js/heights.js lists those)
js/intro.js  the opening, hints, the phone sheet
js/walk.js       walk-through engine (light, weather, people)
js/tour.js       the walk-through screen: guided tour, way-finding on foot, Options, Save a picture
js/trails.js     the ten themed tours
js/scenes.js     42 scene builders          js/kit.js    building blocks for them
js/places.js     the 171 places             js/crowd.js  the visitor estimate
js/people.js     the visitors in the walk-throughs (figures from assets/people.json)
js/guide.js      visitor guide sections     js/trip.js   routing, schedule, budget, exports
js/nearby.js     local-sights layer         js/pano.js   360° viewer and photo gallery
js/gen/          typical walk-throughs of local sights: index.js (sorting, style, terrain), common.js (helpers),
                 base.js and ten pack files of builders, README.md (the guide for writing one)
js/ask.js        the two helpers that ask Claude
js/i18n.js       the page in ten Indian languages     js/lang/   their tables (written by tools/i18n_build.mjs)
js/cities.js     the 517 cities a trip can start from (written by tools/bake_cities.py)
js/local_thumbs.js   which tile of assets/local_thumbs.webp pictures which kind of typical model
js/sound.js      synthetic ambience and spoken guide      js/clips.js  the guide's recorded lines
js/post.js people.js   contact shading, visitors
js/flora.js      leaves, bark, rocks, lawns and pebbles      js/animals.js   the animals, one smooth skin each
js/footfall.js climate.js climate_obs.js access.js fees.js kids.js local.js photos.js   data
js/thumbs.js     where each place's small picture sits in the sheets (written by tools/bake_small.py)
assets/          relief and height maps, state outlines, terrain of the places (terrain/, eight to a file) and of
                 the local sights (lt/), road matrix, thumbnails (thumbs/, sheets of small ones in thumbs/s/),
                 photographs (photos/, pano/)
data/            the English texts and their translations (i18n/), research notes behind js/fees.js, the read-through decisions with sources, and the terrain tile
                 of each place before packing (terrain/); not part of the page
tools/           scripts that rebuild the data (below)
vendor/three.min.js
```

## How the map stays quick to draw

The map is drawn anew for every frame, so `js/map.js` and `js/look.js` leave out what nobody can see:

- **Only what is in view.** The land is one mesh in 192 squares; squares, landmarks and shadows outside the picture are not drawn (`eyes`, `see` and `place` in `js/map.js`).
- **No more corners than the screen can show.** Every square of land has four levels, with every, every 2nd, 4th or 8th corner (`Weave` in `js/look.js`). The map takes the coarsest that keeps the land
  within about a third of a pixel of its full shape (half a pixel for the finer mountains). All levels share the corners along a square's sides, so no gap opens between them. Landmarks less than 14 pixels wide, and all shadows, use a plainer model (`mini` with `lo`).
- **Worked out once, not at every pixel.** The slope of the land and the shade in its valleys come from a small picture made at the start (`slopes`), and the light is a shorter form of the library's own (`LIGHT`).
- **Nothing painted twice.** Landmarks are drawn first, then the land, and the sky last, only where it shows.

## Rebuilding the data

Each script says in its header what it reads and needs. All use open data and no API keys.

| Script | Writes | From |
|---|---|---|
| `tools/fetch_ground.py`, then `tools/bake_ground.py` with level 1, 2 and 3, then `tools/ground_index.mjs` | `assets/relief.jpg` (all of India) and the sharp ground pictures loaded when the map is close: `assets/hd/` (8,192 px across the map), `assets/hd2/` (16,384 px), `assets/hd3/` (32,768 px, about 100 m to a pixel); `js/ground.js` lists them | ESA WorldCover Sentinel-2 composite 2021, Copernicus DEM GLO-90, Terrain Tiles on AWS, Natural Earth, DataMeet state boundaries |
| `tools/bake_world.py`, then `tools/height_index.mjs` | `assets/height.webp` (heights of the whole map and the sea floor), `assets/ht/` (finer heights of the squares with hills, loaded when the map is close; `js/heights.js` lists them), `assets/world.webp` (the land and sea round the map), `assets/lights.webp` (the towns at night) | Terrain Tiles on AWS, Natural Earth land, DataMeet states, ESA WorldCover 2021 map (built-up ground) |
| `tools/bake_map.py` | `assets/relief.jpg`, `india.json`, and `height.png`, which the map no longer reads | Terrain Tiles on AWS, Natural Earth, DataMeet state boundaries |
| `tools/bake_terrain.py`, then `tools/pack_terrain.py` | `data/terrain/<id>.png`, then `assets/terrain/<k>.png` and the file and row of each place in `assets/terrain.json` | Terrain Tiles on AWS: 97 x 97 heights round each place; the second step packs eight places to a file and reads every row back |
| `tools/bake_climate.py` | `js/climate.js` | NASA POWER, NOAA GHCN-Daily |
| `tools/bake_climate_obs.py` | `js/climate_obs.js` | Wikipedia climate tables (IMD normals) |
| `tools/bake_access.py` | `js/access.js` | OurAirports, DataMeet railways |
| `tools/bake_trains.py` | `assets/trains.json` | DataMeet railways (timetable of 2016), and the later stations listed in the script |
| `tools/bake_vande.py` | the Vande Bharat times in `assets/trains.json`; run it after `bake_trains.py` | `data/vande_bharat.json` |
| `tools/build_pages.mjs` | `places/`, `sitemap.xml`, `robots.txt`, `manifest.json` | the map's own data; run it after changing places, fees, photos or climate |
| `tools/build_site_art.mjs` | `site/`, `favicon.ico` | `assets/india.json` and the map itself, in a headless browser |
| `tools/bake_roads.py` | `assets/roads.json` | public OSRM server (OpenStreetMap) |
| `tools/bake_cities.py` | `js/cities.js` | GeoNames, Wikidata, OurAirports: every city of 100,000 people or more, every state and union-territory capital, every town with scheduled flights, each with its nearest such airport |
| `node tools/bake_local_thumbs.mjs` | `assets/local_thumbs.webp`, `js/local_thumbs.js` | the typical models themselves: one picture for each kind that some sight uses (needs Playwright and the local server; about five minutes) |
| `node tools/i18n_extract.mjs`, then `node tools/i18n_build.mjs` | `data/i18n/src.json`, then `js/lang/*` | the page's own code and `data/i18n/<language>.json` (see Languages) |
| `node tools/voice_units.mjs`, then `tools/bake_voice.py` | `assets/voice` | the guide's lines and Indic-TTS (see The guide's voice) |
| `tools/build_info.py` | `js/fees.js` | `data/*.json` |
| `tools/bake_local.py --wide`, then `node tools/clean_local.mjs` | `js/local.js` | Wikivoyage, Wikidata; the second step applies the read-through decisions in `data/local_review.json` |
| `tools/bake_local_terrain.py` | `assets/lt/*.png`, `index.json` | Terrain Tiles on AWS: a 17 x 17 grid of heights over 9.6 km for every row of `js/local.js` |
| `tools/bake_photos.py`, `node tools/clean_photos.mjs`, `tools/pano_cover.py` | `js/photos.js`, `assets/photos`, `assets/pano` | Wikimedia Commons; the later steps tidy credits and captions, apply `data/photo_review.json` and cover the foot of a 360° photograph where it shows the photographer |
| `tools/bake_view.py` | `js/journeys.js`, `js/view_list.js`, `assets/view/` | the photographs of the 3D view: Wikimedia Commons, and MiDaS for the depth pictures |
| `tools/bake_thumbs.mjs`, then `tools/bake_small.py` | `assets/thumbs/<id>.jpg`, then the sheets `assets/thumbs/s/<k>.jpg` and `js/thumbs.js` | the walk-through scenes (needs Playwright and the local server); the small pictures come from a place's first photograph where it has one |

The terrain of the local sights must be baked again whenever `js/local.js` changes: a chunk's file name carries a key
of the list's coordinates, and the page shows flat land rather than the wrong land when the two do not match.

**Sea and land.** In the terrain tiles, sea, lagoon and creek pixels carry fractional values (depths), while surveyed
land carries whole metres even where it lies below sea level (the fields of Kuttanad, the Rann). The bake marks a
sample as open water only where most pixels round it are low and fractional, so low-lying fields are land and
backwaters are water. Lakes and rivers inland are not in the tiles as water at all: a lake scene gets its water from
its builder.

Checks (all but the first three need Playwright and the local server):

- `node tools/check_scenes.mjs` builds every scene of the 171 places and reports broken geometry.
- `node tools/check_people.mjs` checks the people of the walk-throughs (`--file` for the part without a browser).
- `node tools/check_trips.mjs` checks saved trips and the email text (`--logic` for the part without a browser).
- `node tools/check_trip.mjs` checks the visitor model against the published counts and plans the ready-made routes.
- `node tools/check_local.mjs` builds every local sight (below).
- `node tools/check_intro.mjs` checks the opening of the map, the hints and the phone sheet.
- `node tools/check_trails.mjs` checks the themed tours at five window sizes.
- `node tools/check_trails_more.mjs` replays the themed tours' edge cases: the keyboard focus is never under the tour bar,
  any click ends Play, a double click on a tour card starts the tour and nothing else, the bar on three phone sizes.
- `node tools/video.mjs` records upright videos of the map (1080 x 1920) for YouTube Shorts and X, with captions, music and the guide's
  own recorded voice: `peek` shows three pictures of a shot, `shot` records it, `join` makes the film, `sound` makes only the voice and
  music again. The music is original, worked out note by note in `tools/music.mjs`. Each film is a small file in
  `tools/video/` (its shots, cuts, captions and voice lines); the head of `tools/video.mjs` explains them. The films stay out of the repository.
- `node tools/check_layout.mjs` drives the page through its screens at nine sizes, from a large monitor down to a
  320 px phone and a phone on its side, and reports controls that cannot be reached or pressed, cut or tiny text,
  and a 3D view squeezed by the panels.
- `node tools/check_voice.mjs` checks the order in which the guide's voice is chosen (no browser needed).
- `node tools/check_i18n.mjs` lists the texts of the page that the language tables do not cover.
- `node tools/check_walk.mjs` replays stepping inside and the guided walk: calling a slow place or 360° photo off
  (Escape, Cancel), the tap that closes Options, two presses of Next stop, Shift and browser shortcuts, reduced
  motion, sound that arrives late.

## Typical walk-throughs of local sights

`js/gen/index.js` sorts every row of `js/local.js` into one of 47 kinds of place (some with variants: a Jain temple,
a clock tower, a mangrove forest), picks one of ten regional building styles from its state, reads its terrain from
`assets/lt` and hands it to a builder from the registry (`js/gen/base.js` and the ten pack files beside it). A kind
without a builder of its own falls back to a plain visitor site, a place of worship of unstated faith to a plain hall
and court, so every row can be entered. `js/gen/README.md` is the guide for writing builders. Two tools go with it:

```bash
node tools/check_local.mjs
```

builds every row without a browser and checks it: nothing throws, two builds are identical, every stop can be walked
to, the words are there, and the budgets hold (60,000 triangles of built geometry, 150,000 triangles of scattered
models such as trees, 150 kit calls, 4 lights). `--arch fort`, `--rows 12,340`, `--sample 500` and `--jobs 2` narrow
it down or spread it over processors.

```bash
NODE_PATH=$(npm root -g) node tools/shot_local.mjs http://localhost:8123 shots arch:lake:3 name:"Lonar Lake" --stops --above
```

renders chosen rows through the walk-through engine to JPEG files (needs Playwright and the local server). It waits its
turn when two renders are already running on the machine.

## Credits and licences

- Vande Bharat travel times: Wikipedia, [Vande Bharat Express](https://en.wikipedia.org/wiki/Vande_Bharat_Express), CC BY-SA 4.0.
- Satellite images of the ground: © [ESA WorldCover](https://esa-worldcover.org/) project 2021, contains modified Copernicus Sentinel
  data (2021) processed by ESA WorldCover consortium, CC BY 4.0.
- Mountain heights on the map: Copernicus WorldDEM-90, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under
  COPERNICUS by the European Union and ESA; all rights reserved.
- Elevation: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). Land colour, coast, rivers:
  [Natural Earth](https://www.naturalearthdata.com/) (public domain).
- State boundaries and railway stations: [DataMeet](https://github.com/datameet), CC BY 4.0.
- Climate: [NASA POWER](https://power.larc.nasa.gov/); [NOAA GHCN-Daily](https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily);
  India Meteorological Department normals as given in [Wikipedia](https://en.wikipedia.org/) climate tables, CC BY-SA 4.0.
- Airports: [OurAirports](https://ourairports.com/data/) (public domain).
- Roads: [OSRM](https://project-osrm.org/) on data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
- Local sights: [Wikivoyage](https://en.wikivoyage.org/), CC BY-SA 4.0, and [Wikidata](https://www.wikidata.org/), CC0.
- Depth of the 3D view's photographs: [MiDaS 3.1](https://github.com/isl-org/MiDaS), MIT licence (used to make the pictures; not part of the page).
- Photographs: [Wikimedia Commons](https://commons.wikimedia.org/), each under its own licence, credited where shown.
- Stone, soil, rock and grass surfaces in the walk-throughs: [Poly Haven](https://polyhaven.com/), CC0, taken from Wikimedia Commons: Seaworn Sandstone Brick
  (Dimitrios Savva), Rock Surface and Stone Pavers (Amal Kumar), Dirt (Charlotte Baglioni), Cliff Side (Dario Barresi, James Ray Cock and Jenelle
  van Heerden), Aerial Grass Rock (Rob Tuytel). Made ready with `tools/bake_surfaces.py`. The carvings are drawn by `tools/bake_ornament.py`.
- 3D: [three.js](https://threejs.org/), MIT. Type: Mukta and Rozha One (Google Fonts, SIL Open Font License).

## Known limits

- No place has a live visitor feed; every on-site figure is modelled.
- The scenes are stylised. For the real look of a place use its photographs and the Street View link.
- A local sight's walk-through shows a typical place of its kind, not the sight. The kind is read from the row's own
  words by rules, so now and then it is wrong or too plain; the land is real only at 600 m detail; sights of one kind
  in one region look alike.
- No local sight has a bundled photograph:
  the picture on a local sight's dot and card shows the typical model of its kind, and says so.
- The ten translations were made and checked by Claude, not by native speakers. Local sights' own names and
  descriptions, city names and photo credits stay in English.
- The recorded voice is a computer voice. Urdu, and lines without a recording, depend on the Claude voice or the device.
- Sound has been checked for levels, errors and (a sample of the speech) with speech recognition, not by ear.
- Train times come from a 2016 timetable, apart from the Vande Bharat trains: check every train on IRCTC.
- Fees and rules come from search-result text and can be out of date.
- The parts that need Claude (asking about a place, a trip from one sentence, the Claude voice, the count of people,
  saving files) have not been tried inside the hosted page by anyone but the visitor.
- Tested in headless Chromium at nine emulated screen sizes with touch simulated, and in WebKitGTK, which shares its engine
  with Safari, at phone, sideways and tablet sizes. Not tested by us on a real phone, in Safari itself or in Firefox.

## The people

The figures, their pictures and the recorded movements come from the Microsoft Rocketbox avatar library
(github.com/microsoft/Microsoft-Rocketbox). `tools/bake_people.py` combines heads and bodies, warms the skin tones, makes
garments dyeable, and adds saris, dupattas, dhotis, turbans and caps. Two files result: `assets/people.json` (light
versions, small pictures, movement; loaded first) and `assets/people_near.json` (full detail for those close by).
Who wears what, and where, is set in `js/people.js` (`ODDS`, `FAITH`, `REGION`). It is typical dress, not a survey.

```
pip install numpy scipy pillow trimesh embreex bpy
python3 -I tools/read_people.py LIBRARY WORK
python3 -I tools/bake_people.py LIBRARY WORK assets/people
```

MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## On your own server

On a Debian or Ubuntu server that already runs nginx and certbot, point an address at the server, log in as root and run:

```bash
curl -fsSL https://raw.githubusercontent.com/mittalharsh54/india-3d-travel-map/main/deploy/vps.sh -o india-map.sh && bash india-map.sh india.example.com
```

It adds one nginx site with HTTPS, touches no other site, and fetches the newest `main` every five minutes. `bash india-map.sh --remove` takes the site off again.

Before every commit that changes `index.html`, `js/`, `css/` or `vendor/`, run `node tools/version.mjs`. It gives each script and style an address
of its own per version and writes `version.txt`, so a phone that kept an old page never mixes it with new files: it fetches the new page once.

### Visitor statistics (optional)

`deploy/stats.py` counts visits on the map's own server and shows them on a password-protected page, `/stats/`: who is on the map now and what
they do, visits by day and hour, places opened and stepped into, approximate country, state and city, language, device, browser, screen, connection,
time zone, the site they came from and return visits. Visitors who choose to can add age group, gender and travel company. Kept in SQLite, CSV downloads.

    bash /srv/india-3d-travel-map/deploy/stats.sh               # set up (as root), or refresh the location file
    bash /srv/india-3d-travel-map/deploy/stats.sh --password    # a new password
    bash /srv/india-3d-travel-map/deploy/stats.sh --remove      # switch it off

Visitors are never interrupted; what is counted is written under "How it works", with a button to be recognised or to stop. A visit is one row
without a name that no other visit is linked to. Internet addresses, names, e-mails and exact positions are never stored; an answer of "Under 18"
withdraws the permission and deletes the row; "Stop and delete my data" is under "How it works". Browsers that send Global Privacy Control or Do Not
Track are counted without a place, device details or source. The service runs without rights of its own, cannot reach the internet, and is reached only through nginx.
Locations: [IP Geolocation by DB-IP](https://db-ip.com), CC BY 4.0. Without the server part the page asks nothing (`js/stats.js`).
