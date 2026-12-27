#!/usr/bin/env python3
"""Measured climate tables for the places, copied from the "Weather box" tables of English Wikipedia, written to js/climate_obs.js.

Source  English Wikipedia, read through its API (https://en.wikipedia.org/w/api.php). The article text is CC BY-SA 4.0.
        The tables kept here all cite the station normals of the India Meteorological Department (IMD).
        Wikidata (query.wikidata.org) is used only to double-check where a town is and how high it lies.
Use     js/climate.js holds a modelled estimate for every place. A table from here is meant to replace that estimate, so
        a table for the wrong town is worse than none: every rule below errs towards leaving a place out.

Method
  1. ARTICLE (below) names, for each place, the article that carries its climate table: the town the sight is in
     (Taj Mahal: Agra), the place itself (Shimla), or a town close by (Sarnath: Varanasi). SKIP lists the places
     left out and why. Both are written out by hand so they can be reviewed and corrected.
  2. The article's wikitext is fetched and searched for {{Weather box}}: in the article itself, in a climate template
     the article shows (for example {{Agra weatherbox}}), and in "Climate of <town>" when the article links to it.
  3. A brace-aware parser reads, for January to December: high C, low C (F is converted), rain mm (else precipitation
     mm; inches are converted), rain days (else precipitation days), humidity, sun (monthly hours; daily hours are
     not used), the box title (location), the normals period in it, and source 1. No value is filled in or
     interpolated: a row with a missing month is not used.
  4. A table is kept only when
       - highs and lows are complete for all twelve months and are not extremes (July high minus July low between
         3 and 20, yearly mean of the highs below 40, no low above its high);
       - its source is a weather service (IMD; NOAA, WMO, HKO, DWD or JMA would also pass). Tables from
         Climate-Data.org, Weatherbase, Weather2Travel and the like are model output or of unknown origin, and tables
         with no source cannot be checked: both are left out;
       - its twelve highs and its twelve lows agree with the yearly mean the table itself states (within 0.5 C),
         where it states one. Anyone can edit these tables, and a changed month that no longer matches the yearly
         figure is the commonest trace of it. The same test, with wider limits, decides whether the rain, rain day,
         humidity and sunshine rows are kept (YEAR_TOL);
       - a sunshine row is kept only if no source of the table is a non-measured site, or a source line says outright
         that the sunshine is a weather service's ("India Meteorological Department (sun 1971-2000)");
       - the box title names the article's town (ALIAS lists the one renamed article);
       - the town is the place's own town ('own'), or a town within 25 km whose height is within 300 m of the
         place's ('near'). A place at 1000 m or higher takes only its own town. The height test is applied to 'own'
         matches too, which keeps a valley town from standing in for a higher site;
       - when several tables fit, the mapping must pick the station (third field, a regular expression on the box
         title); otherwise the most recent period wins, and a tie means the place is left out.
     Distances use the article's coordinates from the API (that is the km written to the file). When Wikidata puts the
     town more than 5 km from there, the larger distance is used for the 25 km test.
  5. The run ends with a comparison against js/climate.js (mean absolute difference by quality class, and the twenty
     largest differences), which is how a wrong match or a damaged table shows up. --verify adds the history: it
     compares each table with the same page 180, 540 and 900 days ago. Neither step drops a table by itself; what
     they showed in December 2026 is written into SKIP (Leh, McLeod Ganj) and in the notes beside the mapping.

Needs: python3 with requests, and node (to read js/places.js and js/climate.js).
Run:   python3 -I tools/bake_climate_obs.py [cache dir] [--search] [--verify]
         --search   also ask the API, for each place, which articles within 30 km carry a weather box (one request a place),
                    and list any that the mapping does not use
         --verify   also compare every table kept with the same page as it stood 180, 540 and 900 days before today
                    (about 180 requests)
       Answers are cached in the cache dir (default /tmp/india3d-wxbox); delete it to fetch everything again.
       The API limits anonymous callers hard: at most 2 requests run at once and HTTP 429/503 and maxlag are waited out.
"""
import concurrent.futures as cf, datetime, hashlib, html, json, math, os, random, re, subprocess, sys, threading, time, urllib.parse
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FLAGS = {a for a in sys.argv[1:] if a.startswith('--')}
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
CACHE = ARGS[0] if ARGS else '/tmp/india3d-wxbox'
os.makedirs(CACHE, exist_ok=True)
API = 'https://en.wikipedia.org/w/api.php'
WDQS = 'https://query.wikidata.org/sparql'
UA = 'india-3d-travel-map/1.0 (open-data build script)'
MAX_KM, MAX_DZ, HILL = 25, 300, 1000

# ---- the mapping: place id -> (article, 'own' or 'near', station) ----------------------------------------------
#   article  English Wikipedia article whose climate table stands for the place
#   'own'    the sight is in that town, or the place is that town, hill station or island capital
#   'near'   a different town close by: must be within 25 km and within 300 m of the place's height
#   station  regular expression on the box title, needed only where the article shows several stations. The station
#            nearest the place is chosen; the comment says why.
ARTICLE = {
    # Uttar Pradesh
    'taj':         ('Agra', 'own', ''),
    'agrafort':    ('Agra', 'own', ''),
    'varanasi':    ('Varanasi', 'own', r'^Varanasi \('),     # the city observatory, not the airport 22 km out
    'kashi':       ('Varanasi', 'own', r'^Varanasi \('),
    'ayodhya':     ('Faizabad', 'near', ''),                 # twin town 5 km away; Ayodhya's own box is not a measured table
    'sarnath':     ('Varanasi', 'near', r'^Varanasi \('),
    # Delhi: "Climate of Delhi" has four IMD stations. Measured to the coordinates of the Wikipedia articles on the sites,
    # Safdarjung Airport is the nearest to five of the places (4 to 8 km); the Red Fort stands in Old Delhi, 4 km from
    # the North Ridge and 9 km from Safdarjung. (The boxes themselves give no station coordinates.)
    'redfort':     ('Delhi', 'own', r'North Ridge'),
    'qutub':       ('Delhi', 'own', r'Safdarjung'),
    'humayun':     ('Delhi', 'own', r'Safdarjung'),
    'indiagate':   ('Delhi', 'own', r'Safdarjung'),
    'lotus':       ('Delhi', 'own', r'Safdarjung'),
    'akshardham':  ('Delhi', 'own', r'Safdarjung'),
    # Punjab, Rajasthan
    'amritsar':    ('Amritsar', 'own', ''),
    'amber':       ('Jaipur', 'near', ''),
    'hawamahal':   ('Jaipur', 'own', ''),
    'udaipur':     ('Udaipur', 'own', ''),
    'mehrangarh':  ('Jodhpur', 'own', ''),
    'jaisalmer':   ('Jaisalmer', 'own', ''),
    'chittor':     ('Chittorgarh', 'own', ''),
    'ranthambore': ('Sawai Madhopur', 'near', ''),
    'pushkar':     ('Ajmer', 'near', ''),
    'mountabu':    ('Mount Abu', 'own', ''),                 # the article is now titled "Abu Raj"
    # Himalaya
    'srinagar':    ('Srinagar', 'own', ''),
    'gulmarg':     ('Gulmarg', 'own', ''),
    'shimla':      ('Shimla', 'own', ''),                    # highs and lows were lowered by about 2 C in an edit of 25 January 2026 ("according to data from IMD"); kept, not checked against IMD
    'nainital':    ('Nainital', 'own', ''),
    'mussoorie':   ('Mussoorie', 'own', ''),
    # East and north-east
    'bodhgaya':    ('Gaya, India', 'near', ''),
    'darjeeling':  ('Darjeeling', 'own', ''),
    'victoria':    ('Kolkata', 'own', r'Alipore'),           # Alipore observatory is 2 km away, Dum Dum airport 16 km
    'howrah':      ('Kolkata', 'own', r'Alipore'),           # the bridge joins Howrah and Kolkata; Alipore is 7 km away (Howrah's own box is 1981-2010)
    'puri':        ('Puri (city)', 'own', ''),
    'kamakhya':    ('Guwahati', 'own', ''),
    'majuli':      ('Jorhat', 'near', ''),                   # 23 km to the town across the Brahmaputra; the box gives no station position
    'nohkalikai':  ('Cherrapunji', 'own', ''),               # the falls are on the Cherrapunji plateau, 4 km from the town and 130 m below the station
    'gangtok':     ('Gangtok', 'own', ''),
    'kohima':      ('Kohima', 'own', ''),                    # the place is Kisama, Kohima's festival ground: 7 km from the town and about 200 m higher
    'unakoti':     ('Kailashahar', 'near', ''),
    # Central
    'khajuraho':   ('Khajuraho', 'own', ''),
    'sanchi':      ('Vidisha', 'near', ''),                  # 10 km; Raisen (18 km) has temperatures only
    'gwalior':     ('Gwalior', 'own', ''),
    'orchha':      ('Jhansi', 'near', ''),
    'ujjain':      ('Ujjain', 'own', ''),
    # West
    'gateway':     ('Mumbai', 'own', r'Colaba'),             # Colaba observatory is 3 km away, Santacruz airport 19 km
    'elephanta':   ('Mumbai', 'near', r'Colaba'),            # island in Mumbai harbour: Colaba, on the harbour mouth, is 14 km away, the airport 15 km
    'ellora':      ('Aurangabad', 'near', ''),               # the town is 22 km away; its station is the airport on the far side, 30 km
    'mahabaleshwar': ('Mahabaleshwar', 'own', ''),
    'somnath':     ('Veraval', 'near', ''),
    'dwarka':      ('Dwarka', 'own', ''),
    'oldgoa':      ('Panaji', 'near', ''),
    'diu':         ('Diu, India', 'own', ''),
    # South
    'mysore':      ('Mysore', 'own', ''),
    'golgumbaz':   ('Bijapur', 'own', ''),
    'coorg':       ('Madikeri', 'own', ''),
    'charminar':   ('Hyderabad', 'own', ''),
    'golconda':    ('Hyderabad', 'own', ''),
    'tirupati':    ('Tirumala', 'own', ''),                  # the hill town itself, not Tirupati city 700 m below
    'meenakshi':   ('Madurai', 'own', r'^Madurai \('),       # the city observatory, not the airport 10 km south
    'thanjavur':   ('Thanjavur', 'own', ''),
    'rameswaram':  ('Pamban', 'near', ''),                   # same island, 12 km west
    'kanyakumari': ('Kanyakumari', 'own', ''),
    'ooty':        ('Ooty', 'own', ''),
    'kodaikanal':  ('Kodaikanal', 'own', ''),
    'pondicherry': ('Pondicherry', 'own', ''),
    'alleppey':    ('Alappuzha', 'own', ''),
    'fortkochi':   ('Kochi', 'own', r'Naval Base'),          # Willingdon Island, 4 km; the 1991-2020 box is the airport 26 km inland
    # North, islands
    'sukhna':      ('Chandigarh', 'own', ''),
    'cellular':    ('Port Blair', 'own', ''),
    'lakshadweep': ('Agatti Island', 'near', ''),            # the next island, with the airport and the IMD station
}
# Places left out, with the reason. "nearest" names what the --search step found within 30 km.
SKIP = {
    'patnitop':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'pahalgam':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'sonamarg':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'nubra':        'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'dalhousie':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'kasol':        'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'auli':         'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'gangotri':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'yamunotri':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'mathura':      'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'lucknow':      'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'ranakpur':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'khatushyam':   'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'pallu':        'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'karnimata':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'salasar':      'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'mehandipur':   'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'gogamedi':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'ramdevra':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'tanot':        'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'jeenmata':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'osian':        'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'kailadevi':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'nathdwara':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'sanwaliya':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'ajmer':        'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'ambaji':       'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'pavagadh':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'jwalaji':      'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'chintpurni':   'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'nainadevi':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'vindhyachal':  'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'maihar':       'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'tuljapur':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'kolhapur':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'dakshineswar': 'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'saputara':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'lonavala':     'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'trimbakeshwar':'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'omkareshwar':  'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'pachmarhi':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'deoghar':      'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'pelling':      'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'dawki':        'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'ziro':         'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'srisailam':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'chikmagalur':  'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'murudeshwar':  'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'padmanabhaswamy':'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'srirangam':    'added in December 2026: its weather table has not been looked up yet, so the modelled estimate is shown',
    'fatehpur':      "Bharatpur (23 km, IMD): its monthly highs and lows average 0.8 and 0.7 C above the table's own yearly means, so one or the other is wrong; Agra is 36 km away",
    'samdunes':      'no weather box within 30 km (Jaisalmer is 40 km away)',
    'kumbhalgarh':   'no weather box within 30 km',
    'vaishno':       'nearest is Katra (5 km, IMD) but it lies 900 m lower',
    'pangong':       'only Pangong Tso, a Climate-Data.org model table',
    'leh':           "Leh's box was rebuilt in March 2026 from two periods: highs and lows 2 to 5 C above the 1951-80 IMD rows it showed before (the article Tibet still shows those), "
                     'rain of 1951-80, and a yearly total that contradicts the months',
    'hemis':         'nearest is Leh, 29 km away and a different site',
    'dharamshala':   'the place is McLeod Ganj (2082 m in its own article), which has no table; the Dharamshala table (IMD) is for the town below (1457 m) and runs 4 C warmer than the estimate',
    'manali':        'Solang Valley box has no citation (SASE, record of 2018-19); Manali (9 km, IMD) lies 390 m lower',
    'spiti':         'only Hikkim (10 km), a table with no source',
    'rishikesh':     'Rishikesh box is from Weather2Travel, Haridwar from Sunmap; Dehradun and Roorkee are beyond 25 km',
    'haridwar':      'Haridwar box is from Sunmap; Roorkee (IMD) is 29 km away',
    'kedarnath':     'Kedarnath box is a Climate-Data.org model table',
    'badrinath':     'Badrinath box is a Climate-Data.org model table',
    'corbett':       'no weather box within 30 km',
    'valleyflowers': 'nearest is Badrinath (11 km), a Climate-Data.org model table',
    'nalanda':       'no table for a town within 25 km (Kutri shows the Patna Airport table)',
    'sundarbans':    'no weather box within 30 km',
    'konark':        'nearest is Puri, 29 km away',
    'chilika':       'only Khallikot (19 km) and Rambha (23 km), tables credited to "MSM Weather"',
    'kaziranga':     'no weather box within 30 km',
    'rootbridge':    'nearest is Cherrapunji (6 km), 1000 m higher',
    'tawang':        'Tawang box is a Climate-Data.org model table',
    'loktak':        'no weather box within 30 km',
    'reiek':         'nearest is Aizawl (12 km, IMD): a different town, and the place is above 1000 m',
    'kanha':         'nearest is Malaj Khand (Malanjkhand, IMD), 30 km away',
    'bandhavgarh':   'nearest is Umaria (IMD), 27 km away',
    'bhimbetka':     'nearest is Hoshangabad (24 km, IMD), 304 m lower in the Narmada valley',
    'chitrakote':    'Jagdalpur (IMD): the article puts it 23 km away, Wikidata 38 km, so the 25 km test fails',
    'betla':         'nearest is Ranchi (IMD), 28 km away',
    'ajanta':        'no weather box within 30 km',
    'shirdi':        'no weather box within 30 km',
    'statueunity':   'no weather box within 30 km',
    'rann':          'no weather box within 30 km',
    'gir':           'no weather box within 30 km',
    'ranikivav':     'no weather box within 30 km',
    'goabeach':      'nearest are Karwar (IMD, 26 km) and Curchorem (29 km, no source)',
    'dudhsagar':     'only Curchorem (23 km), a table with no source',
    'hampi':         'Hampi box is a Climate-Data.org model table',
    'badami':        'nearest is Bagalkote (IMD), 29 km away',
    'jog':           'only Nilkund (28 km), rainfall only',
    'gokarna':       'Gokarna box is a Climate-Data.org model table; Honnavar (IMD) is 30 km away',
    'araku':         'no weather box within 30 km',
    'lepakshi':      'no weather box within 30 km',
    'mahabalipuram': 'Mamallapuram box is a Climate-Data.org model table',
    'munnar':        'Munnar box is a Climate-Data.org model table',
    'varkala':       'Varkala box is a Climate-Data.org model table; Kollam (20 km) is from Weather2Travel',
    'periyar':       'only Gavi (16 km), a Climate-Data.org model table',
    'wayanad':       'only Sultan Bathery (5 km) and other towns with Climate-Data.org model tables; the place is above 1000 m',
    'sabarimala':    'only Gavi (9 km) and villages with Climate-Data.org model tables',
    'kurukshetra':   'no weather box within 30 km',
    'radhanagar':    'no weather box within 30 km (Port Blair is 40 km away)',
}
ALIAS = {'Abu Raj': 'Mount Abu'}   # article title -> town name used in its box title
# Height in metres for a town whose article and Wikidata entry give none (needed for the 300 m test of a 'near' match).
ELEV = {'Pamban': 10}              # port on the shore of Pamban Island; the Rameswaram article gives 10 m for the island's main town
MEASURED = re.compile(r'india(n)? meteorological department|\bIMD\b|\bNOAA\b|national oceanic and atmospheric|world meteorological org|\bWMO\b'
                      r'|hong kong observatory|\bHKO\b|deutscher wetterdienst|japan meteorological agency', re.I)
MODEL = re.compile(r'climate[- ]?data|weatherbase|weather2travel|weather ?atlas|world weather online|wunderground|weatherandclimate|meteoblue|msn|sunmap|weather ?spark', re.I)
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
TODAY = datetime.datetime.now(datetime.timezone.utc).date()


# ---- network: cached, polite ------------------------------------------------------------------------------------
_gate = threading.Semaphore(2)
_http = requests.Session(); _http.headers['User-Agent'] = UA
NET = {'ok': 0, 'retry': 0}


def get_json(url, params, tag, headers=None):
    """GET with a file cache, at most two requests at once, and patient back-off on 429, 5xx, maxlag and timeouts."""
    f = '%s/%s-%s.json' % (CACHE, tag, hashlib.sha1(json.dumps(sorted(params.items())).encode()).hexdigest()[:16])
    if os.path.exists(f):
        return json.load(open(f, encoding='utf-8'))
    wait = 2.0
    for _ in range(60):
        with _gate:
            try:
                r = _http.get(url, params=params, headers=headers, timeout=90); code = r.status_code
            except requests.RequestException:
                r, code = None, 599
        if code == 200:
            try: j = r.json()
            except ValueError: j = None
            if j is not None and 'error' not in j:
                tmp = '%s.%d.tmp' % (f, threading.get_ident())
                json.dump(j, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False); os.replace(tmp, f)
                NET['ok'] += 1
                return j
            if j is not None and j['error'].get('code') not in ('maxlag', 'ratelimited', 'readonly'):
                raise RuntimeError('API error %s' % json.dumps(j['error'])[:300])
        elif code not in (429, 500, 502, 503, 504, 599):
            raise RuntimeError('HTTP %s from %s (%s)' % (code, url, str(params)[:200]))
        try: ra = float(r.headers.get('Retry-After', 0)) if r is not None else 0.0
        except ValueError: ra = 0.0
        NET['retry'] += 1
        time.sleep(max(ra, wait) + random.random()); wait = min(wait * 1.5, 30)
    raise RuntimeError('no answer after many tries: %s %s' % (url, str(params)[:200]))


def api(params, tag):
    return get_json(API, dict(params, format='json', formatversion='2', maxlag='5'), tag)


def fetch_pages(titles, tag):
    """Current wikitext and coordinates: {title as asked: {'title', 'text', 'lat', 'lon', 'ts'} or {'missing': True}}."""
    titles = sorted(set(titles)); out = {}

    def one(batch):
        norm, redir, pages, cont = {}, {}, {}, {}
        while True:
            j = api(dict({'action': 'query', 'prop': 'revisions|coordinates', 'rvprop': 'content|ids|timestamp', 'rvslots': 'main',
                          'redirects': '1', 'colimit': 'max', 'titles': '|'.join(batch)}, **cont), tag)
            q = j.get('query', {})
            norm.update((n['from'], n['to']) for n in q.get('normalized', []))
            redir.update((n['from'], n['to']) for n in q.get('redirects', []))
            for pg in q.get('pages', []):
                d = pages.setdefault(pg['title'], {'title': pg['title']})
                if pg.get('missing'): d['missing'] = True
                if pg.get('coordinates'): d['lat'], d['lon'] = pg['coordinates'][0]['lat'], pg['coordinates'][0]['lon']
                if pg.get('revisions'):
                    rv = pg['revisions'][0]; d['text'] = rv['slots']['main'].get('content', ''); d['ts'] = rv.get('timestamp'); d['revid'] = rv.get('revid')
            if 'continue' not in j: break
            cont = j['continue']
        res = {}
        for t in batch:
            t2 = norm.get(t, t); t2 = redir.get(t2, t2); res[t] = pages.get(t2, {'title': t2, 'missing': True})
        return res
    with cf.ThreadPoolExecutor(2) as ex:
        for res in ex.map(one, [titles[i:i + 10] for i in range(0, len(titles), 10)]): out.update(res)
    return out


def old_text(title, day):
    """Wikitext of a page as it stood at the end of the given day (None if it did not exist)."""
    j = api({'action': 'query', 'prop': 'revisions', 'rvprop': 'content|timestamp', 'rvslots': 'main', 'rvlimit': '1',
             'rvstart': day.isoformat() + 'T23:59:59Z', 'rvdir': 'older', 'titles': title}, 'old')
    pg = (j.get('query', {}).get('pages') or [{}])[0]
    return pg['revisions'][0]['slots']['main'].get('content', '') if pg.get('revisions') else None


def wikidata(titles):
    """{article title: {'coord': [(lat, lon)], 'elev': [m]}} from Wikidata, one query."""
    vals = ' '.join('"%s"@en' % t.replace('\\', '\\\\').replace('"', '\\"') for t in sorted(set(titles)))
    q = ('SELECT ?t ?coord ?elev WHERE { VALUES ?t { %s } ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t . '
         'OPTIONAL { ?item wdt:P625 ?coord } OPTIONAL { ?item wdt:P2044 ?elev } }' % vals)
    out = {}
    for b in get_json(WDQS, {'query': q, 'format': 'json'}, 'wd', {'Accept': 'application/sparql-results+json'})['results']['bindings']:
        d = out.setdefault(b['t']['value'], {'coord': [], 'elev': []})
        m = re.match(r'Point\(([-\d.]+) ([-\d.]+)\)', b.get('coord', {}).get('value', ''))
        if m and (float(m.group(2)), float(m.group(1))) not in d['coord']: d['coord'].append((float(m.group(2)), float(m.group(1))))
        if 'elev' in b and float(b['elev']['value']) not in d['elev']: d['elev'].append(float(b['elev']['value']))
    return out


def search_near(lat, lon):
    """Articles within 30 km that use a weather box: [(km, title)], nearest first."""
    j = api({'action': 'query', 'generator': 'search', 'gsrnamespace': '0', 'gsrlimit': '50', 'prop': 'coordinates', 'colimit': 'max',
             'gsrsearch': 'hastemplate:"Weather box" nearcoord:30km,%s,%s' % (lat, lon)}, 'near')
    return sorted((km(lat, lon, c[0]['lat'], c[0]['lon']), pg['title']) for pg in j.get('query', {}).get('pages', []) for c in [pg.get('coordinates')] if c)


def km(a, b, c, d):
    p = math.pi / 180; h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


# ---- wikitext ------------------------------------------------------------------------------------------------------
OPAQUE = re.compile(r'<(nowiki|pre|math|source|syntaxhighlight|ref)\b[^>]*?(/?)>', re.I)


def clean(text):
    """Drop comments and literal blocks, which the wiki does not expand either."""
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    return re.sub(r'<(nowiki|pre|syntaxhighlight|source)\b[^>]*>.*?</\1\s*>', '', text, flags=re.S | re.I)


def as_transcluded(text):
    """A template page as it arrives in an article: onlyinclude/noinclude applied, {{{parameter|default}}} resolved to the default."""
    text = clean(text)
    only = re.findall(r'<onlyinclude>(.*?)</onlyinclude>', text, flags=re.S | re.I)
    if only: text = ''.join(only)
    text = re.sub(r'<noinclude>.*?(</noinclude\s*>|$)', '', text, flags=re.S | re.I)
    text = re.sub(r'</?includeonly>', '', text, flags=re.I)
    arg = re.compile(r'\{\{\{([^{}|]*)(?:\|([^{}]*))?\}\}\}')
    for _ in range(20):
        text, n = arg.subn(lambda m: m.group(2) or '', text)
        if not n: break
    return text


def scan(text, i):
    """text[i:i+2] is '{{'. Returns (index after the matching '}}', pieces between top-level pipes as (start, end, index of first '=' or -1)).
    Nested templates, [[links]], comments and <ref>, <nowiki> ... blocks do not split a piece."""
    n = len(text); depth = 1; link = 0; j = i + 2; parts = []; start = j; eq = -1
    while j < n:
        c = text[j]
        if c == '<':
            if text.startswith('<!--', j):
                k = text.find('-->', j + 4); j = n if k < 0 else k + 3; continue
            m = OPAQUE.match(text, j)
            if m:
                if m.group(2) == '/': j = m.end(); continue
                close = re.compile(r'</%s\s*>' % m.group(1), re.I).search(text, m.end())
                j = n if not close else close.end(); continue
        elif c == '{' and text.startswith('{{', j):
            depth += 1; j += 2; continue
        elif c == '}' and text.startswith('}}', j):
            depth -= 1
            if depth == 0:
                parts.append((start, j, eq)); return j + 2, parts
            j += 2; continue
        elif c == '[' and text.startswith('[[', j):
            link += 1; j += 2; continue
        elif c == ']' and text.startswith(']]', j):
            link = max(0, link - 1); j += 2; continue
        elif depth == 1 and link == 0:
            if c == '|':
                parts.append((start, j, eq)); start = j + 1; eq = -1
            elif c == '=' and eq < 0:
                eq = j
        j += 1
    return None, parts


def templates(text):
    """Every template call in the text, nested ones included: [(name, start, end, {parameter: raw value})]."""
    out = []; i = 0
    while True:
        i = text.find('{{', i)
        if i < 0: return out
        end, parts = scan(text, i)
        if end is not None:
            name = re.sub(r'\s+', ' ', text[parts[0][0]:parts[0][1]].replace('_', ' ')).strip()
            name = re.sub(r'^(template|tl)\s*:\s*', '', name, flags=re.I)
            params = {}; pos = 0
            for a, b, eq in parts[1:]:
                if eq >= 0: params[text[a:eq].strip()] = text[eq + 1:b].strip()
                else: pos += 1; params[str(pos)] = text[a:b].strip()
            out.append((name[:1].upper() + name[1:], i, end, params))
        i += 2


def plain(s):
    """Wikitext fragment -> plain text (references, templates, markup and links removed)."""
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    s = re.sub(r'<ref\b[^>]*?/>', ' ', s, flags=re.I)
    s = re.sub(r'<ref\b[^>]*>.*?</ref\s*>', ' ', s, flags=re.S | re.I)
    s = re.sub(r'\{\{\s*convert\s*\|\s*([-\d.,]+)\s*\|\s*([^|}]+)[^{}]*\}\}', r'\1 \2', s, flags=re.I)
    s = re.sub(r'\{\{\s*(nbsp|spaces?)\s*\}\}', ' ', s, flags=re.I)
    s = re.sub(r'\{\{\s*(ndash|snd|spaced ndash|en dash)\s*\}\}', '–', s, flags=re.I)
    for _ in range(8):
        s2 = re.sub(r'\{\{[^{}]*\}\}', '', s)
        if s2 == s: break
        s = s2
    s = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'\[(?:https?:)?//\S+\s+([^\]]*)\]', r'\1', s)
    s = re.sub(r'\[(?:https?:)?//\S+\]', '', s)
    s = re.sub(r'<br\s*/?>', ' ', s, flags=re.I)
    s = re.sub(r'<[^>]+>', '', s).replace("'''", '').replace("''", '')
    s = re.sub(r'\s+', ' ', html.unescape(s).replace('\u00a0', ' '))
    s = re.sub(r'\(\s*[,;]\s*', '(', s); s = re.sub(r'\s+([,;)])', r'\1', s); s = re.sub(r'\(\s*\)', '', s)
    return re.sub(r'\s+', ' ', s).strip(' ,;')


NUMBER = re.compile(r'^[+-]?(\d+(\.\d*)?|\.\d+)$')


def num(v):
    """A table cell -> float; None when empty or not a plain number. Unicode minus signs and thousands commas are accepted."""
    if v is None: return None
    s = plain(v)
    for dash in '\u2212\u2013\u2012\u2010\u2011': s = s.replace(dash, '-')
    s = s.replace(',', '').replace(' ', '')
    return float(s) if NUMBER.match(s) else None


def is_weather_box(name):
    return re.sub(r'\s+', '', name).lower() in ('weatherbox', 'infoboxweather')


def anchor_at(text, pos):
    """Link anchor of the section a position is in ('' at the top of the page)."""
    last = ''
    for m in re.finditer(r'^(={2,6})[ \t]*(.*?)[ \t]*\1[ \t]*$', text, flags=re.M):
        if m.start() > pos: break
        last = m.group(2)
    return urllib.parse.quote(plain(last).replace(' ', '_'), safe="_-.,:;!()'/")


def wiki_url(title, anchor=''):
    return 'https://en.wikipedia.org/wiki/' + urllib.parse.quote(title.replace(' ', '_'), safe="_-.,:;!()'/") + ('#' + anchor if anchor else '')


def complete(params, key, scale=None):
    r = [num(params.get('%s %s' % (m, key))) for m in MON]
    if any(v is None for v in r): return None
    return [round(scale(v), 1) for v in r] if scale else r


F2C = lambda v: (v - 32) * 5 / 9
INCH = lambda v: v * 25.4
# output row -> (how the table's yearly figure is formed, parameters to read in order of preference with their conversion)
ROWS = (('hi', 'mean', (('high C', None), ('high F', F2C))),
        ('lo', 'mean', (('low C', None), ('low F', F2C))),
        ('rain', 'sum', (('rain mm', None), ('precipitation mm', None), ('rain inch', INCH), ('precipitation inch', INCH))),
        ('days', 'sum', (('rain days', None), ('precipitation days', None))),
        ('hum', 'mean', (('humidity', None),)),
        ('sun', 'sum', (('sun', None),)))
# How far the twelve months may be from the table's own yearly figure before the table contradicts itself.
YEAR_TOL = {'hi': lambda y: .5, 'lo': lambda y: .5, 'hum': lambda y: 2.5, 'rain': lambda y: max(3, .02 * abs(y)),
            'days': lambda y: max(1, .03 * abs(y)), 'sun': lambda y: max(5, .02 * abs(y))}
LENGTH = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]


def source_parts(raw):
    """A source line as plain-text parts: references and line breaks separate one named source from the next."""
    s = re.sub(r'<!--.*?-->', '', raw, flags=re.S)
    s = re.sub(r'<ref\b[^>]*?/>|<ref\b[^>]*>.*?</ref\s*>|<br\s*/?>', '\x00', s, flags=re.S | re.I)
    parts = []
    for p in map(plain, s.split('\x00')):
        while parts and p.startswith(')'): parts[-1] += ')'; p = p[1:].lstrip(' ,;')    # a reference placed inside brackets
        if not p: continue
        if parts and (p[0] in '([' or parts[-1].count('(') > parts[-1].count(')')): parts[-1] += ' ' + p    # "(sun 1971-2000)" after a reference belongs to the name before it
        else: parts.append(p)
    return parts


def fit(parts, n=80):
    """The parts joined with '; ', cut to n characters at a part boundary (or inside the first part) with an ellipsis."""
    full = '; '.join(parts)
    if len(full) <= n: return full
    s = ''
    for p in parts:
        t = (s + '; ' if s else '') + p
        if len(t) > n - 2: break
        s = t
    return s + ' …' if s else parts[0][:n - 1].rsplit(' ', 1)[0].rstrip(' ,;(') + '…'


def read_box(params):
    """Weather box parameters -> the wanted rows and labels."""
    b = {'off': {}, 'key': {}}
    for k, kind, keys in ROWS:
        b[k] = None
        for key, scale in keys:
            r = complete(params, key, scale)
            if not r: continue
            b[k] = r; b['key'][k] = key
            y = num(params.get('year ' + key))
            if y is not None:       # the table's own yearly mean or total: the months must agree with it
                y = scale(y) if scale else y
                d = min([sum(r) - y] if kind == 'sum' else [sum(r) / 12 - y, sum(v * n for v, n in zip(r, LENGTH)) / 365.25 - y], key=abs)
                if abs(d) > YEAR_TOL[k](y): b['off'][k] = (d, y)
            break
    b['loc'] = plain(params.get('location', ''))
    b['title'] = re.sub(r'(?<=\))\.\s+[A-Z].*$', '', b['loc'])    # one editor added a sentence after the title: not part of it
    title_part = re.sub(r'(extremes?|records?|record temperatures?)[^()\d]{0,30}\(?\s*\d{4}\s*[–—-]\s*(\d{4}|present)', '', b['loc'], flags=re.I)
    m = re.search(r'(\d{4})\s*[–—-]\s*(\d{4})', title_part)
    b['period'] = '%s–%s' % m.groups() if m else ''
    raw = params.get('source 1', '').strip() or params.get('source', '').strip()
    parts = source_parts(raw)
    if not parts:                   # nothing but a citation: name its publisher
        cited = plain(' '.join(m.group(2) for m in re.finditer(r'\|\s*(publisher|website|work|agency)\s*=\s*([^|}]*)', raw)))
        parts = [cited] if cited else []
    b['src'] = '; '.join(parts); b['src80'] = fit(parts) if parts else ''
    b['measured'] = bool(parts) and bool(MEASURED.search(parts[0])) and not MODEL.search(parts[0])
    b['hum_at'] = plain(params.get('time day', ''))
    allsrc = ' '.join(v for k, v in sorted(params.items()) if k.startswith('source'))
    b['other'] = '; '.join('; '.join(source_parts(params[k])) for k in sorted(params) if re.match(r'source [2-9]$', k) and params[k].strip())
    # Sunshine: when the sources also name a site that is not a weather service, the row is kept only if a source line
    # says outright that the sunshine comes from a weather service, as in "India Meteorological Department (sun 1971-2000)".
    said = b['src'] + '; ' + b['other']
    b['sun_ok'] = not MODEL.search(said) or any(MEASURED.search(said[max(0, m.start() - 60):m.start()]) and not MODEL.search(said[max(0, m.start() - 25):m.start()])
                                                for m in re.finditer(r'\(\s*sun\b', said, re.I))
    m = re.search(r'Latitude:\s*([\d.]+)\s*°\s*([NS])\s*Longitude:\s*([\d.]+)\s*°\s*([EW])\s*Height:\s*(\d+)\s*\(m\)', allsrc)
    b['station'] = (float(m.group(1)) * (1 if m.group(2) == 'N' else -1), float(m.group(3)) * (1 if m.group(4) == 'E' else -1), int(m.group(5))) if m else None
    return b


def boxes_in(text):
    """(weather boxes [(box, position)], names of other weather/climate templates, 'Climate of ...' pages linked as main article)."""
    boxes, wrap, clim = [], [], []
    for name, a, b, params in templates(text):
        if is_weather_box(name): boxes.append((read_box(params), a))
        elif re.search(r'weather|climate', name, re.I) and not re.match(r'#|DEFAULTSORT|Climate chart|Climate of India|Weather box/|Koppen|Trewartha|Cite|Citation', name, re.I) and ':' not in name:
            wrap.append((name, a))
        elif re.match(r'(Main|Main article|See also|Further|Further information|Details|Excerpt)$', name, re.I):
            clim += [(v.lstrip(': ').split('#')[0].strip(), a) for k, v in params.items() if k.isdigit() and re.match(r'[: ]*Climate of ', v, re.I)]
    return boxes, wrap, clim


def town_name(title):
    return ALIAS.get(title) or re.sub(r'\s*\(.*?\)$', '', title).split(',')[0].strip()


def is_town_climate(link, title):
    """True for 'Climate of <this town>': a climate article about a state or the country shows tables for other towns."""
    return link.lower() in ('climate of ' + town_name(title).lower(), 'climate of ' + re.sub(r'\s*\(.*?\)$', '', title).split(',')[0].strip().lower())


def infobox_height(text):
    """Height in metres from the article's infobox: (low, high) so that a range such as 50-680 stays a range, or None."""
    for name, a, b, params in templates(text):
        if name.lower().startswith('infobox'):
            for key, k in (('elevation_m', 1), ('elevation_ft', .3048)):
                v = re.sub(r'<ref.*', '', params.get(key, ''), flags=re.S).replace(',', '')
                nums = [float(x) * k for x in re.findall(r'\d+(?:\.\d+)?', v)]
                if nums: return min(nums[:2]), max(nums[:2])
    return None


def candidates(title, arts, tpl, clim):
    """All weather boxes shown for one article: its own, those of its climate templates, those of 'Climate of <town>'."""
    pg = arts[title]; out = []
    if pg.get('missing') or 'text' not in pg: return out

    def add(page_title, text, via=None):
        boxes, wrap, links = boxes_in(text)
        for b, pos in boxes:
            out.append(dict(b, host=page_title, anchor=anchor_at(text, pos), holder=page_title))
        for w, pos in wrap:
            t = tpl.get('Template:' + w)
            if t and not t.get('missing') and 'text' in t:
                for b, _ in boxes_in(as_transcluded(t['text']))[0]:
                    out.append(dict(b, host=page_title, anchor=anchor_at(text, pos), holder=t['title']))
        return links
    text = clean(pg['text'])
    for c, _ in add(pg['title'], text):
        cp = clim.get(c) if is_town_climate(c, pg['title']) else None
        if cp and not cp.get('missing') and 'text' in cp: add(cp['title'], clean(cp['text']))
    seen = {}; uniq = []
    for b in out:   # the same table shown twice (article and climate article) counts once; the article's own copy is kept
        k = json.dumps([b['loc'], b['hi'], b['lo'], b['rain']])
        if k not in seen: seen[k] = 1; uniq.append(b)
    return uniq


def choose(boxes, town, station):
    """Pick the table for a place: (box, None) or (None, reason)."""
    full = [b for b in boxes if b['hi'] and b['lo']]
    if not full: return None, 'no weather box with complete highs and lows'
    named = [b for b in full if town.lower() in b['loc'].lower()]
    if not named: return None, 'no box title names %s (titles: %s)' % (town, '; '.join(b['loc'] for b in full))
    pick = [b for b in named if re.search(station, b['loc'])] if station else named
    if not pick: return None, 'no box title matches /%s/ (titles: %s)' % (station, '; '.join(b['loc'] for b in named))
    good = [b for b in pick if b['measured']]
    if not good: return None, 'source is not a weather service (%s)' % '; '.join(sorted({b['src'] or 'none given' for b in pick}))
    if len(good) > 1:
        end = lambda b: int(b['period'][-4:]) if b['period'] else 0
        top = [b for b in good if end(b) == max(map(end, good))]
        if len(top) > 1: return None, 'several tables fit and the mapping does not say which (%s)' % '; '.join(b['loc'] for b in top)
        good = top
    b = good[0]
    if not (3 <= b['hi'][6] - b['lo'][6] <= 20) or sum(b['hi']) / 12 >= 40 or any(l > h for h, l in zip(b['hi'], b['lo'])):
        return None, 'values look like extremes or are inconsistent (%s)' % b['loc']
    off = ['%s by %+.1f C (months average %.1f, table says %.1f)' % ({'hi': 'highs', 'lo': 'lows'}[k], b['off'][k][0], b['off'][k][0] + b['off'][k][1], b['off'][k][1]) for k in ('hi', 'lo') if k in b['off']]
    if off: return None, "the months contradict the table's own yearly mean: %s (%s)" % ('; '.join(off), b['loc'])
    return b, None


def js(v):
    if isinstance(v, str): return "'" + v.replace('\\', '\\\\').replace("'", "\\'") + "'"
    return json.dumps(v, separators=(', ', ':')) if v is not None else 'null'


def main():
    node = lambda code: json.loads(subprocess.check_output(['node', '-e', code], cwd=ROOT))
    places = node("import('./js/places.js').then(m=>console.log(JSON.stringify(m.PLACES.map(p=>[p.id,p.n,p.lat,p.lon]))))")
    est = node("import('./js/climate.js').then(m=>console.log(JSON.stringify(m.CLIMATE)))")
    ids = [p[0] for p in places]
    bad = [i for i in ids if (i in ARTICLE) == (i in SKIP)] + [i for i in list(ARTICLE) + list(SKIP) if i not in ids]
    if bad: sys.exit('every place must be in exactly one of ARTICLE and SKIP, and nothing else may be: %s' % bad)

    arts = fetch_pages({a for a, _, _ in ARTICLE.values()}, 'page')
    found = {t: boxes_in(clean(pg['text'])) for t, pg in arts.items() if 'text' in pg}
    clim = fetch_pages({c for t, (_, _, links) in found.items() for c, _ in links if is_town_climate(c, arts[t]['title'])}, 'clim')
    cfound = {t: boxes_in(clean(pg['text'])) for t, pg in clim.items() if 'text' in pg}
    tpl = fetch_pages({'Template:' + w for f in list(found.values()) + list(cfound.values()) for w, _ in f[1]}, 'tpl')
    wd = wikidata({pg['title'] for pg in arts.values() if not pg.get('missing')})
    cand = {t: candidates(t, arts, tpl, clim) for t in arts}

    out, why, notes = {}, dict(SKIP), []
    for pid, name, lat, lon in places:
        if pid not in ARTICLE: continue
        title, how, station = ARTICLE[pid]; pg = arts[title]; alt = est[pid]['alt']
        if pg.get('missing') or 'lat' not in pg: why[pid] = 'article %s is missing or has no coordinates' % title; continue
        d = km(lat, lon, pg['lat'], pg['lon']); w = wd.get(pg['title'], {})
        dmax = max([d] + [km(lat, lon, a, b) for a, b in w.get('coord', []) if km(pg['lat'], pg['lon'], a, b) > 5])
        b, reason = choose(cand[title], town_name(pg['title']), station)
        if not b: why[pid] = '%s: %s' % (pg['title'], reason); continue
        h = infobox_height(clean(pg['text'])) or ((ELEV[pg['title']],) * 2 if pg['title'] in ELEV else None) or ((min(w['elev']), max(w['elev'])) if w.get('elev') else None)
        dz = None if h is None else max(h[0] - alt, alt - h[1], 0)
        if dmax > MAX_KM: why[pid] = '%s is %.0f km away%s' % (pg['title'], dmax, '' if dmax == d else ' by Wikidata (%.0f km by the article)' % d); continue
        if dz is None: why[pid] = 'no height known for %s' % pg['title']; continue
        if dz > MAX_DZ: why[pid] = '%s (%s m) is %.0f m off the place (%d m)' % (pg['title'], '%.0f' % h[0] if h[0] == h[1] else '%.0f-%.0f' % h, dz, alt); continue
        if how != 'own' and alt >= HILL: why[pid] = 'place is at %d m and %s is a different town' % (alt, pg['title']); continue
        out[pid] = {'at': pg['title'], 'url': wiki_url(b['host'], b['anchor']), 'km': int(round(d)), 'box': 'Climate data for ' + b['title'], 'period': b['period'], 'src': b['src80'],
                    'hi': b['hi'], 'lo': b['lo'], 'rain': b['rain'], 'days': b['days'], 'hum': b['hum'], 'sun': b['sun'],
                    '_': dict(b, how=how, alt=alt, h=h, dz=dz, dmax=dmax, name=name, lat=lat, lon=lon)}
        for k in ('rain', 'days', 'hum', 'sun'):        # an extra row that contradicts the table's own yearly figure is left out
            if k in b['off']:
                out[pid][k] = None
                notes.append("%s: %s row left out, its months give %.1f against the table's yearly %.1f (%s)" % (pid, k, b['off'][k][0] + b['off'][k][1], b['off'][k][1], b['loc'][:40]))
        if b['sun'] and not b['sun_ok']:
            out[pid]['sun'] = None
            notes.append('%s: sun row left out, the sources name a site that is not a weather service and do not say where the sunshine is from (%s | %s)' % (pid, b['src'][:90], b['other'][:90]))
        st = b['station']
        if st and (km(lat, lon, st[0], st[1]) > MAX_KM or abs(st[2] - alt) > MAX_DZ):
            notes.append('%s: station cited at %.2f, %.2f, %d m is %.0f km from the place and %+d m from its height' % (pid, st[0], st[1], st[2], km(lat, lon, st[0], st[1]), st[2] - alt))

    # ---- write js/climate_obs.js ----
    n17 = sum('17:30' in v['_']['hum_at'] for v in out.values() if v['hum'])
    imd = all(re.search(r'india(n)? meteorological department', v['_']['src'], re.I) for v in out.values())
    head = '''// Measured monthly climate tables for the places that have one. Written by tools/bake_climate_obs.py: do not edit by hand.
// Copied from the "Weather box" tables of English Wikipedia (text licence CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/).
// The values are as cited there on the build date: %s.
// Built %s. A place is listed only when its own town, or a town within 25 km and within 300 m of its height, has such a table.
// at: Wikipedia article of the town the table is for.   url: where the table is shown.   km: distance from the place to that article's coordinates.
// box: title of the table.   period: years the averages cover ('' if the title gives none).   src: its "source 1" line, cut to 80 characters.
// hi, lo: mean daily maximum and minimum, C, January to December.   rain: mean monthly rainfall (or precipitation), mm.
// days: mean number of rainy days (IMD counts a day with 2.5 mm or more).   sun: mean monthly sunshine hours.
// hum: relative humidity, %%. In %d of the %d tables that have it this is the 17:30 IST reading (late afternoon), not a daily mean.
// rain, days, hum and sun are null where the table has no complete row, or the row contradicts the table's own yearly figure.
export const CLIMATE_OBS_SOURCE = { name: 'English Wikipedia weather boxes%s', licence: 'CC BY-SA 4.0', url: 'https://en.wikipedia.org/', built: '%s' };
export const CLIMATE_OBS = {
''' % ('every table kept names the India Meteorological Department (IMD station normals) as its source' if imd else 'sources named: ' + '; '.join(sorted({v['src'] for v in out.values()})),
       TODAY.isoformat(), n17, sum(1 for v in out.values() if v['hum']), ' (India Meteorological Department station normals)' if imd else '', TODAY.isoformat())
    keys = ['at', 'url', 'km', 'box', 'period', 'src', 'hi', 'lo', 'rain', 'days', 'hum', 'sun']
    body = ''.join('  %s: { %s },\n' % (pid, ', '.join('%s: %s' % (k, js(out[pid][k])) for k in keys)) for pid in ids if pid in out)
    open(ROOT + '/js/climate_obs.js', 'w', encoding='utf-8').write(head + body + '};\n')

    # ---- report ----
    print('wrote js/climate_obs.js: %d of %d places have a table, %d left out   (requests made: %d, waits: %d)' % (len(out), len(ids), len(ids) - len(out), NET['ok'], NET['retry']))
    print('\nMAPPING  id: article, km | box title | station cited (km from place, height) | town height vs place')
    for pid in ids:
        if pid not in out: continue
        v = out[pid]; x = v['_']; st = x['station']
        print('  %-13s %s, %d km%s | %s | %s | town %s m, place %d m | rows: %s' % (pid + ':', v['at'], v['km'], '' if x['how'] == 'own' else ' (near)', x['loc'][:70],
              'station %.0f km, %d m' % (km(x['lat'], x['lon'], st[0], st[1]), st[2]) if st else 'no station position cited',
              '%.0f' % x['h'][0] if x['h'][0] == x['h'][1] else '%.0f-%.0f' % x['h'], x['alt'], ' '.join(k for k in ('rain', 'days', 'hum', 'sun') if v[k])))
    print('\nLEFT OUT')
    for pid in ids:
        if pid not in out: print('  %-13s %s%s' % (pid + ':', why[pid], '' if pid in SKIP else '   <-- mapped in ARTICLE but refused'))
    if notes: print('\nNOTES\n  ' + '\n  '.join(notes))
    periods = {}
    for v in out.values(): periods[v['period'] or 'none'] = periods.get(v['period'] or 'none', 0) + 1
    print('\nperiods:', ', '.join('%s x%d' % kv for kv in sorted(periods.items(), key=lambda kv: -kv[1])))
    print('sources:', ', '.join(sorted({v['src'] for v in out.values()})))

    # ---- comparison with the modelled estimates in js/climate.js ----
    print('\nCOMPARISON with js/climate.js (measured minus modelled)')
    rows = []
    for q in 'abc':
        sel = [p for p in out if est[p]['q'] == q]
        if not sel: continue
        dh = [out[p]['hi'][m] - est[p]['hi'][m] for p in sel for m in range(12)]; dl = [out[p]['lo'][m] - est[p]['lo'][m] for p in sel for m in range(12)]
        rr = [(sum(out[p]['rain']), sum(est[p]['rain'])) for p in sel if out[p]['rain']]
        mad = lambda x: sum(map(abs, x)) / len(x); mean = lambda x: sum(x) / len(x)
        print('  q=%s  %2d places   hi: mean abs diff %.2f C (mean %+.2f)   lo: %.2f C (%+.2f)   yearly rain: %.0f mm (%+.0f mm, %.0f%% of the measured total; %d places)' % (
            q, len(sel), mad(dh), mean(dh), mad(dl), mean(dl), mad([a - b for a, b in rr]), mean([a - b for a, b in rr]), 100 * mad([a - b for a, b in rr]) / mean([a for a, b in rr]), len(rr)))
    for p in out:
        for k in ('hi', 'lo'):
            rows += [(abs(out[p][k][m] - est[p][k][m]), p, out[p]['at'], MON[m], k, out[p][k][m], est[p][k][m], est[p]['q']) for m in range(12)]
    print('  twenty largest hi/lo differences:')
    for d, p, at, mo, k, a, b, q in sorted(rows, reverse=True)[:20]:
        print('    %-13s %-14s %s %s  measured %5.1f  modelled %5.1f  (%+.1f, q=%s)' % (p, at, mo, k, a, b, a - b, q))

    if '--search' in FLAGS:
        print('\nSEARCH  articles with a weather box within 30 km of each place (the mapped one is marked *)')
        with cf.ThreadPoolExecutor(2) as ex:
            res = list(ex.map(lambda p: search_near(p[2], p[3]), places))
        for (pid, name, lat, lon), r in zip(places, res):
            used = arts[ARTICLE[pid][0]]['title'] if pid in ARTICLE else None
            print('  %-13s %s%s' % (pid + ':', '; '.join('%s%s %.0f' % ('*' if t == used else '', t, d) for d, t in r) or '-',
                                    '   (mapped article %s is not in this list)' % used if used and used not in [t for d, t in r] else ''))

    if '--verify' in FLAGS:
        print('\nVERIFY  every table kept against the same page 180, 540 and 900 days ago. SAME PERIOD marks highs or lows that changed under an')
        print('        unchanged period label: an edit, a repair or damage. "old one contradicts itself" means the older rows did not match their own yearly figures.')
        holders = sorted({v['_']['holder'] for v in out.values()})
        for back in (180, 540, 900):
            day = TODAY - datetime.timedelta(days=back)
            with cf.ThreadPoolExecutor(2) as ex:
                old = dict(zip(holders, ex.map(lambda t: old_text(t, day), holders)))
            same = changed = 0; done = set()
            for pid, v in out.items():
                x = v['_']
                if (x['holder'], x['loc']) in done: continue
                done.add((x['holder'], x['loc']))
                t = old[x['holder']]
                prev = [b for b, _ in boxes_in(as_transcluded(t) if x['holder'].startswith('Template:') else clean(t))[0] if b['hi'] and b['lo']] if t else []
                stem = lambda b: re.sub(r'\W|\d', '', b['loc'].split('(')[0]).lower()
                hit = [b for b in prev if b['loc'] == x['loc'] or (b['hi'] == x['hi'] and b['lo'] == x['lo'])] or [b for b in prev if stem(b) == stem(x)]
                if len(hit) > 1 and ARTICLE[pid][2]: hit = [b for b in hit if re.search(ARTICLE[pid][2], b['loc'])] or hit
                if not hit:
                    changed += 1; print('  %s: [%s] %s: no such table then (titles then: %s)' % (day, x['holder'], x['loc'][:50], '; '.join(b['loc'][:40] for b in prev) or 'none')); continue
                o = hit[0]; diff = [k for k in ('hi', 'lo', 'rain', 'days', 'hum', 'sun') if o[k] != x[k]]
                if not diff and o['loc'] == x['loc']: same += 1; continue
                changed += 1
                big = max([abs(a - b) for k in ('hi', 'lo') if o[k] and x[k] for a, b in zip(o[k], x[k])] or [0])
                print('  %s: [%s] %s: %s; title then: %s' % (day, x['holder'], x['loc'][:50], 'only the title differs' if not diff else '%srows that differ: %s, largest high/low change %.1f C%s' % (
                    'SAME PERIOD, ' if o['period'] == x['period'] and big else '', ' '.join(diff), big, ', old one contradicts itself' if o['off'] else ''), o['loc'][:70]))
            print('  %s (%d days back): %d tables identical, %d differ or were absent' % (day, back, same, changed))
    return out


if __name__ == '__main__':
    main()
