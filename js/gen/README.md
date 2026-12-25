# Generated walk-throughs of local sights: builder guide

Every row of `js/local.js` can be stepped inside. Nobody has surveyed these sights, so the walk-through is **generated in
the browser**: the row is classified into an archetype ("fort", "lake", "church"), given the building style of its region
and the real coarse terrain around it, and built by one function of the registry. The result is a **typical place of that
kind, never a likeness of the sight**, and the app says so wherever it is shown.

- `index.js`: classification, style, terrain, setting, the registry, `placeFor()`. Do not edit it for a pack.
- `common.js`: the helpers every builder gets (`g`) and shared parts. Do not edit it for a pack.
- `base.js`: the fallbacks `site` and `shrine`, and the reference builders `temple` (North Indian form), `lake`, `garden`.
  Read it first: it is the house style.
- Ten pack files (`temples_n.js`, `temples_s.js`, `faiths.js`, `buddhist.js`, `forts.js`, `tombs.js`, `water.js`,
  `nature.js`, `wild_fun.js`, `civic.js`). Each exports `ARCH`, an object of builders. **You write only your pack file.**

## A builder

```js
// js/gen/forts.js
import { PI, parts, lt, dk } from './common.js';

function fort(k, p, g) {
  const st = g.style, R = 90;
  g.path([[0, R - 10], [0, 30]], 4);                              // the way in, from the start towards the gate
  const w = g.wall(0, -8, 60, 70, 7, st.stone, { gate: 'S', mer: 1, gw: 5 });
  g.building(0, -24, 22, 12, 8, st.plaster, { roof: 'flat' });
  g.trees(30, 46, R + 30).birds(5);
  return {
    R, ground: g.set.ground,
    ...g.stops([g.at(0, 44, 0, 27, 5), g.at(0, 14, 0, -24, 5), g.at(-18, -6, 18, -24, 4), g.at(20, 18, -20, -30, 6)], g.at(0, R - 16, 0, 27, 5)),
    see: g.tell(['The gate', ['The court', 'Most forts kept an open court behind the gate.'], ['The walls', '...'], ['The corner', '...']])
  };
}
export const ARCH = { fort };
```

A builder is `ARCH[key] = (k, p, g) => r`.

- `k`: the Kit of `js/kit.js`, seeded for this row. All geometry goes through it.
- `p`: the place (`p.n` name, `p.lat`, `p.lon`, `p.st` state). Prefer `g.row` and `g.set`.
- `g`: the context described below: the row, the style, the setting, and helpers.
- `r`: what you return, described under "What a builder returns".

Scene axes: **x to the right, y up, the visitor starts on the +z side and looks towards -z.** The site is a level disc of
radius `R` at y = 0; the real land begins beyond it. The engine turns the whole scene so that -z faces the real sea where
the sight is on the coast, otherwise the widest view the land offers (a valley, or the peaks): put what should have the
view on the -z side. All lengths are metres, all angles radians.

## Registry keys and how a builder is chosen

For a row with archetype `A`, variant `V` and style `S` the first key that exists is used:

1. `A:V:S` (only when the row has a variant), 2. `A:V`, 3. `A:S`, 4. `A`, 5. the default: `shrine` for the faith
archetypes, `site` for everything else.

So `temples_s.js` can export `'temple:dravida'` and `'temple:kerala'` while `temples_n.js` exports `'temple:bengal'`, and
any style nobody wrote falls back to the plain `temple` of `base.js`. A pack entry replaces a `base.js` entry of the same
key. If your builder throws, the visitor gets the fallback instead and `check_local.mjs` reports the row as failed.

**Archetypes** (rows today; `*` = no builder yet, shown by the fallback):

| Archetype | Rows | Variants (rows) |
|---|---|---|
| `temple` | 3142 | `jain` 160 |
| `wild` * | 588 | `forest` 454, `wetland` 111, `grass` 14, `marine` 9 (always one of them) |
| `church` * | 549 |  |
| `museum` * | 540 | `science` 59 |
| `lake` | 495 | `tank` 39 |
| `fort` * | 479 |  |
| `garden` | 476 |  |
| `site` | 445 | nothing more specific is known |
| `mosque` * | 307 |  |
| `palace` * | 260 |  |
| `waterfall` * | 220 |  |
| `ruins` * | 217 | `stones` 32 (dolmens, megaliths, rock art) |
| `tomb` * | 163 | `chhatri` 18 |
| `campus` * | 159 |  |
| `memorial` * | 152 | `statue` 31, `pillar` 15 |
| `peak` * | 146 | `valley` 11 |
| `beach` * | 137 |  |
| `gompa` * | 135 |  |
| `cave` * | 129 | `rockcut` 63 |
| `ghat` * | 115 | `bank` 42 (a river named without a ghat) |
| `hall` * | 113 |  |
| `stadium` * | 101 |  |
| `dam` * | 96 |  |
| `shrine` | 93 | a place of worship whose faith the data does not state |
| `island` * | 92 |  |
| `viewpoint` * | 87 |  |
| `house` * | 79 |  |
| `zoo` * | 79 |  |
| `gurdwara` * | 69 |  |
| `gate` * | 64 |  |
| `funpark` * | 61 |  |
| `pass` * | 59 |  |
| `ashram` * | 59 |  |
| `village` * | 55 |  |
| `market` * | 50 |  |
| `stepwell` * | 49 |  |
| `dargah` * | 47 |  |
| `bridge` * | 43 |  |
| `lighthouse` * | 40 |  |
| `tower` * | 39 | `clock` 15, `minar` 9 |
| `cemetery` * | 39 |  |
| `stupa` * | 34 |  |
| `station` * | 22 |  |
| `spring` * | 21 |  |
| `forest` * | 21 |  |
| `synagogue` * | 18 |  |
| `golf` * | 14 |  |

The faith archetypes are `temple`, `church`, `mosque`, `dargah`, `gurdwara`, `gompa`, `stupa`, `ashram`, `synagogue`.
These lists are exported by `index.js` as `ARCHETYPES`, `FAITH` and `VARIANTS`; the classifier produces no other key.
The list of sights will grow: never write a row count or a row number into a builder.

**Styles** (`g.style.key`), by state. Each is a palette `{ key, stone, plaster, roof, accent, trim, pave }`:

| Style | Where | Rows |
|---|---|---|
| `dravida` | Tamil Nadu, Andhra Pradesh, Telangana, Karnataka, Puducherry | 2705 |
| `nagara` | every state not listed here: the northern plains and central India | 1836 |
| `kerala` | Kerala, Lakshadweep, Andaman & Nicobar | 1176 |
| `maru` | Rajasthan, Gujarat, Dadra and Nagar Haveli and Daman and Diu | 1055 |
| `bengal` | West Bengal south of 26.75°N, Tripura | 1045 |
| `deccan` | Maharashtra, Goa | 1021 |
| `himalaya` | Himachal Pradesh, Uttarakhand, Jammu & Kashmir, the hills of north Bengal | 669 |
| `kalinga` | Odisha | 365 |
| `assam` | Assam, Meghalaya, Manipur, Mizoram, Nagaland | 324 |
| `tibetan` | Ladakh, Sikkim, Arunachal Pradesh | 202 |

One builder can serve every style by taking its colours from `g.style` and its plants from `g.set`. Write a style key
only where the form of the building really differs. `node tools/check_local.mjs --arch temple` prints how the rows of
one archetype spread over styles, variants and biomes.

**Labels.** The app says "a typical *label*". The label comes from `LABELS` in `index.js` (most specific key first), or
from `r.label` if you return one, or from `fn.label` on the builder function. A label is a kind of place ("hill fort",
"Kerala temple"), never a name.

## Honesty rules (the reason this feature is allowed to exist)

1. **Typical, not a likeness.** Do not rebuild the named sight from memory, even if you know it well. No names, dates,
   inscriptions or signboards with words: `g.board()` is blank on purpose, and `k.sign()` with invented text is not
   allowed.
2. **Words.** The text of stop 1 is always the row's own description, prefixed "From Wikivoyage:" or "From Wikidata:"
   (`g.tell` and `finish` see to it; you supply only a title). Every other text may state only what is true of such
   places in general ("Most stepwells of this region...") or describe the model ("The water is drawn here as a simple
   round sheet"). Never a fact about this sight. Plain words, British/Indian English, no emoji.
3. **Faith is never guessed.** A row reaches a faith archetype only when its own name or description names that faith.
   A builder shows the forms of its own faith only, and `shrine` and `ashram` show no image, emblem or script of any
   faith. Inside a temple, show only what the row's words allow: `base.js` puts a lingam only where the row names Shiva
   and leaves a Jain sanctum without an image. Test the row with `g.has('shiva', 'mahadev')`.
4. **Kind defaults stay neutral.** `shrine`, `ruins` (labelled "old monument"), `museum`, `lake`, `garden`,
   `wild:forest`, `beach`, `viewpoint` and `site` also receive every row of their kind that matched no word at
   all (a thing to do with no telling word, a walk or a boat ride, is a `site`; `hall` is reached by name only). Build
   them so that they are not wrong for an unknown monument or patch of country.
5. **Animals.** Birds may fly anywhere (`g.birds`). Any other animal model (`tiger`, `lion`, `elephant`, `rhino`,
   `deer`, `camel`, `cow`) only when the row itself names it: `if (g.animal('elephant')) ...`. `finish` removes the
   others and `check_local.mjs` fails the row.
6. **Water.** Sea only where the real coast is (`g.set.coast`), a river only for sights that lie on one. See "Water".
7. **People.** The engine adds people for scale. Do not add `person` models.
8. **Deterministic.** Use `g.r()` (or `k.r()`, the same stream) for every random choice. Never `Math.random()`, never
   the date: the scene is built twice for every visit and both builds must be identical.

## Budgets (checked by `tools/check_local.mjs`)

| | Limit | Reference: `temple` in `base.js` |
|---|---|---|
| Triangles | 60,000 (fails above) | 18,800 at most |
| Triangles in scattered models (`k.scatter`: trees, bushes and whatever else a builder repeats) | 150,000 (fails above); counted as copies x triangles of the model | the check prints the largest as `planted:` |
| Top-level kit calls | 150 (fails above) | 119 at most |
| Lights | 4 (`k.light`, `g.room`, `g.lampPost(.., { light: 1 })`; more are dropped with a warning) | 3 |
| Build time in Node | about 60 ms (reported, not failed) | 6 ms on average |
| `R` | 55 to 120 (clamped) | 82 |

Plants asked for by number (`g.trees`, `g.scatter`) are thinned evenly by the engine when a scene would pass 140,000 scattered triangles
(the check then lists "plants thinned to N %" as a warning). Models set out by hand (`k.scatter`, `g.plant`) are never thinned, so a builder
that scatters many heavy models itself can still fail the 150,000 limit. `TRI_OF` in `common.js` holds the weight of each model; the check
compares it with the models themselves.

A kit call made inside another kit call is not counted. `parts()` turns any number of boxes and posts into **one** call:
use it for railings, mouldings, rows of windows and the like. Instanced models (`k.scatter`) cost one call per kind.

## The context `g`

**Row, style, setting**

| | |
|---|---|
| `g.row` | `{ name, desc, kind, score, un, wv }`: the row's name, description, kind, score, World Heritage flag, Wikivoyage page |
| `g.arch`, `g.variant`, `g.key` | archetype, variant (`''` when none) and the registry key that chose this builder |
| `g.style` | `{ key, stone, plaster, roof, accent, trim, pave }` |
| `g.size` | 0 to 1 from the row's score: how well known the sight is. Scale the scene with it. |
| `g.snow` | true when the scene is being built for a month with snow on the ground here. Colours and small plants may change with it, **stops and words may not** (`check_local.mjs` builds both and compares). |
| `g.has(...words)` | do the name or the description contain one of these whole words? Accents and punctuation are ignored. |
| `g.animal(kind)` | may this animal be shown (rule 5)? |
| `g.white(c, t = .9)` | the colour `c`, or nearly white when `g.snow`: for open ground you lay yourself |
| `g.r()`, `g.rg(a, b)`, `g.ri(a, b)`, `g.pick(list)`, `g.chance(q)` | seeded random: 0 to 1, a number in a range, an integer in a range (inclusive), one of a list, true with probability q |

`g.set`, the land around the sight, worked out from the terrain:

| | |
|---|---|
| `alt` | height of the site above the sea, metres. It can be anything from 2 to over 7,000. |
| `relief`, `slope` | range of land heights within 1.5 km (m); mean rise over run within 600 m |
| `coast`, `seaKm`, `seaDir` | is the sea within 3 km; how far; its compass bearing in degrees |
| `high`, `wet`, `dry` | above 2,500 m; a rain-soaked region; a hot or cold desert |
| `biome` | `alpine` (3,500 m and up), `mountain`, `coast`, `desert`, `hills`, `wet`, `plain` |
| `flora` | plant zone: `none` (3,800 m and up: grass and flowers only), `scrub` (cold desert, 3,200 m and up: low bushes), `conifer` (1,500 m and up: no palms), `dry`, `palm`, `lush`, `broad` |
| `trees` | kit models that suit the place, most likely first. **May be empty**: test `g.set.trees[0]` before using it. |
| `ground`, `grass`, `shore`, `rock` | colours of the open ground, of lawns, of banks and beaches, and of rock |

**Ground.** Flat things lie on fixed heights so that they never flicker against each other:
`Y = { water: -.03, base: 0, lawn: .03, shore: .04, pave: .06, path: .09 }`. Anything flat you lay yourself goes on one
of these or at least 3 cm away from them.

| | |
|---|---|
| `g.pave(x, z, w, d, c = style.pave)` | a paved rectangle centred on (x, z) |
| `g.lawn(x, z, w, d, c = set.grass)` | a lawn |
| `g.patch(x, z, w, d, c, m = 'ground', y)` | the general form of the two above |
| `g.disc(x, z, r, c = style.pave, m = 'pave')` | a round paved place |
| `g.path(pts, w = 3, c = style.pave)` | a path through the points `[[x, z], ...]` |
| `g.keep(x, z, r)` | nothing is planted within `r` of this spot |

`finish` lays the level ground of the whole site (colour `r.ground`) under everything, so you never need a ground plane
of your own. Rectangles from `g.pave`, `g.lawn` and `g.patch` are cut away where a pond or lake of `g` lies in them.
Discs and paths are not cut: one that runs over water is an error.

**Water**

| | |
|---|---|
| `g.pond(x, z, w, d, { kerb, kt = .5, kh = .3, lilies })` | a rectangular tank with a stone kerb (`kerb: false` for none, or a colour). Nobody can walk into it. |
| `g.lake(x, z, r, { shore = 2.6, sand, reeds, lilies, rocks })` | a round sheet of water of radius `r` with a bank; `reeds`, `lilies`, `rocks` are counts. Use it for lakes, tanks and round pools of any size that fits inside `R`. |
| `g.sea(wz = -30, { sand })` | the open sea beyond the line z = `wz`, to the horizon, with a shelving beach. **Only when `g.set.coast`.** |
| `g.river(wz = -20, ww = 60, { bank, colour })` | a river `ww` metres wide whose near bank is the line z = `wz`, running across the whole view, with level ground again beyond it. For ghats, bridges and riverside sights. |
| `g.wet(x, z, margin = 0)` | is this spot in any of that water? |

One sea or one river to a scene, never both. Ponds and lakes must lie inside `R`, clear of each other and of the sea or
river. The engine's own `water: 'lake'` floods all level land to the horizon and is refused: use `g.lake`. Water is
never ground: a stop in it is moved to the bank with a warning, and a stop cut off by it fails the check. To cross a
river build a bridge deck the visitor can stand on (`k.box(..., { top: 1 })` or `k.floor`).

**Plants** are set out after your builder returns, when the buildings, water, paths and stops are known. They keep off
paving, paths, water, buildings, benches, the stops and the lines of sight from the stops, and kinds that cannot grow in
this setting are left out quietly.

| | |
|---|---|
| `g.trees(n, r0, r1, { kinds = set.trees, x, z, s, ok })` | `n` trees between `r0` and `r1` metres from (x, z); `ok(x, z)` may veto a spot |
| `g.scatter(kinds, n, r0, r1, { x, z, s, ok, y })` | the same for any models: `'bush'`, `['grass', 'flower']` |
| `g.plant(kind, x, z, s = 1, y)` | one plant at a chosen spot (still dropped if it stands in the way) |
| `g.avenue(x, z0, z1, gap = 8, { kind, half = 5, s })` | a row of trees on each side of the line x, from z0 to z1 |
| `g.birds(n = 6, { x, z, y })` | birds circling overhead |
| `g.rocks(n, r0, r1, { x, z, s, c })` | boulders, kept off paths and water |
| `g.bed(x, z, w, d, n = 10, c)` | a flower bed |

Plant models: `tree`, `dry`, `pine`, `cypress`, `palm`, `bush`, `tea`, `coffee`, `berry`, `grass`, `flower`, `lily`,
`mangrove`. A plant you place by hand with `k.scatter` is removed with a warning if it cannot grow here (a palm at
3,000 m), so prefer the helpers. Beyond `R` the engine adds distant trees of its own unless you return `noTrees: 1`.

**Steps, plinths, walls**

| | |
|---|---|
| `g.steps(x, z, w, y0, y1, dir = 'S', c, { run, m })` | a flight of steps; (x, z) is the middle of its foot. `dir` is the side you come from: `'S'` climbs towards -z, `'N'` towards +z, `'W'` towards +x, `'E'` towards -x. Returns its length. |
| `g.plinth(x, z, w, d, h, c, { y, steps = 'S', sw, sx, sz, trim, m })` | a platform you can walk on, with steps on the sides named in `steps` (`'S'`, `'NS'`, `''`). Returns the height of its top. |
| `g.gateway(x, z, w, h, d, ow, oh, c, { turn, trim, round, flat, y })` | a gate block `w` wide with an opening `ow` by `oh`; `turn` for one facing east-west |
| `g.wall(x, z, w, d, h, c, { t = .9, gate = 'S', gw = 4.4, off, mer, gc })` | a walled enclosure with one gateway (`gate: false` for none; `mer` for battlements). Returns `{ gate: [x, z], x0, x1, z0, z1 }`. |
| `g.fence(x1, z1, x2, z2, h = 1, c)` | a low railing that blocks walking |
| `g.hedge(x1, z1, x2, z2, h = .9, c, t = .9)` | a clipped hedge along x or z |

**Roofs and simple buildings**

| | |
|---|---|
| `g.building(x, z, w, d, h, c = style.plaster, { y, floors, win, door = 'S', roof = 'flat', rc, rise, turn })` | a closed building with rows of windows and one door; nobody enters it. `roof`: `'flat'`, `'hip'`, `'gable'`, `'none'`. |
| `g.room(x, z, w, d, h, c, { y, dw, dh, roof, rc, light, lc, li, trim, flat, round, fl })` | a room the visitor can walk into through a doorway on its +z side, lit by one lamp (`light: false` for none). Returns the height of its floor. |
| `g.pavilion(x, z, w, d, h, c = style.stone, { y, ph = .4, pr, sq, roof = 'hip', rc, rise })` | an open shelter: a low floor, pillars round the edge, a roof. Returns the height of its floor. |
| `g.roofHip(x, y, z, w, d, rise, c = style.roof)` | a pyramid roof over a rectangle |
| `g.roofGable(x, y, z, w, d, rise, c, { over = .6, turn, wall })` | a pitched roof, ridge along x (along z with `turn`); `wall` is the colour of the gable ends |

**Furniture**

| | |
|---|---|
| `g.bench(x, z, ry = 0, c)` | a bench facing +z when `ry` is 0 |
| `g.lampPost(x, z, h = 4.2, { light })` | a lamp post; `light: 1` makes it one of the four real lights |
| `g.mast(x, z, h = 9, c = style.accent)` | a flag mast with a plain flag |
| `g.board(x, z, ry = 0, c)` | a notice board with nothing written on it |
| `g.stalls(x, z0, n, dz, side = 1, colours)` | a row of `n` market stalls |

**Stops and words**

| | |
|---|---|
| `g.at(x, z, lookX, lookZ, lookY = 1.6)` | a pose: stand at (x, z), look at that point. As an array it is `[x, z, lookX, lookY, lookZ]`. |
| `g.stops(list, start)` | checks there are exactly four and returns `{ stops, start }` to spread into the result |
| `g.tell(list)` | four entries, each a title or `[title, text]`. The text of the first is replaced by the row's description. |

Most helpers return `g`, so they chain: `g.path(...).disc(...).bench(...)`.

## The kit `k` and `parts()`

`js/kit.js` is the reference; the calls used in `base.js` show the common options.
`k.box(x, y, z, w, h, d, c, m, o)` (x, z centre, y base; a box is an obstacle unless `{ solid: false }`, and
`{ top: 1 }` makes its top a floor to stand on), `k.deco` (a box that is never an obstacle), `k.cyl`, `k.ball`, `k.dome`,
`k.lathe`, `k.loft`, `k.arch`, `k.niche`, `k.stairs`, `k.stairsX`, `k.wallRun`, `k.merlons`, `k.pillar`, `k.hall`,
`k.chhatri`, `k.minaret`, `k.shikhara`, `k.gopuram`, `k.flag`, `k.rock`, `k.light`, `k.lamp` (a glowing lamp head, not a
light), `k.scatter(kind, [[x, y, z, scale, turn], ...])` (y `NaN` = on the ground), `k.block(x, z, w, d, y0, y1)` (an
invisible obstacle), `k.floor(x, z, w, d, y)` (an invisible floor). Materials: `'smooth'`, `'wall'` (masonry joints),
`'pave'`, `'ground'`, `'rock'`, `'gold'`, `'glow'`, `'leaf'`.

`common.js` also exports `T` (three.js), `PI`, `TAU`, `Y`, the colour helpers `mix(a, b, t)`, `dk(c, t)`, `lt(c, t)`,
and the shared pieces of the hand-built scenes: `ground`, `pool`, `boat`, `suspension`, `buddha`, `lingam`, `deity`,
`nandi`, `avenueTrees`, `stalls`, `hut`, `table` (signatures in `js/scenes.js`; prefer `g.pond` to `pool`).

`parts()` collects many small pieces into one kit call:

```js
const B = parts();
for (let i = 0; i < 12; i++) B.box(-11 + i * 2, 0, 20, .3, 1.1, .3, st.stone);   // box(x, y, z, w, h, d, colour, ry = 0)
B.post(0, 0, 20, .2, 3, st.trim, .12);                                          // post(x, y, z, r, h, colour, topRadius = r, sides = 8)
B.quad([0, 3, 0], [2, 3, 0], [2, 3, -2], [0, 3, -2], [0, 1, 0], st.roof);        // four corners in order, the normal, the colour
B.add(k, 'wall');                                                               // one call; the material is 'smooth' by default
```

Pieces from `parts()` are only drawn. Add `k.block(...)` where they must stop the visitor.

**Ground that is not level.** For a hill, a hollow or a terrace set `k.height = (x, z) => metres` before you return.
The engine then draws the ground from that function out to about 95 m and blends it into the real land; `finish` lays no
level disc, visitors and plants stand on it, and the stops may be anywhere a person can walk to. Keep it gentle near
`R`, keep it at 0 under paving (which stays flat), and make it dip below -0.5 wherever you put a pond or a lake.

## What a builder returns

| | |
|---|---|
| `R` | radius of the site, 55 to 120 |
| `ground` | colour of the level ground and of the land just beyond it (default `g.set.ground`; whitened under snow) |
| `stops`, `start` | four poses and the starting pose, each `[x, z, lookX, lookY, lookZ]` (use `g.stops`). The start is on the +z side. |
| `see` | four `[title, text]` (use `g.tell`) |
| `label` | optional: what the scene is called after "a typical ..." |
| `note` | optional: one more sentence for the note shown inside, to own up to a limit of the model ("This map has no model yet of the temple style of this region, so the North Indian form is shown.") |
| `ruin` | optional: `1` when the scene shows the place as a ruin. Without it (and without "ruined" in `label`) the engine adds a sentence to the note of any building whose own words speak of ruin or abandonment: the model shows a whole building |
| `noTrees` | optional: `1` stops the engine planting distant trees round the site |
| `people` | optional: how many visitors the engine should add (0 to 40) when the usual number, 6 to 30 by fame, would be wrong: few or none on a summit above the snow line, in a closed forest core or on an empty islet; more in a market |
| `heightGround` | optional: colour of the ground drawn from `k.height` (default `ground`) |

`finish()` in `common.js` then lays the ground, sets out the plants, and checks the result. It throws (the row fails) when
there are not exactly four stops or four titles, a pose is not five finite numbers or has nowhere to stand within 14 m,
water lies outside `R` or two sheets touch, a path or disc covers water, or `water` is not what the helpers set. It warns
(shown by both tools) when a stop was moved to standing ground, a plant cannot grow here, an unnamed animal was removed,
or more than four lights were asked for.

Every stop must be **reachable on foot from the start**: `check_local.mjs` walks there with the engine's own rule (a
person steps up low kerbs and stairs, not walls; water and anything solid stop them). Use `g.steps` and `g.plinth` for
changes of level, and leave gateways at least 2 m wide.

## Testing a pack

```bash
node tools/check_local.mjs --arch fort          # every row of one archetype, or of one key: --arch temple:dravida
node tools/check_local.mjs --rows 12,340        # these rows only
node tools/check_local.mjs --sample 500         # an even sample of all rows
node tools/check_local.mjs                      # every row, about two minutes; must end "N/N rows build, 0 failures"
```

It needs no browser. For each row it classifies, builds with the real Kit on the real terrain, builds again and compares
the two (rule 8), builds the snow-free version of sights that can lie under snow, counts triangles, kit calls and lights,
checks the stops, the words and the animals, and walks from the start to every stop. It prints, per archetype, how many
rows went to each registry key (fallbacks marked `*`), then styles, biomes, the cost of every builder, warnings and
failures. `--jobs N` sets the worker threads (default 3).

```bash
export NODE_PATH=$(npm root -g)
node tools/shot_local.mjs http://localhost:8123 /tmp/claude-0/s/607647707839/scratchpad/<you>/shots \
  arch:fort:4 arch:fort:maru:2 name:"Lonar Lake" 1234 --stops --above
```

It renders through the real walk-through engine and writes `<row>-<archetype>.jpg` from the start pose. The local server
on port 8123 is already running: do not start or stop it.

| Spec or flag | |
|---|---|
| `1234` | one row by number |
| `name:<text>` | the sight whose name is, or contains, the text |
| `arch:<key>:<n>` | `n` rows the key would build, spread over styles and states, best known first. The key may be composite: `arch:temple:dravida:4`, `arch:temple:jain:2`, `arch:wild:wetland:3`. |
| `--stops` | also `-s1.jpg` to `-s4.jpg`, the view from each stop |
| `--above` | also `-above.jpg`, the whole site from the air: the quickest way to see a plan |
| `--hour H`, `--month M` | time of day (default 10.5) and month (default 10). Months 12, 1 and 2 show snow where the sight lies above 1,500 m in the north. |
| `--size WxH` | picture size, default 960x540 |
| `--pack file.js` | load a pack file that is not wired into `index.js`, for experiments |

It prints one JSON line per row: `{file, i, name, state, arch, variant, style, key, biome, alt, tris, ms}`, where `key` is
the builder that really ran, plus `warn` and `failed` when there is something to say. **Look at the pictures**: a scene
that passes the check can still look wrong.

**The render tool queues itself.** This machine has no graphics card and renders are slow, so at most two run at a time
for everybody together: the tool takes one of two lock directories under
`/tmp/claude-0/s/607647707839/scratchpad/locks/` and prints `waiting for a render slot` while both are taken (a lock
left by a killed render is cleared after ten minutes). **Put all your specs in one call**: the page is reused, which is
several times faster than one call per row, and you wait in the queue once. Never delete the lock directories by hand.

## Before you hand in

- `node tools/check_local.mjs --arch <each of your archetypes>` ends with 0 failures, and you have read the warnings.
- `node tools/check_local.mjs` over every row still ends with 0 failures (a pack can break rows of other keys only by
  throwing at import, but run it once).
- You have rendered each builder in at least three settings (plain, hills or mountain, coast or desert where rows exist)
  with `--stops --above`, and looked at every picture.
- A high row rendered with `--month 1` looks right under snow.
- No text states a fact about a particular sight, and no sign, flag or image stands for a faith the row does not name.
