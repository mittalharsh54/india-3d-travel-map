#!/usr/bin/env python3
"""Real photographs and 360° panoramas for every place, from Wikimedia Commons, with credits.

Writes  js/photos.js                 PHOTOS: the pictures bundled with the page (file, size, credit, caption);
                                     PHOTO_CANDIDATES: the Commons files chosen for each place with full
                                     credits, whether or not they have been downloaded yet
        assets/photos/<id>-<n>.jpg   up to 3 photographs per place, long side 1280 px
        assets/pano/<id>-<n>.jpg     up to 2 full spherical panoramas per place, 4096 x 2048
        <cache>/mapping.json         place id -> Wikidata item, Wikipedia article, distance, Commons category
        <cache>/candidates.json      every acceptable file per place, best first, with the points it got

What it does
  1 Mapping. Searches English Wikipedia for each place (name and state) and accepts the article that names the
    sight and whose coordinates are within 5 km of the place (40 km for parks, lakes, deserts, islands and
    regions). Wikidata (query.wikidata.org) then gives P18 image, P373 Commons category, P4640 photosphere
    image and P935 gallery. PICK below holds the few articles chosen by hand; they pass the same distance test.
  2 Photographs. Candidates are the P18 image and the files in the Commons category (the first 1000; one
    level of subcategories as well when the top level is thin). Kept: JPEG, landscape, at least 1600 px wide,
    public domain / CC0 / CC BY / CC BY-SA, with a named author where the licence needs one. Maps, drawings,
    old scans, portraits, signs and the like are dropped by title, category and description. Files with a
    Commons assessment (featured, quality, valued) come first, then the P18 image, then larger and less
    compressed daytime pictures. Up to 3 are chosen that differ in author, day and subject.
  3 Panoramas. Candidates are the P4640 file, files within 1.5 km (Commons geosearch, the nearest 500) and
    the files of the category and its subcategories. Kept only when the picture is 2:1 (within 1%), at least
    4000 px wide AND marked as spherical: P4640, the Pano360 template, a 360° panorama / photo sphere /
    spherical panorama / equirectangular category, or panorama metadata reported by the API.
  4 Pictures and manifest. Downloads a scaled copy of each chosen file, converts it and writes js/photos.js.

Downloading
  Wikimedia refuses image requests from a script that names no contact (HTTP 429, "robot policy"). Give one
  in the environment, never in a file:
      WIKIMEDIA_CONTACT='https://example.org/about-this-map' python3 tools/bake_photos.py <cache folder>
  (a web or e-mail address that reaches whoever runs the script; it is sent in the User-Agent and written
  nowhere). Without it the script does everything else, downloads nothing and leaves PHOTOS empty.
  Only scaled copies of standard width (1280, 1920 and 3840 px) are requested, at most 2 at a time with a
  pause in between. On HTTP 429/503 it waits as long as Retry-After says; after 5 refusals in a row, or when
  told to stay away for more than 5 minutes, it stops asking, writes the manifest for what it has and ends
  with exit status 3. Run it again later: everything fetched so far is in the cache folder.
  --patient asks more slowly (one request at a time, 6 s apart) and, when refused, waits longer each time (30 s
  doubling to 10 minutes) before it gives up after 9 refusals in a row: for a server that keeps saying 429.
  A panorama's largest standard copy is 3840 px wide, so the 4096 x 2048 file is enlarged by 7 %.

Looking at the result
  python3 tools/bake_photos.py <cache folder> --sheets   also writes contact sheets of the bundled pictures
  to <cache>/sheet-<k>.jpg and <cache>/pano-sheet-<k>.jpg. Put the title of every picture that is wrong, dull
  or badly lit in SKIP below and run again: the next best candidate takes its place.

Needs python3 with Pillow and requests, and node (to read js/places.js).
Run:   python3 tools/bake_photos.py <cache folder> [--quick [--near]] [--sheets] [--stats]
  --quick   a first pass with few requests: no subcategories for the photographs; panoramas only from the
            Wikidata item, the top of the category and the 1.5 km searches whose answers are already cached
  --near    with --quick: also ask for the 1.5 km panorama searches that are not cached yet (one request a place)
The cache folder keeps every API answer and download, so a second run sends no request and gives the same
files. Hosts used: en.wikipedia.org, commons.wikimedia.org, query.wikidata.org and upload.wikimedia.org.
Wikimedia allows an anonymous script a few API requests a minute: the script waits when told to (HTTP 429),
so a first run with an empty cache takes about an hour.
"""
import difflib, hashlib, html, io, json, math, os, re, subprocess, sys, threading, time, unicodedata, urllib.parse
from concurrent.futures import ThreadPoolExecutor

# ====================================================================================================
# MANUAL CHOICES. Everything in this block was decided by a person looking at the pictures or the
# search results. Nothing else in the script is place-specific.
# ====================================================================================================

# SKIP: Commons files never to use (removed by eye from the contact sheets: wrong place, dull, badly lit,
# near-duplicate of a better one, a person or a sign in front, heavy editing ...). Title -> reason.
# Example:  'File:Some picture.jpg': 'shows the car park',
SKIP = {
}

# PICK: Wikipedia article chosen by hand where the search result that carries the place's own name is a town
# or a general topic and the sight has an article of its own. Each one still has to pass the distance test.
PICK = {
    'kedarnath': 'Kedarnath Temple',                      # 'Kedarnath' is the town; the place is the temple
    'badrinath': 'Badrinath Temple',                      # same
    'rameswaram': 'Ramanathaswamy Temple',                # 'Rameswaram' is the town; the place is the island temple
    'lepakshi': 'Veerabhadra Temple, Lepakshi',           # 'Lepakshi' is the village
    'sabarimala': 'Sabarimala Temple',                    # 'Sabarimala (place)' is the hill
    'khajuraho': 'Khajuraho Group of Monuments',          # 'Khajuraho' is the town
    'mahabalipuram': 'Group of Monuments at Mahabalipuram',  # 'Mamallapuram' is the town
    'nalanda': 'Nalanda mahavihara',                      # the article on the ruins ('Nalanda' redirects to it)
    'sundarbans': 'Sundarbans National Park',             # the Indian park; 'Sundarbans' also covers Bangladesh
    'rootbridge': 'Umshiang Double-Decker Root Bridge',   # the bridge at the place's coordinates; 'Living root bridge' is about the type
    'varkala': 'Varkala Beach',                           # the beach under the cliff; 'Varkala' is the town
}

# COMMONS: Commons category chosen by hand where the Wikidata item of the article names none.
COMMONS = {
    'shirdi': 'Sai Baba temple, Shirdi',                  # the item of 'Shri Sai Baba Temple, Shirdi' has no category
}

# Places that are large areas (parks, lakes, deserts, islands, regions): the article may be up to 40 km away.
LARGE_CATS = {'wild', 'desert'}
LARGE_IDS = {'pangong', 'chilika', 'loktak', 'srinagar', 'nainital', 'sukhna', 'majuli', 'lakshadweep', 'coorg', 'alleppey', 'valleyflowers'}
# ====================================================================================================

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'india-3d-travel-map/1.0 (open-data build script)'
CONTACT_ENV = 'WIKIMEDIA_CONTACT'       # the contact for the User-Agent comes from the environment only
WP = 'https://en.wikipedia.org/w/api.php'
CM = 'https://commons.wikimedia.org/w/api.php'
WDQS = 'https://query.wikidata.org/sparql'
IMG_HOST = 'upload.wikimedia.org'       # scaled copies are fetched here, under the path the API names
NEAR_KM, LARGE_KM = 5.0, 40.0

PHOTOS_PER_PLACE, PANOS_PER_PLACE = 3, 2
PHOTO_SIDE, PHOTO_BYTES, PHOTO_BUDGET = 1280, 220_000, 45_000_000
PANO_SIZE, PANO_BUDGET = (4096, 2048), 60_000_000
PHOTO_COPY, PHOTO_COPY_SMALL, PANO_COPY = 1920, 1280, 3840    # standard widths of scaled copies on Wikimedia
THIN, SUBCATS = 12, 12                  # fewer acceptable files than THIN: look into up to SUBCATS subcategories
IMG_AT_ONCE, IMG_PAUSE, IMG_GIVE_UP, IMG_MAX_WAIT = 2, 1.5, 5, 300
PATIENT = '--patient' in sys.argv       # after a refusal: one request at a time, 6 s apart, and waits that double
if PATIENT:                             # from 30 s to 10 minutes (never shorter than the server asks) before giving up
    IMG_AT_ONCE, IMG_PAUSE, IMG_GIVE_UP, IMG_MAX_WAIT = 1, 6.0, 9, 900


def log(*a):
    print(*a, flush=True)


def read_contact():
    v = os.environ.get(CONTACT_ENV, '').strip()
    if v and not (re.fullmatch(r'[\x21-\x7e]{6,200}', v) and ('@' in v or v.startswith('https://')) and not re.search(r'[()<>"\\;,]', v)):
        sys.exit(f'{CONTACT_ENV} has to be one e-mail address or one https address, without spaces or brackets')
    return v


class Stopped(Exception):
    """The image server keeps refusing: no further image is requested in this run."""


class NotCached(Exception):
    """With --quick: an answer that is not in the cache yet is not asked for."""


class Client:
    """Wikimedia requests: answers cached on disk, at most 4 at once, waits on 429/503 and maxlag."""

    def __init__(self, cache, workers=4):
        import requests
        self.rq = requests
        self.cache = cache
        for d in ('api', 'img', 'pano'):
            os.makedirs(f'{cache}/{d}', exist_ok=True)
        self.contact = read_contact()
        self.s = requests.Session()
        self.s.headers['User-Agent'] = UA[:-1] + '; ' + self.contact + ')' if self.contact else UA
        self.sem = threading.Semaphore(workers)
        self.lock = threading.Lock()
        self.wait_until = 0.0
        self.cached_only = False
        self.sent = 0
        self.waits = 0
        self.img_sem = threading.Semaphore(IMG_AT_ONCE)
        self.img_turn = threading.Lock()
        self.img_next = 0.0             # earliest start of the next image request
        self.img_refused = 0            # refusals in a row
        self.img_stop = ''              # why image requests ended, once they have
        self.img_got = 0

    def _send(self, method, url, **kw):
        for attempt in range(60):
            d = self.wait_until - time.time()
            if d > 0:
                time.sleep(d)
            with self.sem:
                try:
                    r = self.s.request(method, url, timeout=180, **kw)
                except self.rq.RequestException as e:
                    log('   network error, retrying:', type(e).__name__)
                    time.sleep(5 + 3 * attempt)
                    continue
            if r.status_code in (429, 502, 503, 504):
                try:
                    ra = float(r.headers.get('retry-after') or 5)
                except ValueError:
                    ra = 5
                with self.lock:
                    self.wait_until = max(self.wait_until, time.time() + min(max(ra, 1), 120) + 0.4)
                    self.waits += 1
                continue
            if r.status_code != 200:
                raise RuntimeError(f'HTTP {r.status_code} for {url}')
            self.sent += 1
            return r
        raise RuntimeError('gave up: ' + url)

    def api(self, url, **params):
        params = {k: ('|'.join(map(str, v)) if isinstance(v, (list, tuple)) else str(v)) for k, v in params.items()}
        params.update(format='json', formatversion='2', maxlag='5')
        key = hashlib.sha1((url + '?' + urllib.parse.urlencode(sorted(params.items()))).encode()).hexdigest()
        path = f'{self.cache}/api/{key}.json'
        if os.path.exists(path):
            return json.load(open(path, encoding='utf-8'))
        if self.cached_only:
            raise NotCached(key)
        long = len(urllib.parse.urlencode(params)) > 1500
        for attempt in range(15):
            r = self._send('POST' if long else 'GET', url, **({'data': params} if long else {'params': params}))
            try:
                j = r.json()
            except ValueError:
                time.sleep(5)
                continue
            if 'error' in j:
                code = j['error'].get('code', '')
                if code in ('maxlag', 'ratelimited', 'readonly', 'cirrussearch-too-busy-error') or code.startswith('internal_api_error'):
                    time.sleep(float(r.headers.get('retry-after') or 5) + 1 + 3 * attempt)
                    continue
                raise RuntimeError('API error: ' + json.dumps(j['error'])[:300])
            tmp = f'{path}.{threading.get_ident()}.tmp'
            json.dump(j, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False)
            os.replace(tmp, path)
            return j
        raise RuntimeError('API kept failing: ' + url)

    def pages(self, url, max_requests=12, **params):
        """A query with continuation followed; the pages are merged by title."""
        out, cont = {}, {}
        for _ in range(max_requests):
            j = self.api(url, **params, **cont)
            for pg in j.get('query', {}).get('pages', []):
                old = out.setdefault(pg['title'], pg)
                if old is not pg:
                    for k, v in pg.items():
                        if isinstance(v, list) and isinstance(old.get(k), list):
                            old[k] += v
                        else:
                            old.setdefault(k, v)
            if 'continue' not in j:
                break
            cont = j['continue']
        return list(out.values())

    def sparql(self, query):
        path = f'{self.cache}/api/sparql-{hashlib.sha1(query.encode()).hexdigest()}.json'
        if os.path.exists(path):
            return json.load(open(path, encoding='utf-8'))
        j = self._send('POST', WDQS, data={'query': query}, headers={'Accept': 'application/sparql-results+json'}).json()
        json.dump(j, open(path, 'w', encoding='utf-8'), ensure_ascii=False)
        return j

    def image(self, url, path):
        """One scaled copy into the cache: True when it is there, False when the server has no such file,
        None when it could not be had in this run. Raises Stopped once the server keeps refusing."""
        if os.path.exists(path) and os.path.getsize(path) > 0:
            return True
        if os.path.exists(path + '.gone'):
            return False
        if not self.contact:
            raise RuntimeError(f'{CONTACT_ENV} is not set: no image is requested')
        for attempt in range(3):
            with self.img_sem:
                with self.img_turn:     # one request starts at a time, a pause apart, later after a refusal
                    while not self.img_stop and self.img_next > time.time():
                        time.sleep(min(5.0, self.img_next - time.time()))
                    if self.img_stop:
                        raise Stopped(self.img_stop)
                    self.img_next = time.time() + IMG_PAUSE
                try:
                    r = self.s.get(url, timeout=180)
                except self.rq.RequestException as e:
                    log('   network error:', type(e).__name__)
                    time.sleep(10)
                    continue
            if r.status_code == 200 and r.content[:2] == b'\xff\xd8':
                open(path + '.part', 'wb').write(r.content)
                os.replace(path + '.part', path)
                with self.lock:
                    self.img_refused = 0
                    self.img_got += 1
                return True
            if r.status_code == 404:
                open(path + '.gone', 'w').close()
                return False
            with self.lock:
                if r.status_code in (429, 503):
                    try:
                        ra = float(r.headers.get('retry-after') or 30)
                    except ValueError:
                        ra = 30
                    self.img_refused += 1
                    self.waits += 1
                    if self.img_refused >= IMG_GIVE_UP or ra > IMG_MAX_WAIT:
                        self.img_stop = f'HTTP {r.status_code}, {self.img_refused} refusals in a row, Retry-After {ra:.0f} s'
                    else:
                        self.img_next = max(self.img_next, time.time() + max(ra + 1, min(600, 30 * 2 ** (self.img_refused - 1)) if PATIENT else 0))
                else:                   # 403 and the like, or something that is no JPEG: asking again will not help
                    self.img_stop = f'HTTP {r.status_code} from {urllib.parse.urlsplit(url).netloc}' + (', not a JPEG' if r.status_code == 200 else '')
                if self.img_stop:
                    raise Stopped(self.img_stop)
        return None


def km(a, b, c, d):
    p = math.pi / 180
    h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def chunks(seq, n):
    seq = list(seq)
    return [seq[i:i + n] for i in range(0, len(seq), n)]


def read_places():
    js = "import('./js/places.js').then(m=>console.log(JSON.stringify(m.PLACES.map(p=>({id:p.id,name:p.n,state:p.st,lat:p.lat,lon:p.lon,cat:p.cat})))))"
    return json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))


# ---------------------------------------------------------------------------------------------------
# 1  Mapping: place -> Wikipedia article -> Wikidata item -> Commons category
# ---------------------------------------------------------------------------------------------------
STOP = {'the', 'of', 'in', 'at', 'and', 'a'}


def words(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower().replace("'", '')
    return [w[:-1] if len(w) > 4 and w.endswith('s') else w for w in re.findall(r'[a-z0-9]+', s) if w not in STOP]


def name_match(place_name, title):
    """(0, closeness) when the title is the place's name, (1, closeness) when one contains the other, else None.
    'Dal Lake, Srinagar': the part before the comma is the sight, so a title that only names the town is no match."""
    full = words(place_name)
    first = words(place_name.split(',')[0])
    t_full = words(title)
    t_core = words(re.sub(r'\s*\(.*?\)\s*$', '', title).split(',')[0])
    best = None
    for n in (full, first):
        for t in (t_full, t_core):
            if not n or not t:
                continue
            ratio = difflib.SequenceMatcher(None, ' '.join(n), ' '.join(t)).ratio()
            if n == t or sorted(n) == sorted(t) or ratio >= 0.84:
                cls = 0
            elif n is first and t is t_core and (set(t) <= set(n) or set(n) <= set(t)):
                cls = 1
            else:
                continue
            if best is None or (cls, -ratio) < (best[0], -best[1]):
                best = (cls, ratio)
    return best


def wd_values(c, qids, props):
    """Wikidata statements for many items: {qid: {prop: [values]}} (file names and titles decoded)."""
    out = {}
    for part in chunks(sorted(set(qids)), 60):
        q = ('SELECT ?item ?p ?v WHERE { VALUES ?item { ' + ' '.join('wd:' + x for x in part) + ' } { VALUES ?p { '
             + ' '.join('wdt:' + x for x in props) + ' } ?item ?p ?v } UNION '
             '{ ?v schema:about ?item ; schema:isPartOf <https://commons.wikimedia.org/> . BIND(schema:about AS ?p) } }')
        for b in c.sparql(q)['results']['bindings']:
            qid = b['item']['value'].rsplit('/', 1)[1]
            prop = b['p']['value'].rsplit('/', 1)[1]
            v = urllib.parse.unquote(b['v']['value'])
            if prop in ('P18', 'P4640'):
                v = v.split('Special:FilePath/')[-1].replace('_', ' ')
            elif prop == 'about':
                prop, v = 'site', v.split('/wiki/')[-1].replace('_', ' ')
            elif prop == 'P625':
                m = re.match(r'Point\(([-\d.eE]+) ([-\d.eE]+)\)', v)
                v = [float(m.group(2)), float(m.group(1))] if m else None
            e = out.setdefault(qid, {}).setdefault(prop, [])
            if v is not None and v not in e:
                e.append(v)
    return out


def step_mapping(c, places):
    limit = {p['id']: (LARGE_KM if p['cat'] in LARGE_CATS or p['id'] in LARGE_IDS else NEAR_KM) for p in places}
    found = {}

    def search(p):
        j = c.api(WP, action='query', generator='search', gsrsearch=f"{p['name']} {p['state']}", gsrlimit=8, gsrnamespace=0,
                  prop='coordinates|pageprops|description', ppprop='wikibase_item|disambiguation', colimit='max',
                  coprop='type|dim|globe', redirects=1)
        found[p['id']] = sorted(j.get('query', {}).get('pages', []), key=lambda x: x.get('index', 99))
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(search, places))

    # A second look by title: the place's own name (it may be a redirect), the hand-picked articles, and the
    # search results that carry the name but came back without a title coordinate (coprimary=all also gives
    # the coordinates written in the infobox).
    ask = set()
    for p in places:
        ask.update({p['name'], p['name'].split(',')[0].strip()})
        if p['id'] in PICK:
            ask.add(PICK[p['id']])
        for pg in found[p['id']]:
            if name_match(p['name'], pg['title']) and not pg.get('coordinates'):
                ask.add(pg['title'])
    info, redirect = {}, {}
    for part in chunks(sorted(ask), 50):
        cont = {}
        for _ in range(8):
            j = c.api(WP, action='query', titles=part, redirects=1, prop='coordinates|pageprops|description',
                      ppprop='wikibase_item|disambiguation', colimit='max', coprimary='all', coprop='type|dim|globe', **cont)
            q = j.get('query', {})
            for r in q.get('normalized', []) + q.get('redirects', []):
                redirect[r['from']] = r['to']
            for pg in q.get('pages', []):
                if pg.get('missing') or pg.get('invalid'):
                    continue
                old = info.setdefault(pg['title'], pg)
                if old is not pg and pg.get('coordinates'):
                    old.setdefault('coordinates', []).extend(pg['coordinates'])
            if 'continue' not in j:
                break
            cont = j['continue']

    def resolve(t):
        for _ in range(3):
            t = redirect.get(t, t)
        return t

    def coords(pg):
        cs = [x for x in pg.get('coordinates') or [] if x.get('globe', 'earth') == 'earth']
        return [[x['lat'], x['lon']] for x in ([x for x in cs if x.get('primary')] or cs)[:1]]

    # Candidates per place: hand pick (class -1), the name itself as a title or a title that is the name
    # (class 0), then titles that contain the name or are contained in it (class 1).
    cands = {}
    for p in places:
        lst, seen = [], set()

        def add(pg, cls, ratio, order):
            if pg['title'] not in seen:
                seen.add(pg['title'])
                lst.append((cls, -ratio, order, info.get(pg['title'], pg) if not coords(pg) else pg))
        if p['id'] in PICK and resolve(PICK[p['id']]) in info:
            add(info[resolve(PICK[p['id']])], -1, 1, 0)
        for i, nm in enumerate((p['name'], p['name'].split(',')[0].strip())):
            t = resolve(nm)
            if t in info and (i == 0 or name_match(p['name'], t)):
                add(info[t], 0, 1, i)
        for pg in found[p['id']]:
            m = name_match(p['name'], pg['title'])
            if m:
                add(pg, m[0], m[1], pg.get('index', 99))
        cands[p['id']] = lst

    # The Wikidata coordinates of the candidates stand in when the article has none or a rounded one, but only
    # for an article that is the name itself (a river or a district has several, far apart).
    qids = {x[3].get('pageprops', {}).get('wikibase_item') for lst in cands.values() for x in lst} - {None}
    wd = wd_values(c, qids, ['P625'])
    mapping, notes = {}, {}
    for p in places:
        why, ok = 'no article in the search results carries the name', []
        for cls, nratio, order, pg in cands[p['id']]:
            pp = pg.get('pageprops', {})
            if 'disambiguation' in pp or not pp.get('wikibase_item'):
                continue
            here = coords(pg)
            d = km(p['lat'], p['lon'], *here[0]) if here else None
            if d is None or d > limit[p['id']]:
                far = [km(p['lat'], p['lon'], la, lo) for la, lo in wd.get(pp['wikibase_item'], {}).get('P625', [])] if cls < 1 else []
                if not far and d is None:
                    why = f"'{pg['title']}' has no coordinates in Wikipedia" + (' or Wikidata' if cls < 1 else '')
                    continue
                if not far or min(far) > limit[p['id']]:
                    why = f"'{pg['title']}' is {min(far + ([d] if d is not None else [])):.0f} km away (limit {limit[p['id']]:.0f} km)"
                    continue
                note = (f"'{pg['title']}': the article has no coordinates" if d is None else f"'{pg['title']}': the article's coordinates are {d:.0f} km away") + f", the Wikidata coordinates {min(far):.1f} km"
                d = min(far)
            else:
                note = None
            # best first: class, then for a title that only contains the name the nearest, else the closest name
            ok.append(((cls, d if cls == 1 else 0, nratio, order), pg, d, note))
        if not ok:
            notes[p['id']] = 'UNMAPPED: ' + why
            continue
        _, pg, d, note = min(ok, key=lambda x: x[0])
        mapping[p['id']] = {'qid': pg['pageprops']['wikibase_item'], 'wp': pg['title'], 'km': round(d, 1), 'commons': None}
        if note:
            notes[p['id']] = note

    # Still nothing: a Wikidata item within the limit whose English label is the place's name (a sight that has
    # an item and a Commons category but no English article).
    for p in places:
        if p['id'] in mapping:
            continue
        q = ('SELECT ?item ?itemLabel ?d ?wp WHERE { SERVICE wikibase:around { ?item wdt:P625 ?loc . bd:serviceParam wikibase:center '
             f'"Point({p["lon"]} {p["lat"]})"^^geo:wktLiteral ; wikibase:radius "{limit[p["id"]]}" ; wikibase:distance ?d }} '
             'OPTIONAL { ?wp schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> } '
             'SERVICE wikibase:label { bd:serviceParam wikibase:language "en" } } ORDER BY ?d LIMIT 200')
        for b in c.sparql(q)['results']['bindings']:
            m = name_match(p['name'], b['itemLabel']['value'])
            if m and m[0] == 0:
                wp = urllib.parse.unquote(b['wp']['value'].split('/wiki/')[-1]).replace('_', ' ') if 'wp' in b else None
                mapping[p['id']] = {'qid': b['item']['value'].rsplit('/', 1)[1], 'wp': wp, 'km': round(float(b['d']['value']), 1), 'commons': None}
                notes[p['id']] = f"no English article; Wikidata item '{b['itemLabel']['value']}' found by name and position"
                break
    mapping = {p['id']: mapping[p['id']] for p in places if p['id'] in mapping}

    # Wikidata: image, Commons category, photosphere image, gallery, and the Commons sitelink
    wd = wd_values(c, [m['qid'] for m in mapping.values()], ['P18', 'P373', 'P4640', 'P935', 'P625'])
    want = {}
    for pid, m in mapping.items():
        e = wd.get(m['qid'], {})
        opts = ([COMMONS[pid]] if pid in COMMONS else []) + e.get('P373', []) + [s[9:] for s in e.get('site', []) if s.startswith('Category:')]
        want[pid] = list(dict.fromkeys(opts))
    # A P373 value can be out of date: keep the first category that exists, is not a disambiguation page and is not empty.
    cinfo = {}
    by_hand = {'Category:' + x for x in COMMONS.values()}
    for part in chunks(sorted({'Category:' + x for v in want.values() for x in v} - by_hand), 50) + chunks(sorted(by_hand), 50):
        j = c.api(CM, action='query', titles=part, prop='categoryinfo|pageprops', ppprop='disambiguation')
        back = {n['to']: n['from'] for n in j['query'].get('normalized', [])}
        for pg in j['query']['pages']:
            cinfo[back.get(pg['title'], pg['title'])[9:]] = cinfo[pg['title'][9:]] = pg
    for pid, m in mapping.items():
        for cat in want[pid]:
            pg = cinfo.get(cat, {})
            ci = pg.get('categoryinfo', {})
            if not pg.get('missing') and 'disambiguation' not in pg.get('pageprops', {}) and ci.get('files', 0) + ci.get('subcats', 0) > 0:
                m['commons'] = pg['title'][9:]
                break
        if not m['commons']:
            notes[pid] = (notes.get(pid, '') + '; ' if pid in notes else '') + 'no Commons category on the Wikidata item'
    json.dump(mapping, open(f'{c.cache}/mapping.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return mapping, wd, notes, cinfo


# ---------------------------------------------------------------------------------------------------
# Commons files: lists, credits, and what the title, categories and description say about a picture
# ---------------------------------------------------------------------------------------------------
EM = ('LicenseShortName|License|LicenseUrl|Artist|Credit|ImageDescription|ObjectName|Assessments|Categories|DateTimeOriginal|'
      'UsageTerms|AttributionRequired|Copyrighted|Restrictions|Attribution|Permission|GPSLatitude|GPSLongitude')


def category_files(c, cat, max_requests=2):
    """The files of one Commons category with size, type and description-page metadata (500 a request)."""
    return c.pages(CM, max_requests=max_requests, action='query', generator='categorymembers', gcmtitle='Category:' + cat,
                   gcmtype='file', gcmlimit=500, prop='imageinfo', iiprop='size|mime|extmetadata', iiextmetadatafilter=EM)


def subcategories(c, cat):
    j = c.api(CM, action='query', list='categorymembers', cmtitle='Category:' + cat, cmtype='subcat', cmlimit=500)
    return [x['title'][9:] for x in j.get('query', {}).get('categorymembers', [])]


def nearby_files(c, lat, lon):
    """Commons files within 1.5 km (the nearest 500), with their size."""
    return c.pages(CM, max_requests=2, action='query', generator='geosearch', ggscoord=f'{lat}|{lon}', ggsradius=1500,
                   ggsnamespace=6, ggslimit=500, prop='imageinfo', iiprop='size|mime')


def deep_files(c, cat):
    """JPEG files at least 4000 px wide anywhere below a Commons category (search keyword deepcategory), with
    their size. A tree with more than 1500 of them is not paged through: there only the files that carry the
    Pano360 template or a word for a spherical picture are asked for."""
    def ask(q, off=0):
        j = c.api(CM, action='query', generator='search', gsrsearch=q, gsrnamespace=6, gsrlimit=500, gsroffset=off,
                  gsrinfo='totalhits', prop='imageinfo', iiprop='size|mime')
        q = j.get('query', {})
        return q.get('pages', []), q.get('searchinfo', {}).get('totalhits', 0), j.get('warnings')
    base = 'deepcategory:"%s" filemime:image/jpeg filew:>3999' % cat.replace('"', ' ')
    out, total, warn = ask(base)
    if 500 < total <= 1500:
        for off in range(500, total, 500):
            out += ask(base, off)[0]
    elif total > 1500:
        out += ask(base + ' hastemplate:Pano360')[0]
        out += ask(base + ' (360 OR photosphere OR "photo sphere" OR spherical OR equirectangular)')[0]
    return out, warn


def record(pg):
    """One file of an API answer as a flat record, or None when the answer has no picture information."""
    ii = (pg.get('imageinfo') or [None])[0]
    if not ii or not ii.get('width') or not ii.get('height'):
        return None
    em = {k: v.get('value') for k, v in (ii.get('extmetadata') or {}).items()}
    f = {'title': pg['title'], 'w': ii['width'], 'h': ii['height'], 'bytes': ii.get('size', 0), 'mime': ii.get('mime', ''), 'em': em}
    if em:
        f['desc'] = plain(em.get('ImageDescription'))
        f['cats'] = [x for x in str(em.get('Categories') or '').split('|') if x]
        years = [int(y) for y in re.findall(r'(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)', plain(em.get('DateTimeOriginal')))]
        f['year'] = min(years) if years else None
        f['day'] = (re.findall(r'\d{4}-\d\d-\d\d', plain(em.get('DateTimeOriginal'))) or [''])[0]
    return f


def file_records(c, titles, **more):
    """Records for files asked by title (50 a request)."""
    out = {}
    for part in chunks(sorted(set(titles)), 50):
        for pg in c.pages(CM, action='query', titles=part, prop='imageinfo', iiprop='size|mime|extmetadata', iiextmetadatafilter=EM, **more):
            f = record(pg)
            if f:
                out[f['title']] = f
    return out


def plain(s):
    """Text of an HTML fragment: hidden helper text, tags and angle brackets removed."""
    s = re.sub(r'(?is)<(style|script)\b.*?</\1>', ' ', str(s or ''))
    s = re.sub(r'(?is)<(span|div|sup|small)\b[^>]*(display:\s*none|noprint)[^>]*>.*?</\1>', ' ', s)
    s = html.unescape(re.sub(r'(?s)<[^>]+>', ' ', s)).replace('<', ' ').replace('>', ' ')
    return re.sub(r'\s+', ' ', s).strip()


def shorten(s, n):
    return s if len(s) <= n else s[:n - 1].rsplit(' ', 1)[0].rstrip(' ,;:-') + '…'


def reviewed():
    """Titles that the read-through left out (data/photo_review.json): they do not show their place."""
    try:
        return {d['title'] for d in json.load(open(f'{ROOT}/data/photo_review.json', encoding='utf-8'))['drop']}
    except (OSError, ValueError, KeyError):
        return set()


SKIP = reviewed()


def credit(f):
    """{kind, lic, licUrl, by} of a file, or a text saying why it cannot be used."""
    if f.get('title') in SKIP:
        return 'left out by the review in data/photo_review.json'
    em = f['em']
    code = str(em.get('License') or '').lower()
    if code in ('cc0', 'cc-zero'):
        kind = 'CC0'
    elif code == 'pd' or code.startswith('pd-'):
        kind = 'public domain'
    elif re.fullmatch(r'cc-by-sa-\d\.\d[\w.-]*', code):
        kind = 'CC BY-SA'
    elif re.fullmatch(r'cc-by-\d\.\d[\w.-]*', code):
        kind = 'CC BY'
    else:
        return 'licence: ' + (plain(em.get('LicenseShortName')) or 'unknown')
    by = plain(em.get('Artist'))
    if re.fullmatch(r'(?i)(unknown( author| photographer)?|anonymous|not known|n/?a|see below|\W*)( unknown author)?', by):
        by = ''
    if not by and kind in ('CC BY', 'CC BY-SA'):
        return 'no author named for ' + kind
    url = str(em.get('LicenseUrl') or '').strip()
    url = re.sub(r'^http://creativecommons\.org/', 'https://creativecommons.org/', url) if re.match(r'https?://[^\s"<>]+$', url) else None
    return {'kind': kind, 'lic': plain(em.get('LicenseShortName')) or kind, 'licUrl': url, 'by': shorten(by, 90) or None}


def caption(f):
    """A short caption: the file description, or the file name when the description says nothing."""
    d = re.sub(r'(?i)^(english|description)\s*:\s*', '', f.get('desc', ''))
    d = re.sub(r'(?i)this is an? (photo|image|picture)\w* of (an? )?(asi )?monument\b[^.]*\.?', ' ', d)
    d = re.sub(r'(?i)this (photo|image|picture|file|media)\w* (was|is|has been) (uploaded|taken|part of|created)\b[^.]*\.?', ' ', d)
    d = re.sub(r'\s+', ' ', re.sub(r'https?://\S+', ' ', d)).strip(' .;,:-|')
    if len(d) < 8:
        d = re.sub(r'\s+', ' ', re.sub(r'\.\w{3,4}$', '', f['title'][5:]).replace('_', ' ')).strip()
    return shorten(d, 120)


T_BAD = re.compile(r"""(?ix)\b(
    maps? | floor\s?plans? | site\s?plans? | ground\s?plans? | plan\s+of | layout | drawings? | sketch(es)? | paintings? | painted\s+by
  | watercolou?rs? | engravings? | lithographs? | aquatints? | etchings? | illustrations? | postcards? | logo | stamps? | coins?
  | portrait | selfie | satellite | landsat | nasa | astronaut | signboard | sign\s?boards? | signage | sign | plaques?
  | notice\s?board | info(rmation)?\s?boards? | name\s?board | boards? | tickets? | posters? | brochure | scale\s+model | model\s+of
  | replica | miniature | diagram | screenshot | collage | montage | black\s+and\s+white | b\s?&\s?w | bw | monochrome | sepia
  | old\s+photo(graph)?s? | vintage | archives? | scan(ned)? | circa | c\.\s?1[5-9]\d\d | qr\s?code | banner | mapillary
  | 360 | photo\s?sphere | little\s+planet | stereographic
  )\b""")
D_BAD = re.compile(r"""(?ix)\b(
    black\s+and\s+white | b\s?&\s?w | monochrome | sepia | satellite\s+(image|photo|picture|view)s? | landsat | astronaut\s+photo\w*
  | scan(ned)?\s+(of|from|by|copy) | postcard | engraving | lithograph | aquatint | watercolou?r | selfie | self[-\s]portrait
  | portrait\s+of | map\s+of | plan\s+of | drawing\s+of | painting\s+(of|by) | sketch\s+of | (scale\s+)?model\s+of | replica\s+of
  | signboard | sign\s?board | notice\s?board | information\s?board | plaque | (taken|photograph(ed)?)\s+(in|c\.|circa)\s+(1[5-8]\d\d|19[0-7]\d)
  )\b""")
C_BAD = re.compile(r"""(?ix)
    ^(old\s+|historic(al)?\s+|vintage\s+)?(maps?|plans|floor\s+plans|site\s+plans|drawings|sketches|paintings|watercolou?rs|engravings
      |lithographs|aquatints|etchings|prints|illustrations|postcards|logos|stamps|coins|portraits|selfies|signs|road\s+signs|plaques
      |information\s+boards|inscriptions|diagrams|posters|models|scale\s+models|replicas|videos|artworks?)\b
  | \b(black\s+and\s+white|monochrome|sepia)\b
  | ^(historic(al)?|old|vintage)\s+(images|photographs|photos|pictures)\b
  | \bin\s+art\b | \bin\s+the\s+1[5-9]\d0s\b | ^1[5-9]\d0s\b | ^1[5-8]\d\d\b | ^19[0-7]\d\b | \b(1[5-8]\d\d|19[0-7]\d)\s+(in|photographs|works)\b
  | \b(satellite|landsat|sentinel-\d|nasa|astronaut|iss\s+expedition|earth\s+observatory|usgs|isro)\b
  | \b(watermarks?|with\s+borders|blurr?(y|ed)|out\s+of\s+focus|overexposed|underexposed|low\s+quality|tilted|date\s?stamps?|time\s?stamps?)\b
  | \b(british\s+library|bourne|deen\s+dayal|illustrated\s+london\s+news|scans?\s+from|pd-art|pd\s+old)\b
  """)
SPHERE = re.compile(r'(?i)360\s?°\s?panorama|photo\s?sphere|spherical\s+panorama|equirectangular')
NIGHT = re.compile(r'(?i)\b(night|nighttime|nightfall|illuminated|illumination|lit\s+up|lights?|lighting|dusk|blue\s+hour|evening|moonlight|moonlit|fireworks|laser|light\s+show)\b')
PEOPLE = re.compile(r"""(?ix)\b(people|persons?|man|men|woman|women|girls?|boys?|child|children|kids?|lady|ladies|sadhus?|baba|tourists?|visitors?
  |crowds?|devotees?|pilgrims?|priests?|monks?|dancers?|dance|troupe|vendors?|seller|guards?|soldiers?|family|friends?|couple|bride|groom
  |wedding|model|photoshoot|me|myself|students?|workers?|fisherm[ae]n|boatm[ae]n|musicians?|performers?|performing|procession|parade|rally
  |protest|minister|president|visit(s|ing)?|inaugurat\w+|ceremony|delegation|meeting|team|participants?)\b""")
OTHER = re.compile(r"""(?ix)\b(monkeys?|langurs?|macaques?|pigeons?|squirrels?|dogs?|cows?|bull|goats?|birds?|butterfly|butterflies|insects?
  |spiders?|lizards?|snakes?|cats?|parrots?|parakeets?|crows?|eagle|peacocks?|flowers?|plants?|leaf|leaves|mushrooms?|food|dish|thali|chai
  |souvenirs?|shops?|stalls?|cars?|bus|buses|trains?|locomotive|rickshaws?|bikes?|motorcycles?|taxi|parking|toilets?|hotel|restaurant|room)\b""")
POOR = re.compile(r'(?i)\b(construction|renovation|restoration|scaffold\w*|damaged?|garbage|trash|pollution|floods?|flooded|accident|closed|fog|foggy|smog|haze|hazy|mist|misty|rain|rainy|cropped|crop|edit(ed)?|retouched|hdr|filter|reflection|shadow|silhouette)\b')
INSIDE = re.compile(r'(?i)\b(interiors?|inside|indoors?|halls?|ceilings?|courtyards?|corridors?|sanctum|mandapa|chambers?|gallery|galleries|cloisters?|nave|altar|durbar|darbar|sheesh|mirror|aisle|vault|vaults)\b')
DETAIL = re.compile(r'(?i)\b(details?|close[-\s]?up|carvings?|carved|sculptures?|sculpted|reliefs?|pillars?|columns?|fresco(e?s)?|murals?|jali|jaali|lattice|doors?|doorway|gates?|gateway|arch|arches|wheel|statues?|idol|windows?|jharokha|brackets?|motifs?|inlay|pietra|calligraphy|ornament\w*|panels?)\b')
WIDE = re.compile(r'(?i)\b(panorama|panoramic|views?|skyline|aerial|overview|landscape|vista|wide|from\s+(the\s+)?(top|above|river|lake|hill|distance|far|opposite)|drone)\b')
SUB_BAD = re.compile(r"""(?ix)\b(maps?|plans?|drawings?|paintings?|engravings?|history|people|persons?|portraits?|videos?|audio
  |(historic(al)?|old|vintage)\s+(images?|photos?|photographs?|pictures?|maps?|postcards?|views?)
  |documents?|books?|texts?|signs?|plaques?|stamps?|logos?|coins?|in\s+art|by\s+(photographer|author)|events?|visits?
  |models?|replicas?|inscriptions?|diagrams?|satellite|staff|officials?|festivals?|dances?|ceremon\w+|accidents?|attacks?
  |construction|black\s+and\s+white|1[5-9]\d\d|wikivoyage|banners?|unidentified)\b""")
SUB_NATURE = re.compile(r'(?i)\b(animals?|mammals?|birds?|flora|fauna|plants?|trees?|insects?|butterfl\w+|reptiles?|fungi|wildlife)\b')
CAMERA_NAME = re.compile(r'(?i)^(img|dsc|dscn|dscf|pxl|mvimg|wp|photo|image|picture|pic|p|sam|cimg|gopr|dji|whatsapp|screenshot)?[\s_-]*[\d\s_()-]+$')


# ---------------------------------------------------------------------------------------------------
# 2  Photographs: every acceptable file per place, best first
# ---------------------------------------------------------------------------------------------------
GENERIC = set('temple fort lake national park beach palace cave hill station valley island fall museum garden city old new great group'
              ' monument tiger reserve sanctuary wildlife town village district sand dune bridge river tomb church basilica mosque'.split())


def is_large(p):
    return p['cat'] in LARGE_CATS or p['id'] in LARGE_IDS


def gps(em):
    try:
        return float(em['GPSLatitude']), float(em['GPSLongitude'])
    except (KeyError, TypeError, ValueError):
        return None


def key_words(p, m):
    """The words that name the place: from its name and its article, without the state and words like 'temple'."""
    w = set(words(p['name'].split(',')[0]) + words(re.sub(r'\s*\(.*?\)', '', m['wp'] or '')))
    return (w - GENERIC - set(words(p['state']))) or w


def stem(f):
    return re.sub(r'[\d\W_]+', ' ', f['title'][5:].rsplit('.', 1)[0].lower()).strip()


def photo_check(f, p):
    """None when the file may be used as a photograph of the place, else the reason why not."""
    name = re.sub(r'\.\w{3,4}$', '', f['title'][5:])
    if f['title'] in SKIP:
        return 'in SKIP'
    if f['mime'] != 'image/jpeg':
        return 'not a JPEG'
    if f['w'] < 1600:
        return 'under 1600 px wide'
    if f['w'] / f['h'] < 1.2:
        return 'not landscape'
    if f['w'] / f['h'] > 3.0:
        return 'a strip wider than 3 to 1'
    cr = credit(f)
    if isinstance(cr, str):
        return cr
    if any(SPHERE.search(x) for x in f['cats']):
        return 'a spherical panorama'
    if f['year'] is not None and f['year'] < 1990:
        return 'dated before 1990'
    if f['year'] is None and (cr['kind'] == 'public domain' or re.search(r'(?<!\d)(1[5-8]\d\d|19[0-7]\d)(?!\d)', name)):
        return 'no date, may be an old picture'
    m = T_BAD.search(name)
    if m:
        return 'title says: ' + m.group(0).lower()
    m = D_BAD.search(f['desc'][:300])
    if m:
        return 'description says: ' + m.group(0).lower()
    for x in f['cats']:
        if C_BAD.search(x):
            return 'category: ' + x
    if f['bytes'] and f['bytes'] / (f['w'] * f['h']) < 0.05:
        return 'heavily compressed'
    g = gps(f['em'])
    if g and km(p['lat'], p['lon'], *g) > (80 if is_large(p) else 25):
        return 'taken far from the place'
    return None


def photo_points(f, p, key):
    """Points for a photograph, with the reasons, from what Commons says about the file. Also notes whether the
    words suggest an interior, a detail or a wide view."""
    name = re.sub(r'\.\w{3,4}$', '', f['title'][5:])
    text = name + ' . ' + f['desc'][:300]
    why = []

    def add(n, label):
        why.append((n, label))
    a = set(str(f['em'].get('Assessments') or '').split('|'))
    f['rated'] = 'featured picture' if 'featured' in a else 'quality image' if 'quality' in a else 'valued image' if 'valued' in a else None
    if f['rated']:
        add({'featured picture': 100, 'quality image': 60, 'valued image': 45}[f['rated']], f['rated'])
    if f['src'] == 'P18':
        add(70, 'the image of the Wikidata item')
    elif f['src'] != 'category':
        add(-5, 'from a subcategory')
    add(round(min(f['w'] * f['h'] / 1e6, 24) * 0.8, 1), 'size')
    b = f['bytes'] / (f['w'] * f['h'])
    if b < 0.15:
        add(-25 if b < 0.1 else -10, 'strongly compressed')
    elif b >= 0.25:
        add(5, 'lightly compressed')
    r = f['w'] / f['h']
    if 1.3 <= r <= 1.85:
        add(8, 'usual shape')
    elif r > 2.1:
        add(-15, 'wide strip')
    if f['year'] is None:
        add(-5, 'no date')
    elif f['year'] >= 2012:
        add(5, 'recent')
    elif f['year'] < 2005:
        add(-8, 'early digital')
    if key & set(words(text)):
        add(12, 'names the place')
    if CAMERA_NAME.match(name) and len(f['desc']) < 15:
        add(-8, 'says nothing about itself')
    for rx, n, label in ((NIGHT, -25, 'night or evening'), (PEOPLE, -25, 'people'), (POOR, -12, 'weather, works or editing')):
        if rx.search(text):
            add(n, label)
    if p['cat'] != 'wild' and OTHER.search(text):
        add(-20, 'another subject')
    where = text + ' . ' + f['src']
    f['inside'], f['detail'], f['wide'] = bool(INSIDE.search(where)), bool(DETAIL.search(where)), bool(WIDE.search(where))
    return round(sum(n for n, _ in why), 1), ', '.join(f'{label} {n:+g}' for n, label in why)


def step_photos(c, places, mapping, wd, quick=False):
    P = {p['id']: p for p in places}
    files = {pid: {} for pid in mapping}

    def top(pid):
        if mapping[pid]['commons']:
            for pg in category_files(c, mapping[pid]['commons']):
                f = record(pg)
                if f:
                    files[pid][f['title']] = dict(f, src='category')
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(top, mapping))

    p18 = {pid: ['File:' + t[:1].upper() + t[1:] for t in wd.get(m['qid'], {}).get('P18', [])] for pid, m in mapping.items()}
    lone = file_records(c, [t for pid, ts in p18.items() for t in ts if t not in files[pid]])
    for pid, ts in p18.items():
        for t in ts:
            f = files[pid].get(t) or lone.get(t)
            if f:
                files[pid][t] = dict(f, src='P18')

    def thin(pid):                      # one level of subcategories when the top level gives little
        p, cat = P[pid], mapping[pid]['commons']
        if not cat or sum(1 for f in files[pid].values() if 'desc' in f and not photo_check(f, p)) >= THIN:
            return
        subs = [s for s in subcategories(c, cat) if not SUB_BAD.search(s) and (p['cat'] == 'wild' or not SUB_NATURE.search(s))]
        for s in subs[:SUBCATS]:
            for pg in category_files(c, s, max_requests=1):
                f = record(pg)
                if f and f['title'] not in files[pid]:
                    files[pid][f['title']] = dict(f, src='subcategory ' + s)
    if not quick:
        with ThreadPoolExecutor(4) as ex:
            list(ex.map(thin, mapping))

    ranked, dropped = {}, {}
    for pid in mapping:
        key, ok, no = key_words(P[pid], mapping[pid]), [], {}
        for f in files[pid].values():
            if 'desc' not in f:
                continue
            why_not = photo_check(f, P[pid])
            if why_not:
                why_not = why_not.split(':')[0]
                no[why_not] = no.get(why_not, 0) + 1
                continue
            f.update(credit(f))
            f['pts'], f['why'] = photo_points(f, P[pid], key)
            f['cap'] = caption(f)
            ok.append(f)
        ranked[pid] = sorted(ok, key=lambda f: (-f['pts'], f['title']))
        dropped[pid] = no
    return ranked, dropped, files


def choose_photos(ranked, bad=()):
    """Up to 3 that differ: the classic view first, then an interior or another angle, then a detail or a wide
    view. A second picture by the same author counts for much less, most of all from the same day or series."""
    out = []
    for slot in range(PHOTOS_PER_PLACE):
        best = None
        for f in ranked:
            if f['title'] in bad or any(f is g for g in out):
                continue
            n = f['pts'] + (-20 * (f['inside'] or f['detail']) if slot == 0 else 25 * f['inside'] if slot == 1 else 15 * (f['detail'] or f['wide']))
            for g in out:
                if f['by'] and f['by'] == g['by']:
                    n -= 35 + 20 * bool(f['day'] and f['day'] == g['day']) + 25 * (difflib.SequenceMatcher(None, stem(f), stem(g)).ratio() > 0.8)
                if slot and f['inside'] == g['inside'] and f['detail'] == g['detail'] and f['wide'] == g['wide']:
                    n -= 8
            if best is None or n > best[0]:
                best = (n, f)
        if best is None or best[0] < (0 if slot == 0 else 10):
            break
        out.append(best[1])
    return out


# ---------------------------------------------------------------------------------------------------
# 3  Panoramas: 2:1, at least 4000 px wide, and marked as a full sphere
# ---------------------------------------------------------------------------------------------------
PANO_CHECKED = 150      # at most this many 2:1 files per place are looked up (Wikidata's first, then the category's)


def sphere_shape(f):
    return f['mime'] == 'image/jpeg' and f['w'] >= 4000 and abs(f['w'] / f['h'] - 2) <= 0.02


def sphere_marks(pg, f):
    """What on the file page says that the picture is a full sphere."""
    m = []
    if any(t.get('title') == 'Template:Pano360' for t in pg.get('templates', [])):
        m.append('template Pano360')
    m += [f"category '{x}'" for x in f.get('cats', []) if SPHERE.search(x)][:2]

    def walk(v, name=''):
        if isinstance(v, list):
            for x in v:
                if isinstance(x, dict) and 'name' in x:
                    walk(x.get('value'), str(x['name']))
                else:
                    walk(x, name)
        elif isinstance(v, dict):
            for k, x in v.items():
                walk(x, str(k))
        elif name.lower().endswith('usepanoramaviewer') and str(v).lower() in ('true', '1'):
            m.append('metadata UsePanoramaViewer')
        elif name.lower().endswith('projectiontype') and 'equirectangular' in str(v).lower():
            m.append('metadata ProjectionType equirectangular')
    ii = pg['imageinfo'][0]
    walk(ii.get('metadata'))
    walk(ii.get('commonmetadata'))
    return list(dict.fromkeys(m))


def step_panos(c, places, mapping, wd, files, notes, quick=False, near=False):
    P = {p['id']: p for p in places}
    p4640 = {pid: ['File:' + t[:1].upper() + t[1:] for t in wd.get(m['qid'], {}).get('P4640', [])] for pid, m in mapping.items()}
    found = {pid: {} for pid in mapping}        # title -> how it was found

    def find(pid):
        p, cat, out = P[pid], mapping[pid]['commons'], found[pid]
        for t in p4640[pid]:
            out[t] = 'P4640'
        for f in files[pid].values():
            if sphere_shape(f):
                out.setdefault(f['title'], 'category')
        if cat and not quick:
            try:
                pgs, warn = deep_files(c, cat)
            except RuntimeError as e:
                pgs, warn = [], str(e)
            if warn:
                notes[pid] = (notes[pid] + '; ' if pid in notes else '') + 'search below the category incomplete: ' + json.dumps(warn)[:120]
            for f in filter(None, map(record, pgs)):
                if sphere_shape(f):
                    out.setdefault(f['title'], 'category tree')
        try:
            near = nearby_files(c, p['lat'], p['lon'])
        except NotCached:
            near = []
            no_near.append(pid)
        for f in filter(None, map(record, near)):
            if sphere_shape(f):
                out.setdefault(f['title'], 'within 1.5 km')
    no_near, c.cached_only = [], quick and not near        # --near: ask for the 1.5 km searches even in a quick run
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(find, mapping))
    c.cached_only = False
    if no_near:
        notes['(panoramas)'] = f'--quick: no search within 1.5 km for {len(no_near)} places: ' + ' '.join(no_near)

    look = {pid: list(d)[:PANO_CHECKED] for pid, d in found.items()}
    info = {}
    for part in chunks(sorted({t for v in look.values() for t in v}), 50):
        for pg in c.pages(CM, action='query', titles=part, prop='imageinfo|templates', iiprop='size|mime|extmetadata|metadata|commonmetadata',
                          iiextmetadatafilter=EM, tltemplates='Template:Pano360', tllimit='max'):
            f = record(pg)
            if f and 'desc' in f:
                f['marks'] = sphere_marks(pg, f)
                info[f['title']] = f

    ranked = {}
    for pid in mapping:
        p, key, ok = P[pid], key_words(P[pid], mapping[pid]), []
        for t in look[pid]:
            if t not in info or t in SKIP:
                continue
            f = dict(info[t], src=found[pid][t])
            f['marks'] = (['P4640'] if t in p4640[pid] else []) + f['marks']
            cr = credit(f)
            g = gps(f['em'])
            f['km'] = round(km(p['lat'], p['lon'], *g), 2) if g else None
            name = re.sub(r'\.\w{3,4}$', '', t[5:])
            if not sphere_shape(f) or not f['marks'] or isinstance(cr, str) or re.search(r'(?i)\b(little\s+planet|tiny\s+planet|stereographic|map)\b', name):
                continue
            if f['km'] is not None and f['km'] > (LARGE_KM if is_large(p) else NEAR_KM):
                continue
            f.update(cr)
            text = name + ' . ' + f['desc'][:300]
            a = set(str(f['em'].get('Assessments') or '').split('|'))
            f['rated'] = 'featured picture' if 'featured' in a else 'quality image' if 'quality' in a else 'valued image' if 'valued' in a else None
            f['street'] = bool(re.search(r'(?i)mapillary|street\s?view|kartaview', t + ' ' + ' '.join(f['cats'])))
            why = [(100, 'the photosphere image of the Wikidata item')] if 'P4640' in f['marks'] else []
            why += [({'featured picture': 60, 'quality image': 40, 'valued image': 30}[f['rated']], f['rated'])] if f['rated'] else []
            why += [(15, "in the place's category")] if f['src'].startswith('category') else []
            why += [(25, 'taken on the spot') if f['km'] <= 0.3 else (15, 'taken within 1.5 km') if f['km'] <= 1.5 else (-10, 'taken further away')] if f['km'] is not None else []
            why += [(-30, 'street-level series')] if f['street'] else []
            why += [(-25, 'night or evening')] if NIGHT.search(text) else []
            why += [(12, 'names the place')] if key & set(words(text)) else []
            why += [(round(min(f['w'], 12000) / 1500, 1), 'size')]
            f['pts'], f['why'] = round(sum(n for n, _ in why), 1), ', '.join(f'{label} {n:+g}' for n, label in why)
            f['cap'] = caption(f)
            f['mark'] = f['marks'][0]
            f['sphere'] = f"{f['w']} x {f['h']} px, 2:1; marked as a full sphere by: " + '; '.join(f['marks'])
            ok.append(f)
        ranked[pid] = sorted(ok, key=lambda f: (-f['pts'], f['title']))
    return ranked, {pid: len(d) for pid, d in found.items()}


def choose_panos(ranked, bad=()):
    """Up to 2: the best, then the best that is not its neighbour (another author, or 150 m and another day away)."""
    out = []
    for f in ranked:
        if f['title'] in bad:
            continue
        if out:
            g, a, b = out[0], gps(f['em']), gps(out[0]['em'])
            near = a and b and km(*a, *b) < 0.15
            if f['by'] == g['by'] and (near or not (a and b)) or (near and f['day'] == g['day']):
                continue
        out.append(f)
        if len(out) == PANOS_PER_PLACE:
            break
    return out


# ---------------------------------------------------------------------------------------------------
# 4  Scaled copies, the pictures in assets/ and the manifest
# ---------------------------------------------------------------------------------------------------
def copy_width(f, pano=False):
    """The standard width asked for: 3840 for a panorama, 1920 for a photograph (1280 when it is no wider)."""
    return PANO_COPY if pano else PHOTO_COPY if f['w'] > PHOTO_COPY else PHOTO_COPY_SMALL


def scaled_copies(c, want):
    """Where the scaled copy of each file is, as the API says ({title: width} in). The API may name another
    Wikimedia host for the same path; the copy is asked from IMG_HOST. Titles are asked in fixed groups of at
    most 50, so that replacing one picture later repeats one small request and not all of them."""
    out = {}
    for width in sorted(set(want.values())):
        groups = {}
        for t in sorted(t for t, w in want.items() if w == width):
            groups.setdefault(hashlib.sha1(t.encode()).hexdigest()[0] if width == PHOTO_COPY else '', []).append(t)
        for part in [x for g in sorted(groups) for x in chunks(groups[g], 50)]:
            for pg in c.pages(CM, action='query', titles=part, prop='imageinfo', iiprop='url|size|mime', iiurlwidth=width):
                ii = (pg.get('imageinfo') or [{}])[0]
                u = urllib.parse.urlsplit(ii.get('thumburl') or '')
                ok = ii.get('thumbwidth') == width and u.path.startswith('/wikipedia/commons/thumb/') and f'/{width}px-' in u.path
                out[pg['title']] = {'url': urllib.parse.urlunsplit(('https', IMG_HOST, u.path, u.query, '')) if ok else None,
                                    'page': ii.get('descriptionurl')}
    return out


def cache_path(c, f, pano=False):
    return f"{c.cache}/{'pano' if pano else 'img'}/{hashlib.sha1(f['title'].encode()).hexdigest()[:20]}-{copy_width(f, pano)}.jpg"


def open_picture(path):
    """The downloaded copy as an sRGB picture without metadata, or None when it is broken or not in colour."""
    from PIL import Image, ImageCms, ImageOps
    try:
        im = Image.open(path)
        im.load()
        im = ImageOps.exif_transpose(im)
        icc = im.info.get('icc_profile')
        if icc and im.mode in ('RGB', 'CMYK'):
            try:
                im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile('sRGB'), outputMode='RGB')
            except Exception:
                pass
        im = im.convert('RGB')
    except Exception:
        return None
    im.info.clear()
    s = im.resize((64, 64)).convert('HSV').getchannel('S').tobytes()
    return im if sum(s) / len(s) >= 12 else None            # hardly any saturation: black and white


def jpeg(im, limit=None):
    """JPEG bytes at quality 80, progressive, no metadata; a lower quality (down to 60) to get under a size limit."""
    for q in (80, 76, 72, 68, 64, 60):
        buf = io.BytesIO()
        im.save(buf, 'JPEG', quality=q, progressive=True, optimize=True)
        if limit is None or buf.tell() <= limit:
            break
    return buf.getvalue()


def fetch(c, jobs):
    """Download the (address, path) pairs that are not in the cache yet: 2 at a time, see Client.image."""
    def one(job):
        try:
            return c.image(*job)
        except Stopped:
            return None
    todo = [j for j in jobs if not os.path.exists(j[1]) and not os.path.exists(j[1] + '.gone')]
    if todo and c.contact:
        log(f'   downloading {len(todo)} scaled copies')
        with ThreadPoolExecutor(IMG_AT_ONCE) as ex:
            list(ex.map(one, todo))
        if c.img_stop:
            log(f'   stopped asking for pictures after {c.img_got}: {c.img_stop}. Run again later.')


def step_pictures(c, mapping, ranked, panos):
    """Choose, download and convert. A file whose copy turns out to be missing, broken or black and white is
    replaced by the next candidate. Returns the choice and what was written to assets/."""
    from PIL import Image
    unusable, usable = set(), {}
    while True:
        pics = {pid: choose_photos(ranked[pid], unusable) for pid in mapping}
        pans = {pid: choose_panos(panos[pid], unusable) for pid in mapping}
        chosen = [(f, False) for v in pics.values() for f in v] + [(f, True) for v in pans.values() for f in v]
        copies = scaled_copies(c, {f['title']: copy_width(f, pano) for f, pano in chosen}) if c.contact else None
        if copies is None:
            log(f'   {CONTACT_ENV} is not set: no picture is downloaded (see the top of this file)')
        else:
            fetch(c, [(copies[f['title']]['url'], cache_path(c, f, pano)) for f, pano in chosen if copies.get(f['title'], {}).get('url')])
        new = set()
        for f, pano in chosen:
            path, copy = cache_path(c, f, pano), (copies or {}).get(f['title'], {})
            f['page'] = copy.get('page') or 'https://commons.wikimedia.org/wiki/' + urllib.parse.quote(f['title'].replace(' ', '_'), safe="/:(),'!*@$~;._-")
            if os.path.exists(path) and path not in usable:
                usable[path] = open_picture(path) is not None
            if (copies is not None and not copy.get('url')) or os.path.exists(path + '.gone') or usable.get(path) is False:
                new.add(f['title'])
        if new <= unusable:
            break
        unusable |= new

    def photo(f, limit):
        im = open_picture(cache_path(c, f))
        k = PHOTO_SIDE / max(im.size)
        if k < 1:
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        return {'data': jpeg(im, limit), 'bw': im.width, 'bh': im.height}

    out = {'photos': {}, 'pano': {}}
    # photographs: long side 1280 px, about 220 KB each, 45 MB in all
    have = [(n, pid, f) for pid in mapping for n, f in enumerate(x for x in pics[pid] if usable.get(cache_path(c, x)))]
    made = {f['title']: photo(f, PHOTO_BYTES) for _, _, f in have}
    total = lambda: sum(len(v['data']) for v in made.values())
    for limit in range(PHOTO_BYTES - 20_000, 100_000, -20_000):       # over the budget: smaller files first
        if total() <= PHOTO_BUDGET:
            break
        for _, _, f in have:
            if len(made[f['title']]['data']) > limit:
                made[f['title']] = photo(f, limit)
    for n, pid, f in sorted(have, key=lambda x: (-x[0], x[2]['pts'])):    # still over: fewer, third pictures first
        if total() <= PHOTO_BUDGET:
            break
        del made[f['title']]
    for n, pid, f in have:
        if f['title'] in made:
            lst = out['photos'].setdefault(pid, [])
            lst.append(dict(f, f=f'assets/photos/{pid}-{len(lst) + 1}.jpg', **made[f['title']]))
    # panoramas: 4096 x 2048, 60 MB in all, one for every place before a second anywhere, the best first
    avail = {pid: [f for f in pans[pid] if usable.get(cache_path(c, f, True))] for pid in mapping}
    spent = 0
    for n in range(PANOS_PER_PLACE):
        for pid in sorted((x for x in mapping if len(avail[x]) > n), key=lambda x: -avail[x][n]['pts']):
            if len(out['pano'].get(pid, [])) != n:
                continue
            f = avail[pid][n]
            data = jpeg(open_picture(cache_path(c, f, True)).resize(PANO_SIZE, Image.LANCZOS))
            if spent + len(data) <= PANO_BUDGET:
                spent += len(data)
                out['pano'].setdefault(pid, []).append(dict(f, f=f'assets/pano/{pid}-{n + 1}.jpg', bw=PANO_SIZE[0], bh=PANO_SIZE[1], data=data))
    # write, and remove pictures of an earlier run that are no longer chosen
    for kind in out:
        folder = f'{ROOT}/assets/{kind}'
        keep = {os.path.basename(e['f']): e['data'] for v in out[kind].values() for e in v}
        if keep:
            os.makedirs(folder, exist_ok=True)
        for name in os.listdir(folder) if os.path.isdir(folder) else []:
            m = re.fullmatch(r'(.+)-\d+\.jpg', name)
            if m and m.group(1) in mapping and name not in keep:
                os.remove(f'{folder}/{name}')
        for name, data in keep.items():
            if not os.path.exists(f'{folder}/{name}') or open(f'{folder}/{name}', 'rb').read() != data:
                open(f'{folder}/{name}', 'wb').write(data)
    return pics, pans, out


def js(v):
    return json.dumps(v, ensure_ascii=False).replace('\u2028', '\\u2028').replace('\u2029', '\\u2029').replace('</', '<\\/')


def js_object(pairs):
    return '{ ' + ', '.join(f'{k}: {js(v)}' for k, v in pairs) + ' }'


def write_manifest(mapping, pics, pans, out):
    def bundled(e, pano):
        return js_object([('f', e['f']), ('w', e['bw']), ('h', e['bh']), ('title', e['title']), ('by', e['by']), ('lic', e['lic']), ('licUrl', e['licUrl']),
                          ('page', e['page']), ('cap', e['cap'])] + ([('mark', e['mark'])] if pano else []))

    def candidate(f, pano):
        return js_object([('title', f['title']), ('by', f['by']), ('lic', f['lic']), ('licUrl', f['licUrl']), ('page', f['page']), ('w', f['w']), ('h', f['h']),
                          ('cap', f['cap'])] + ([('mark', f['mark']), ('sphere', f['sphere']), ('found', f['src']), ('km', f['km'])] if pano else [('found', f['src'])])
                         + ([('rated', f['rated'])] if f['rated'] else []))
    key = lambda pid: pid if re.fullmatch(r'[A-Za-z_$][\w$]*', pid) else js(pid)
    head = ['// Photographs and 360° panoramas of the places, from Wikimedia Commons. Written by tools/bake_photos.py: do not edit by hand.',
            '// PHOTOS[id]: q Wikidata item, wp English Wikipedia article, commons Commons category (null where there is none);',
            '//   pics: pictures bundled in assets/photos (long side 1280 px); pano: full spherical panoramas in assets/pano (4096 x 2048,',
            '//   equirectangular). An empty list means that no picture is bundled. Each picture: f file, w and h in px, title on Commons,',
            '//   by author, lic licence, licUrl its text, page the file page on Commons, cap caption; pano also mark: why it counts as a sphere.',
            '// PHOTO_CANDIDATES[id]: the Commons files chosen for the place, with the same credits, whether or not they are bundled yet.',
            '//   w and h are the size of the original; found says how the file was reached (P18 or P4640 of the Wikidata item, the Commons',
            '//   category, a subcategory, within 1.5 km); rated is a Commons assessment; sphere says why a panorama is taken to be a full',
            '//   360 x 180 degree equirectangular picture; km is the distance from the place to where it was taken, when the file says so.',
            '// Every file comes from Wikimedia Commons and may be used under the licence given for it: name the author and the licence, link',
            '// both, and for CC BY-SA share changed versions under the same licence. Places that could not be matched to an article are absent.']
    body = ['export const PHOTOS = {']
    for pid, m in mapping.items():
        body.append(f"  {key(pid)}: {{ q: {js(m['qid'])}, wp: {js(m['wp'])}, commons: {js(m['commons'])}, "
                    f"pics: [{', '.join(bundled(e, False) for e in out['photos'].get(pid, []))}], pano: [{', '.join(bundled(e, True) for e in out['pano'].get(pid, []))}] }},")
    body += ['};', 'export const PHOTO_CANDIDATES = {']
    for pid in mapping:
        body.append(f"  {key(pid)}: {{ pics: [{', '.join(candidate(f, False) for f in pics[pid])}], pano: [{', '.join(candidate(f, True) for f in pans[pid])}] }},")
    body.append('};')
    path = f'{ROOT}/js/photos.js'
    old = open(path, encoding='utf-8').read().split('\n') if os.path.exists(path) else []
    if [x for x in old if not x.startswith('// Built ')] != head + body + ['']:      # the date changes only with the content
        open(path, 'w', encoding='utf-8').write('\n'.join(head + [f"// Built {time.strftime('%Y-%m-%d')}."] + body) + '\n')


def write_sheets(cache, out):
    """Contact sheets of the bundled pictures: place id and number on every cell."""
    from PIL import Image, ImageDraw, ImageFont
    try:
        font = ImageFont.load_default(15)
    except TypeError:
        font = ImageFont.load_default()
    for kind, prefix, cols, rows, cw, ch in (('photos', 'sheet', 6, 5, 266, 200), ('pano', 'pano-sheet', 3, 6, 532, 280)):
        cells = [(pid, i + 1, e) for pid, v in out[kind].items() for i, e in enumerate(v)]
        for name in os.listdir(cache):
            if re.fullmatch(prefix + r'-\d+\.jpg', name):
                os.remove(f'{cache}/{name}')
        for k in range(0, len(cells), cols * rows):
            part = cells[k:k + cols * rows]
            sheet = Image.new('RGB', (cols * cw, -(-len(part) // cols) * ch), (20, 20, 20))
            draw = ImageDraw.Draw(sheet)
            for i, (pid, n, e) in enumerate(part):
                im = Image.open(io.BytesIO(e['data']))
                im.thumbnail((cw - 4, ch - 4))
                x, y = (i % cols) * cw, (i // cols) * ch
                sheet.paste(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2))
                label = f'{pid} {n}'
                draw.rectangle((x + 2, y + 2, x + 10 + draw.textlength(label, font=font), y + 22), fill=(0, 0, 0))
                draw.text((x + 6, y + 4), label, fill=(255, 255, 0), font=font)
            sheet.save(f'{cache}/{prefix}-{k // (cols * rows) + 1}.jpg', quality=85)
        log(f'   {len(cells)} {kind} on {-(-len(cells) // (cols * rows))} sheets: {cache}/{prefix}-<k>.jpg')


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not args:
        sys.exit(__doc__)
    c = Client(args[0])
    places = read_places()
    mapping, wd, notes, cinfo = step_mapping(c, places)
    log(f'1 mapping: {len(mapping)} of {len(places)} places mapped')
    quick = '--quick' in sys.argv
    ranked, dropped, files = step_photos(c, places, mapping, wd, quick)
    log(f'2 photographs: {sum(map(len, ranked.values()))} acceptable files for {sum(1 for v in ranked.values() if v)} places')
    panos, seen = step_panos(c, places, mapping, wd, files, notes, quick, '--near' in sys.argv)
    log(f'3 panoramas: {sum(seen.values())} files of 2:1 shape found, {sum(map(len, panos.values()))} of them marked as spherical and usable, for {sum(1 for v in panos.values() if v)} places')
    for pid, why in notes.items():
        log(f'   {pid}: {why}')
    pics, pans, out = step_pictures(c, mapping, ranked, panos)
    write_manifest(mapping, pics, pans, out)
    show = lambda f: {k: f[k] for k in ('title', 'pts', 'why', 'src', 'w', 'h', 'by', 'lic', 'cap') if k in f} | ({'marks': f['marks'], 'km': f['km']} if 'marks' in f else {})
    json.dump({pid: {'chosen': [f['title'] for f in pics[pid]], 'chosen_pano': [f['title'] for f in pans[pid]], 'pics': [show(f) for f in ranked[pid][:40]],
                     'pano': [show(f) for f in panos[pid][:40]], 'not_used': dropped[pid], 'files_2_to_1': seen[pid]} for pid in mapping},
              open(f'{c.cache}/candidates.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    size = {k: sum(len(e['data']) for v in out[k].values() for e in v) for k in out}
    count = lambda d: sum(map(len, d.values()))
    lic = {}
    for f in [f for v in pics.values() for f in v] + [f for v in pans.values() for f in v]:
        lic[f['lic']] = lic.get(f['lic'], 0) + 1
    log(f"4 chosen: {count(pics)} photographs for {sum(1 for v in pics.values() if v)} places, {count(pans)} panoramas for {sum(1 for v in pans.values() if v)} places"
        f" ({' '.join(pid for pid, v in pans.items() if v)})")
    log('   licences of the chosen files: ' + ', '.join(f'{k} {n}' for k, n in sorted(lic.items(), key=lambda x: -x[1])))
    log(f"   bundled: {count(out['photos'])} photographs ({size['photos'] / 1e6:.1f} MB) for {len(out['photos'])} places, "
        f"{count(out['pano'])} panoramas ({size['pano'] / 1e6:.1f} MB) for {len(out['pano'])} places; js/photos.js written")
    if '--stats' in sys.argv:
        for pid, m in mapping.items():
            log(f"   {pid:14} {str(m['commons'])[:34]:34} files {len(files[pid]):4} ok {len(ranked[pid]):4} chosen {len(pics[pid])} | 2:1 {seen[pid]:3} spheres {len(panos[pid]):3} chosen {len(pans[pid])}")
    if '--sheets' in sys.argv:
        write_sheets(c.cache, out)
    if c.img_stop:
        sys.exit(3)


if __name__ == '__main__':
    main()
