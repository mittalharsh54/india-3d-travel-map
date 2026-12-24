#!/usr/bin/env python3
"""Local places worth visiting all over India, written to js/local.js: the second layer under the headline places.

What it does
  a. lists the English Wikivoyage articles about places in India (Wikidata items with country India and a Wikivoyage
     page, plus every page in Wikivoyage's own hierarchy under India) and keeps the destination articles;
  b. reads the See and Do listings of each article ({{see}}, {{do}}, {{listing|type=see or do}});
  c. keeps a listing that has a name and coordinates (its own, else those of the Wikidata item it names);
  d. drops coordinates outside the India box or more than 80 km from the article (large region articles excepted);
  e. turns wiki markup into plain text;
  f. asks Wikidata for sights in India that have coordinates and an English Wikipedia article (forts, temples,
     museums, parks, lakes, waterfalls, beaches, caves, World Heritage Sites and so on; no settlements, companies,
     schools, hospitals, stations or roads);
  g. joins listings and Wikidata items (by the id in the listing, else by name within 400 m) and adds the Wikidata
     sights no listing covers, raising the sitelink threshold until the file fits (15,000 rows, 3.2 MB);
  h. removes duplicates and the rows that are one of the headline places in js/places.js;
  i, j. gives each row a kind and a score, and writes js/local.js sorted by score.

Sources: English Wikivoyage (https://en.wikivoyage.org, CC BY-SA 4.0) through its API, and Wikidata (CC0) through the
Wikidata Query Service. Every raw response is kept in the cache folder, so a second run makes no requests; delete the
folder to fetch fresh data. Requests carry a plain User-Agent, never more than four run at once, and HTTP 429/503 and
maxlag answers are waited out and retried.

Run: python3 tools/bake_local.py <cache folder>      (needs node, to read js/places.js)
"""
import collections, concurrent.futures as cf, difflib, gzip, hashlib, html, json, math, os, random, re, subprocess, sys
import threading, time, unicodedata, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'india-3d-travel-map/1.0 (open-data build script)'
WV_API = 'https://en.wikivoyage.org/w/api.php'
WDQS = 'https://query.wikidata.org/sparql'
MAX_PARALLEL = 4            # never more than four requests at once, all hosts together
CACHE = None                # set in main()


# ---------------------------------------------------------------- network: cache, pacing, retries
class SparqlTimeout(Exception):
    pass


class Host:
    """Pacing for one host: a minimum gap between requests and a shared 'wait until' set by Retry-After."""
    def __init__(self, gap):
        self.gap, self.next, self.lock = gap, 0.0, threading.Lock()

    def wait(self):
        with self.lock:
            now = time.time(); start = max(now, self.next); self.next = start + self.gap
        if start > now: time.sleep(start - now)

    def hold(self, seconds):
        with self.lock: self.next = max(self.next, time.time() + seconds)


HOSTS = {'en.wikivoyage.org': Host(1.5), 'query.wikidata.org': Host(0.4), 'commons.wikimedia.org': Host(1.5)}
SLOTS = threading.BoundedSemaphore(MAX_PARALLEL)
STATS = collections.Counter()


def cache_path(kind, url, params):
    key = hashlib.sha1((url + '?' + urllib.parse.urlencode(sorted(params.items()))).encode()).hexdigest()
    return os.path.join(CACHE, f'{kind}_{key}.json')


def fetch(kind, url, params, post=False, accept=None):
    """GET or POST with caching of the raw response body. Waits and retries on 429/503 and on MediaWiki maxlag."""
    path = cache_path(kind, url, params)
    if os.path.exists(path):
        STATS['cache'] += 1
        with open(path, 'rb') as f: return f.read()
    host = HOSTS[urllib.parse.urlsplit(url).netloc]
    body = urllib.parse.urlencode(params)
    head = {'User-Agent': UA, 'Accept-Encoding': 'gzip'}
    if accept: head['Accept'] = accept
    for attempt in range(60):
        host.wait()
        req = urllib.request.Request(url, data=body.encode(), headers=head) if post else urllib.request.Request(url + '?' + body, headers=head)
        try:
            with SLOTS, urllib.request.urlopen(req, timeout=100) as r:
                raw = r.read()
                if r.headers.get('Content-Encoding') == 'gzip': raw = gzip.decompress(raw)
                retry = r.headers.get('Retry-After')
            if b'"maxlag"' in raw[:400]:                      # MediaWiki: servers are lagging, come back later
                STATS['maxlag'] += 1; host.hold(float(retry or 5) + 1); continue
            with open(path + '.tmp', 'wb') as f: f.write(raw)
            os.replace(path + '.tmp', path); STATS['net'] += 1
            return raw
        except urllib.error.HTTPError as e:
            raw = e.read()
            if e.headers.get('Content-Encoding') == 'gzip': raw = gzip.decompress(raw)
            text = raw[:3000].decode('utf-8', 'replace')
            if e.code in (429, 502, 503, 504) and 'TimeoutException' not in text:
                wait = min(float(e.headers.get('Retry-After') or 0) or 5 * (attempt + 1), 180)
                STATS[f'http{e.code}'] += 1; host.hold(wait + 1); continue
            if e.code in (500, 502, 503, 504) and kind == 'sparql': raise SparqlTimeout(text[:200])
            raise RuntimeError(f'HTTP {e.code} from {url}: {text[:300]}')
        except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as e:
            if kind == 'sparql' and isinstance(e, TimeoutError): raise SparqlTimeout(str(e))
            STATS['neterr'] += 1; host.hold(5 * (attempt + 1))
    raise RuntimeError('gave up on ' + url)


def wv(params):
    """One Wikivoyage API call (JSON, formatversion 2)."""
    p = {'action': 'query', 'format': 'json', 'formatversion': '2', 'maxlag': '5'}; p.update(params)
    return json.loads(fetch('wv', WV_API, p))


def sparql(query):
    """One Wikidata Query Service call; returns the bindings as plain dicts {var: value}."""
    raw = fetch('sparql', WDQS, {'query': query, 'format': 'json'}, post=True, accept='application/sparql-results+json')
    try: rows = json.loads(raw)['results']['bindings']
    except ValueError:                                         # a result cut short by the 60 s limit is not valid JSON
        os.remove(cache_path('sparql', WDQS, {'query': query, 'format': 'json'})); raise SparqlTimeout('truncated result')
    return [{k: v['value'] for k, v in r.items()} for r in rows]


def qid(uri): return uri.rsplit('/', 1)[1]


def point(wkt):
    m = re.match(r'Point\(([-\d.eE]+) ([-\d.eE]+)\)', wkt or '')
    return (float(m.group(2)), float(m.group(1))) if m else None


def pmap(fn, items, workers=MAX_PARALLEL):
    with cf.ThreadPoolExecutor(workers) as ex: return list(ex.map(fn, items))


# ---------------------------------------------------------------- a. Wikivoyage articles about places in India
def list_articles():
    """{title: {'q': item id, 'pt': (lat, lon) or None, 'multi': also in another country}} from Wikidata:
    items in India (P17) that have a page on English Wikivoyage."""
    rows = sparql("""SELECT ?item ?title ?coord ?other WHERE {
  ?a schema:about ?item ; schema:isPartOf <https://en.wikivoyage.org/> ; schema:name ?title .
  ?item wdt:P17 wd:Q668 .
  OPTIONAL { ?item wdt:P625 ?coord }
  OPTIONAL { ?item wdt:P17 ?other FILTER(?other != wd:Q668) }
}""")
    art = {}
    for r in sorted(rows, key=lambda r: (r['title'], r.get('coord', ''))):
        a = art.setdefault(r['title'], {'q': qid(r['item']), 'pt': point(r.get('coord')), 'multi': False})
        if r.get('other'): a['multi'] = True
    return art


def tree_articles():
    """Titles of every article in Wikivoyage's own "is part of" hierarchy under India (a deep category search).
    This finds pages whose Wikidata item has no country statement or that have no item at all, such as city districts."""
    titles, cont = [], {}
    while True:
        d = wv({'list': 'search', 'srsearch': 'deepcat:"India"', 'srnamespace': '0', 'srlimit': '500', 'srprop': '',
                'srinfo': 'totalhits', 'srsort': 'create_timestamp_asc', **cont})
        titles += [x['title'] for x in d['query']['search']]
        if 'continue' not in d: break
        cont = d['continue']
    return sorted(set(titles))


# ---------------------------------------------------------------- b. wikitext of each article
def fetch_wikitext(titles):
    """({final title: wikitext}, {asked title: final title}); 50 titles per request, following redirects."""
    titles = sorted(set(titles)); text, final = {}, {}
    for i in range(0, len(titles), 50):
        chunk, cont = titles[i:i + 50], {}
        while True:
            d = wv({'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'redirects': '1', 'titles': '|'.join(chunk), **cont})
            q = d.get('query', {}); step = {t: t for t in chunk}
            for k in ('normalized', 'redirects'):
                for m in q.get(k, []):
                    for t in chunk:
                        if step[t] == m['from']: step[t] = m['to']
            final.update(step)
            for p in q.get('pages', []):
                if p.get('revisions'): text[p['title']] = p['revisions'][0]['slots']['main']['content']
            if 'continue' not in d: break
            cont = d['continue']
    return text, {t: f for t, f in final.items() if f in text}


# ---------------------------------------------------------------- wikitext: templates and plain text
def strip_comments(t):
    return re.sub(r'<!--.*?-->', '', t, flags=re.S)


def templates(text):
    """(start, end) of every {{...}} in the text, nested ones included, with the braces matched."""
    stack, out, i, n = [], [], 0, len(text)
    while i < n - 1:
        c = text[i]
        if c == '{' and text[i + 1] == '{': stack.append(i); i += 2
        elif c == '}' and text[i + 1] == '}':
            if stack: out.append((stack.pop(), i + 2))
            i += 2
        else: i += 1
    return out


def split_params(inner):
    """Split the inside of a template on the pipes that are not inside a nested template or link."""
    for links in (True, False):          # if a [[ is never closed, split again without tracking links
        parts, depth, link, last, i, n = [], 0, 0, 0, 0, len(inner)
        while i < n:
            two = inner[i:i + 2]
            if two == '{{': depth += 1; i += 2
            elif two == '}}': depth = max(0, depth - 1); i += 2
            elif links and two == '[[': link += 1; i += 2
            elif links and two == ']]': link = max(0, link - 1); i += 2
            elif inner[i] == '|' and depth == 0 and link == 0: parts.append(inner[last:i]); last = i + 1; i += 1
            else: i += 1
        parts.append(inner[last:])
        if link == 0: break
    return parts


def parse_template(raw):
    """'{{Name|a=b|c}}' -> ('name', {'a': 'b'}, ['c'])"""
    parts = split_params(raw[2:-2])
    name = re.sub(r'\s+', ' ', parts[0].replace('_', ' ')).strip().lower()
    if name.startswith('template:'): name = name[9:].strip()
    named, pos = {}, []
    for p in parts[1:]:
        m = re.match(r'\s*([A-Za-z0-9_ \-]+?)\s*=(.*)\Z', p, flags=re.S)
        if m: named[m.group(1).lower()] = m.group(2).strip()
        else: pos.append(p.strip())
    return name, named, pos


# Wikivoyage's unit templates ({{km|5}} shows "5 km") and the units of {{convert}} that are safe to write out.
UNIT = {'km': 'km', 'kilometer': 'km', 'kilometre': 'km', 'm': 'm', 'meter': 'm', 'metre': 'm', 'cm': 'cm', 'mm': 'mm',
        'mi': 'mi', 'mile': 'mi', 'miles': 'mi', 'ft': 'ft', 'feet': 'ft', 'foot': 'ft', 'yd': 'yd', 'nmi': 'nmi',
        'kg': 'kg', 'g': 'g', 'lb': 'lb', 't': 't', 'ha': 'ha', 'hectare': 'ha', 'acre': 'acres', 'acres': 'acres',
        'km2': 'km²', 'sqkm': 'km²', 'm2': 'm²', 'sqm': 'm²', 'ft2': 'sq ft', 'sqft': 'sq ft', 'mi2': 'sq mi',
        'sqmi': 'sq mi', 'km/h': 'km/h', 'kmh': 'km/h', 'mph': 'mph', 'c': '°C', '°c': '°C', 'f': '°F', '°f': '°F', 'l': 'L'}
MONEY = {'inr': '₹', 'rupee': '₹', 'rupees': '₹', 'rs': '₹', '₹': '₹', 'usd': 'US$', 'eur': '€', 'gbp': '£'}
JOIN = {'-': '–', '–': '–', 'to': ' to ', 'and': ' and ', 'or': ' or ', 'x': ' × ', 'by': ' by ', 'to(-)': '–'}
NUM = re.compile(r'[\d][\d.,]*(?:\s?[–-]\s?[\d][\d.,]*)?\Z')


def with_unit(value, unit):
    if unit == 'acres' and value.strip() == '1': unit = 'acre'
    return value + ('' if unit[0] == '°' else ' ') + unit


def expand(raw):
    """Plain text for the few simple templates that are safe to write out; nothing for every other template."""
    name, named, pos = parse_template(raw)
    pos = [p for p in pos if p]
    if name in UNIT:                                           # {{km|5}}, {{ft|10|20}}
        if pos and all(NUM.match(p) for p in pos[:2]): return with_unit('–'.join(pos[:2]), UNIT[name])
        return ''
    if name in ('convert', 'cvt'):                             # {{convert|5|km}}, {{convert|5|to|10|km|mi}}
        if not pos or not NUM.match(pos[0]): return ''
        out, i = pos[0], 1
        while i + 1 < len(pos) and pos[i].lower() in JOIN and NUM.match(pos[i + 1]): out += JOIN[pos[i].lower()] + pos[i + 1]; i += 2
        unit = UNIT.get(pos[i].lower()) if i < len(pos) else None
        return with_unit(out, unit) if unit else ''
    if name in MONEY:                                          # {{INR|50}}, {{rupee|50|100}}
        return MONEY[name] + '–'.join(pos[:2]) if pos and all(NUM.match(p) for p in pos[:2]) else ''
    if name in ('marker', 'listing', 'see', 'do', 'go', 'buy', 'eat', 'drink', 'sleep'): return named.get('name', '')
    if name == 'station': return pos[0] if pos else ''
    if name in ('lang', 'transl', 'nowrap', 'nobr', 'small', 'big'): return pos[-1] if pos else ''
    if name == 'abbr': return pos[0] if pos else ''
    return {"'": "'", 'nbsp': ' ', 'ndash': '–', 'mdash': '—', 'snd': ' – ', 'spaced ndash': ' – '}.get(name, '')


INNER = re.compile(r'\{\{[^{}]*\}\}')
LINK = re.compile(r'\[\[([^\[\]|]*)(?:\|([^\[\]]*))?\]\]')
FILE = re.compile(r'\[\[\s*:?\s*(?:file|image|category|media)\s*:', re.I)
WIKI = re.compile(r'^:?(?:w|wikipedia|voy|wikivoyage|commons|c|wikt|wiktionary|s|d|wikidata|q|b|n|species|m|meta|mw|[a-z]{2,3}):', re.I)


def link_text(m):
    target, text = m.group(1), m.group(2)
    if text is not None and text.strip(): return text
    target = target.strip()
    while WIKI.match(target): target = WIKI.sub('', target, count=1)
    return target.lstrip(':').lstrip('#')


def drop_files(s):
    """Remove [[File:...]] and [[Category:...]] links whole, captions with their own links included."""
    while True:
        m = FILE.search(s)
        if not m: return s
        i, depth = m.start() + 2, 1
        while i < len(s) - 1 and depth:
            if s[i:i + 2] == '[[': depth += 1; i += 2
            elif s[i:i + 2] == ']]': depth -= 1; i += 2
            else: i += 1
        s = s[:m.start()] + s[i if depth == 0 else len(s):]


def clean(s):
    """Wiki markup to plain text."""
    if not s: return ''
    s = strip_comments(s)
    s = re.sub(r'(?is)<ref\b[^>]*?/\s*>', '', s)
    s = re.sub(r'(?is)<ref\b[^>]*>.*?</ref\s*>', '', s)
    s = re.sub(r'(?is)<(gallery|math|timeline|score|maplink|mapframe)\b.*?</\1\s*>', '', s)
    for _ in range(10):                                        # templates, innermost first
        t = INNER.sub(lambda m: expand(m.group(0)), s)
        if t == s: break
        s = t
    s = s.replace('{{', '').replace('}}', '')
    s = drop_files(s)
    for _ in range(3): s = LINK.sub(link_text, s)
    s = re.sub(r'\[(?:https?:|ftp:)?//[^\s\]]+[ \t]+([^\]]*)\]', r'\1', s)
    s = re.sub(r'\[(?:https?:|ftp:)?//[^\s\]]+\]', '', s)
    s = re.sub(r"'{2,5}", '', s)
    s = re.sub(r'(?i)<br\s*/?>', ' ', s)
    s = re.sub(r'</?[A-Za-z][^<>]*>', '', s)
    s = html.unescape(html.unescape(s))
    s = re.sub('[\u200b-\u200f\u202a-\u202e\u2060\ufeff\u00ad]', '', s).replace('\u00a0', ' ').replace('\u2028', ' ').replace('\u2029', ' ')
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r'\(\s*\)', '', s)
    s = re.sub(r'\s+([,.;:!?)])', r'\1', s)
    s = re.sub(r'([(])\s+', r'\1', s)
    return s.strip(' \t|*#')


def cut(s, n):
    """At most n characters, cut at a word boundary with a closing ellipsis."""
    if len(s) <= n: return s
    t = s[:n - 1]
    if s[n - 1] != ' ' and ' ' in t[n // 2:]: t = t[:t.rindex(' ')]
    return t.rstrip(' ,;:.-–—(/&') + '…'


# ---------------------------------------------------------------- b/c. listings
DEST = ('city', 'district', 'region', 'park', 'ruralarea', 'country', 'continent', 'extraregion')
STATUS = re.compile(r'\{\{\s*(?:(?:outline|usable|guide|star)\s*([a-z]+)|(extraregion|disamb(?:ig(?:uation)?)?|stub|title-index page|historical))\s*[|}]', re.I)
DMS = re.compile(r"(\d+)\s*°\s*(\d+(?:\.\d+)?)\s*['′]\s*(?:(\d+(?:\.\d+)?)\s*(?:\"|″|''))?\s*([NSEW])?", re.I)


def article_type(text):
    """'city', 'region', 'park', 'topic', 'itinerary', ... from the status template at the foot of the article."""
    found = [(m.group(1) or m.group(2)).lower() for m in STATUS.finditer(text)]
    return found[-1] if found else ''


def article_point(text):
    """The article's own coordinates, from its {{geo|lat|long}} template."""
    for m in re.finditer(r'\{\{\s*geo\s*\|([^{}]*)\}\}', text, re.I):
        p = [x.strip() for x in m.group(1).split('|') if '=' not in x]
        try:
            if len(p) >= 2 and abs(float(p[0])) <= 90 and abs(float(p[1])) <= 180: return float(p[0]), float(p[1])
        except ValueError: pass
    return None


def degrees(s, hemi):
    """Decimal degrees from '27.17', '27.17° N' or degrees, minutes and seconds; None when it is not a coordinate."""
    s = s.replace('\u00a0', ' ').strip().rstrip('.,;').strip()
    m = re.fullmatch(r'([+-]?\d+(?:\.\d+)?)\s*°?\s*([NSEW])?', s, re.I)
    if m: v, h = float(m.group(1)), m.group(2)
    else:
        m = DMS.fullmatch(s)
        if not m: return None
        v, h = int(m.group(1)) + float(m.group(2)) / 60 + float(m.group(3) or 0) / 3600, m.group(4)
    if h and h.upper() not in hemi: return None
    return -v if h and h.upper() == hemi[1] else v


def listing_point(lat, lon):
    both = re.fullmatch(r'\s*(-?\d+\.\d+)[\s,;]+(-?\d+\.\d+)\s*', lat or '')
    if both and not (lon or '').strip(): lat, lon = both.groups()        # both numbers typed into the lat field
    a, b = degrees(lat or '', 'NS'), degrees(lon or '', 'EW')
    return (a, b) if a is not None and b is not None else None


def image_name(s):
    s = re.sub(r'^\s*\[\[', '', s or '').split('|')[0].strip()
    if re.match(r'https?://', s): s = urllib.parse.unquote(s.rsplit('/', 1)[1].split('?')[0])      # a Commons page address
    s = clean(s)
    s = re.sub(r'(?i)^\s*(file|image)\s*:\s*', '', s).replace('_', ' ').strip()
    return s if re.search(r'\.[A-Za-z0-9]{2,5}$', s) else ''


def wp_title(s):
    s = clean(s or '').split('#')[0].replace('_', ' ').strip()
    s = re.sub(r'(?i)^(?:https?://en\.wikipedia\.org/wiki/|:?(?:w|wikipedia|en):)+', '', s).strip()
    return s[:1].upper() + s[1:] if s else ''


def listings(title, text):
    """The See and Do listings of one article, fields still raw apart from the name."""
    t, out = strip_comments(text), []
    heads = [(m.start(), clean(m.group(1)).lower()) for m in re.finditer(r'^==(?!=)\s*(.*?)\s*==(?!=)[ \t]*$', t, re.M)]
    for s, e in sorted(templates(t)):
        if not re.match(r'\{\{\s*(?:see|do|listing)\s*[|}\n]', t[s:s + 40], re.I): continue
        name, f, _ = parse_template(t[s:e])
        kind = name
        if name == 'listing':
            kind = f.get('type', '').strip().lower()
            if kind in ('', 'listing'):                        # an untyped listing counts where it stands
                sec = ([h for p, h in heads if p < s] or [''])[-1]
                kind = {'see': 'see', 'do': 'do', 'see and do': 'see'}.get(sec, '')
        if kind not in ('see', 'do'): continue
        q = re.fullmatch(r'\s*(Q[1-9]\d*)\s*', f.get('wikidata', ''))
        out.append({'art': title, 'kind': kind, 'name': clean(f.get('name', '')), 'alt': clean(f.get('alt', '')),
                    'pt': listing_point(f.get('lat'), f.get('long')), 'rawpt': bool((f.get('lat') or '').strip() or (f.get('long') or '').strip()),
                    'content': f.get('content', ''), 'hours': f.get('hours', ''), 'price': f.get('price', ''), 'url': f.get('url', '').strip(),
                    'q': q.group(1) if q else '', 'wp': wp_title(f.get('wikipedia')), 'img': image_name(f.get('image')),
                    'un': bool(re.search(r'\{\{\s*unesco', f.get('name', '') + f.get('content', ''), re.I))})
    return out


# ---------------------------------------------------------------- f. Wikidata
# Kinds of sight asked for, as Wikidata classes (each with all its subclasses).
WANTED = {
    'tourist attraction': 'Q570116', 'tourist destination': 'Q1200957', 'monument': 'Q4989906', 'fort': 'Q1785071',
    'fortification': 'Q57821', 'palace': 'Q16560', 'castle': 'Q23413', 'Hindu temple': 'Q842402', 'temple': 'Q44539',
    'synagogue': 'Q34627', 'mosque': 'Q32815', 'church building': 'Q16970', 'gurdwara': 'Q337986', 'monastery': 'Q44613',
    'stupa': 'Q180987', 'shrine': 'Q697295', 'tomb': 'Q381885', 'mausoleum': 'Q162875', 'museum': 'Q33506',
    'art gallery': 'Q1007870', 'national park': 'Q46169', 'wildlife refuge': 'Q1377575', 'protected area': 'Q473972',
    'Tiger reserve of India': 'Q5533772', 'zoo': 'Q43501', 'botanical garden': 'Q167346', 'park': 'Q22698',
    'garden': 'Q1107656', 'waterfall': 'Q34038', 'lake': 'Q23397', 'reservoir': 'Q131681', 'beach': 'Q40080',
    'cave': 'Q35509', 'hill station': 'Q2393184', 'mountain pass': 'Q133056', 'scenic viewpoint': 'Q6017969',
    'island': 'Q23442', 'stepwell': 'Q1473950', 'archaeological site': 'Q839954', 'lighthouse': 'Q39715',
    'amusement park': 'Q194195', 'ghat': 'Q1010155', 'hot spring': 'Q177380'}
WANTED_DIRECT = {'religious building': 'Q24398318'}        # the generic class only: its subclasses go far beyond temples
UNESCO = 'Q9259'                                           # World Heritage Site, as a heritage designation (P1435)
EXCLUDED = {'human settlement': 'Q486972', 'administrative territorial entity': 'Q56061', 'school': 'Q3914',
            'hospital': 'Q16917', 'railway station': 'Q55488', 'company': 'Q783794', 'business': 'Q4830453',
            'road': 'Q34442', 'electoral unit': 'Q192611'}


def closure(root):
    """A class and all its subclasses."""
    return {qid(r['c']) for r in sparql('SELECT ?c WHERE { ?c wdt:P279* wd:%s }' % root)}


SIGHT = """SELECT DISTINCT ?item WHERE {
  %s
  ?item wdt:P17 wd:Q668 .
  ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
  FILTER EXISTS { ?item wdt:P625 [] }
}"""


def class_items(root, classes, direct=False):
    """Items in India with coordinates and an English Wikipedia article whose type is the class or a subclass.
    One query for the whole class tree; if that times out, the tree is split into groups of classes, then halved."""
    if direct: return {qid(r['item']) for r in sparql(SIGHT % ('?item wdt:P31 wd:%s .' % root))}
    try: return {qid(r['item']) for r in sparql(SIGHT % ('?item wdt:P31/wdt:P279* wd:%s .' % root))}
    except SparqlTimeout: STATS['split'] += 1
    out, todo = set(), [sorted(classes)[i:i + 40] for i in range(0, len(classes), 40)]
    while todo:
        part = todo.pop()
        try: out |= {qid(r['item']) for r in sparql(SIGHT % ('VALUES ?t { %s } ?item wdt:P31 ?t .' % ' '.join('wd:' + c for c in part)))}
        except SparqlTimeout:
            if len(part) == 1: raise
            todo += [part[:len(part) // 2], part[len(part) // 2:]]
    return out


def unesco_items():
    return {qid(r['item']) for r in sparql(SIGHT % ('?item wdt:P1435 wd:%s .' % UNESCO))}


DETAIL = """SELECT ?item ?p ?v WHERE {
  VALUES ?item { %s }
  { ?item rdfs:label ?v FILTER(LANG(?v) = "en") BIND("label" AS ?p) }
  UNION { ?item schema:description ?v FILTER(LANG(?v) = "en") BIND("desc" AS ?p) }
  UNION { ?item wdt:P625 ?v BIND("pt" AS ?p) }
  UNION { ?item wikibase:sitelinks ?v BIND("sl" AS ?p) }
  UNION { ?w schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?v BIND("wp" AS ?p) }
  UNION { ?item wdt:P18 ?v BIND("img" AS ?p) }
  UNION { ?item wdt:P1435 ?v BIND("her" AS ?p) }
  UNION { ?item wdt:P31 ?v BIND("type" AS ?p) }
  UNION { ?item wdt:P17 ?v BIND("country" AS ?p) }
}"""


def details(ids):
    """{id: {label, desc, pt: [(lat, lon)], sl, wp, img: [file names], her: [ids], type: [ids], country: [ids]}}"""
    ids = sorted(set(ids), key=lambda q: int(q[1:]))
    groups = [ids[i:i + 150] for i in range(0, len(ids), 150)]
    out = {q: {'label': '', 'desc': '', 'pt': [], 'sl': 0, 'wp': '', 'img': [], 'her': [], 'type': [], 'country': []} for q in ids}
    for rows in pmap(lambda g: sparql(DETAIL % ' '.join('wd:' + q for q in g)), groups, 3):
        for r in sorted(rows, key=lambda r: (r['item'], r['p'], r['v'])):
            d, p, v = out[qid(r['item'])], r['p'], r['v']
            if p in ('label', 'desc', 'wp'): d[p] = v
            elif p == 'sl': d['sl'] = int(v)
            elif p == 'pt':
                if point(v): d['pt'].append(point(v))
            elif p == 'img': d['img'].append(urllib.parse.unquote(v.rsplit('/', 1)[1]).replace('_', ' '))
            elif v.startswith('http://www.wikidata.org/entity/Q'): d[p].append(qid(v))
    return out


def labels_of(ids):
    ids = sorted(set(ids), key=lambda q: int(q[1:])); out = {}
    groups = [ids[i:i + 300] for i in range(0, len(ids), 300)]
    for rows in pmap(lambda g: sparql('SELECT ?c ?l WHERE { VALUES ?c { %s } ?c rdfs:label ?l FILTER(LANG(?l) = "en") }' % ' '.join('wd:' + q for q in g)), groups, 3):
        for r in rows: out[qid(r['c'])] = r['l']
    return out


# ---------------------------------------------------------------- d. sanity checks, g/h. names and merging
BOX = (6.0, 37.9, 67.0, 98.4)                              # lat south, lat north, lon west, lon east
FAR_KM = 80                                                # a listing further than this from its article is taken as wrong
WIDE = ('region', 'country', 'extraregion', 'continent')   # articles too large for the distance check
MAX_ROWS, MAX_BYTES = 15000, 3200000
# Classes inside the wanted trees that are not sights (estates and office parks filed under "garden" and "park").
NOT_SIGHTS = {'tea garden': 'Q1827414', 'business park': 'Q338313', 'industrial park': 'Q1662100',
              'technology park': 'Q1281153', 'border barrier': 'Q1314535'}
# Wanted classes that do not outweigh a settlement or business type on the same item.
WEAK = {'ancient city': 'Q15661340', 'lost city': 'Q2974842', 'fortified town': 'Q677678'}
HARD = ('school', 'hospital', 'railway station', 'road', 'electoral unit')          # always left out
SOFT = ('human settlement', 'administrative territorial entity', 'company', 'business')
GONE = {'destroyed mosque': 'Q96382832', 'former lake': 'Q47486890'}            # no longer there to visit
LODGING = re.compile(r'\b(?:home ?stays?|restaurant)\b', re.I)                  # places to sleep or eat filed under See or Do
NOT_PLACES = {'Q5', 'Q13406463'}                           # a person, a list: a listing linked to one is treated as unlinked


def km(a, b):
    p = math.pi / 180
    h = math.sin((b[0] - a[0]) * p / 2) ** 2 + math.cos(a[0] * p) * math.cos(b[0] * p) * math.sin((b[1] - a[1]) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def in_box(p): return BOX[0] <= p[0] <= BOX[1] and BOX[2] <= p[1] <= BOX[3]


SAME = {'mandir': 'temple', 'temples': 'temple', 'kovil': 'temple', 'koil': 'temple', 'devasthanam': 'temple',
        'masjid': 'mosque', 'gardens': 'garden', 'bagh': 'garden', 'waterfall': 'falls', 'waterfalls': 'falls',
        'caves': 'cave', 'hills': 'hill', 'gurudwara': 'gurdwara', 'qila': 'fort', 'kila': 'fort', 'tombs': 'tomb',
        'maqbara': 'tomb', 'museums': 'museum', 'beaches': 'beach', 'lakes': 'lake', 'centre': 'center', 'saint': 'st',
        'mount': 'mt', 'shri': 'sri', 'shree': 'sri', 'sree': 'sri', 'ghats': 'ghat', 'islands': 'island'}
WHAT = set('temple mosque church cathedral basilica gurdwara monastery fort palace tomb memorial museum gallery park '
           'garden lake falls dam river ghat cave hill beach sanctuary zoo island point peak pass gate tower statue '
           'bridge stadium market mahal ashram dargah shrine stupa planetarium reservoir valley'.split())
FILLER = set('the of and in at a an sri st'.split())


def norm(s):
    """A name as plain lower-case words, for comparing."""
    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c)).lower()
    s = re.sub(r'\([^)]*\)', ' ', s).replace('&', ' and ')
    s = re.sub(r"['’`.]", '', s)
    return ' '.join(SAME.get(w, w) for w in re.findall(r'[a-z0-9]+', s))


def similar(a, b):
    """Clearly the same name: the same words apart from filler, or almost the same spelling."""
    a, b = norm(a), norm(b)
    if not a or not b: return False
    if a == b: return True
    wa, wb = set(a.split()) - FILLER, set(b.split()) - FILLER
    ka, kb = wa & WHAT, wb & WHAT
    if ka and kb and not ka & kb: return False                # a temple is not a lake, whatever else the names share
    ca, cb = wa - WHAT, wb - WHAT
    if ca and cb and (ca <= cb or cb <= ca): return True
    return difflib.SequenceMatcher(None, a, b).ratio() >= 0.88


def short(s): return re.sub(r'\s*\([^)]*\)\s*$', '', s.split(',')[0]).strip()


LOOSE = FILLER | {'complex', 'group'}
# Rows that are a headline place under another name (headline id by Wikidata id or row name), found by reading the
# rows near each headline place.
HEADLINE_SAME = {
    'Q1939912': 'ayodhya', 'Q1074330': 'qutub', 'Q24944020': 'vaishno', 'Q216243': 'nalanda', 'Q532440': 'sundarbans',
    'Q1032254': 'pangong', 'Q3522747': 'mahabalipuram', 'Q773213': 'nainital', 'Q548153': 'periyar', 'Q695229': 'thanjavur',
    'Q6343169': 'nohkalikai', 'Agra/Taj Mahal|Mausoleum': 'taj', 'Nalanda|Excavated remains of Mahavihara': 'nalanda',
    'Central India|Khajuraho Temples': 'khajuraho'}


def same_place(a, b, close):
    """Is a row the headline place itself, not something in or near it? The same name, or nearly the same spelling;
    within 400 m (close) one extra word is allowed: 'Kedarnath Temple' is 'Kedarnath'."""
    a, b = norm(short(a)), norm(short(re.sub(r'^The\s+', '', b)))
    if not a or not b: return False
    if a == b or difflib.SequenceMatcher(None, a, b).ratio() >= (0.85 if close else 0.9): return True
    wa, wb = set(a.split()) - LOOSE, set(b.split()) - LOOSE
    if not (wa and wb and (wa <= wb or wb <= wa) and len(wa ^ wb) <= 1): return False
    return close or min(len(wa), len(wb)) >= 3


class Grid:
    """Points in cells of 0.02 degrees (about 2 km), to find what lies within a few hundred metres."""
    def __init__(self): self.cells = collections.defaultdict(list)

    def add(self, pt, x): self.cells[(int(pt[0] // 0.02), int(pt[1] // 0.02))].append((pt, x))

    def near(self, pt, radius):
        a, b = int(pt[0] // 0.02), int(pt[1] // 0.02)
        return [(km(pt, p), x) for i in (a - 1, a, a + 1) for j in (b - 1, b, b + 1) for p, x in self.cells.get((i, j), ()) if km(pt, p) <= radius]


# ---------------------------------------------------------------- i. kind
# Wikidata classes of each kind, with their subclasses; where an item has types of several kinds the earlier wins,
# unless the name itself says which it is.
KINDS = [
    ('beach', ['Q40080']),
    ('wild', ['Q43501', 'Q46169', 'Q1377575', 'Q473972', 'Q5533772', 'Q1533036', 'Q642682']),
    ('worship', ['Q44539', 'Q842402', 'Q697295', 'Q32815', 'Q16970', 'Q337986', 'Q44613', 'Q180987', 'Q34627',
                 'Q24398318', 'Q141140', 'Q7426457', 'Q3595469']),
    ('museum', ['Q33506', 'Q1007870', 'Q148319']),
    ('view', ['Q6017969', 'Q39715']),
    ('monument', ['Q4989906', 'Q1785071', 'Q57821', 'Q16560', 'Q23413', 'Q381885', 'Q162875', 'Q839954', 'Q1473950',
                  'Q5003624', 'Q109607', 'Q179700', 'Q53060', 'Q39614', 'Q35112127', 'Q7882520', 'Q1802963', 'Q276173',
                  'Q4439311', 'Q1153371', 'Q48356', 'Q186347', 'Q12518']),
    ('water', ['Q23397', 'Q131681', 'Q34038', 'Q1010155', 'Q12323', 'Q350495', 'Q4022', 'Q47521', 'Q7698769']),
    ('fun', ['Q194195', 'Q132510', 'Q330284', 'Q11315', 'Q1076486', 'Q41253', 'Q24354', 'Q132241', 'Q13409250', 'Q2143825']),
    ('nature', ['Q22698', 'Q1107656', 'Q167346', 'Q35509', 'Q2393184', 'Q133056', 'Q177380', 'Q23442', 'Q8502', 'Q54050',
                'Q4421', 'Q39816', 'Q35666', 'Q46831', 'Q150784', 'Q124714']),
]
FIXED = {'Q177380': 'nature', 'Q420962': 'fun', 'Q2393184': 'nature'}      # hot spring, heritage railway, hill station
WORDS = [(k, re.compile(r'\b(?:%s)\b' % w, re.I)) for k, w in [
    ('wild', r'national parks?|wild ?life|(?:wild ?life |bird )?sanctuary|zoo|zoological(?: park| gardens?)?|biological park|jaivik udyan|tiger reserve|biosphere(?: reserve)?|safari(?: park)?|deer park|bird park|crocodile(?: park| bank| farm)?|snake park|aquarium|butterfly(?: park| garden)?'),
    ('beach', r'beach'),
    ('worship', r'temples?|mandir|masjid|mosque|church|cathedral|basilica|chapel|gurudwara|gurdwara|monastery|gompa|dargah|durgah|shrine|synagogue|math|mutt|ashram|kovil|koil|devasthanam|stupa|pagoda|vihara?|imambara|satra|derasar|basadi|jinalaya|peeth|namghar|thakurbari|sahib|chaitya|idgah|eidgah'),
    ('museum', r'museums?|gallery|planetarium|science cent(?:re|er)|sangrahalaya|exhibition'),
    ('monument', r'fort|fortress|palace|mahal|tombs?|memorial|mausoleum|maqbara|gumbaz|gumbad|minar|darwaza|gate|gateway|statue|ruins|haveli|rajbari|cemetery|samadhi|chhatri|cenotaph|stepwell|vav|baoli|bawdi|qila|kila|monuments?|archaeological|castle|citadel|tower|pillar|smarak|kothi|mansion|bungalow|house|birthplace|burj'),
    ('view', r'view ?point|view|point|light ?house|sunset|sunrise|lookout'),
    ('water', r'lake|falls|waterfalls?|dam|ghats?|river|reservoir|barrage|sagar|sarovar|jheel|kund|tank|backwaters?|pond|lagoon|talab|taal|tal|pokhari|dighi|jharna|canal|creek|confluence|sangam'),
    ('fun', r'amusement|water ?park|theme park|fun|adventure|boating|rafting|trek|trekking|cinemas?|multiplex|stadium|golf|club|market|bazaar|bazar|haat|mall|festival|mela|ropeway|cable car|paragliding|rides?|toy train|kayaking|diving|snorkell?ing|camping|fishing|skiing|bowling|cruise|tours?|yoga|spa|massage|cycling'),
    ('nature', r'park|gardens?|bagh|udyan|hills?|peak|valley|caves?|forest|islands?|pass|hot springs?|springs?|botanical|meadows?|glacier|rock|mountain|mount|plantation|estate|grove|nursery|dunes?'),
]]


CLEAR = re.compile(r'(?:museums?|gallery|planetarium|temples?|mandir|masjid|mosque|church|cathedral|basilica|chapel|gurudwara|gurdwara|'
                   r'monastery|gompa|dargah|synagogue|stupa|fort|fortress|palace|tombs?|memorial|mausoleum|lake|falls|waterfalls?|dam|'
                   r'beach|zoo|zoological.*|national parks?|.*sanctuary|tiger reserve|biosphere reserve|gardens?|caves?|islands?|ghats?|'
                   r'light ?house|stadium|cinemas?|water ?park|amusement|theme park|view ?point|reservoir|river|market|bazaar)', re.I)


def name_kind(name):
    """(kind, word): the kind a name states, read from its head noun: 'Lake Palace' is a palace, 'Tomb of Akbar' a tomb."""
    s = short(name); m = re.match(r'(.+?)\s+of\s+', s, re.I)
    for part in ([m.group(1)] if m else []) + [s]:
        best = None
        for i, (k, rx) in enumerate(WORDS):
            for hit in rx.finditer(part):
                key = (hit.end(), hit.end() - hit.start(), -i)
                if best is None or key > best[0]: best = (key, k, hit.group(0))
        if best: return best[1], best[2]
    return '', ''


def kind_of(name, types, do, classes):
    ks = [FIXED[t] for t in types if t in FIXED] or [k for k, cl in classes if any(t in cl for t in types)]
    nk, word = name_kind(name)
    cave = re.fullmatch(r'caves?', word, re.I) and ('monument' in ks or 'worship' in ks)      # rock-cut caves are monuments
    if nk and not cave and (CLEAR.fullmatch(word) or nk in ks): return nk
    if ks: return ks[0]
    return nk or ('fun' if do else 'other')


def score_of(r): return (30 if r['wv'] else 0) + min(50, round(12 * math.log(1 + r['sl']))) + (10 if r['img'] else 0) + (10 if r['un'] else 0)


def cap(s): return s[:1].upper() + s[1:]


def js(v): return json.dumps(v, ensure_ascii=False, separators=(',', ':')).replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')


def headline_places():
    code = "import('./js/places.js').then(m=>console.log(JSON.stringify(m.PLACES.map(p=>[p.id,p.n,p.lat,p.lon]))))"
    return json.loads(subprocess.run(['node', '-e', code], cwd=ROOT, check=True, capture_output=True, text=True).stdout)


def state_of(states, lat, lon):
    """The state or territory a point lies in, from the outlines in assets/india.json; a point just off the simplified
    coastline goes to the state with the nearest outline point."""
    for st in states:
        b = st['box']
        if not (b[0] <= lon <= b[1] and b[2] <= lat <= b[3]): continue
        odd = False
        for ring in st['p']:
            j = len(ring) - 1
            for i in range(len(ring)):
                (xi, yi), (xj, yj) = ring[i], ring[j]
                if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi: odd = not odd
                j = i
        if odd: return st['n']
    return min(states, key=lambda st: min((x - lon) ** 2 + (y - lat) ** 2 for ring in st['p'] for x, y in ring))['n']


# ---------------------------------------------------------------- the whole build
def main():
    global CACHE
    if len(sys.argv) != 2: sys.exit(__doc__)
    CACHE = sys.argv[1]; os.makedirs(CACHE, exist_ok=True)
    n = collections.Counter()

    # a, b. destination articles and their text
    art, tree = list_articles(), set(tree_articles())
    text, _ = fetch_wikitext(art)
    more, _ = fetch_wikitext(sorted(tree - set(art) - set(text)))
    text.update(more)
    print(f'a. {len(art)} titles from Wikidata, {len(tree)} in the Wikivoyage hierarchy under India, {len(text)} pages fetched', flush=True)
    dest = {}
    for t in sorted(text):
        ty, a = article_type(text[t]), art.get(t)
        if ty and ty not in DEST: n['articles left out: ' + ty] += 1; continue
        if t not in tree and (a is None or a['multi']): n['articles left out: not only in India'] += 1; continue
        dest[t] = {'type': ty, 'pts': [p for p in (article_point(text[t]), a and a['pt']) if p]}
    for t, a in dest.items():                                   # a city district without coordinates uses its city's
        if not a['pts'] and '/' in t and t.split('/')[0] in dest: a['pts'] = dest[t.split('/')[0]]['pts']
    n['destination articles'] = len(dest); n['destination articles without coordinates'] = sum(1 for a in dest.values() if not a['pts'])

    # b. listings
    L = [l for t in dest for l in listings(t, text[t])]
    n['listings parsed'] = len(L); n['listings parsed: see'] = sum(1 for l in L if l['kind'] == 'see'); n['listings parsed: do'] = n['listings parsed'] - n['listings parsed: see']

    # f. Wikidata sights
    trees = {k: closure(q) for k, q in {**WANTED, **EXCLUDED}.items()}
    sights = set()
    for k, q in WANTED.items(): sights |= class_items(q, trees[k])
    for k, q in WANTED_DIRECT.items(): sights |= class_items(q, {q}, True)
    sights |= unesco_items()
    det = details(sights | {l['q'] for l in L if l['q']})
    n['Wikidata sights found (India, coordinates, English Wikipedia)'] = len(sights)
    wanted = (set().union(*(trees[k] for k in WANTED)) | set(WANTED_DIRECT.values()) | {UNESCO}) - set(NOT_SIGHTS.values())
    weak = ((trees['tourist attraction'] | trees['tourist destination']) - set().union(*(trees[k] for k in WANTED if not k.startswith('tourist')))) | set(WEAK.values())
    hard = set().union(*(trees[k] for k in HARD)) - wanted
    soft = set().union(*(trees[k] for k in SOFT)) - wanted
    classes = [(k, set().union(*(closure(q) for q in roots))) for k, roots in KINDS]

    def sight(d):
        """Is this Wikidata item a sight to add on its own?"""
        ts = set(d['type']) - set(NOT_SIGHTS.values())
        if not ts & wanted and UNESCO not in d['her'] or ts & set(GONE.values()): return False
        if ts & hard: return False
        return not ts & soft or bool(ts & wanted - weak)

    def item_of(l):
        """The Wikidata item a listing names, unless it is not a place (a person, a list, an item with no place data)."""
        d = det.get(l['q'])
        if not d or set(d['type']) & NOT_PLACES or not (d['pt'] or d['country']): return None
        if d['country'] and 'Q668' not in d['country'] and l['pt'] and d['pt'] and min(km(l['pt'], p) for p in d['pt']) > 25: return None
        return d

    # c, d. coordinates and sanity checks
    rows = []
    for l in L:
        if not l['name']: n['listings dropped: no name'] += 1; continue
        if LODGING.search(l['name']): n['listings dropped: a place to stay or eat'] += 1; continue
        d = item_of(l) if l['q'] else None
        if l['q'] and not d: n['listing links not used: item is not a place'] += 1
        a, why, pt = dest[l['art']], '', None
        for p in ([tuple(l['pt'])] if l['pt'] else []) + (d['pt'] if d else []):
            bad = 'outside the India box' if not in_box(p) else 'over 80 km from the article' if a['pts'] and a['type'] not in WIDE and min(km(p, r) for r in a['pts']) > FAR_KM else ''
            if not bad: pt = p; break
            why = why or bad
        if not pt: n['listings dropped: ' + (why or 'no coordinates')] += 1; continue
        if not l['pt'] or pt != tuple(l['pt']): n['listings with coordinates taken from Wikidata'] += 1
        if l['pt'] and d and d['pt'] and min(km(l['pt'], p) for p in d['pt']) > 25: n['listings over 25 km from their Wikidata item (kept, doubtful)'] += 1
        rows.append({'name': l['name'], 'alt': l['alt'], 'pt': pt, 'wv': l['art'], 'do': l['kind'] == 'do', 'q': l['q'] if d else '',
                     'desc': cut(clean(l['content']), 200), 'hours': cut(clean(l['hours']), 60), 'price': cut(clean(l['price']), 60),
                     'img': l['img'], 'un': l['un'], 'wp': '' if d else l['wp']})
    n['listings kept (name and coordinates)'] = len(rows)

    # g. listings without an item id: by Wikipedia title, else by name within 400 m
    by_wp = {d['wp']: q for q, d in det.items() if d['wp']}
    grid = Grid()
    for q in sorted(sights):
        d = det[q]
        if sight(d) and d['pt']: grid.add(d['pt'][0], q)
    for r in rows:
        if r['q']: continue
        if r['wp'] in by_wp: r['q'] = by_wp[r['wp']]; n['listings joined by Wikipedia title'] += 1; continue
        near = sorted((dist, q) for dist, q in grid.near(r['pt'], 0.4)
                      if any(similar(a, b) for a in (r['name'], r['alt']) if a for x in (det[q]['label'], det[q]['wp']) if x for b in {x, short(x)}))
        if near: r['q'] = near[0][1]; n['listings joined by name within 400 m'] += 1
    n['listings with a Wikidata item'] = sum(1 for r in rows if r['q'])

    # h. one row per Wikidata item
    rich = lambda r: len(r['desc']) + 50 * bool(r['img']) + 20 * bool(r['hours']) + 20 * bool(r['price'])

    def merge(keep, r):
        for f in ('desc', 'hours', 'price', 'img', 'alt'): keep[f] = keep[f] or r[f]
        keep['un'] = keep['un'] or r['un']

    same = collections.defaultdict(list)
    for r in rows:
        if r['q']: same[r['q']].append(r)
    for q, rs in same.items():
        names = [x for x in (det[q]['label'], det[q]['wp']) if x]
        rs.sort(key=lambda r: (not any(similar(r['name'], x) or similar(r['name'], short(x)) for x in names), -rich(r)))
        for r in rs[1:]:
            if similar(r['name'], rs[0]['name']) or any(similar(r['name'], x) or similar(r['name'], short(x)) for x in names) or km(r['pt'], rs[0]['pt']) <= 0.3:
                merge(rs[0], r); r['dead'] = True; n['duplicates removed: same Wikidata id'] += 1
            else: r['q'] = ''; n['listings sharing an item with another, kept without it'] += 1
    rows = [r for r in rows if not r.get('dead')]

    # Wikidata-only sights
    used = {r['q'] for r in rows if r['q']}
    for q in sorted(sights - used, key=lambda q: int(q[1:])):
        d = det[q]
        if not sight(d): n['Wikidata sights left out: settlement, business, school, hospital, station or not a sight'] += 1; continue
        pts = [p for p in d['pt'] if in_box(p)]
        if not pts: n['Wikidata sights left out: no coordinates in the India box'] += 1; continue
        name = d['label'] if re.search('[A-Za-z]', d['label']) else d['wp']
        rows.append({'name': clean(name), 'alt': '', 'pt': pts[0], 'wv': '', 'do': False, 'q': q, 'desc': '', 'hours': '', 'price': '', 'img': '', 'un': False, 'wp': ''})
    for r in rows:
        d = det.get(r['q']); r['sl'] = d['sl'] if d else 0; r['types'] = d['type'] if d else []
        if d:
            r['wp'] = d['wp']; r['img'] = r['img'] or (d['img'][0] if d['img'] else '')
            r['un'] = bool(r['un'] or UNESCO in d['her'] or UNESCO in d['type'])
            r['desc'] = r['desc'] or cut(cap(clean(d['desc'])), 200)

    # h. same name within 300 m; then the headline places
    rows.sort(key=lambda r: (not r['wv'], -rich(r), r['name'], r['pt']))
    grid, kept = Grid(), []
    for r in rows:
        twin = [x for _, x in grid.near(r['pt'], 0.3) if norm(x['name']) == norm(r['name'])]
        if twin: merge(twin[0], r); n['duplicates removed: same name within 300 m'] += 1; continue
        grid.add(r['pt'], r); kept.append(r)
    rows, gone = [], []
    places = headline_places()
    for r in kept:
        hit = ''
        names = [x for x in (r['name'], r['alt'], det[r['q']]['label'] if r['q'] else '', r['wp']) if x]
        for pid, pname, lat, lon in places:
            dist = km(r['pt'], (lat, lon))
            if dist <= 30 and any(same_place(a, pname, dist <= 0.4) for a in names): hit = pid; break
        hit = hit or HEADLINE_SAME.get(r['q']) or HEADLINE_SAME.get(r['wv'] + '|' + r['name'], '')
        if hit: gone.append((r['name'], hit)); continue
        rows.append(r)
    n['rows removed: one of the headline places'] = len(gone)

    # i, j. kind and score; g. the sitelink threshold for Wikidata-only rows
    for r in rows:
        r['kind'] = kind_of(r['name'], r['types'], r['do'], classes); r['score'] = score_of(r)
        if r['kind'] == 'other' and r['un']: r['kind'] = 'monument'          # a World Heritage Site of no other kind is a historic site
    rows.sort(key=lambda r: (-r['score'], r['name'], r['pt']))
    line = lambda r: js([r['name'], round(r['pt'][0], 4), round(r['pt'][1], 4), r['kind'], r['score'], r['desc'], r['wv'],
                         int(r['q'][1:]) if r['q'] else 0, r['wp'], r['hours'], r['price'], r['img'], 1 if r['un'] else 0])
    for least in range(1, 400):
        out = [r for r in rows if r['wv'] or r['sl'] >= least]
        body = ',\n'.join(line(r) for r in out)
        if len(out) <= MAX_ROWS and len(body.encode()) < MAX_BYTES - 4000: break
    n['Wikidata-only sights below the sitelink threshold'] = len(rows) - len(out)
    with open(os.path.join(ROOT, 'assets', 'india.json'), encoding='utf-8') as f: states = json.load(f)['states']
    for st in states:
        xs, ys = [x for ring in st['p'] for x, y in ring], [y for ring in st['p'] for x, y in ring]
        st['box'] = (min(xs), max(xs), min(ys), max(ys))
    per = collections.Counter({st['n']: 0 for st in states})
    for r in out: per[state_of(states, r['pt'][0], r['pt'][1])] += 1
    thin = ', '.join(f'{k} {v}' for k, v in sorted(per.items(), key=lambda kv: kv[1]) if v < 60)
    built = time.strftime('%Y-%m-%d', time.gmtime())
    meta = {'built': built, 'count': len(out), 'wikivoyage': sum(1 for r in out if r['wv']), 'wikidataOnly': sum(1 for r in out if not r['wv']),
            'minSitelinks': least, 'incomplete': [
                f"Wikivoyage: {n['listings dropped: no coordinates']} See/Do listings have no coordinates and are left out",
                'Wikivoyage: {{marker}} entries and articles that are itineraries, travel topics, airports or stations are not read',
                'Wikidata: only items with coordinates and an English Wikipedia article; no OpenStreetMap or tourism-board data',
                'Image file names from Wikivoyage listings and Wikipedia titles typed in listings are not checked',
                'Coverage follows how much Wikivoyage and Wikipedia editors wrote. Fewest places: ' + thin]}
    head = f"""// Local places worth visiting all over India: the layer under the headline places of js/places.js.
// Written by tools/bake_local.py on {built}: do not edit by hand.
// Sources: See and Do listings of English Wikivoyage destination articles (text and names, CC BY-SA 4.0,
//          https://en.wikivoyage.org, the article of each row is its wv field) and Wikidata (CC0) sights in India that
//          have coordinates and an English Wikipedia article. Images are file names on Wikimedia Commons, each under its
//          own licence.
// Row:     [name, lat, lon, kind, score, desc, wv, q, wp, hours, price, img, un]
//          kind  monument | worship | museum | nature | view | water | beach | wild | fun | other
//          desc  Wikivoyage listing text (200 characters at most), else the Wikidata description
//          wv    Wikivoyage article title; q  Wikidata id without the Q (0: none); wp  English Wikipedia title
//          hours, price  from the Wikivoyage listing; img  Commons file name; un  1: UNESCO World Heritage Site
// Score:   30 if from a Wikivoyage listing + min(50, round(12 * ln(1 + Wikidata sitelinks))) + 10 if it has an image
//          + 10 if UNESCO World Heritage. Rows are sorted by score, highest first.
// Wikidata-only rows need at least minSitelinks sitelinks.
export const LOCAL_META = {json.dumps(meta, ensure_ascii=False)};
export const LOCAL = [
"""
    path = os.path.join(ROOT, 'js', 'local.js')
    with open(path, 'w', encoding='utf-8') as f: f.write(head + body + '\n];\n')

    for k in sorted(n): print(f'{n[k]:7d}  {k}')
    print(f"{len(out):7d}  rows written ({meta['wikivoyage']} from Wikivoyage, {meta['wikidataOnly']} Wikidata only, at least {least} sitelinks)")
    kinds = collections.Counter(r['kind'] for r in out)
    print('         by kind: ' + ', '.join(f'{k} {v}' for k, v in kinds.most_common()))
    print('         by state: ' + ', '.join(f'{k} {v}' for k, v in per.most_common()))
    print('         removed as headline places: ' + '; '.join(f'{a} ({b})' for a, b in sorted(gone)))
    print(f'{os.path.getsize(path):7d}  bytes in {path}; requests: {dict(STATS)}')


if __name__ == '__main__':
    main()
