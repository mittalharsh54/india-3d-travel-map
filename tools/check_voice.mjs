// the order in which the guide's voice is chosen, with made-up device voices
const mk = (name, lang, d) => ({ name, lang, voiceURI: name, default: !!d });
let VOICES = []; const said = [];
globalThis.speechSynthesis = { getVoices: () => VOICES, addEventListener() { }, cancel() { }, speak(u) { said.push(['device', u.voice?.name, u.lang, u.text]); } };
globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
const { Sound } = await import(new URL('../js/sound.js', import.meta.url));
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const tts = (langs, fail) => ({ languages: langs ? async () => langs : undefined, stop() { }, speak: async (t, o) => { said.push(['claude', o?.language, t]); if (fail) throw { code: fail }; } });
// 1. a phone with Indian voices
VOICES = [mk('Samantha', 'en-US', 1), mk('Daniel', 'en-GB'), mk('Rishi', 'en-IN'), mk('Lekha', 'hi-IN'), mk('Vani', 'ta-IN')]; let s = new Sound();
ok(s.auto('en').v.name === 'Rishi', 'English: the Indian English voice comes first: ' + s.auto('en').label);
ok(s.auto('hi').v.name === 'Lekha' && s.auto('ta').v.name === 'Vani', 'Hindi and Tamil texts get their own voices');
ok(s.auto('bn') === null && s.speak('x', { lang: 'bn' }) === false, 'no Bengali voice and no Claude voice: nothing is read');
ok(s.choices('en').map(c => c.label).join(' | ') === 'Rishi, English (India) | Daniel, English (United Kingdom) | Samantha, English (United States) | Lekha, Hindi (India), reading English', 'the menu: ' + s.choices('en').map(c => c.label).join(' | '));
s.tts = tts(['en', 'hi', 'ta']); ok(s.auto('en').v?.name === 'Rishi', 'with the Claude voice on offer too, the Indian voice still leads');
s.pref = 'claude'; s.speak('Hello', { lang: 'en' }); await new Promise(r => setTimeout(r, 5)); ok(said.at(-1)[0] === 'claude' && said.at(-1)[1] === 'en-IN', 'a visitor who picks the Claude voice gets it, with the language named: ' + JSON.stringify(said.at(-1)));
s.speak('From a web page', { lang: 'en', own: false }); await new Promise(r => setTimeout(r, 5)); ok(said.at(-1)[0] === 'claude' && said.at(-1)[1] === undefined, 'for text the page did not write, no language is named');
// 2. a desktop without an Indian English voice
VOICES = [mk('Google US English', 'en-US', 1), mk('Google UK English Female', 'en-GB'), mk('Google हिन्दी', 'hi-IN')]; s = new Sound();
ok(s.auto('en').hindi === true, 'no Indian English voice and no Claude voice: the Hindi voice reads English: ' + s.auto('en').label);
s.tts = tts(null); ok(s.auto('en').id === 'claude', 'with the Claude voice on offer it comes before a Hindi voice reading English');
ok(s.auto('hi').v.name === 'Google हिन्दी', 'Hindi text: the device Hindi voice');
ok(s.auto('te') === null, 'Telugu text, no device voice, a Claude voice that does not say what it reads: nothing is offered, and the guide stays in English');
s.tts = tts(['en', 'hi']); s.langs = ['en', 'hi']; ok(s.auto('te') === null, 'a Claude voice that lists its languages without Telugu is not offered for Telugu');
// 3. the viewer has turned reading aloud off
VOICES = [mk('Google US English', 'en-US', 1)]; s = new Sound(); s.tts = tts(['en'], 'not_granted'); let told = 0; s.ondenied = () => told++;
const n0 = said.length; s.speak('One'); await new Promise(r => setTimeout(r, 5)); const was = said.slice(n0).map(x => x[0]).join();
ok(was === 'claude' && s.denied && told === 1 && !s.canSpeak, 'refused once: asked once, no second try, the page is told');
ok(s.speak('Two') === false && said.length === n0 + 1 && s.chosen('en') === null, 'after that nothing is read, not by the device voice either');
// 4. a language tag the Claude voice will not take: the text is read without naming one
s = new Sound(); VOICES = []; s.tts = { stop() { }, speak: async (t, o) => { said.push(['claude', o?.language, t]); if (o?.language) throw { code: 'bad_request' }; } };
const n1 = said.length; s.speak('Three'); await new Promise(r => setTimeout(r, 5)); ok(said.length === n1 + 2 && said.at(-1)[1] === undefined && !s.denied, 'a refused language tag: read once more without it');
// 5. no voices at all
VOICES = []; s = new Sound(); ok(s.auto('en') === null && s.speak('x') === false, 'no voice anywhere: silent, and says so by returning false');
console.log(bad ? bad + ' FAILED' : 'all voice checks pass'); process.exit(bad ? 1 : 0);
