// the order in which the guide's voice is chosen, with made-up device voices
const mk = (name, lang, d) => ({ name, lang, voiceURI: name, default: !!d });
let VOICES = []; const said = [];
globalThis.speechSynthesis = { getVoices: () => VOICES, addEventListener() { }, cancel() { }, speak(u) { said.push(['device', u.voice?.name, u.lang, u.text]); } };
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
const { Sound } = await import(new URL('../js/sound.js', import.meta.url));
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const tts = (langs, fail) => ({ languages: langs ? async () => langs : undefined, stop() { }, speak: async (t, o) => { said.push(['claude', o?.language, t]); if (fail) throw { code: fail }; } });
// 1. a phone with Indian voices
VOICES = [mk('Samantha', 'en-US', 1), mk('Daniel', 'en-GB'), mk('Rishi', 'en-IN'), mk('Lekha', 'hi-IN'), mk('Vani', 'ta-IN')]; const fresh = () => { const x = new Sound(); x.on = true; return x; }; let s = fresh();
ok(s.auto('en').v.name === 'Rishi', 'English: the Indian English voice comes first: ' + s.auto('en').label);
ok(s.auto('hi').v.name === 'Lekha' && s.auto('ta').v.name === 'Vani', 'Hindi and Tamil texts get their own voices');
ok(s.auto('bn') === null && s.speak('x', { lang: 'bn' }) === false, 'no Bengali voice and no Claude voice: nothing is read');
ok(s.choices('en').map(c => c.label).join(' | ') === 'Rishi, English (India) | Daniel, English (United Kingdom) | Samantha, English (United States) | Lekha, Hindi (India), reading English', 'the menu: ' + s.choices('en').map(c => c.label).join(' | '));
s.tts = tts(['en', 'hi', 'ta']); ok(s.auto('en').id === 'claude', 'a plain device voice sounds robotic: the Claude voice comes before it'); VOICES.push(mk('Isha (Enhanced)', 'en-IN')); ok(s.auto('en').v?.name === 'Isha (Enhanced)', 'a finer Indian voice of the device comes before the Claude voice'); VOICES.pop();
s.pref = 'claude'; s.speak('Hello', { lang: 'en' }); await new Promise(r => setTimeout(r, 5)); ok(said.at(-1)[0] === 'claude' && said.at(-1)[1] === 'en-IN', 'a visitor who picks the Claude voice gets it, with the language named: ' + JSON.stringify(said.at(-1)));
s.speak('From a web page', { lang: 'en', own: false }); await new Promise(r => setTimeout(r, 5)); ok(said.at(-1)[0] === 'claude' && said.at(-1)[1] === undefined, 'for text the page did not write, no language is named');
// 2. a desktop without an Indian English voice
VOICES = [mk('Google US English', 'en-US', 1), mk('Google UK English Female', 'en-GB'), mk('Google हिन्दी', 'hi-IN')]; s = fresh();
ok(s.auto('en').hindi === true, 'no Indian English voice and no Claude voice: the Hindi voice reads English: ' + s.auto('en').label);
s.tts = tts(null); ok(s.auto('en').id === 'claude', 'with the Claude voice on offer it comes before a Hindi voice reading English');
ok(s.auto('hi').v.name === 'Google हिन्दी', 'Hindi text: the device Hindi voice');
ok(s.auto('te') === null, 'Telugu text, no device voice, a Claude voice that does not say what it reads: nothing is offered, and the guide stays in English');
s.tts = tts(['en', 'hi']); s.langs = ['en', 'hi']; ok(s.auto('te') === null, 'a Claude voice that lists its languages without Telugu is not offered for Telugu');
// 3. the viewer has turned reading aloud off
VOICES = [mk('Google US English', 'en-US', 1)]; s = fresh(); s.tts = tts(['en'], 'not_granted'); let told = 0; s.ondenied = () => told++;
const n0 = said.length; s.speak('One'); await new Promise(r => setTimeout(r, 5)); const was = said.slice(n0).map(x => x[0]).join();
ok(was === 'claude' && s.denied && told === 1 && !s.canSpeak, 'refused once: asked once, no second try, the page is told');
ok(s.speak('Two') === false && said.length === n0 + 1 && s.chosen('en') === null, 'after that nothing is read, not by the device voice either');
// 4. a language tag the Claude voice will not take: the text is read without naming one
s = fresh(); VOICES = []; s.tts = { stop() { }, speak: async (t, o) => { said.push(['claude', o?.language, t]); if (o?.language) throw { code: 'bad_request' }; } };
const n1 = said.length; s.speak('Three'); await new Promise(r => setTimeout(r, 5)); ok(said.length === n1 + 2 && said.at(-1)[1] === undefined && !s.denied, 'a refused language tag: read once more without it');
// 5. no voices at all
// a phone that does not let sound start: the line goes to another voice, and nothing is left "talking"; sound turned off reads nothing
{ const L = 'A line that is recorded.', { hash } = await import(new URL('../js/clips.js', import.meta.url)), was = globalThis.AudioContext; VOICES = [mk('Rishi', 'en-IN')]; s = fresh(); s.clips.pos = new Map([[hash(L), 0]]); s.clips.langs = { en: { files: ['en.mp3'], at: [0, 0, 10] } }; s.clips.decoded = async () => ({});
  s.ctx = { state: 'suspended', currentTime: 0, resume: async () => { } }; s.ready = () => Promise.resolve(false); s.choices = l => [{ id: 'rec', label: 'rec', rec: true, indian: true }, ...s.device(l).map(v => ({ id: 'd', v, label: v.name, indian: true }))]; const n = said.length; ok(s.speak(L, { lang: 'en', en: [L] }) === true, 'a recorded line is taken on'); await new Promise(r => setTimeout(r, 10)); ok(said.length === n + 1 && said.at(-1)[1] === 'Rishi', 'sound that cannot start yet: the device reads the line instead');
  s.on = false; ok(s.speak(L, { lang: 'en', en: [L] }) === false && said.length === n + 1, 'sound turned off: nothing is read'); globalThis.AudioContext = was; }
VOICES = []; s = fresh(); ok(s.auto('en') === null && s.speak('x') === false, 'no voice anywhere: silent, and says so by returning false');
// 6. the recorded guide: found by the English text, whole or sentence by sentence; anything not recorded in full goes to the next voice
const { Clips, hash } = await import(new URL('../js/clips.js', import.meta.url)); const file = new Uint8Array(100).map((_, i) => i), U = ['Main gate', 'A red gate.', 'It is old.', 'Only in English.'];
const idx = { units: U.map(hash), langs: { hi: { files: ['hi.mp3'], at: [0, 0, 10, 0, 10, 20, 0, 30, 5, 0, 0, 0] }, en: { files: ['en.mp3'], at: [0, 0, 10, 0, 10, 20, 0, 30, 5, 0, 35, 40] } } };
const server = ranges => { const seen = []; return [seen, async (u, o) => { seen.push([u, o?.headers?.Range]); if (u.endsWith('.json')) return new Response(JSON.stringify(idx)); const m = /(\d+)-(\d+)/.exec(o?.headers?.Range || ''); return ranges && m ? new Response(file.slice(+m[1], +m[2] + 1), { status: 206 }) : new Response(file, { status: 200 }); }]; };
for (const ranges of [true, false]) { const [seen, get] = server(ranges), c = new Clips(get); ok(await c.load() && c.has('hi') && !c.has('ur'), 'the list of recordings is read'); const p = c.plan('hi', ['Main gate', 'A red gate. It is old.']); ok(p?.length === 3, 'a stop is put together from its title and sentences');
  const b = new Uint8Array(await c.bytes(p[1])), b2 = new Uint8Array(await c.bytes(p[2])); ok(b.length === 20 && b[0] === 10 && b2.length === 5 && b2[0] === 30, ranges ? 'only the bytes of a line are fetched' : 'a server that sends the whole file: read once, each line cut out of it'); ok(seen.filter(x => x[0].endsWith('mp3')).length === (ranges ? 2 : 1), 'requests: ' + seen.length);
  ok(c.plan('hi', ['Only in English.']) === null && c.plan('en', ['Only in English.'])?.length === 1 && c.plan('hi', ['Main gate', 'Something else.']) === null, 'a line without a recording: no half-read stop'); ok(c.plan('hi', ['Main gate', 'From Wikidata: x. A red gate.'], true)?.length === 2 && c.plan('hi', ['Main gate', 'From Wikidata: x.'], true) === null, 'a local sight: the recorded sentences without the quoted one, but never the title alone'); }
{ globalThis.AudioContext = globalThis.AudioContext || class { }; const C = await import(new URL('../js/sound.js', import.meta.url) + '?ac'); VOICES = [mk('Lekha', 'hi-IN')]; const z = new C.Sound(); z.clips = new Clips(server(true)[1]); await z.clips.load(); z.on = true; z.ctx = {}; const played = []; z.play = async p => { played.push(p.length); };
  ok(z.auto('hi').rec && z.live('hi').v.name === 'Lekha', 'the recorded voice leads: ' + z.auto('hi').label); const k = said.length; ok(z.speak('मुख्य द्वार', { lang: 'hi', en: ['Main gate'] }) && played.length === 1 && said.length === k, 'a recorded line is played, no other voice speaks');
  ok(z.speak('कुछ और', { lang: 'hi', en: ['Something else.'] }) && said.length === k + 1 && said.at(-1)[1] === 'Lekha', 'a line without a recording is read by the next voice'); VOICES = []; ok(z.speak('x', { lang: 'hi', en: ['Something else.'] }) === false, 'and by nobody where there is none');
  z.play = async () => { throw new Error('offline'); }; VOICES = [mk('Lekha', 'hi-IN')]; z.speak('मुख्य द्वार', { lang: 'hi', en: ['Main gate'] }); await new Promise(r => setTimeout(r, 5)); ok(said.at(-1)[1] === 'Lekha', 'a recording that cannot be fetched: the next voice reads the line'); z.pref = 'd:Lekha'; const m = played.length; z.speak('मुख्य द्वार', { lang: 'hi', en: ['Main gate'] }); ok(played.length === m && said.at(-1)[1] === 'Lekha', 'a visitor who picks another voice gets it'); }
console.log(bad ? bad + ' FAILED' : 'all voice checks pass'); process.exit(bad ? 1 : 0);
