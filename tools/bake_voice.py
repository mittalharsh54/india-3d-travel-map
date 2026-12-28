"""Records the guide's lines with Indic-TTS (AI4Bharat, IIT Madras; MIT licence; https://github.com/AI4Bharat/Indic-TTS).

  1. node tools/voice_units.mjs WORK                       the lines, language by language
  2. python tools/bake_voice.py say  WORK MODELS hi head   one MP3 a line in WORK/clips/hi (part: head | more | gen); lines already there are kept
  3. python tools/bake_voice.py pack WORK OUT [bytes] [parts]   OUT/<language>.mp3 (headline places), OUT/<language>_more1.mp3 ... (the longer texts of their stops),
     OUT/local1.mp3 ... (typical models) and OUT/index.json (see js/clips.js). bytes: the room there is (the rarest lines of local sights stay out if need be); parts: head,more,gen
  4. python tools/bake_voice.py add WORK OUT [parts] [languages]   only what is new, in further files (hi_2.mp3 ...); the files that are there stay as they are
  5. python tools/bake_voice.py renew WORK OUT <language>   the language's lines recorded anew take the place of all its old ones, in files with new names (a browser may still hold the old)

MODELS holds the unpacked checkpoints of the project's release "v1-checkpoints-release": MODELS/hi/fastpitch, MODELS/hi/hifigan ...
(the optimiser's state and the discriminator in them can be dropped to save memory).
Needs coqui-tts, torch, torchcodec, soundfile, num2words, numpy and ffmpeg. The voice is each model's female speaker.
"""
import json, os, re, subprocess, sys, unicodedata
RATE, KBPS = 22050, 32
# Left alone the voices are flat: Odia, Malayalam and English rise and fall by only 6 to 8 semitones within a line. So the melody each model plans is widened, by the more the
# flatter the voice is (now 10 to 13 semitones everywhere), the pace is a twentieth quicker, and the tone is made a little brighter and more even.
LIVELY = dict(en=1.7, hi=1.35, bn=1.35, mr=1.7, te=1.35, ta=1.35, gu=1.7, kn=1.35, ml=2.1, **{'or': 1.7}); LIFT, PACE = .1, .95
TONE = 'highpass=f=70,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3200:t=q:w=.9:g=3,treble=g=3:f=6500,acompressor=threshold=.09:ratio=2.2:attack=8:release=120:makeup=1.3,alimiter=limit=.95:level=0'

def english(t):
    """Numbers, units and signs written out the way a guide says them."""
    from num2words import num2words as nw
    year = lambda n: nw(n, to='year')
    dec = lambda y: year(y) + 's' if y % 100 == 0 else re.sub(r'y$', 'ies', year(y))     # 1600s: sixteen hundreds; 1570s: fifteen seventies
    for a, b in {'°C': ' degrees Celsius', 'Baháʼí': 'Bahai', 'façade': 'facade', 'Façade': 'Facade', 'Crêpes': 'Crepes', 'ॐ': 'Om', 'UNESCO': 'Unesco', 'MG Marg': 'M G Marg', 'St Francis': 'Saint Francis', '₹50 note': 'fifty rupee note', ' BCE': ' B C E', ' CE': ' C E', '1–10 December': 'first to tenth of December', 'on 15 August': 'on the fifteenth of August', 'A 72.5 m ': 'A seventy-two point five metre ', 'A 42 m ': 'A forty-two metre ', '2-foot-gauge': 'two foot gauge', 'on 1–10 December': 'from the first to the tenth of December', '950–1050': 'nine fifty to ten fifty', '7th–8th': 'seventh to eighth', ' × ': ' by '}.items(): t = t.replace(a, b)
    t = re.sub(r'\b(\d{4}s)\b', lambda m: dec(int(m[1][:-1])), t)
    t = re.sub(r'(\d+(?:,\d{3})*(?:\.\d+)?)[\s-](km|m|ft|foot)\b(?!\w)', lambda m: m[1] + (' foot' if m[2] == 'foot' else {'km': ' kilometres', 'm': ' metres', 'ft': ' feet'}[m[2]]), t)
    t = re.sub(r'\b(\d+)(st|nd|rd|th)\b', lambda m: nw(int(m[1]), to='ordinal'), t)
    t = re.sub(r'\b\d{1,3}(?:,\d{3})+\b', lambda m: nw(int(m[0].replace(',', ''))).replace(',', ''), t)
    t = re.sub(r'\b\d+\.\d+\b', lambda m: nw(float(m[0])), t)
    t = re.sub(r'\b(1[0-9]{3}|20[0-9]{2})\b', lambda m: year(int(m[0])), t)
    return re.sub(r'\d+', lambda m: nw(int(m[0])), t)

def plain(t, vocab):
    """Only signs the model knows. The danda becomes a full stop, quotation marks go, dashes become a short pause."""
    for a, b in {'ॐ': 'ओम', 'ૐ': 'ઓમ', 'ௐ': 'ஓம்', '&': ',', '/': ', '}.items(): t = t if a in vocab else t.replace(a, b)
    t = t.replace('।', '.').replace('…', '.').replace('–', ', ').replace('—', ', ').replace('’', "'").replace('‘', "'")
    t = re.sub(r'[“”"«»()]', ' ', t).replace(';', ',').replace(' ,', ',')
    for a, b in {'\u0b21\u0b3c': '\u0b5c', '\u0b22\u0b3c': '\u0b5d', '\u09a1\u09bc': '\u09dc', '\u09a2\u09bc': '\u09dd', '\u09af\u09bc': '\u09df', '\u0921\u093c': '\u095c', '\u0922\u093c': '\u095d'}.items():   # a letter and its dot: the one form or the other, whichever the voice was taught
        t = t.replace(a, b) if b in vocab else t.replace(b, a)
    out, lost = [], set()
    for c in t:
        if c in vocab or c.isspace(): out.append(c); continue
        bare = unicodedata.normalize('NFD', c)[0] if c.isalpha() else c   # é is read as e
        if c in '\u200b\u200c\u200d\ufeff': continue   # joiners have no sound: they go without leaving a gap in the word
        if c.lower() in vocab: out.append(c.lower()); continue
        if bare in vocab or bare.lower() in vocab: out.append(bare if bare in vocab else bare.lower()); continue
        lost.add(c)
        if not unicodedata.category(c).startswith(('L', 'M')): out.append(' ')
    return re.sub(r'\s+', ' ', ''.join(out)).strip(), lost

def say(work, models, lang, part, workers=4):
    import numpy as np, torch, warnings; warnings.filterwarnings('ignore'); torch.set_num_threads(1); k = os.getpid()
    units = json.load(open(f'{work}/units.json')); text = {str(u['h']): english(u['en']) for u in units} if lang == 'en' else json.load(open(f'{work}/say_{lang}.json'))
    out = f'{work}/clips/{lang}'; os.makedirs(out, exist_ok=True); todo = [u for u in units if u['part'] == part and str(u['h']) in text]
    d = f'{models}/{lang}'
    for f in ('fastpitch', 'hifigan'):      # the configuration names the speaker file by the path of the machine it was trained on
        c = json.load(open(f'{d}/{f}/config.json'))
        def fix(o):
            for a, b in (o.items() if isinstance(o, dict) else ()):
                if a == 'speakers_file' and b: o[a] = f'{d}/fastpitch/speakers.pth'
                else: fix(b)
        fix(c); json.dump(c, open(f'{work}/{lang}_{f}_{k}.json', 'w'))
    from TTS.utils.synthesizer import Synthesizer
    S = Synthesizer(tts_checkpoint=f'{d}/fastpitch/best_model.pth', tts_config_path=f'{work}/{lang}_fastpitch_{k}.json', tts_speakers_file=f'{d}/fastpitch/speakers.pth', vocoder_checkpoint=f'{d}/hifigan/best_model.pth', vocoder_config=f'{work}/{lang}_hifigan_{k}.json', use_cuda=False)
    run = S.vocoder_model.model_g.inference
    def quick(c):          # the vocoder in 16-bit floats: half as long again as fast on a processor that has them
        with torch.autocast('cpu', dtype=torch.bfloat16): return run(c).float()
    S.vocoder_model.model_g.inference = quick
    P = S.tts_model.pitch_predictor; plan_ = P.forward; S.tts_model.length_scale = PACE
    def wider(*a, **q): o = plan_(*a, **q); m = o.mean(); return m + (o - m) * LIVELY[lang] + LIFT
    P.forward = wider
    ch = S.tts_config['characters']; vocab = set(ch['characters'] + ch['punctuations']); lost, secs, done = {}, 0, 0
    every = len(todo); kids = []
    for k in range(int(workers)):          # the voice is loaded once and shared: each worker is a fork that takes its share of the lines
        pid = os.fork()
        if pid: kids.append(pid); continue
        todo = [u for i, u in enumerate(todo) if i % int(workers) == k]; break
    else:
        bad = sum(os.waitpid(p, 0)[1] != 0 for p in kids); print(lang, part, 'finished,', every, 'lines,', bad, 'workers failed', flush=True); sys.exit(1 if bad else 0)
    for u in todo:
        f = f"{out}/{u['h']}.mp3"; src = f"{out}/{u['h']}.txt"; t, miss = plain(text[str(u['h'])], vocab)
        for c in miss: lost.setdefault(c, []).append(u['h'])
        if any(unicodedata.category(c).startswith(('L', 'M')) for c in miss): print('LETTER LOST', lang, u['h'], miss, t[:120], flush=True)
        if os.path.exists(f) and os.path.exists(src) and open(src).read() == t: open(f"{out}/{u['h']}.raw", 'w').write(text[str(u['h'])]); continue
        bits = [b.strip() for b in re.split(r'(?<=[.!?])\s+', t) if re.search(r'\w', b)]; wav = [np.zeros(int(.03 * RATE), 'float32')]
        for i, b in enumerate(bits):
            w = np.asarray(S.tts(b if re.search(r'[.!?]$', b) else b + '.', speaker_name='female', split_sentences=False), 'float32'); a = np.abs(w); on = np.where(a > .012 * max(a.max(), 1e-6))[0]
            w = w[max(0, on[0] - int(.02 * RATE)):on[-1] + int(.09 * RATE)] if len(on) else w; w[-200:] *= np.linspace(1, 0, min(200, len(w)))[-len(w[-200:]):]; wav += [w, np.zeros(int((.42 if i < len(bits) - 1 else .34) * RATE), 'float32')]
        w = np.concatenate(wav); loud = np.sqrt(np.mean(w[np.abs(w) > .02 * np.abs(w).max()] ** 2)); w = w * (.13 / max(loud, 1e-6)); w = np.tanh(w * 1.05) / 1.05 if np.abs(w).max() > .95 else w
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', TONE, '-c:a', 'libmp3lame', '-b:a', f'{KBPS}k', '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', f], input=w.tobytes(), check=True)
        open(src, 'w').write(t); open(f"{out}/{u['h']}.raw", 'w').write(text[str(u['h'])]); secs += len(w) / RATE; done += 1
        if done % 50 == 0: print(lang, part, k, done, 'of', len(todo), round(secs / 60, 1), 'min', flush=True)
    print(lang, part, k, 'done:', done, 'new,', len(todo), 'in its share,', round(secs / 60, 1), 'min spoken; signs the voice does not know:', {c: len(v) for c, v in lost.items()}, flush=True); os._exit(0)

CUT = 10          # frames of silence (26 ms each) that a line is stored without: say() ends every line with .34 s of it, and js/sound.js waits that long instead
def frames(b):    # where each frame of a 22,050 Hz MP3 begins
    at, o = [], 0
    while o + 4 <= len(b):
        if b[o] != 0xff or b[o + 1] & 0xfe != 0xf2 or b[o + 2] >> 2 & 3 or not 0 < b[o + 2] >> 4 < 15: sys.exit('not a frame of the kind written here')
        at.append(o); o += 72000 * (0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160)[b[o + 2] >> 4] // RATE + (b[o + 2] >> 1 & 1)
    return at + [o]
def tail(b):      # the line without its last frames, and without the first one if that only holds the encoder's notes
    f = frames(b); return b[f[1] if b'Info' in b[:f[1]] or b'Xing' in b[:f[1]] else 0:f[-1 - CUT]]

def pack(work, out, room=4e9, parts='head,more,gen'):
    os.makedirs(out, exist_ok=True); room = float(room); parts = parts.split(','); units = [u for u in json.load(open(f'{work}/units.json')) if u['part'] in parts]; langs = {}; used = []
    uses = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../data/voice_use.json')))['uses']; there = sorted(os.listdir(f'{work}/clips')); size = {}
    for u in units:
        for l in there:
            f = f"{work}/clips/{l}/{u['h']}.mp3"
            if os.path.exists(f): size[u['h']] = size.get(u['h'], 0) + len(tail(open(f, 'rb').read()))
    over = sum(size.values()) - room; rare = set()
    for u in sorted((u for u in units if u['part'] == 'gen'), key=lambda u: uses.get(str(u['h']), 1e9)):
        if over <= 0: break
        rare.add(u['h']); over -= size.get(u['h'], 0); most = uses.get(str(u['h']))
    if rare: print('left out to fit:', len(rare), 'lines of local sights, each spoken at', most, 'stops or fewer')
    for f in os.listdir(out):
        if re.fullmatch(r'(..|.._\d+|.._more\d+|local\d+)\.mp3', f): os.remove(f'{out}/{f}')      # the files of the last time
    pool = {'name': None, 'blob': bytearray(), 'k': 0}          # the lines of local sights: all languages share these files, as the page may hold only 512
    def save(fn, blob): open(f'{out}/{fn}', 'wb').write(blob); print(fn, round(len(blob) / 1e6, 1), 'MB')
    for l in sorted(os.listdir(f'{work}/clips')):
        text = {str(u['h']): english(u['en']) for u in units} if l == 'en' else json.load(open(f'{work}/say_{l}.json')); files, at, old = [f'{l}.mp3'], {}, 0; head = bytearray(); long = bytearray(); nl = 1
        for part in ('head', 'more', 'gen'):
            for u in units:
                f = f"{work}/clips/{l}/{u['h']}.mp3"
                if u['part'] != part or u['h'] in rare or not os.path.exists(f) or str(u['h']) not in text: continue
                raw = f[:-3] + 'raw'
                if not os.path.exists(raw) or open(raw).read() != text[str(u['h'])]: old += 1; continue   # recorded from an earlier wording
                b = tail(open(f, 'rb').read())
                if part == 'head':
                    if len(head) + len(b) > 32e6: save(files[-1], head); files.append(f'{l}_{len(files) + 1}.mp3'); head = bytearray()
                    blob, fn = head, files[-1]; first = fn
                elif part == 'more':
                    if len(long) + len(b) > 32e6: save(f'{l}_more{nl}.mp3', long); nl += 1; long = bytearray()
                    blob, fn = long, f'{l}_more{nl}.mp3'
                    if fn not in files: files.append(fn)
                else:
                    if not pool['name'] or len(pool['blob']) + len(b) > 32e6:          # a file of the page may hold 32 MiB (33.5e6 bytes)
                        if pool['name']: save(pool['name'], pool['blob'])
                        pool['k'] += 1; pool['name'] = f"local{pool['k']}.mp3"; pool['blob'] = bytearray()
                    blob, fn = pool['blob'], pool['name']
                    if fn not in files: files.append(fn)
                at[u['h']] = (files.index(fn), len(blob), len(b)); blob += b
        if head: save(first, head)
        if long: save(f'{l}_more{nl}.mp3', long)
        if old: print(l, 'left out:', old, 'recordings of an earlier wording')
        langs[l] = (files, at); used.append(set(at))
    if pool['name']: save(pool['name'], pool['blob'])
    keep = [u['h'] for u in units if any(u['h'] in s for s in used)]
    json.dump({'about': "The guide's recorded lines: Indic-TTS by AI4Bharat (IIT Madras), MIT licence, a computer voice trained on recordings of Indian speakers. Written by tools/bake_voice.py; js/clips.js reads it.", 'gap': round(CUT * 576 / RATE, 3), 'units': keep, 'langs': {l: {'files': f, 'at': [n for h in keep for n in at.get(h, (0, 0, 0))]} for l, (f, at) in langs.items()}}, open(f'{out}/index.json', 'w'), separators=(',', ':'))
    print('index.json', round(os.path.getsize(f'{out}/index.json') / 1e3), 'KB,', len(keep), 'lines,', {l: len(a) for l, (_, a) in langs.items()})

def add(work, out, parts='head,more', only=''):
    """Puts what is new into further files (hi_2.mp3 ...) and leaves the files that are there as they are, so an update carries only the new lines."""
    j = json.load(open(f'{out}/index.json')); at = {h: i for i, h in enumerate(j['units'])}; units = json.load(open(f'{work}/units.json')); parts = parts.split(',')
    for u in units:
        if u['h'] not in at: at[u['h']] = len(j['units']); j['units'].append(u['h'])
    for l in sorted(os.listdir(f'{work}/clips')):
        if only and l not in only.split(','): continue
        text = {str(u['h']): english(u['en']) for u in units} if l == 'en' else json.load(open(f'{work}/say_{l}.json'))
        L = j['langs'].setdefault(l, {'files': [], 'at': []}); there = [open(f'{out}/{f}', 'rb').read() for f in L['files']]
        k = 1 + max([1] + [int(m[1]) for f in L['files'] if (m := re.fullmatch(l + r'_(\d+)\.mp3', f))]); blob = bytearray(); kept = new = old = 0; name = f'{l}_{k}.mp3'; no = -1
        L['at'] += [0] * (3 * len(j['units']) - len(L['at']))
        for u in sorted(units, key=lambda u: ('head', 'more', 'gen').index(u['part'])):
            i = 3 * at[u['h']]; f = f"{work}/clips/{l}/{u['h']}.mp3"; raw = f[:-3] + 'raw'
            if not os.path.exists(f): continue
            if not os.path.exists(raw) or open(raw).read() != text.get(str(u['h'])): old += L['at'][i + 2] > 0; L['at'][i:i + 3] = [0, 0, 0]; continue      # recorded from an earlier wording
            b = tail(open(f, 'rb').read()); q, o, n = L['at'][i:i + 3]
            if n and there[q][o:o + n] == b: kept += 1; continue
            if not n and u['part'] not in parts: continue
            if len(blob) + len(b) > 32e6: open(f'{out}/{name}', 'wb').write(blob); k += 1; name = f'{l}_{k}.mp3'; blob = bytearray(); no = -1
            if no < 0: no = len(L['files']); L['files'].append(name)
            L['at'][i:i + 3] = [no, len(blob), len(b)]; blob += b; new += 1
        if blob: open(f'{out}/{name}', 'wb').write(blob)
        print(l, 'kept', kept, 'new', new, 'of an earlier wording', old, L['files'][-1], round(len(blob) / 1e6, 1), 'MB')
    for L in j['langs'].values(): L['at'] += [0] * (3 * len(j['units']) - len(L['at']))
    json.dump(j, open(f'{out}/index.json', 'w'), separators=(',', ':'))
    print('index.json', round(os.path.getsize(f'{out}/index.json') / 1e3), 'KB')

def renew(work, out, lang):
    """One language recorded anew: nothing is changed unless every line it has now is there again."""
    j = json.load(open(f'{out}/index.json')); L = j['langs'][lang]; old = {h for i, h in enumerate(j['units']) if i * 3 + 2 < len(L['at']) and L['at'][i * 3 + 2]}
    miss = [h for h in old if not os.path.exists(f'{work}/clips/{lang}/{h}.mp3')]
    if miss: sys.exit(f'{lang}: {len(miss)} of {len(old)} lines are not recorded yet')
    was = set(L['files']); L['at'] = [0] * len(L['at']); json.dump(j, open(f'{out}/index.json', 'w'), separators=(',', ':')); add(work, out, 'head,more,gen', lang)
    j = json.load(open(f'{out}/index.json')); L = j['langs'][lang]; used = sorted({L['at'][i] for i in range(0, len(L['at']), 3) if L['at'][i + 2]}); to = {a: b for b, a in enumerate(used)}
    for i in range(0, len(L['at']), 3): L['at'][i] = to[L['at'][i]] if L['at'][i + 2] else 0
    L['files'] = [L['files'][a] for a in used]; json.dump(j, open(f'{out}/index.json', 'w'), separators=(',', ':'))
    for f in was - {f for q in j['langs'].values() for f in q['files']}: os.remove(f'{out}/{f}'); print('gone:', f)

if __name__ == '__main__':
    a = sys.argv[1:]
    say(*a[1:]) if a and a[0] == 'say' else pack(*a[1:]) if a and a[0] == 'pack' else add(*a[1:]) if a and a[0] == 'add' else renew(*a[1:]) if a and a[0] == 'renew' else print(__doc__)
