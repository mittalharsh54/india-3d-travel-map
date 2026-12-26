#!/usr/bin/env python3
"""Visitor statistics for the India 3D travel map: who is on it now, what they open, and where they are roughly.
Runs beside nginx on the map's own server (set up by deploy/stats.sh). Python's standard library only; SQLite for storage.

What is kept, and when:
  - Every visit: one row without a name: language, phone or computer, system, browser, screen size, kind of connection, time zone, the
    language of the device, approximate country, state and city, the site it came from, whether the map was used here before (yes or no),
    what was opened and for how long. Nothing in it links one visit to another. The map says so under "How it works".
  - A browser that asks not to be tracked (Global Privacy Control, Do Not Track): the same row without place, device details and source.
  - A visitor who pressed Allow there: also a random number that recognises the next visit, and age group, gender and travel company
    if they chose to say so.
  - Never: the internet address, a name, an e-mail, an exact position, anything typed into the map, or a guess at age or gender.
  - "Under 18" as an answer takes the consent back and deletes the row: children are not followed.
POST /api/hit   from the map          GET /stats/   the owner's page (name "owner" and the password from deploy/stats.sh)
"""
import base64, collections, csv, datetime, hashlib, hmac, http.server, io, json, mmap, os, re, sqlite3, sys, threading, time, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get('STATS_PORT', '8791'))
DB = os.path.join(os.environ.get('STATE_DIRECTORY', '/tmp/india-stats'), 'stats.db')
GEO = os.environ.get('STATS_GEO', '/usr/local/share/india-map-stats')
PASS = os.path.join(os.environ.get('CREDENTIALS_DIRECTORY', '/etc/india-map-stats'), 'pass')
IST = 19800                                   # days are counted in Indian time
LIVE = 65                                     # seconds without a sign of life before a visitor counts as gone
KINDS = {'place', 'step', 'local', 'plan', 'add', 'tour', 'save', 'photo', 'lang', 'ask'}
LANGS = {'en', 'hi', 'bn', 'mr', 'te', 'ta', 'gu', 'ur', 'kn', 'or', 'ml'}
AGES = {'18-24', '25-34', '35-44', '45-54', '55-64', '65+'}
GENDERS = {'woman', 'man', 'other'}
WITH = {'family', 'children', 'partner', 'friends', 'solo', 'group'}
VALUE = re.compile(r'^[A-Za-z0-9:_.-]{1,48}$')
ID = re.compile(r'^[0-9a-f]{32}$')
MAXDB = 4 << 30                               # stop storing single events here, so the disk cannot fill up


class Mmdb:
    """Reads the MaxMind DB format (here: DB-IP City Lite) without a library."""
    def __init__(self, path):
        f = open(path, 'rb'); self.b = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
        mark = b'\xab\xcd\xefMaxMind.com'; at = self.b.rfind(mark)
        if at < 0: raise ValueError('not a location file')
        self.base = at + len(mark); m = self._get(0)[0]
        self.n, self.bits, self.v = m['node_count'], m['record_size'], m['ip_version']
        self.base = self.n * self.bits // 4 + 16; self.built = m.get('build_epoch', 0)

    def _get(self, o):
        b, base = self.b, self.base; c = b[base + o]; o += 1; t = c >> 5
        if t == 1:
            s = (c >> 3) & 3; v = c & 7
            p = int.from_bytes(b[base + o:base + o + s + 1], 'big'); o += s + 1
            p += [v << 8, (v << 16) + 2048, (v << 24) + 526336, 0][s]
            return self._get(p)[0], o
        if t == 0: t = 7 + b[base + o]; o += 1
        n = c & 31
        if n > 28: k = n - 28; n = [0, 29, 285, 65821][k] + int.from_bytes(b[base + o:base + o + k], 'big'); o += k
        if t == 7:
            d = {}
            for _ in range(n): k, o = self._get(o); d[k], o = self._get(o)
            return d, o
        if t == 11:
            a = []
            for _ in range(n): v, o = self._get(o); a.append(v)
            return a, o
        if t == 14: return bool(n), o
        raw = b[base + o:base + o + n]; o += n
        if t == 2: return raw.decode('utf-8', 'replace'), o
        if t in (5, 6, 9, 10): return int.from_bytes(raw, 'big'), o
        return None, o                        # numbers such as the position: not wanted, not read

    def find(self, ip):
        import ipaddress
        a = ipaddress.ip_address(ip)
        if a.version > self.v: return None
        raw = a.packed if self.v == 4 or a.version == 6 else b'\0' * 12 + a.packed
        node, w = 0, self.bits // 4
        for i in range(len(raw) * 8):
            r = self.b[node * w:node * w + w]; bit = raw[i >> 3] >> (7 - i % 8) & 1
            if self.bits == 28: v = ((r[3] & 0xf0) << 20 | r[0] << 16 | r[1] << 8 | r[2]) if not bit else ((r[3] & 15) << 24 | r[4] << 16 | r[5] << 8 | r[6])
            else: h = w // 2; v = int.from_bytes(r[h:] if bit else r[:h], 'big')
            if v == self.n: return None
            if v > self.n: return self._get(v - self.n - 16)[0]
            node = v
        return None


GEOS = []
for name in ('city4.mmdb', 'city6.mmdb'):
    try: GEOS.append(Mmdb(os.path.join(GEO, name)))
    except Exception as e: print('no location file', name, type(e).__name__, file=sys.stderr)


def where(ip):
    """country code, state, city: as far as the network gives them away. The address itself goes no further than this function."""
    for g in GEOS:
        try: r = g.find(ip)
        except Exception: r = None
        if not r: continue
        en = lambda x: x.get('en', '') if isinstance(x, dict) else x or ''
        c = r.get('country_code') or (r.get('country') or {}).get('iso_code', '')
        s = r.get('state1') or next((en(x.get('names')) for x in r.get('subdivisions') or []), '')
        t = en(r.get('city')) if isinstance(r.get('city'), str) else en((r.get('city') or {}).get('names'))
        return c[:2], str(s)[:60], re.sub(r'\s*\(.*\)$', '', str(t))[:60]
    return '', '', ''


SCHEMA = """
create table if not exists visitor(id text primary key, first int, last int, visits int default 1, lang text, device text,
  country text, state text, city text, age text, gender text, company text);
create table if not exists visit(id integer primary key, key text unique, visitor text, start int, last int, secs int default 0,
  lang text, device text, os text, country text, state text, city text, ref text, back int default 0,
  browser text, zone text, speaks text, size text, net text);
create table if not exists event(at int, visit int, kind text, val text);
create index if not exists visit_start on visit(start); create index if not exists visit_visitor on visit(visitor);
create index if not exists event_at on event(at); create index if not exists event_visit on event(visit);
"""
os.makedirs(os.path.dirname(DB), exist_ok=True)
lock = threading.Lock(); db = sqlite3.connect(DB, check_same_thread=False, isolation_level=None)
db.executescript('pragma journal_mode=wal; pragma synchronous=normal; pragma secure_delete=on;' + SCHEMA)
for col in {'browser', 'zone', 'speaks', 'size', 'net'} - {r[1] for r in db.execute('pragma table_info(visit)')}: db.execute(f'alter table visit add column {col} text')   # a database from before these were kept
live = {}                                     # key of a visit -> what it does right now; in memory only
rate, fails = {}, {}                          # address -> recent use; in memory only, forgotten within minutes


def allowed(table, ip, most, span):
    now = time.time(); q = table.setdefault(ip, collections.deque())
    while q and q[0] < now - span: q.popleft()
    if len(table) > 20000: table.clear()
    if len(q) >= most: return False
    q.append(now); return True


def system(ua):
    for k, n in (('iPhone', 'iPhone'), ('iPad', 'iPad'), ('Android', 'Android'), ('Windows', 'Windows'), ('CrOS', 'ChromeOS'), ('Mac OS X', 'Mac'), ('Linux', 'Linux')):
        if k in ua: return n
    return 'Other'


def browser(ua):
    for k, n in (('SamsungBrowser', 'Samsung Internet'), ('Edg', 'Edge'), ('OPR/', 'Opera'), ('UCBrowser', 'UC Browser'), ('Instagram', 'Inside Instagram'), ('FBAN', 'Inside Facebook'), ('FBAV', 'Inside Facebook'),
                 ('Firefox', 'Firefox'), ('FxiOS', 'Firefox'), ('CriOS', 'Chrome'), ('; wv)', 'Inside another app'), ('Chrome', 'Chrome'), ('Safari', 'Safari')):
        if k in ua: return n
    return 'Other'


INFO = {'zone': r'[A-Za-z_]{2,20}(/[A-Za-z_+-]{2,30}){0,2}', 'speaks': r'[a-z]{2,3}(-[A-Za-z]{2,4})?', 'size': r'small|medium|large', 'net': r'slow-2g|2g|3g|4g|wifi|ethernet'}


def forget(vid):
    db.execute('delete from event where visit in (select id from visit where visitor=?)', (vid,))
    db.execute('delete from visit where visitor=?', (vid,)); db.execute('delete from visitor where id=?', (vid,))


def hit(m, ip, ua, private=False):
    now = int(time.time()); key = m.get('s')
    if not isinstance(key, str) or not ID.match(key): return 400
    one = lambda n, ok, d='': m[n] if isinstance(m.get(n), str) and m[n] in ok else d
    vid = m.get('v') if isinstance(m.get('v'), str) and ID.match(m['v']) else None      # sent only after Allow
    if re.search(r'bot|crawl|spider|slurp|headless|preview|lighthouse', ua, re.I) and not os.environ.get('STATS_TEST'): return 204
    lang, dev = one('l', LANGS, 'en'), one('d', {'phone', 'tablet', 'computer'}, 'computer')
    with lock:
        if m.get('forget') is True:
            if vid: forget(vid)
            live.pop(key, None); return 204
        row = db.execute('select id, visitor, last, start from visit where key=?', (key,)).fetchone()
        db.execute('begin')
        try:
            if not row:
                db.execute('insert into visit(key,start,last,lang,device,os) values(?,?,?,?,?,?)', (key, now, now, lang, dev, system(ua)))
                if not private:
                    i = m.get('i') if isinstance(m.get('i'), dict) else {}; f = [i[k] if isinstance(i.get(k), str) and re.fullmatch(r, i[k]) else '' for k, r in INFO.items()]
                    ref = m.get('r') if isinstance(m.get('r'), str) and re.match(r'^[a-z0-9.-]{3,60}$', m['r']) else ''
                    db.execute('update visit set country=?,state=?,city=?,ref=?,back=?,browser=?,zone=?,speaks=?,size=?,net=? where key=?', (*where(ip), ref, 1 if m.get('b') is True else 0, browser(ua), *f, key))
                row = db.execute('select id, visitor, last, start from visit where key=?', (key,)).fetchone()
            n, had, last, start = row
            if vid and not had:                                        # allowed just now, or on an earlier visit
                c, s, t = where(ip)
                old = db.execute('select 1 from visitor where id=?', (vid,)).fetchone()
                db.execute('update visit set visitor=?,back=max(back,?) where id=?', (vid, 1 if old else 0, n))
                if old: db.execute('update visitor set last=?,visits=visits+1,lang=?,device=?,country=?,state=?,city=? where id=?', (now, lang, dev, c, s, t, vid))
                else: db.execute('insert into visitor(id,first,last,lang,device,country,state,city) values(?,?,?,?,?,?,?,?)', (vid, start, now, lang, dev, c, s, t))
            gap = now - last
            db.execute('update visit set last=?,secs=secs+?,lang=? where id=?', (now, gap if 0 < gap <= LIVE else 0, lang, n))
            if vid:
                db.execute('update visitor set last=?,lang=? where id=?', (now, lang, vid)); a = m.get('about')
                if isinstance(a, dict):
                    for f, ok in (('age', AGES), ('gender', GENDERS), ('company', WITH)):
                        if a.get(f) in ok: db.execute(f'update visitor set {f}=? where id=?', (a[f], vid))
            E = [e for e in (m.get('e') if isinstance(m.get('e'), list) else [])[:20] if isinstance(e, list) and len(e) == 2 and e[0] in KINDS and isinstance(e[1], str) and VALUE.match(e[1])]
            if E and os.path.getsize(DB) < MAXDB: db.executemany('insert into event values(?,?,?,?)', [(now, n, k, v) for k, v in E])
            db.execute('commit')
        except Exception:
            db.execute('rollback'); raise
        if m.get('bye') is True: live.pop(key, None)
        else:
            L = live.setdefault(key, {'n': n, 'since': now, 'do': 'map', 'val': ''}); L.update(seen=now, vid=vid)
            for k, v in E:
                if k in ('place', 'step', 'local', 'plan', 'tour'): L.update(do=k, val=v)
            if m.get('at') == 'map': L.update(do='map', val='')
    return 204


def people(rows, keys): return [dict(zip(keys, r)) for r in rows]


def report(days):
    now = int(time.time()); day0 = (now + IST) // 86400
    since = 0 if days <= 0 else (day0 - days + 1) * 86400 - IST
    with lock:
        for k in [k for k, L in live.items() if L['seen'] < now - LIVE]: del live[k]
        q = lambda s, *a: db.execute(s, a).fetchall(); one = lambda s, *a: db.execute(s, a).fetchone()[0] or 0
        top = lambda col, table='visit', w='start>=?', extra='': [[k or '', n] for k, n in q(f'select {col}, count(*) c from {table} where {w} {extra} group by 1 order by c desc limit 40', since)]
        ev = lambda kind: q('select val, count(*) c, count(distinct visit) from event where kind=? and at>=? group by val order by c desc limit 25', kind, since)
        now_on = []
        for k, L in sorted(live.items(), key=lambda x: -x[1]['since'])[:200]:
            r = db.execute('select lang,device,os,country,state,city,back,start from visit where id=?', (L['n'],)).fetchone()
            if r: now_on.append(dict(zip(('lang', 'device', 'os', 'country', 'state', 'city', 'back', 'start'), r), do=L['do'], val=L['val'], ok=bool(r[3])))
        hours = [0] * 24
        for h, c in q("select ((start+19800)/3600)%24, count(*) from visit where start>=? group by 1", since): hours[h] = c
        return dict(at=now, live=now_on, since=since, first=one('select min(start) from visit'), location=[g.built for g in GEOS][:1],
            visits=one('select count(*) from visit where start>=?', since), allowed=one('select count(*) from visit where start>=? and visitor is not null', since),
            visitors=one('select count(distinct visitor) from visit where start>=? and visitor is not null', since),
            back=one('select count(*) from visit where start>=? and back=1', since), secs=one('select avg(secs) from visit where start>=? and secs>0', since),
            stepped=one("select count(distinct visit) from event where kind='step' and at>=?", since), planned=one("select count(distinct visit) from event where kind in('plan','add') and at>=?", since),
            days=q('select (start+19800)/86400, count(*) from visit where start>=? group by 1 order by 1', since), hours=hours,
            lang=top('lang'), device=top('device'), os=top('os'), country=top('country'), browser=top('browser', extra='and browser is not null'), zone=top('zone', extra="and zone<>''"),
            speaks=top('speaks', extra="and speaks<>''"), size=top('size', extra="and size<>''"), net=top('net', extra="and net<>''"),
            state=top('state', extra="and country='IN'"), city=top("city||', '||state", extra="and country='IN' and city<>''"), ref=top('ref', extra="and ref<>''"),
            age=top('age', 'visitor', 'last>=?', 'and age is not null'), gender=top('gender', 'visitor', 'last>=?', 'and gender is not null'), company=top('company', 'visitor', 'last>=?', 'and company is not null'),
            place=ev('place'), step=ev('step'), add=ev('add'), local=ev('local'), tour=ev('tour'))


TABLES = {  # what can be taken away as a spreadsheet; the random numbers that recognise a visitor are replaced by row numbers
    'visitors': ("select rowid,datetime(first+19800,'unixepoch'),datetime(last+19800,'unixepoch'),visits,lang,device,country,state,city,age,gender,company from visitor order by first",
                 'visitor,first_seen_ist,last_seen_ist,visits,language,device,country,state,city,age_group,gender,travels_with'),
    'visits': ("select v.id,(select rowid from visitor where id=v.visitor),datetime(start+19800,'unixepoch'),secs,lang,device,os,browser,size,net,speaks,zone,country,state,city,ref,back from visit v order by v.id",
               'visit,visitor,start_ist,seconds,map_language,device,system,browser,screen,connection,device_language,time_zone,country,state,city,came_from,returning'),
    'activity': ("select visit,datetime(at+19800,'unixepoch'),kind,val from event order by at", 'visit,time_ist,what,which')}


def owner(head):
    try:
        name, pw = base64.b64decode(head.split(' ', 1)[1]).decode().split(':', 1); salt, want = open(PASS).read().split()
        got = hashlib.scrypt(pw.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1).hex()
        return hmac.compare_digest(got, want) and name.strip().lower() == 'owner'
    except Exception: return False


class H(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'; server_version = 'stats'; sys_version = ''; timeout = 20
    def log_message(self, *a): pass
    def ip(self): return self.headers.get('X-Real-IP') or self.client_address[0]

    def out(self, code, body=b'', kind='text/plain; charset=utf-8', **more):
        self.send_response(code); self.send_header('Content-Length', str(len(body))); self.send_header('Cache-Control', 'no-store')
        if body: self.send_header('Content-Type', kind)
        for k, v in more.items(): self.send_header(k.replace('_', '-'), v)
        self.end_headers(); self.wfile.write(body)

    def do_POST(self):
        self.close_connection = True
        n = self.headers.get('Content-Length', ''); host = self.headers.get('Host', ''); origin = self.headers.get('Origin', '')
        if self.path != '/api/hit': return self.out(404)
        if not n.isdigit() or int(n) > 4096: return self.out(413)
        if urllib.parse.urlsplit(origin).netloc != host: return self.out(403)
        if not allowed(rate, self.ip(), 240, 60): return self.out(429)      # many phones share one address in India, so not too few
        try: m = json.loads(self.rfile.read(int(n))); assert isinstance(m, dict)
        except Exception: return self.out(400)
        self.out(hit(m, self.ip(), self.headers.get('User-Agent', ''), self.headers.get('Sec-GPC') == '1' or self.headers.get('DNT') == '1'))

    def do_GET(self):
        u = urllib.parse.urlsplit(self.path); a = dict(urllib.parse.parse_qsl(u.query))
        if u.path == '/stats': return self.out(301, Location='/stats/')
        if not u.path.startswith('/stats/'): return self.out(404)
        ip = self.ip(); bad = fails.get(ip, ()); recent = [t for t in bad if t > time.time() - 900]
        if len(recent) >= 10: return self.out(429, b'Too many wrong passwords. Try again in 15 minutes.')
        head = self.headers.get('Authorization', '')
        if not owner(head):
            if head: fails[ip] = recent + [time.time()]
            return self.out(401, b'This page is for the owner of the map.', WWW_Authenticate='Basic realm="India map visitors", charset="UTF-8"')
        safe = dict(X_Frame_Options='DENY', Referrer_Policy='no-referrer', X_Robots_Tag='noindex')
        if u.path == '/stats/':
            return self.out(200, open(os.path.join(HERE, 'stats.html'), 'rb').read(), 'text/html; charset=utf-8', Content_Security_Policy="default-src 'self'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'", **safe)
        if u.path == '/stats/data':
            d = a.get('days', '7'); return self.out(200, json.dumps(report(int(d) if d.isdigit() else 7), ensure_ascii=False).encode(), 'application/json', **safe)
        t = re.match(r'^/stats/(visitors|visits|activity)\.csv$', u.path)
        if t:
            sql, cols = TABLES[t[1]]; f = io.StringIO(); w = csv.writer(f); w.writerow(cols.split(','))
            with lock: rows = db.execute(sql).fetchall()
            w.writerows([["'" + c if isinstance(c, str) and c and c[0] in '=+-@' else c for c in r] for r in rows])
            return self.out(200, ('\ufeff' + f.getvalue()).encode(), 'text/csv; charset=utf-8', Content_Disposition=f'attachment; filename="india-map-{t[1]}.csv"', **safe)
        self.out(404)


def follow():
    """The map's files come from GitHub every five minutes: stop when this one changed, and systemd starts the new one."""
    me = os.path.abspath(__file__); was = os.stat(me).st_mtime
    while True:
        time.sleep(30)
        try:
            if os.stat(me).st_mtime != was: time.sleep(5); os._exit(0)
        except OSError: pass


if __name__ == '__main__':
    http.server.ThreadingHTTPServer.daemon_threads = True
    s = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H)
    threading.Thread(target=follow, daemon=True).start(); print('ready on', PORT, 'location files:', len(GEOS), flush=True); s.serve_forever()
