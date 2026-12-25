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

With --wide the list is widened so that far fewer real places are left out. Everything above stays as it is, and
  k. the Wikidata sights of step f are also taken without an English Wikipedia article, and so is everything in India
     with coordinates and a heritage designation (P1435: protected monuments of the centre, the states and the cities),
     whatever its type, unless it is of a type always left out. A row needs an English label (en, else en-gb, en-in);
     the items without one are counted. Of two such items with the same name within 400 m the better known stays
     (a row from a listing, else the item with a Wikipedia article, else more sitelinks);
  l. a See/Do listing without coordinates joins the row it clearly names: the row of the Wikidata item or Wikipedia
     article typed in it, else the one row or sight within 30 km of its article with the same words in its name (see
     same_words; if places elsewhere in India carry the name too, within 10 km). The row keeps its own position;
  m. the other listings without coordinates become rows AT THE POINT OF THEIR ARTICLE when that is a city, town,
     district or park article with coordinates of its own that agree within 10 km with those of its Wikidata item.
     Such a row names the article in its 14th field, at (the last part of the title for a district such as
     "Mumbai/South"); on every other row of a --wide file at is "". A 15th field, from, says where the description of
     a row comes from: "v" a Wikivoyage listing, "d" the Wikidata item, "" there is none.
     Positions are never spread, shifted or guessed. Listings of region articles and of articles without a sound
     point are still left out, and counted, and so are those whose name fits more than one row nearby;
  n. rows of the plain build are not lost: a listing row gains the id of an item only --wide knows when the two have
     the same name within 400 m (same_name, stricter than step g), but it is never merged away or taken for a headline
     place because of that item; where the names are only similar the item becomes a row of its own;
  o. no sitelink threshold unless the file would pass 60,000 rows or 9 MB; LOCAL_META says wide: true, counts the rows
     that stand at their article's point (atTown) and the rows without an English Wikipedia article (noArticle), and
     lists what is still missing;
  p. the rules of 2026-12-25 (see "p. --wide: the rules" below) leave out, among the rows only --wide has, what is not a
     place a visitor can go to, a duplicate or a pin that is plainly wrong, and nothing because little is known about
     it: sea features, single graves and catalogue items without a heritage designation, events, lists and rows abroad,
     the second of two rows for one sight, and of the rows that stand at their article's point the events, the bare
     activities, the rows named like the town, those whose text puts them 10 km or more away and those repeated under
     a neighbouring article. For a row made from a Wikidata item the type decides the kind before a word in the name
     does. LOCAL_META.rules counts each rule; --drops lists the rows left out.
Wikidata could not answer two of the --wide questions within its 60 s limit when this was written (the whole class
trees of "monument" and "shrine", and all heritage items of India at once). The trees are then asked 40 classes at a
time and the heritage items 40 designations at a time (each designation that is India's or names no country); a group
that times out is halved, a single class or designation is asked three times and then named in the output and in
LOCAL_META as missing. With --wide a query that timed out leaves an empty .timeout file beside the cache, so that a
second run asks nothing at all; delete those files with the cache to ask again.

Sources: English Wikivoyage (https://en.wikivoyage.org, CC BY-SA 4.0) through its API, and Wikidata (CC0) through the
Wikidata Query Service. Every raw response is kept in the cache folder, so a second run makes no requests; delete the
folder to fetch fresh data. Requests carry a plain User-Agent, never more than four run at once, and HTTP 429/503 and
maxlag answers are waited out and retried.

Run: python3 tools/bake_local.py <cache folder> [--wide] [--out <file>] [--sources <file>] [--drops <file>]
     (needs node, to read js/places.js)
     --out      write there, not to js/local.js (then clean it with: node tools/clean_local.mjs <file>)
     --sources  also write, for people who review the rows, a JSON file {"<q>|<name>|<lat>|<lon>": {src, ...}} that says
                where each row comes from: wikivoyage, wikidata (the plain build), wikivoyage-at-town, wikivoyage-matched,
                wikidata-no-enwiki, wikidata-heritage; with the listings a row took in (took) and, for a row with a
                Wikidata item, the item's name, sitelinks, types and heritage designations
     --drops    with --wide: also write a JSON list of the rows the rules left out: [{key, name, rule, why}]
"""
import collections, concurrent.futures as cf, difflib, gzip, hashlib, html, json, math, os, random, re, subprocess, sys
import threading, time, unicodedata, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'india-3d-travel-map/1.0 (open-data build script)'
WV_API = 'https://en.wikivoyage.org/w/api.php'
WDQS = 'https://query.wikidata.org/sparql'
MAX_PARALLEL = 4            # never more than four requests at once, all hosts together
CACHE = None                # set in main()
REMEMBER = False            # set in main() with --wide: remember the queries that timed out (see sparql)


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


def sparql(query, tries=1):
    """One Wikidata Query Service call; returns the bindings as plain dicts {var: value}.
    With REMEMBER (--wide) a query that timed out leaves an empty <cache name>.timeout file in the cache folder, so a
    later run does not ask it again; before that it is asked `tries` times in all, with a pause in between."""
    path = cache_path('sparql', WDQS, {'query': query, 'format': 'json'}); mark = path[:-5] + '.timeout'
    if REMEMBER and os.path.exists(mark) and not os.path.exists(path):
        STATS['timeouts remembered'] += 1; raise SparqlTimeout('timed out in an earlier run')
    for attempt in range(tries):
        try:
            raw = fetch('sparql', WDQS, {'query': query, 'format': 'json'}, post=True, accept='application/sparql-results+json')
            try: rows = json.loads(raw)['results']['bindings']
            except ValueError:                                 # a result cut short by the 60 s limit is not valid JSON
                os.remove(path); raise SparqlTimeout('truncated result')
            return [{k: v['value'] for k, v in r.items()} for r in rows]
        except SparqlTimeout:
            if REMEMBER: STATS['sparql timeouts'] += 1          # (counted with --wide only: the plain build prints as before)
            if attempt + 1 < tries: HOSTS['query.wikidata.org'].hold(20 * (attempt + 1)); continue
            if REMEMBER: open(mark, 'w').close()
            raise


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


BOLD = re.compile(r"'''(.+?)'''")
VERB = re.compile(r"\b(?:is|are|was|were|lies|has|have|had|can|refers|means|serves|stands|sits|offers|covers|consists|comprises|forms|houses)\b|\n\n|\. ")


def also_named(text):
    """The names an article gives its place in bold before the first verb of its opening sentence: 'Shimoga' and
    'Shivamogga', 'Kozhikode' and 'Calicut'. (--wide, rule 10: a listing may give its distance from either.)"""
    lead = re.split(r'\n==', text, maxsplit=1)[0]
    lead = re.sub(r'\{\{[^{}]*\}\}|<!--.*?-->|\[\[(?:File|Image):[^\]]*\]\]', ' ', lead, flags=re.S | re.I)
    m = BOLD.search(lead)
    if not m: return []
    out = []
    for x in BOLD.findall(VERB.split(lead[m.start():], maxsplit=1)[0]):
        x = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', x); x = re.sub(r'\[https?://\S+\s+([^\]]*)\]', r'\1', x).strip(" ,.;:'")
        if len(norm(x)) >= 3 and x not in out: out.append(x)
    return out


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
                    'where': f.get('directions', ''),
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


# --wide: the same without the English Wikipedia article
SIGHT_WIDE = """SELECT DISTINCT ?item WHERE {
  %s
  ?item wdt:P17 wd:Q668 .
  FILTER EXISTS { ?item wdt:P625 [] }
}"""
MISSED = []                                                # --wide: the classes and designations Wikidata would not answer for


def in_groups(form, pattern, ids, what=''):
    """Items for a long list of classes or designations, asked 40 at a time; a group that times out is halved. A single
    one that times out stops the build; with --wide (`what` given) it is asked three times, then noted in MISSED."""
    out, todo = set(), [ids[i:i + 40] for i in range(0, len(ids), 40)]
    while todo:
        part = todo.pop()
        try: out |= {qid(r['item']) for r in sparql(form % (pattern % ' '.join('wd:' + c for c in part)), 3 if what and len(part) == 1 else 1)}
        except SparqlTimeout:
            if len(part) > 1: todo += [part[:len(part) // 2], part[len(part) // 2:]]
            elif not what: raise
            else: MISSED.append((what, part[0]))
    return out


def class_items(root, classes, direct=False, form=SIGHT, what=''):
    """Items in India with coordinates and an English Wikipedia article whose type is the class or a subclass.
    One query for the whole class tree; if that times out, the tree is split into groups of classes, then halved.
    With --wide the form is SIGHT_WIDE (no article needed) and `what` names the class in MISSED if it cannot be had."""
    if direct: return {qid(r['item']) for r in sparql(form % ('?item wdt:P31 wd:%s .' % root))}
    try: return {qid(r['item']) for r in sparql(form % ('?item wdt:P31/wdt:P279* wd:%s .' % root))}
    except SparqlTimeout: STATS['split'] += 1
    return in_groups(form, 'VALUES ?t { %s } ?item wdt:P31 ?t .', sorted(classes), what)


def unesco_items():
    return {qid(r['item']) for r in sparql(SIGHT % ('?item wdt:P1435 wd:%s .' % UNESCO))}


def heritage_items():
    """--wide: items in India with coordinates and any heritage designation (P1435), whatever their type.
    Asked as one query this passes the 60 s limit of the query service (tried on 2026-12-25), so it is split by
    designation: one query lists every designation in use with its own country (P17), and the items are then asked
    for, 40 designations at a time, for those whose country is India or not stated (World Heritage, Ramsar and other
    international lists, and the many city and state lists that name no country). A designation of another country
    alone is not asked about. Returns (items, number of designations asked about)."""
    rows = sparql("""SELECT ?d ?c WHERE {
  { SELECT DISTINCT ?d WHERE { [] wdt:P1435 ?d } }
  OPTIONAL { ?d wdt:P17 ?c }
}""")
    country = collections.defaultdict(set)
    for r in rows: country[qid(r['d'])].update([qid(r['c'])] if r.get('c') else [])
    ask = sorted((d for d, c in country.items() if re.fullmatch(r'Q\d+', d) and (not c or 'Q668' in c)), key=lambda q: int(q[1:]))
    return in_groups(SIGHT_WIDE, 'VALUES ?d { %s } ?item wdt:P1435 ?d .', ask, 'heritage designation'), len(ask)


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


# --wide: the label and description in English, else British or Indian English; the label for all languages ("mul") is
# fetched only to count the items that have no English label but would have a name.
ENGLISH = ('en', 'en-gb', 'en-in')
DETAIL_WIDE = DETAIL.replace('FILTER(LANG(?v) = "en") BIND("label" AS ?p)', 'FILTER(LANG(?v) IN ("en", "en-gb", "en-in", "mul")) BIND(CONCAT("label ", LANG(?v)) AS ?p)') \
                    .replace('FILTER(LANG(?v) = "en") BIND("desc" AS ?p)', 'FILTER(LANG(?v) IN ("en", "en-gb", "en-in")) BIND(CONCAT("desc ", LANG(?v)) AS ?p)')


def details(ids, wide=False):
    """{id: {label, desc, pt: [(lat, lon)], sl, wp, img: [file names], her: [ids], type: [ids], country: [ids]}}
    With wide: label and desc in the first of ENGLISH the item has, mul: its label for all languages; a group of
    items that times out is halved and asked again (a single item is asked three times, then the build stops)."""
    ids = sorted(set(ids), key=lambda q: int(q[1:]))
    groups = [ids[i:i + 150] for i in range(0, len(ids), 150)]
    out = {q: {'label': '', 'desc': '', 'pt': [], 'sl': 0, 'wp': '', 'img': [], 'her': [], 'type': [], 'country': []} for q in ids}

    def ask(g):
        if not wide: return sparql(DETAIL % ' '.join('wd:' + q for q in g))
        try: return sparql(DETAIL_WIDE % ' '.join('wd:' + q for q in g), 3 if len(g) == 1 else 1)
        except SparqlTimeout:
            if len(g) == 1: raise
            return ask(g[:len(g) // 2]) + ask(g[len(g) // 2:])

    for rows in pmap(ask, groups, 3):
        some = collections.defaultdict(dict)
        for r in sorted(rows, key=lambda r: (r['item'], r['p'], r['v'])):
            d, p, v = out[qid(r['item'])], r['p'], r['v']
            if p in ('label', 'desc', 'wp'): d[p] = v
            elif p == 'sl': d['sl'] = int(v)
            elif p == 'pt':
                if point(v): d['pt'].append(point(v))
            elif p == 'img': d['img'].append(urllib.parse.unquote(v.rsplit('/', 1)[1]).replace('_', ' '))
            elif ' ' in p: some[qid(r['item'])][p] = v             # wide: 'label en-gb', 'desc en', ...
            elif v.startswith('http://www.wikidata.org/entity/Q'): d[p].append(qid(v))
        for q, s in some.items():
            for f in ('label', 'desc'): out[q][f] = next((s[f + ' ' + lang] for lang in ENGLISH if s.get(f + ' ' + lang, '').strip()), '')
            out[q]['mul'] = s.get('label mul', '')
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
MAX_ROWS_WIDE, MAX_BYTES_WIDE = 60000, 9000000              # --wide: no sitelink threshold unless the file would pass these
NATURAL = {'Q19683138', 'Q124314410', 'Q1139892'}           # designations of nature, not of monuments: Ramsar site, geological heritage site, Important Bird Area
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
    """Points in cells of 0.02 degrees (about 2 km), to find what lies within a few hundred metres.
    With cell 0.5 (44 km or more each way anywhere in India) it finds what lies within 30 km."""
    def __init__(self, cell=0.02): self.cells, self.cell = collections.defaultdict(list), cell

    def add(self, pt, x): self.cells[(int(pt[0] // self.cell), int(pt[1] // self.cell))].append((pt, x))

    def near(self, pt, radius):
        a, b = int(pt[0] // self.cell), int(pt[1] // self.cell)
        return [(km(pt, p), x) for i in (a - 1, a, a + 1) for j in (b - 1, b, b + 1) for p, x in self.cells.get((i, j), ()) if km(pt, p) <= radius]


# --wide: listings without coordinates. A listing may join a row found by name alone only when the two names are
# the same words and one of them says which place it is. These words do not (kinds of sight and things to do, gods
# and saints with temples and churches in every town, the names given to parks and roads everywhere, and words such
# as old, new, city and government), so they must be there on both sides, letter for letter.
GENERIC = FILLER | WHAT | set(SAME) | set(SAME.values()) | set(
    'shiva shiv siva mahadev mahadeva shankar shankara ishwar ishwara eshwara hanuman anjaneya maruti ganesh ganesha '
    'ganapati ganapathi ganpati vinayaka vinayagar krishna rama ram vishnu durga kali devi mata maa amman bhagavathi '
    'bhagavathy lakshmi laxmi narayan narayana jagannath murugan subramanya subrahmanya ayyappa balaji venkateswara '
    'sai baba radha jain jaina buddha buddhist hindu sikh muslim christian catholic jama jami juma jumma idgah swami '
    'swamy lord holy sacred mary marys thomas george georges joseph josephs john johns peter peters paul pauls francis '
    'xavier xaviers anthony anthonys antony antonys sebastian sebastians orthodox jacobite syrian marthoma csi baptist '
    'methodist lutheran anglican presbyterian pentecostal protestant evangelical digambar digambara shwetambar parish '
    'city town village old new big small great grand main central state district government govt national municipal '
    'public royal local heritage ancient historic historical famous north south east west upper lower '
    'gandhi nehru indira rajiv mahatma ambedkar netaji subhash shivaji vivekananda '
    'view viewpoint sunset sunrise rock rose children childrens deer bird botanical zoological science art arts war '
    'tribal archaeological clock hall road street bazaar bazar mall chowk square circle house bhavan bhawan club complex '
    'area site place ruins tank kund sagar sarovar talab math mutt picnic spot water boating boat ride trek trekking '
    'walk festival fair mela shopping safari'.split())
NEAR_KM = 30                                               # a row this near the article may be the listing's place
TOWN_KM = 10                                               # a row this near is in the town itself: enough for a name used elsewhere in India too
AGREE_KM = 10                                              # an article's two points (its own, Wikidata's) must agree this well
TOWN = ('city', 'district', 'park', 'ruralarea')           # articles small enough for "somewhere in or around it"


WORDS_OF, ALIKE = {}, {}


def alike(x, y):
    """Two distinctive words that are the same but for a letter or two of spelling (numbers must be the same)."""
    if (x, y) not in ALIKE:
        m = difflib.SequenceMatcher(None, x, y, False)
        ALIKE[x, y] = x.isalpha() and y.isalpha() and not {x, y} & GENERIC and m.real_quick_ratio() >= 0.85 and m.quick_ratio() >= 0.85 and m.ratio() >= 0.85
    return ALIKE[x, y]


def same_words(a, b):
    """Do two names say the same place by their words alone? Filler apart (the, of, sri), every word of each must be
    in the other: the same word, or for a distinctive word (not in GENERIC) all but the same spelling; and one such
    pair must be distinctive words of three letters or more. 'Kaithal Fort' is 'Kaithal Qila' and 'Arunachaleswara
    Temple' is 'Arunachalesvara Temple'; 'Shiva Temple' could be anywhere; 'Kala Ghoda Festival' is not 'Kala Ghoda
    Statue', 'Thenmala' is not 'Thenmala Dam' and 'Mysore Palace' is not 'Mysore Palace Sound and Light Show'."""
    for x in (a, b):
        if x not in WORDS_OF: WORDS_OF[x] = tuple(w for w in norm(x).split() if w not in FILLER)
    wa, wb = WORDS_OF[a], WORDS_OF[b]
    if not (all(any(x == y or alike(x, y) for y in wb) for x in wa) and all(any(x == y or alike(x, y) for x in wa) for y in wb)): return False
    return any(len(x) >= 3 and x.isalpha() and x not in GENERIC and y not in GENERIC and (x == y or alike(x, y)) for x in wa for y in wb)


KIND_WORDS = WHAT | {'complex', 'group', 'center'}


def same_name(a, b):
    """Stricter than similar(), for giving a row of the plain build the item of a sight only --wide knows. What is left
    of the two names without filler and without the words for kinds of place (temple, fort, lake, complex) must be the
    same but for spelling and word breaks, and numbers must be the same. 'Jahaj Mahal' is 'Jahaz Mahal', 'Sitaram
    Temple' is 'Sita Ram Temple' and 'Hauz Khas Fort' is 'Hauz Khas Complex'; 'Kapu Beach' is not 'Kapu Lighthouse',
    'Rewa Kund' is not 'Ruins in the west of Rewa kund' and 'Geology Museum' is not 'Indian Statistical Institute
    Geology Museum' (similar() takes these three pairs: it lets one name hold more words than the other)."""
    wa, wb = ([w for w in norm(x).split() if w not in FILLER] for x in (a, b))
    numbers = lambda ws: sorted(w for w in ws if w.isdigit() or re.fullmatch('[ivx]+', w))
    if numbers(wa) != numbers(wb): return False
    ca, cb = ([w for w in ws if w not in KIND_WORDS] for ws in (wa, wb))
    if not ca or not cb: return sorted(wa) == sorted(wb)
    return sorted(ca) == sorted(cb) or difflib.SequenceMatcher(None, ''.join(ca), ''.join(cb), False).ratio() >= 0.8


# ---------------------------------------------------------------- p. --wide: the rules
# Decided on 2026-12-25 by the people who read the first wide build. The bar for leaving a row out is "not a place a
# visitor can go to, a duplicate, or a pin that is plainly wrong", never "little is known about it". A row the plain
# build has is never left out. LOCAL_META.rules counts what each rule left out or changed, under the rule's number and
# name; --drops lists the rows left out. Type ids below were read off the rows of that build.
SEA_TYPES = {'Q184358': 'a reef', 'Q28337': 'a shoal'}
SEA_WORDS = set('reef reefs shoal shoals sand sands bank banks flat flats cay cays bar rocks'.split())
ISLAND, GRAVE = 'Q23442', 'Q173387'                         # islands are left to a later pass by position; so are passes
CATALOGUE = {'Q1640824': 'an inscription', 'Q860861': 'a sculpture', 'Q4817': 'a column', 'Q36794': 'a door', 'Q22731': 'a stone',
             'Q1133673': 'a corner stone'}
NOT_A_PLACE = {'Q132241': 'a festival', 'Q868557': 'a music festival', 'Q11483816': 'an annual event', 'Q5151': 'a month',
               'Q785745': 'a locomotive', 'Q13406463': 'a list'}
# Rows in another country though inside the box, found by reading the rows that lie outside the outline of India.
EVENTS = 'Q132241'                                          # festival: every class under it is an event
ELSEWHERE = re.compile(r'[A-Za-z -]+ in (?:Germany|Pakistan|Nepal|Bangladesh|China|Bhutan|Sri Lanka|Myanmar)')    # 'Building in Germany' on four buildings of Fatehpur Sikri
ROCK_CUT = ('Q11587139', 'Q839954')                         # rock-cut architecture stands under caves in Wikidata; for the kind it is an archaeological site
ABROAD = {'Q34882073': 'at Karachi, Pakistan', 'Q26788328': 'in Tibet', 'Q68093718': 'at Lalitpur, Nepal', 'Q68094740': 'at Kathmandu, Nepal'}
LAGOON = re.compile(r'Lagoon in (?:[A-Z][A-Za-z .&-]+, )?India')         # the gazetteer's phrase for what are mostly inland tanks
PHONE = re.compile(r'\s*\+?\d[\d\s().-]{7,}\d')


def key_of(r):
    """The key of a row as data/local_review.json writes it: q|name|lat|lon, the numbers as JavaScript prints them."""
    num = lambda v: str(int(v)) if v == int(v) else repr(v)
    return f"{int(r['q'][1:]) if r['q'] else 0}|{r['name']}|{num(round(r['pt'][0], 4))}|{num(round(r['pt'][1], 4))}"


def on_land(states, lat, lon):
    """Is the point inside one of the outlines of assets/india.json (each with its box)?"""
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
        if odd: return True
    return False


def sea_side(lat, lon):
    """Off the outlines, is this the sea and not a neighbouring country? South of 21.4 N there is no land border;
    north of it the sea is the Arabian Sea off Gujarat and the head of the Bay of Bengal."""
    return lat < 21.4 or (lon < 73.0 and lat < 23.6) or (86.8 < lon < 89.3 and lat < 21.95)


def by_the_sea(states, pt, d=20):
    """Is the point in the sea or within d km of it? Sixteen directions, at d/2 and d km; a point off the outlines
    counts as sea only if the point 6 km further out is off them too (the outlines leave slivers between states)."""
    lat, lon = pt
    if not on_land(states, lat, lon): return sea_side(lat, lon)
    for k in range(16):
        a = 2 * math.pi * k / 16; dy, dx = math.cos(a) / 111.32, math.sin(a) / (111.32 * math.cos(math.radians(lat)))
        for r in (d / 2, d):
            if not on_land(states, lat + r * dy, lon + r * dx) and not on_land(states, lat + (r + 6) * dy, lon + (r + 6) * dx) and sea_side(lat + r * dy, lon + r * dx): return True
    return False


def india_states():
    """The outlines of assets/india.json, each with its box (lon west, lon east, lat south, lat north)."""
    with open(os.path.join(ROOT, 'assets', 'india.json'), encoding='utf-8') as f: states = json.load(f)['states']
    for st in states:
        xs, ys = [x for ring in st['p'] for x, y in ring], [y for ring in st['p'] for x, y in ring]
        st['box'] = (min(xs), max(xs), min(ys), max(ys))
    return states


# Words that tell two things apart when only one of two names has them: 'Old Aguada Lighthouse', 'Cenotaph of Kishore
# Singh's Wife', 'Guard House attached to Jodh Bai's Palace', 'Uttar Sitarampur Shitala Temple' (uttar: north).
APART = set('old new upper lower north south east west northeast northwest southeast southwest northern southern eastern western uttar dakshin '
            'paschim purba purva big small great little chhota chhoti bada bara badi junior senior wife queen rani maharani raja maharaja king son '
            'daughter mother father brother sister near attached front behind opposite below above beside between next outside inside within close '
            'towards adjacent adjoining remains ruins site compound'.split())
HONORIFIC = set('swamy swami lord ji'.split())               # not part of the name itself
FEATURE = set('lake falls river hill beach island peak pass valley reservoir cave'.split())      # 'Vishansar' is 'Vishansar Lake'


def one_name(a, b, feature=False):
    """Rule 6: one sight under two spellings? Numbers must be the same and no word of APART may stand in one name only.
    Then, filler apart, every word must have its partner in the other name: the same word, or for a distinctive word
    one beginning with the same letter and all but the same (alike), or two or three words of the other name written
    together ('Dharmashastha' and 'Dharma Sastha'). An honorific may be left over, and so may one word on each side
    if the two are close ('Diwan' and 'Dewan', 'Archaeological' and 'Archaeology'). With feature, 'Vishansar' is also 'Vishansar Lake'. A part after a comma may be missing in one name ('Lal Masjid' and
    'Lal Masjid, Tijara'). So 'Jaysagar Tank' is 'Joysagar Tank', but 'Kaleshwar Temple' is not 'Jaleshwar Temple',
    'Baunlat Shiv Temple' not 'Baunlat Hari Temple', 'Temple No. 5' not 'Temple No. 4', 'Makai Kothar' not 'Makai
    Gate' and 'Chak Borhanpur Maji Para Kali Temple' not 'Chak Borhanpur Adak Para Kali Temple'."""
    every = lambda x: [w for w in norm(x.replace('(', ' ').replace(')', ' ')).split() if w not in FILLER]
    numbers = lambda ws: sorted(w for w in ws if w.isdigit() or re.fullmatch('[ivx]+', w))
    fa, fb = every(a), every(b)
    if not fa or not fb or numbers(fa) != numbers(fb) or (set(fa) ^ set(fb)) & APART: return False

    def match(x, y):
        ra, rb = ([w for w in norm(s).split() if w not in FILLER] for s in (x, y))
        if not ra or not rb: return False
        ka, kb = set(ra) & KIND_WORDS, set(rb) & KIND_WORDS
        close = lambda u, v, least: u[0] == v[0] and difflib.SequenceMatcher(None, u, v, False).ratio() >= least
        for w in list(ra):                                      # word for word
            hit = w if w in rb else next((v for v in rb if v[0] == w[0] and alike(w, v)), None)
            if hit: ra.remove(w); rb.remove(hit)
        for one, other in ((ra, rb), (rb, ra)):                 # a word that is two or three words of the other name written together
            for w in list(one):
                run = next(((i, k) for k in (2, 3) for i in range(len(other) - k + 1) if close(w, ''.join(other[i:i + k]), 0.85)), None)
                if run: one.remove(w); del other[run[0]:run[0] + run[1]]
        ra, rb = ([w for w in ws if w not in HONORIFIC] for ws in (ra, rb))
        if feature and len(ra) + len(rb) == 1 and (ra + rb)[0] in FEATURE and not (kb if ra else ka): return True
        if len(ra) == 1 and len(rb) == 1: return close(ra[0], rb[0], 0.8)
        return not ra and not rb

    if match(a, b): return True
    (sa, ta), (sb, tb) = ((short(x), norm(x.partition(',')[2])) for x in (a, b))
    return (bool(ta) or bool(tb)) and match(sa, sb) and (not ta or not tb or match(ta, tb))


def same_sight(a, b):
    """Rule 8: do a row at its article's point and a row with coordinates up to 30 km away carry the same name? Both
    or neither must say what kind of place it is, in the same word ('Krishnagiri' is not 'Krishnagiri Museum'); what
    is left must be the same words, or begin with the same letter and be the same but for spelling ('Naganatha Temple'
    is not 'Galganatha Temple'); and similar() and same_name() must both agree."""
    for x in (a, b):
        if x not in WORDS_OF: WORDS_OF[x] = tuple(w for w in norm(x).split() if w not in FILLER)
    wa, wb = WORDS_OF[a], WORDS_OF[b]
    if not wa or not wb or {w for w in wa if w in KIND_WORDS} != {w for w in wb if w in KIND_WORDS} or (set(wa) ^ set(wb)) & APART: return False
    ca, cb = ([w for w in ws if w not in KIND_WORDS] for ws in (wa, wb))
    if not ca or not cb: return sorted(wa) == sorted(wb)
    if sorted(ca) != sorted(cb) and ''.join(ca)[0] != ''.join(cb)[0]: return False
    return similar(a, b) and same_name(a, b)


PHONE_WORD = re.compile(r'phone|call|contact|whatsapp|mobile|tel\b', re.I)       # as tools/clean_local.mjs looks for them
NO_TIMES = lambda t: re.sub(r'\b(1[0-9]|20)\d{2}\b', '', re.sub(r'\d{1,2}[:.]\d{2}', '', t))


def cut_phone(r):
    """Rule 12: cut a phone number from the text of a row ('Call +91 2762 282351 for rates' becomes 'Call for rates').
    Times and years are not numbers to cut. True if something was cut."""
    t = NO_TIMES(' '.join(r[f] for f in ('desc', 'hours', 'price')))
    if not (PHONE.search(t) and PHONE_WORD.search(t)): return False
    was = [r[f] for f in ('desc', 'hours', 'price')]
    for f in ('desc', 'hours', 'price'):
        r[f] = re.sub(r'\s{2,}', ' ', PHONE.sub(lambda m: '' if PHONE.fullmatch(NO_TIMES(m.group(0)).strip() or 'x') or PHONE.search(NO_TIMES(m.group(0))) else m.group(0), r[f])).strip()
    return was != [r[f] for f in ('desc', 'hours', 'price')]


# Rows that stand at the point of their article (at): which of them are no place.
EVENT = re.compile(r"\b(?:festivals?|fests?|fairs?|melas?|utsavs?|utsavam|mahotsavs?|mahotsavam|jatra|(?:rath |ratha )?yatra(?! niwas)|pujas?|poojas?|pooram|"
                   r"nercha|urs|uroos|carnivals?|anniversar(?:y|ies)|celebrations?|jayanti|tournaments?|marathons?|boat races?|new year|dasara|"
                   r"dussehra|dusshera|diwali|deepavali|holi|onam|pongal|(?:maha ?)?shivarath?ri|navarath?ri|navratri|ganesh chaturthi|kumbh|"
                   r"christmas|eid|muharram|thaipusam|vishu|bihu|lohri|baisakhi|teej|chhath|processions?|flower shows?|auspicious days?)\b", re.I)
VENUE = WHAT | set('ground grounds maidan hall mandap pandal cinema cinemas mall niwas bhavan bhawan complex center stadium chowk road street '
                   'bazaar area village point club manalpura manalpuram manappuram'.split())
ACTIVITY = set('trekking trek treks hiking hike hikes boating rafting kayaking canoeing shopping walk walks walking tour tours paragliding '
               'parasailing camping fishing angling cycling biking swimming surfing diving snorkelling snorkeling skiing photography '
               'birdwatching birding picnic picnics sightseeing massage massages yoga meditation ayurveda cruise cruises ride rides riding '
               'safari safaris excursion excursions climbing mountaineering watching sports activities scuba horseriding games stroll show '
               'shows programme'.split())
DOING = re.compile(r"(?:watch(?!\s*towers?\b)|enjoy|experience(?!\s+cent)|learn|play(?!\s*(?:area|arena|ground|zone|park|school|house|world|land)\b)|relax|"
                   r"participate|attend|join|get\s+(?:a|an|the|some)|visit\s+(?:a\s+|an\s+|the\s+)?(?:local|traditional|nearby)|see\s+(?:an?\s+|the\s+)?(?:[a-z]+\s+)?(?:films?|movies?))\b", re.I)
MOVING = set('ride drive swim trek walk climb take go hike cycle sail'.split())
TRANSPORT = set('bus train ferry boat jeep taxi auto rickshaw tram tonga cab bicycle bike jankar'.split())
RIDE, AWAY = set('ride rides trip trips tour tours journey'.split()), set('to from through across towards into along'.split())
AFTER = set('a an the on in at to into through across up towards with by from for around along'.split())
NO_PLACE = GENERIC | ACTIVITY | MOVING | TRANSPORT | AFTER | set(
    'nature jungle jungles forest forests mountain mountains night morning evening cultural guided elephant camel horse bullock cart bamboo '
    'coracle houseboat backwater backwaters sea local locals nearby bath dip and or one two three half full day days hour hours adventure '
    'arabian harbour harbor plantation plantations estate estates tea coffee spice quad paddy paddyfield field fields green pine kathakali '
    'dance music puppet light sound flower'.split())


def at_event(name):
    """'an event ...' if the name of an at row is a festival, fair or anniversary and not the ground or hall it is held in."""
    m = EVENT.search(name); words = norm(name).split()
    if not m or re.search(r'\bduring\b', name, re.I) or (words and words[-1] in VENUE): return ''
    return f'an event ("{m.group(0)}")'


def at_activity(name, town):
    """'an activity ...' if the name of an at row says something to do and names no place: 'Trekking', 'Nature Walk',
    'Boating on the backwaters', 'Watch the festivals', 'See a film', 'Ride a bus to Mysore'. A name with a word of its
    own stays ('Prashar Lake Trek', 'Swim in Machyal Lake'), and so does a thing ('Meditation Centre', 'Boat Club').
    town: the words of the article's title, which name no sight."""
    if DOING.match(name.strip()): return f'an activity ("{name.split()[0]} ...")'
    raw = [w for w in norm(name).split() if not w.isdigit()]
    words = [w for w in raw if w not in FILLER and w not in town]
    while words and words[-1] in ('one', 'two', 'three'): words.pop()
    if not words: return ''
    verb = words[0] in MOVING
    if verb and any(w in TRANSPORT for w in words[1:]): return 'an activity (a ride)'
    if any(a in TRANSPORT and b in RIDE and c in AWAY for a, b, c in zip(raw, raw[1:], raw[2:])): return 'an activity (a ride)'      # 'Jankar ride to Tirur'
    if not (verb or any(w in ACTIVITY for w in words)) or not all(w in NO_PLACE for w in words): return ''
    phrase = any(a in ACTIVITY | MOVING and b in AFTER for a, b in zip(raw, raw[1:]))
    return 'an activity with no fixed place' if verb or phrase or words[-1] in ACTIVITY else ''


def at_town_name(name, towns):
    """Is the at row named like its town itself ('Mandya Town' in Mandya) and not like a sight in it ('Beypore Beach')?"""
    core = lambda x: [w for w in norm(x).split() if w not in FILLER and w not in ('town', 'city', 'village')]
    ws = core(name)
    return bool(ws) and not any(w in KIND_WORDS for w in ws) and any(ws == core(t) for t in towns)


KM = r"(\d+(?:\.\d+)?)\s*(?:km|kms|kilometres?|kilometers?)\b"
LENGTH = r"(?:long|wide|high|deep|tall|in\s+length|in\s+circumference|around|radius|stretch)\b"
PLACE = r"(?:the\s+|this\s+)?((?:(?:main|city|town|village|centre|center|heart)\s+(?:of\s+)?)*)([A-Za-z][A-Za-z.' -]{1,40})"
KM_FROM = re.compile(KM + r"\.?\s*(?:\([^)]{0,25}\)\s*)?(?:(away(?!\s+(?:from|to|of)\b)|out of town|outside town|from here)\b|(?!" + LENGTH + r")"
                     r"(?:[A-Za-z'-]+\s+){0,5}?(?:from|off|outside|out\s+of|(?:north|south|east|west)[\w-]*\s+of)\s+" + PLACE + ")", re.I)
FROM_KM = re.compile(r"\bfrom\s+(?:the\s+|this\s+)?([A-Za-z][A-Za-z.' -]{1,40}?)\s*[,:(–-]?\s*(?:it\s+is\s+|is\s+)?(?:about\s+|around\s+|approx\w*\.?\s+|nearly\s+|only\s+)?" + KM, re.I)
KM_BARE = re.compile(r"(?:^|[.;]\s+)\(?(\d+(?:\.\d+)?)\s*kms?\)?\s*(?:$|[.,;:–-]|[A-Z])|\((?:[^()]{0,24}?[/,;]\s*)?(\d+(?:\.\d+)?)\s*kms?\)")
KM_ANY = re.compile(r"(?<![\d.])" + KM + r"(?!\.?\s*(?:\([^)]{0,25}\)\s*)?" + LENGTH + ")", re.I)
NOT_FAR = re.compile(r"(?:within|less than|under|up to|radius of|every|per|first|last|next)\s*(?:about\s+|a\s+)?$", re.I)
HERE = ('here', 'town', 'city', 'centre', 'center', 'downtown', 'busstand', 'busstation', 'railwaystation', 'station')
COMPASS = set('north south east west northern southern eastern western central upper lower old new great greater little mount port fort saint'.split())


def far_text(fields, towns):
    """Rule 10: the words in which a listing (its text, its directions) puts the place 10 km or more from the town of
    its article ('25 km from Sringeri', '21 km out of town', 'From Goregaon 13 km', '(50 km)', directions that say
    '16 km on Ranchi-Khunti Road'), else ''. towns: the names of the article's place. A distance from another place,
    'within 10 km' and a length do not count. Of several distances from the town the largest counts; of bare ones only
    the first of a field ('Murukady (6 km), Odamade (8 km), Vellaramkunnu (10 km)' is 6); in the directions the first
    distance counts unless it is from another place."""
    names = [w for w in (norm(t).split() for t in towns if t) if len(''.join(w)) >= 3 and not (len(w) == 1 and w[0] in COMPASS)]     # not 'South' of Mumbai/South

    def here(place):
        pw = norm(place).split(); t = ''.join(pw)
        if not pw: return False
        if t.startswith(HERE): return True
        for tw in names:
            x = ''.join(tw); two = len(tw) > 1 and tw[0] in COMPASS
            if pw[:len(tw)] == tw or (len(x) >= 6 and t.startswith(x)): return True
            if two: continue                                    # 'South Mumbai' is not every place that begins with 'South'
            if len(tw[0]) >= 5 and pw[0] == tw[0]: return True
            if min(len(tw[0]), len(pw[0])) >= 6 and tw[0][0] == pw[0][0] and difflib.SequenceMatcher(None, tw[0], pw[0], False).ratio() >= 0.88: return True
        return False

    best = (0.0, ''); say = lambda m: ' '.join(re.split(r'\.\s+(?=[A-Z])', m.group(0))[0].split()[:8]).strip(' .;,')
    for n, text in enumerate(fields):
        judged = set()                                          # distances that the text gives from a named place
        for m in KM_FROM.finditer(text):
            if re.search(r'\.\s+[A-Z]', text[m.end(1):m.start(4) if m.group(4) else m.end()]): continue     # a new sentence begins in between
            judged.add(m.start(1))
            if NOT_FAR.search(text[:m.start()]): continue
            town = m.group(3) and m.group(4)[:1].islower() and not m.group(3).rstrip().lower().endswith(' of')     # 'from the town on the road to ...'
            if m.group(2) or town or here(m.group(4)): best = max(best, (float(m.group(1)), say(m)))
        for m in FROM_KM.finditer(text):
            if m.start(2) in judged: continue                   # '5 km from Nileshwar and 17 km from Kanhangad'
            judged.add(m.start(2))
            if here(m.group(1)): best = max(best, (float(m.group(2)), say(m)))
        m = (KM_ANY if n else KM_BARE).search(text)
        if m and (n == 0 or (m.start(1) not in judged and not NOT_FAR.search(text[:m.start()]))):
            a, b = max(0, m.start() - 30), m.end() + 30; words = text[a:b]                 # the words around it, whole
            if a: words = words.split(' ', 1)[-1]
            if b < len(text): words = words.rsplit(' ', 1)[0]
            best = max(best, (float(m.group(1) or m.group(2)), words.strip(' .;,') if n else m.group(0).strip(' .;')))
    return best[1] if best[0] >= 10 else ''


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


def kind_of(name, types, do, classes, type_first=False):
    """type_first (--wide, rule 5, rows made from a Wikidata item alone): the item's type decides before a word in the
    name does ('unknown tomb near Jawaharlal Nehru Stadium' is a tomb); the name still chooses among several types."""
    if type_first: types = [ROCK_CUT[1] if t == ROCK_CUT[0] else t for t in types]
    ks = [FIXED[t] for t in types if t in FIXED] or [k for k, cl in classes if any(t in cl for t in types)]
    nk, word = name_kind(name)
    cave = re.fullmatch(r'caves?', word, re.I) and ('monument' in ks or 'worship' in ks)      # rock-cut caves are monuments
    if nk and not cave and (CLEAR.fullmatch(word) and not (type_first and ks) or nk in ks): return nk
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
    global CACHE, REMEMBER
    args, rest, wide, path, sources, drops = sys.argv[1:], [], False, os.path.join(ROOT, 'js', 'local.js'), '', ''
    while args:
        a = args.pop(0)
        if a == '--wide': wide = True
        elif a == '--out' and args: path = os.path.abspath(args.pop(0))
        elif a.startswith('--out=') and a[6:]: path = os.path.abspath(a[6:])
        elif a == '--sources' and args: sources = os.path.abspath(args.pop(0))
        elif a == '--drops' and args: drops = os.path.abspath(args.pop(0))
        else: rest.append(a)
    if len(rest) != 1 or rest[0].startswith('--') or (drops and not wide): sys.exit(__doc__)
    CACHE = rest[0]; os.makedirs(CACHE, exist_ok=True); REMEMBER = wide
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
        if not a['pts'] and '/' in t and t.split('/')[0] in dest: a['pts'] = dest[t.split('/')[0]]['pts']; a['borrowed'] = bool(a['pts'])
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
    base, base_wp = set(sights), {d['wp']: q for q, d in det.items() if d['wp']}       # what the plain build knows
    if wide:
        # the same kinds of sight without the English Wikipedia article, and everything with a heritage designation
        more = set()
        for k, q in WANTED.items(): more |= class_items(q, trees[k], form=SIGHT_WIDE, what=k)
        for k, q in WANTED_DIRECT.items(): more |= class_items(q, {q}, True, SIGHT_WIDE, k)
        n['wide: Wikidata items of the wanted kinds (India, coordinates, with or without an article)'] = len(more)
        listed, asked = heritage_items()
        n['wide: Wikidata items with a heritage designation (India, coordinates, any type)'] = len(listed)
        n['wide: heritage designations asked about (their country is India or not stated)'] = asked
        more = (more | listed) - sights
        det.update(details(more, wide=True))
        sights |= more
        n['wide: Wikidata items found beyond the plain build'] = len(more)
    wanted = (set().union(*(trees[k] for k in WANTED)) | set(WANTED_DIRECT.values()) | {UNESCO}) - set(NOT_SIGHTS.values())
    weak = ((trees['tourist attraction'] | trees['tourist destination']) - set().union(*(trees[k] for k in WANTED if not k.startswith('tourist')))) | set(WEAK.values())
    hard = set().union(*(trees[k] for k in HARD)) - wanted
    soft = set().union(*(trees[k] for k in SOFT)) - wanted
    classes = [(k, set().union(*(closure(q) for q in roots))) for k, roots in KINDS]

    def left_out(d, any_heritage=wide):
        """Why a Wikidata item is not a sight to add on its own ('' when it is one). In the plain build only a World
        Heritage designation stands in for a wanted type; with --wide any heritage designation does."""
        ts = set(d['type']) - set(NOT_SIGHTS.values())
        if ts & set(GONE.values()): return 'no longer there (destroyed or former)'
        if not ts & wanted and not (d['her'] if any_heritage else UNESCO in d['her']): return 'not a kind of sight (tea estate, business park and the like)'
        if ts & hard: return 'school, hospital, station, road or electoral unit'
        return '' if not ts & soft or ts & wanted - weak else 'settlement, administrative unit, company or business'

    def sight(d, any_heritage=wide):
        """Is this Wikidata item a sight to add on its own?"""
        return not left_out(d, any_heritage)

    def item_of(l):
        """The Wikidata item a listing names, unless it is not a place (a person, a list, an item with no place data)."""
        d = det.get(l['q'])
        if not d or set(d['type']) & NOT_PLACES or not (d['pt'] or d['country']): return None
        if d['country'] and 'Q668' not in d['country'] and l['pt'] and d['pt'] and min(km(l['pt'], p) for p in d['pt']) > 25: return None
        return d

    # c, d. coordinates and sanity checks
    rows, nowhere = [], []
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
        row = {'name': l['name'], 'alt': l['alt'], 'pt': pt, 'wv': l['art'], 'do': l['kind'] == 'do', 'q': l['q'] if d else '',
               'desc': cut(clean(l['content']), 200), 'hours': cut(clean(l['hours']), 60), 'price': cut(clean(l['price']), 60),
               'img': l['img'], 'un': l['un'], 'wp': '' if d else l['wp']}
        if not pt:
            n['listings dropped: ' + (why or 'no coordinates')] += 1
            if not why:                                        # --wide looks at these again below (rule 10 reads all the text and the directions)
                if wide: row['text'] = (clean(l['content']), clean(l['where']))
                nowhere.append(row)
            continue
        if not l['pt'] or pt != tuple(l['pt']): n['listings with coordinates taken from Wikidata'] += 1
        if l['pt'] and d and d['pt'] and min(km(l['pt'], p) for p in d['pt']) > 25: n['listings over 25 km from their Wikidata item (kept, doubtful)'] += 1
        rows.append(row)
    n['listings kept (name and coordinates)'] = len(rows)

    # g. listings without an item id: by Wikipedia title, else by name within 400 m
    def names_of(q): return {b for x in (det[q]['label'], det[q]['wp']) if x for b in (x, short(x))}

    def join(by_wp, items, ok, how, same=similar):
        grid = Grid()
        for q in sorted(items):
            d = det[q]
            if ok(d) and d['pt']: grid.add(d['pt'][0], q)
        for r in rows:
            if r['q']: continue
            if r['wp'] in by_wp: r['q'] = by_wp[r['wp']]; r['late'] = bool(how); n[f'listings joined by Wikipedia title{how}'] += 1; continue
            near = sorted((dist, q) for dist, q in grid.near(r['pt'], 0.4)
                          if any(same(a, b) for a in (r['name'], r['alt']) if a for x in (det[q]['label'], det[q]['wp']) if x for b in {x, short(x)}))
            if near: r['q'] = near[0][1]; r['late'] = bool(how); n[f'listings joined by name within 400 m{how}'] += 1

    if not wide: join({d['wp']: q for q, d in det.items() if d['wp']}, sights, sight, '')
    else:
        # first exactly as the plain build joins them, so that no row of the plain build changes its item; then the
        # rows still without an item may join one of the items only --wide knows (marked `late`). A late join changes
        # a row people have read, so it needs more than similar(): the same name (same_name). And it must not cost a
        # row the plain build keeps: such a row is never merged into another row of the item (the best fit has the
        # item, the others stay without one), and the item's own name does not make it a headline place.
        join(base_wp, base, lambda d: sight(d, False), '')
        known = {r['q'] for r in rows if r['q']} | {q for q in base if sight(det[q], False)}      # the items the plain build can make rows of
        join({d['wp']: q for q, d in det.items() if d['wp']}, sights, sight, ' (wide: an item the plain build does not have)', lambda a, b: similar(a, b) and same_name(a, b))
    n['listings with a Wikidata item'] = sum(1 for r in rows if r['q'])

    # h. one row per Wikidata item
    rich = lambda r: len(r['desc']) + 50 * bool(r['img']) + 20 * bool(r['hours']) + 20 * bool(r['price'])

    def merge(keep, r):
        if not keep['desc'] and r['desc']: keep['from'] = r.get('from', 'v')       # where the text comes from (see the enrichment below)
        for f in ('desc', 'hours', 'price', 'img', 'alt'): keep[f] = keep[f] or r[f]
        keep['un'] = keep['un'] or r['un']

    same = collections.defaultdict(list)
    for r in rows:
        if r['q']: same[r['q']].append(r)
    for q, rs in same.items():
        names = [x for x in (det[q]['label'], det[q]['wp']) if x]
        best = lambda r: (not any(similar(r['name'], x) or similar(r['name'], short(x)) for x in names), -rich(r))
        late, rs = sorted((r for r in rs if r.get('late')), key=best), [r for r in rs if not r.get('late')]
        rs.sort(key=best)
        for r in rs[1:]:
            if similar(r['name'], rs[0]['name']) or any(similar(r['name'], x) or similar(r['name'], short(x)) for x in names) or km(r['pt'], rs[0]['pt']) <= 0.3:
                merge(rs[0], r); r['dead'] = True; n['duplicates removed: same Wikidata id'] += 1
            else: r['q'] = ''; n['listings sharing an item with another, kept without it'] += 1
        for r in late[0 if rs else 1:]:                         # --wide: one row has the item, the others stay as the plain build has them
            r['q'], r['late'] = '', False; n['listings joined to an item another row has (wide), kept without it as in the plain build'] += 1
    rows = [r for r in rows if not r.get('dead')]

    item_name = lambda d: clean(d['label'] if re.search('[A-Za-z]', d['label']) else d['wp'])     # the name of a row made from an item
    for r in rows: r['src'] = 'wikivoyage'
    if wide:
        # --wide: the listings without coordinates. In turn: the row of the Wikidata item the listing names (by its id
        # or by the Wikipedia title typed in it); else the one row or sight within 30 km of the article whose name says
        # the same place; else, for a town-sized article whose point is sound, a row at that point marked with `at`.
        # A row that takes a listing in keeps its own name and position. Nothing is placed by guesswork.
        by_q, waiting, spots = {r['q']: r for r in rows if r['q']}, {}, Grid(0.5)
        for r in rows: spots.add(r['pt'], {'row': r, 'q': r['q'], 'pt': r['pt']})
        for q in sorted(sights - set(by_q), key=lambda q: int(q[1:])):          # the sights that will become rows below
            d = det[q]; pts = [p for p in d['pt'] if in_box(p)]
            if sight(d) and pts and item_name(d): waiting[q] = {'row': None, 'q': q, 'pt': pts[0]}; spots.add(pts[0], waiting[q])
        all_wp = {d['wp']: q for q, d in det.items() if d['wp']}
        N = 'listings without coordinates: '
        # A name that places in other parts of India carry too (Mariamman Kovil, Kedareshwar Temple) says little: such
        # a listing joins the row only if the row is within TOWN_KM of the article. `named` finds the rows and sights
        # anywhere whose names share a distinctive word with a name.
        named = collections.defaultdict(list)
        for cell in spots.cells.values():
            for _, e in cell:
                xs = ([e['row']['name'], e['row']['alt']] if e['row'] else []) + ([det[e['q']]['label'], det[e['q']]['wp']] if e['q'] else [])
                for w in {w for x in xs if x for w in norm(x).split() if len(w) >= 3 and w not in GENERIC}: named[w].append(e)

        def elsewhere(x, e):
            """Does a row or sight other than e, more than NEAR_KM from it, carry the name x?"""
            for o in {id(o): o for w in norm(x).split() for o in named.get(w, ())}.values():
                if o is not e and km(o['pt'], e['pt']) > NEAR_KM and any(same_words(x, y) and similar(x, y) for y in called(o)[0]): return True
            return False

        def called(e):
            """(the names of a row or sight: its own, its item's label and Wikipedia title, each also without what
            follows a comma; the row's alternative name). Alternative names are free text ("Watch films"): one is
            compared with names only, never with another alternative name."""
            if 'names' not in e:
                xs = ([e['row']['name']] if e['row'] else []) + ([det[e['q']]['label'], det[e['q']]['wp']] if e['q'] else [])
                e['names'] = (sorted({b for x in xs if x for b in (x, short(x))}), [e['row']['alt']] if e['row'] and e['row']['alt'] else [])
            return e['names']

        def take(e, r, how):
            """The listing joins this place; a sight that had no listing becomes a row under its own name."""
            note = {'article': r['wv'], 'listing': r['name'], 'how': how}
            if e['row']: merge(e['row'], r); e['row'].setdefault('took', []).append(note); return
            e['row'] = {**r, 'name': item_name(det[e['q']]), 'alt': r['name'], 'pt': e['pt'], 'q': e['q'], 'wp': '', 'src': 'wikivoyage-matched', 'took': [note], 'item': True}
            rows.append(e['row']); by_q[e['q']] = e['row']; waiting.pop(e['q'], None); e.pop('names', None)

        for r in nowhere:
            a = dest[r['wv']]; pts = a['pts']
            near = lambda p: a['type'] in WIDE or not pts or min(km(p, x) for x in pts) <= FAR_KM
            if not r['q'] and r['wp'] in all_wp and not set(det[all_wp[r['wp']]]['type']) & NOT_PLACES: r['q'], r['wp'] = all_wp[r['wp']], ''
            if r['q'] in by_q:                                  # the item the listing names is a row already
                keep = by_q[r['q']]
                if near(keep['pt']) and any(similar(r['name'], x) for x in {keep['name']} | names_of(r['q'])):
                    merge(keep, r); keep.setdefault('took', []).append({'article': r['wv'], 'listing': r['name'], 'how': 'the listing names the Wikidata item of the row'})
                    n[N + 'joined to the row of the Wikidata item they name'] += 1; continue
                r['q'] = ''; n[N + 'naming the item of a row with another name or far away: treated as naming none'] += 1
            elif r['q']:
                d = det[r['q']]; here = [p for p in d['pt'] if in_box(p) and near(p)]
                if r['q'] in waiting and near(waiting[r['q']]['pt']):
                    take(waiting[r['q']], r, 'the listing names the Wikipedia article of the sight'); n[N + 'joined to the sight of the Wikipedia article typed in them'] += 1; continue
                if here:                                        # no sight of its own, but the item says where it is
                    r['pt'], r['src'] = here[0], 'wikivoyage-matched'; rows.append(r); by_q[r['q']] = r; spots.add(r['pt'], {'row': r, 'q': r['q'], 'pt': r['pt']})
                    n[N + 'placed by the Wikipedia article typed in them'] += 1; continue
                if d['pt']: n[N + 'left out, the Wikipedia article typed in them is of a place over 80 km from the article'] += 1; continue
            if a['type'] in TOWN and pts:
                found = {}
                for p in pts:
                    for dist, e in spots.near(p, NEAR_KM):
                        if id(e) in found: continue
                        names, alts = called(e)
                        pair = next(((x, y) for x, ys in ((r['name'], names + alts), (r['alt'], names)) if x for y in ys if same_words(x, y) and similar(x, y)), None)
                        if pair: found[id(e)] = (e, pair, dist)
                if len(found) == 1:
                    e, (x, y), dist = next(iter(found.values()))
                    if dist <= TOWN_KM or not (elsewhere(x, e) or elsewhere(y, e)):
                        if r['q'] and not e['q']:               # the row had no item: it takes the listing's (as a late join: see above)
                            e['row']['q'] = e['q'] = r['q']; e['row']['late'] = True; by_q[r['q']] = e['row']; e.pop('names', None)
                        take(e, r, f'"{x}" is "{y}", {dist:.1f} km from the point of the article')
                        n[N + 'joined to the one row within 30 km of the article with the same name'] += 1; continue
                    n[N + 'not joined to the one row within 30 km with the name: it is over 10 km away and places elsewhere in India have the name too'] += 1
                elif found: n[N + 'left out, more than one row within 30 km of the article has the name'] += 1; continue
            why = ('their article is a region or other wide article' if a['type'] in WIDE else 'their article has no status (city, park, region) to go by' if a['type'] not in TOWN
                   else 'their article has no coordinates' if not pts
                   else 'their article is a city district without coordinates of its own' if a.get('borrowed')
                   else 'the coordinates of their article and of its Wikidata item are over 10 km apart' if len(pts) > 1 and km(pts[0], pts[1]) > AGREE_KM
                   else '' if in_box(pts[0]) else 'their article lies outside the India box')
            if why: n[N + 'left out, ' + why] += 1; continue
            r['pt'], r['at'], r['src'] = pts[0], r['wv'].rsplit('/', 1)[-1], 'wikivoyage-at-town'
            rows.append(r); n[N + 'placed at the point of their article (at)'] += 1      # (not a row a later listing can join: its place is not known)
            if r['q']: by_q[r['q']] = r
        n['listings without coordinates'] = len(nowhere)

    # Wikidata-only sights
    used = {r['q'] for r in rows if r['q']}
    for q in sorted(sights - used, key=lambda q: int(q[1:])):
        d = det[q]
        if not sight(d): n['Wikidata sights left out: ' + (left_out(d) if wide else 'settlement, business, school, hospital, station or not a sight')] += 1; continue
        pts = [p for p in d['pt'] if in_box(p)]
        if not pts: n['Wikidata sights left out: no coordinates in the India box'] += 1; continue
        name = d['label'] if re.search('[A-Za-z]', d['label']) else d['wp']
        if not name:                                            # --wide only: the plain build's items all have an article title
            n['Wikidata sights left out: no English label (en, en-gb, en-in)'] += 1
            n['Wikidata sights left out: no English label, but a label for all languages (mul) in Latin letters'] += bool(re.search('[A-Za-z]', d.get('mul', ''))); continue
        rows.append({'name': clean(name), 'alt': '', 'pt': pts[0], 'wv': '', 'do': False, 'q': q, 'desc': '', 'hours': '', 'price': '', 'img': '', 'un': False, 'wp': '',
                     'src': 'wikidata' if q in base and sight(d, False) else 'wikidata-heritage' if not (set(d['type']) - set(NOT_SIGHTS.values())) & wanted else 'wikidata-no-enwiki'})
    for r in rows:
        d = det.get(r['q']); r['sl'] = d['sl'] if d else 0; r['types'] = d['type'] if d else []
        r['from'] = 'v' if r['desc'] else ''                    # up to here every description is the text of a Wikivoyage listing
        if d:
            r['wp'] = d['wp']; r['img'] = r['img'] or (d['img'][0] if d['img'] else '')
            r['un'] = bool(r['un'] or UNESCO in d['her'] or UNESCO in d['type'])
            r['desc'] = r['desc'] or cut(cap(clean(d['desc'])), 200)
            r['from'] = r['from'] or ('d' if r['desc'] else '')     # else it is the description of the Wikidata item

    # p. --wide: the rules. Only a row the plain build does not have (fresh) is ever left out.
    rule, left = collections.Counter(), []
    fresh = lambda r: wide and r['src'] != 'wikivoyage' and r['q'] not in known
    kinds_of = lambda ts: [FIXED[t] for t in ts if t in FIXED] or [k for k, cl in classes if any(t in cl for t in ts)]

    def leave(r, name, why): rule[name] += 1; left.append({'key': key_of(r), 'name': r['name'], 'rule': name, 'why': why})

    if wide:
        # Rules 4, 1 and 3 go by the item of a row: what is no place, what lies abroad, sea features, graves and
        # catalogue items. 1 and 3 are for rows made from an item alone: what a Wikivoyage listing names is a sight.
        land, events, stay = india_states(), closure(EVENTS), []
        for r in rows:
            d = det.get(r['q']) if fresh(r) else None
            if not d: stay.append(r); continue
            ts, her, alone = set(r['types']), bool(d['her']), not r['wv']
            bare = alone and not (r['wp'] or r['img'] or her)
            no = next((NOT_A_PLACE[t] for t in r['types'] if t in NOT_A_PLACE), 'a festival' if ts & events else '')
            sea = next((SEA_TYPES[t] for t in r['types'] if t in SEA_TYPES), '')
            last = (norm(r['name']).split() or [''])[-1]
            if bare and not sea and last in SEA_WORDS and ISLAND not in ts and not set(kinds_of(r['types'])) - {'water', 'nature', 'beach', 'view'} and by_the_sea(land, r['pt']):
                sea = f'named "{last}", by the sea'
            cat = next((CATALOGUE[t] for t in r['types'] if t in CATALOGUE), '')
            if no: leave(r, '4 not a place', no)
            elif r['q'] in ABROAD: leave(r, '4 abroad', ABROAD[r['q']])
            elif bare and sea: leave(r, '1 sea feature', sea + ', no article, image or designation')
            elif alone and GRAVE in ts and not her: leave(r, '3 single grave without a heritage designation', 'a grave')
            elif alone and cat and not her: leave(r, '3 catalogue item without a heritage designation', cat)
            else:
                if alone and LAGOON.fullmatch(r['desc']) and not by_the_sea(land, r['pt']): r['desc'] = r['from'] = ''; rule['1 description "Lagoon in India" blanked on an inland row'] += 1
                if alone and ELSEWHERE.fullmatch(r['desc']) and on_land(land, r['pt'][0], r['pt'][1]): r['desc'] = r['from'] = ''; rule['4 description naming another country blanked on a row in India'] += 1
                stay.append(r)
        rows = stay

    # --wide: rows that stand at the point of their article are kept apart: their position says nothing about duplicates.
    # Wikidata items that are clearly the same place (the same name within 400 m): a row from a listing stays, else the
    # item with an English Wikipedia article, else the one with more sitelinks. Only rows that --wide adds can go.
    town, rows = [r for r in rows if r.get('at')], [r for r in rows if not r.get('at')]
    if wide:
        grid = Grid()
        for r in sorted(rows, key=lambda r: (not r['wv'], not r['wp'], -r['sl'], int(r['q'][1:]) if r['q'] else 0)):
            twin = [] if r['wv'] or r['wp'] else [x for _, x in grid.near(r['pt'], 0.4) if norm(x['name']) == norm(r['name'])]
            if twin: merge(twin[0], r); r['dead'] = True; n['duplicates removed: Wikidata item without an article, same name within 400 m of a better-known row'] += 1; continue
            grid.add(r['pt'], r)
        rows = [r for r in rows if not r.get('dead')]

    # h. same name within 300 m; then the headline places
    rows.sort(key=lambda r: (not r['wv'], -rich(r), r['name'], r['pt']))
    grid, kept = Grid(), []
    for r in rows:
        twin = [x for _, x in grid.near(r['pt'], 0.3) if norm(x['name']) == norm(r['name'])]
        if twin: merge(twin[0], r); n['duplicates removed: same name within 300 m'] += 1; continue
        grid.add(r['pt'], r); kept.append(r)
    grid = Grid()                                               # --wide: the same listing in two articles of one town
    for r in sorted(town, key=lambda r: (-rich(r), r['name'], r['pt'], r['wv'])):
        twin = [x for _, x in grid.near(r['pt'], 0.3) if norm(x['name']) == norm(r['name']) or same_words(x['name'], r['name'])]
        if twin: merge(twin[0], r); n['duplicates removed: same name at the same article point'] += 1; continue
        grid.add(r['pt'], r); kept.append(r)
    rows, gone = [], []
    places = headline_places()
    for r in kept:
        hit = ''
        names = [x for x in (r['name'], r['alt'], det[r['q']]['label'] if r['q'] else '', r['wp']) if x]
        if r.get('late'): names = [x for x in (r['name'], r['alt']) if x]
        for pid, pname, lat, lon in places:
            dist = km(r['pt'], (lat, lon))
            if dist <= 30 and any(same_place(a, pname, dist <= 0.4 and not r.get('at')) for a in names): hit = pid; break
        hit = hit or HEADLINE_SAME.get(r['q']) or HEADLINE_SAME.get(r['wv'] + '|' + r['name'], '')
        if hit: gone.append((r['name'], hit)); continue
        rows.append(r)
    n['rows removed: one of the headline places'] = len(gone)

    if wide:
        # Rule 6: a fresh row made from an item without an English Wikipedia article, within 150 m of a row with the
        # same name (one_name), is the same sight twice: it is left out unless it has an image of its own. If it has one
        # and the other row has none, the image goes to that row and the fresh row is left out. A row whose name is only
        # similar stays: it is another monument of the group or a part of the place ('Temple No. 5', 'Guard House
        # attached to Jodh Bai's Palace'), and a place a visitor can go to.
        own, town = [r for r in rows if not r.get('at')], [r for r in rows if r.get('at')]
        sure = lambda r: not fresh(r) or bool(r['wv'] or r['wp'])
        grid, rows = Grid(), []
        for r in sorted(own, key=lambda r: (not sure(r), not r['img'], -r['sl'], -rich(r), r['name'], r['pt'], r['q'])):
            near = [] if sure(r) else sorted(((dist, x['name'], x['pt'], x) for dist, x in grid.near(r['pt'], 0.15) if one_name(r['name'], x['name'], True)), key=lambda t: t[:3])
            if near and not r['img']:
                leave(r, '6 the same name within 150 m, no article or image of its own', f'"{near[0][1]}" is {round(near[0][0] * 1000)} m away'); continue
            twin = next(((dist, x) for dist, _, _, x in near if not x['img']), None)
            if twin:
                twin[1]['img'] = r['img']
                leave(r, '6 the same name within 150 m, its image given to the row kept', f'"{twin[1]["name"]}" is {round(twin[0] * 1000)} m away and had no image'); continue
            grid.add(r['pt'], r); rows.append(r)

        # Rules 9, 10, 8 and 11: the rows that stand at the point of their article, the richer first.
        spots, towns = Grid(0.5), Grid(0.5)
        also = collections.defaultdict(list, {t: also_named(text[t]) for t in dest})        # 'Shivamogga' for Shimoga
        for r in rows: spots.add(r['pt'], r)
        for r in sorted(town, key=lambda r: (-rich(r), r['name'], r['pt'], r['wv'])):
            titles = [r['wv'], r['at'], r['wv'].split('/')[0]]
            why = at_event(r['name'])
            if why: leave(r, '9 at: an event', why); continue
            why = at_activity(r['name'], {w for t in titles for w in norm(t).split()})
            if why: leave(r, '9 at: an activity with no fixed place', why); continue
            if at_town_name(r['name'], titles): leave(r, '9 at: named like the town itself', 'the article is ' + r['wv']); continue
            far = far_text(r.get('text') or (r['desc'],), titles + also[r['wv']] + also[r['wv'].split('/')[0]])
            if far: leave(r, '10 at: the text says 10 km or more from the town', f'"{far}" (article {r["wv"]})'); continue
            twin = None
            for dist, _, _, x in sorted(((dist, x['name'], x['pt'], x) for dist, x in spots.near(r['pt'], NEAR_KM)), key=lambda t: t[:3]):
                names = sorted({b for y in (x['name'], x['wp'], det[x['q']]['label'] if x['q'] else '') if y for b in (y, short(y))})
                pair = next(((a, b) for a in (r['name'], r['alt']) if a for b in names if same_sight(a, b)), None)
                if not pair: continue
                e = {'row': x, 'q': x['q'], 'pt': x['pt']}
                # a name of its own counts within 10 km, or anywhere within 30 km if no place elsewhere in India has it;
                # a name such as 'Government Museum' only in the town itself
                if dist <= 3 or same_words(*pair) and (dist <= TOWN_KM or not (elsewhere(pair[0], e) or elsewhere(pair[1], e))): twin = (dist, x); break
            if twin: leave(r, '8 at: a row with coordinates has the same name', f'"{twin[1]["name"]}", {twin[0]:.1f} km from the point of {r["wv"]}'); continue
            twin = None
            for dist, _, _, x in sorted(((dist, x['name'], x['wv'], x) for dist, x in towns.near(r['pt'], NEAR_KM)), key=lambda t: t[:3]):
                a, b = x['wv'].split('/'), r['wv'].split('/')
                if x['wv'] == r['wv'] or (a[0] == b[0] and len(a) > 1 and len(b) > 1): continue      # two districts of one city each list their own
                if same_words(x['name'], r['name']): twin = (dist, x); break
            if twin:
                merge(twin[1], r); leave(r, '11 at: repeated under a neighbouring article', f'kept under {twin[1]["wv"]}, {twin[0]:.0f} km away'); continue
            towns.add(r['pt'], r); rows.append(r)

        # Rule 12: no phone numbers; rule 3: a name begins with a capital letter (both for fresh rows only: the rows of
        # the plain build keep the keys people have read them by).
        for r in rows:
            if not fresh(r): continue
            if r['wv'] and cut_phone(r): rule['12 phone number cut from the text'] += 1
            if r['name'][:1].islower(): r['name'] = cap(r['name']); rule['3 name given a capital first letter'] += 1

    # i, j. kind and score; g. the sitelink threshold for Wikidata-only rows
    for r in rows:
        first = wide and bool(r['q']) and (not r['wv'] or bool(r.get('item')))         # rule 5: a row made from a Wikidata item
        r['kind'] = kind_of(r['name'], r['types'], r['do'], classes, first); r['score'] = score_of(r)
        if first and r['kind'] != kind_of(r['name'], r['types'], r['do'], classes):
            rule['5 kind by the type of the item, not by a word in the name' + ('' if fresh(r) else ' (rows the plain build has)')] += 1
        if r['kind'] == 'other' and r['un']: r['kind'] = 'monument'          # a World Heritage Site of no other kind is a historic site
        if wide and r['kind'] == 'other' and r['q'] and r['q'] not in known and set(det[r['q']]['her']) - NATURAL: r['kind'] = 'monument'
        # (--wide: so is a protected monument of no other kind, among the items the plain build does not have: its rows keep their kind)
    rows.sort(key=lambda r: (-r['score'], r['name'], r['pt']))
    line = lambda r: js([r['name'], round(r['pt'][0], 4), round(r['pt'][1], 4), r['kind'], r['score'], r['desc'], r['wv'],
                         int(r['q'][1:]) if r['q'] else 0, r['wp'], r['hours'], r['price'], r['img'], 1 if r['un'] else 0]
                        + ([r.get('at', ''), r['from'] if r['desc'] else ''] if wide else []))      # --wide: every row has the 14th and 15th field
    max_rows, max_bytes = (MAX_ROWS_WIDE, MAX_BYTES_WIDE) if wide else (MAX_ROWS, MAX_BYTES)
    for least in range(0 if wide else 1, 400):                  # --wide starts without a threshold
        out = [r for r in rows if r['wv'] or r['sl'] >= least]
        body = ',\n'.join(line(r) for r in out)
        if len(out) <= max_rows and len(body.encode()) < max_bytes - 4000: break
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
    if wide:
        N = 'listings without coordinates: '
        lost = {k[len(N) + 10:]: v for k, v in n.items() if k.startswith(N + 'left out, ')}
        region, twice = lost.pop('their article is a region or other wide article', 0), lost.pop('more than one row within 30 km of the article has the name', 0)
        bare, zero, at_town = [r for r in out if not r['wv'] and not r['wp']], sum(1 for r in out if not r['wv'] and not r['sl']), sum(1 for r in out if r.get('at'))
        shared = collections.Counter((round(r['pt'][0], 4), round(r['pt'][1], 4)) for r in out if not r.get('at'))
        rule['2 kept: rows from Wikidata with no image and no article in any language'] = sum(1 for r in out if fresh(r) and not r['wv'] and not r['img'] and not r['sl'])
        rule['7 kept: rows with coordinates of their own that share an exact position'] = sum(1 for r in out if not r.get('at') and shared[round(r['pt'][0], 4), round(r['pt'][1], 4)] > 1)
        by_number = lambda k: (int(k.split()[0]), k)
        meta = {'built': built, 'count': len(out), 'wikivoyage': meta['wikivoyage'], 'wikidataOnly': meta['wikidataOnly'], 'minSitelinks': least,
                'wide': True, 'atTown': at_town, 'noArticle': len(bare), 'rules': {k: rule[k] for k in sorted(rule, key=by_number)}, 'incomplete': [
                    'No OpenStreetMap data and no tourism-board lists: a place that only they know is not here',
                    f"Wikidata: {n['Wikidata sights left out: no English label (en, en-gb, en-in)']} sights have no English name and are left out; items without coordinates or without India as their country are never found",
                    f"Wikivoyage: {region + twice + sum(lost.values())} See/Do listings without coordinates are still left out: {region} stand in region articles, whose centre says nothing about where a sight is; "
                    f"{twice} have a name that fits more than one row nearby; {sum(lost.values())} are in articles without a sound point of their own",
                    f"Wikivoyage: {at_town} rows stand at the point of their article because the listing gives no coordinates (their at field names the article): the pin marks the town or park, not the sight, and many rows share it",
                    'Wikivoyage: {{marker}} entries and articles that are itineraries, travel topics, airports or stations are not read',
                    f"Wikidata: {len(bare)} rows are items without an English Wikipedia article, {zero} of them with no article in any language: their names, positions and descriptions have had few readers",
                    *([f"Wikidata gave no answer (time limit) for: {', '.join(f'{what} {q}' for what, q in MISSED)}"] if MISSED else []),
                    'Image file names from Wikivoyage listings and Wikipedia titles typed in listings are not checked',
                    'Coverage follows how much Wikivoyage, Wikipedia and Wikidata editors wrote. Fewest places: ' + thin]}
        head = f"""// Local places worth visiting all over India: the layer under the headline places of js/places.js.
// Written by tools/bake_local.py --wide on {built}: do not edit by hand.
// Sources: See and Do listings of English Wikivoyage destination articles (text and names, CC BY-SA 4.0,
//          https://en.wikivoyage.org, the article of each row is its wv field) and Wikidata (CC0): sights in India that
//          have coordinates and an English name, with or without an English Wikipedia article, and everything there
//          that carries a heritage designation (protected monuments). Images are file names on Wikimedia Commons, each
//          under its own licence.
// Row:     [name, lat, lon, kind, score, desc, wv, q, wp, hours, price, img, un, at, from]
//          kind  monument | worship | museum | nature | view | water | beach | wild | fun | other
//          desc  Wikivoyage listing text (200 characters at most), else the Wikidata description
//          wv    Wikivoyage article title; q  Wikidata id without the Q (0: none); wp  English Wikipedia title
//          hours, price  from the Wikivoyage listing; img  Commons file name; un  1: UNESCO World Heritage Site
//          at    "" on most rows. Set on a row whose Wikivoyage listing gives no coordinates: the article (a town, a city
//                district or a park) at whose point the row stands. lat and lon are then that article's, shared by every
//                such row of the article: the sight is somewhere in or around it. A row without at stands at its own
//                coordinates.
//          from  where desc comes from: "v" the text of a Wikivoyage listing, "d" the description of the Wikidata item,
//                "" the row has no description (a row with wv set can have "d": its listing has no text)
// Score:   30 if from a Wikivoyage listing + min(50, round(12 * ln(1 + Wikidata sitelinks))) + 10 if it has an image
//          + 10 if UNESCO World Heritage. Rows are sorted by score, highest first.
// Wikidata-only rows need at least minSitelinks sitelinks (0: none is left out for that).
// Rules:   LOCAL_META.rules counts, under each rule's number and name, what the rules of 2026-12-25 left out, kept or
//          changed among the rows only --wide has (tools/bake_local.py, "p. --wide: the rules"). Left out is what is
//          not a place a visitor can go to, a duplicate or a pin that is plainly wrong; a row is counted once, under
//          the first rule that left it out (4, 1, 3, then 6, then 9, 10, 8, 11).
export const LOCAL_META = {json.dumps(meta, ensure_ascii=False)};
export const LOCAL = [
"""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f: f.write(head + body + '\n];\n')
    if drops:                                                   # for reviewers: the rows the rules left out
        with open(drops, 'w', encoding='utf-8') as f:
            json.dump(sorted(left, key=lambda d: (int(d['rule'].split()[0]), d['rule'], d['name'], d['key'])), f, ensure_ascii=False, indent=0)
    if sources:                                                 # for reviewers: where each row comes from, by the key the review file uses
        num = lambda v: str(int(v)) if v == int(v) else repr(v)
        with open(sources, 'w', encoding='utf-8') as f:
            json.dump({f"{int(r['q'][1:]) if r['q'] else 0}|{r['name']}|{num(round(r['pt'][0], 4))}|{num(round(r['pt'][1], 4))}":
                       {'src': r['src'], **({'took': r['took']} if r.get('took') else {}),
                        **({'item': item_name(det[r['q']]), 'sitelinks': r['sl'], 'types': r['types'], 'heritage': det[r['q']]['her'],
                            'kindOfTypes': ([FIXED[t] for t in r['types'] if t in FIXED] or [k for k, cl in classes if any(t in cl for t in r['types'])] or [''])[0]} if r['q'] else {})}
                       for r in out}, f, ensure_ascii=False, indent=0)

    for k in sorted(n): print(f'{n[k]:7d}  {k}')
    print(f"{len(out):7d}  rows written ({meta['wikivoyage']} from Wikivoyage, {meta['wikidataOnly']} Wikidata only, at least {least} sitelinks)")
    if wide:
        for k, v in meta['rules'].items(): print(f'{v:7d}  rule {k}')
        print('         by source: ' + ', '.join(f'{k} {v}' for k, v in collections.Counter(r['src'] for r in out).most_common())
              + f"; {meta['atTown']} stand at the point of their article, {meta['noArticle']} are Wikidata items without an English Wikipedia article")
        if MISSED: print('         NOT ANSWERED by Wikidata (time limit, asked three times): ' + ', '.join(f'{what} {q}' for what, q in MISSED))
    kinds = collections.Counter(r['kind'] for r in out)
    print('         by kind: ' + ', '.join(f'{k} {v}' for k, v in kinds.most_common()))
    print('         by state: ' + ', '.join(f'{k} {v}' for k, v in per.most_common()))
    print('         removed as headline places: ' + '; '.join(f'{a} ({b})' for a, b in sorted(gone)))
    print(f'{os.path.getsize(path):7d}  bytes in {path}; requests: {dict(STATS)}')


if __name__ == '__main__':
    main()
