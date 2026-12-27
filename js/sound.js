// Sound for the walk-through. Rain, wind, water, birds, crickets and a bell are made in the browser with the Web Audio API. It stays
// silent until the visitor turns it on.
// The guide has a voice recorded in advance (js/clips.js): Indic-TTS, a computer voice trained on recordings of Indian speakers, in English
// and nine Indian languages. A line that is not among the recordings is read by the most natural voice at hand: a finer Indian voice of the
// device, then the Claude voice (offered when the page is opened as a Claude artifact in some browsers; it has no Indian accent to choose),
// then the device's plain voices, one from India first. The visitor can pick any of them in Options.
import { Clips } from './clips.js';
const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
const base = l => String(l || '').toLowerCase().split(/[-_]/)[0], IN = v => /[-_]IN$/i.test(v.lang), fine = v => /natural|neural|enhanced|premium|online/i.test(v.name) ? 1 : 0;
const what = v => { let d = ''; try { d = new Intl.DisplayNames(['en'], { type: 'language', languageDisplay: 'standard' }).of(String(v.lang).replace('_', '-')) || ''; } catch { /* an odd language tag: the name alone */ } return d && !v.name.toLowerCase().includes(d.toLowerCase()) ? `${v.name}, ${d}` : v.name; };
export class Sound {
  constructor() { this.on = false; this.talking = false; this.m = {}; this.pref = 'auto'; this.denied = false; this.langs = null; this.clips = new Clips(); try { speechSynthesis.addEventListener('voiceschanged', () => this.onvoices?.()); } catch { /* no device voices here */ } }   // a device's voices often arrive a moment after the page
  get can() { return !!AC; }
  get dev() { return 'speechSynthesis' in globalThis && 'SpeechSynthesisUtterance' in globalThis; }
  get canSpeak() { return !this.denied && (!!this.tts || this.dev || !!Object.keys(this.clips.langs).length); }
  // Looks once for the host's voice. The host may take long to answer, so the wait is capped and a late answer is still used from then on.
  voice(wait = 2500) { if (!this.clips.pos) this.clips.load().then(ok => ok && this.onvoices?.()); this.vp ||= (async () => { try { const c = globalThis.claude; if (typeof c?.use === 'function') this.tts = await c.use('tts') || null; } catch { this.tts = null; } if (this.tts) { try { const L = await this.tts.languages?.(); if (Array.isArray(L)) this.langs = L.map(String); } catch { /* the list is optional */ } this.onvoices?.(); } return this.tts; })(); return Promise.race([Promise.all([this.vp, this.clips.load()]), new Promise(r => setTimeout(r, wait, null))]); }
  get busy() { return this.talking && performance.now() - this.tk < 60000; }
  start() {
    if (!AC) return false; try { const A = this.ctx ||= new AC(); this.wake(); A.resume?.(); if (!this.out) this.build(A); this.on = true; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* only Safari has it: it lets the guide be heard while the phone's ring switch is off */ } this.out.gain.cancelScheduledValues(A.currentTime); this.out.gain.setTargetAtTime(.9, A.currentTime, .5); clearInterval(this.tm); this.tm = setInterval(() => this.life(), 260); return true; } catch { return false; }
  }
  // A phone lets sound start only at a touch, and may stop it when the page was away: until the sound runs, each touch or key asks again
  wake() { if (this.wk) return; this.wk = true; const go = () => { if (this.on && this.ctx.state !== 'running') this.ctx.resume?.()?.catch?.(() => { /* not yet */ }); }; for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, go, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); }); }
  // Resolves when sound can be heard; false when it cannot within this many milliseconds
  ready(ms = 1500) { const A = this.ctx; if (A.state === 'running') return Promise.resolve(true); A.resume?.()?.catch?.(() => { /* not yet */ }); return new Promise(ok => { const t = setTimeout(() => end(A.state === 'running'), ms), f = () => A.state === 'running' && end(true), end = v => { clearTimeout(t); A.removeEventListener?.('statechange', f); ok(v); }; A.addEventListener?.('statechange', f); }); }
  stop() { this.on = false; this.hush(); clearInterval(this.tm); if (this.ctx && this.out) { this.out.gain.setTargetAtTime(0, this.ctx.currentTime, .12); setTimeout(() => { if (!this.on) this.ctx.suspend?.(); }, 800); } }
  build(A) {
    const out = this.out = A.createGain(); out.gain.value = 0; const lim = A.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; out.connect(lim); lim.connect(A.destination); const vo = this.vo = A.createGain(); vo.gain.value = 1; vo.connect(A.destination);   // the recorded guide has its own way out, so the sounds of the place can step back while it speaks
    const n = A.sampleRate * 4, wb = A.createBuffer(1, n, A.sampleRate), bb = A.createBuffer(1, n, A.sampleRate), w = wb.getChannelData(0), b = bb.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { w[i] = Math.random() * 2 - 1; v = (v + .02 * w[i]) / 1.02; b[i] = v * 3.2; }
    for (let i = 0; i < 2000; i++) { const k = i / 2000; b[n - 2000 + i] = b[n - 2000 + i] * (1 - k) + b[i] * k; }   // soften the loop join of the low noise
    const src = buf => { const s = A.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 3); return s; }, flt = (type, f, q = .7) => { const x = A.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, gain = () => { const g = A.createGain(); g.gain.value = 0; g.connect(out); return g; }, lfo = (hz, depth, to) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(to); o.start(); return g; };
    const L = this.L = {};
    { const g = L.rain = gain(), a = flt('highpass', 1300), c = flt('lowpass', 7200); src(wb).connect(a); a.connect(c); c.connect(g); const g2 = A.createGain(); g2.gain.value = .5; const d = flt('bandpass', 420, .6); src(wb).connect(d); d.connect(g2); g2.connect(g); }
    { const g = L.wind = gain(), f = flt('bandpass', 380, .9), amp = A.createGain(); amp.gain.value = .7; src(bb).connect(f); f.connect(amp); amp.connect(g); lfo(.07, 170, f.frequency); lfo(.11, .28, amp.gain); }
    { const g = L.waves = gain(), f = flt('lowpass', 850), amp = A.createGain(); amp.gain.value = .55; src(bb).connect(f); f.connect(amp); amp.connect(g); lfo(.12, .45, amp.gain); const h = flt('highpass', 2500), hg = A.createGain(); hg.gain.value = .05; src(wb).connect(h); h.connect(hg); hg.connect(amp); }
    { const g = L.stream = gain(), f = flt('bandpass', 1500, .7); src(wb).connect(f); f.connect(g); }
    { const g = L.night = gain(), o = A.createOscillator(), amp = A.createGain(), gate = A.createGain(); o.frequency.value = 4350; amp.gain.value = .5; gate.gain.value = .5; o.connect(amp); amp.connect(gate); gate.connect(g); o.start(); const p = A.createOscillator(), pg = A.createGain(); p.type = 'square'; p.frequency.value = 31; pg.gain.value = .5; p.connect(pg); pg.connect(amp.gain); p.start(); lfo(.55, .5, gate.gain); }
    L.birds = gain(); L.bell = gain(); L.birds.gain.value = 1; L.bell.gain.value = 1;
  }
  // m: levels from 0 to 1 for rain, wind, waves, stream, night (crickets), birds and bell
  mix(m) { this.m = m; if (!this.ctx || !this.out) return; const t = this.ctx.currentTime, set = (k, v) => this.L[k].gain.setTargetAtTime(v, t, .6); set('rain', .2 * (m.rain || 0)); set('wind', .5 * (m.wind || 0)); set('waves', .5 * (m.waves || 0)); set('stream', .15 * (m.stream || 0)); set('night', .03 * (m.night || 0)); }
  life() {   // short events: bird phrases and a temple bell, at random
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return; const m = this.m, A = this.ctx; if (m.birds && Math.random() < .09 * m.birds) this.chirp(A); if (m.bell && Math.random() < .012) this.ring(A);
  }
  chirp(A) { const t0 = A.currentTime + .02, n = 2 + Math.floor(Math.random() * 5), f0 = 2300 + Math.random() * 2300, up = Math.random() < .5 ? 1.25 : .8, pan = A.createStereoPanner ? A.createStereoPanner() : null; if (pan) { pan.pan.value = Math.random() * 1.6 - .8; pan.connect(this.L.birds); } const dst = pan || this.L.birds, vol = .02 + Math.random() * .04;
    for (let i = 0; i < n; i++) { const o = A.createOscillator(), g = A.createGain(), t = t0 + i * (.09 + Math.random() * .05), d = .05 + Math.random() * .06; o.frequency.setValueAtTime(f0 * (1 + (Math.random() - .5) * .12), t); o.frequency.exponentialRampToValueAtTime(f0 * up, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + .02); } }
  ring(A) { const t = A.currentTime + .02, f = 500 + Math.random() * 160; for (const [k, a, d] of [[1, .05, 3.4], [2.01, .03, 2.4], [2.76, .022, 1.8], [5.4, .012, 1.1], [8.93, .006, .6]]) { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .006); g.gain.exponentialRampToValueAtTime(.0003, t + d); o.connect(g); g.connect(this.L.bell); o.start(t); o.stop(t + d + .05); } }
  // ---- the spoken guide ----
  // The device's voices for a language, best first: one from India before any other, a finer one before a plain one.
  device(lang = 'en') { if (!this.dev) return []; try { const b = base(lang); return speechSynthesis.getVoices().filter(v => base(v.lang) === b).sort((x, y) => IN(y) - IN(x) || fine(y) - fine(x) || (b === 'en' ? /GB/i.test(y.lang) - /GB/i.test(x.lang) : 0) || !!y.default - !!x.default); } catch { return []; } }
  // Whether the Claude voice reads this language: English always, another language only where the voice itself lists it (it does so only in some versions)
  claude(lang) { return !!this.tts && !this.denied && (base(lang) === 'en' || !!this.langs?.some(x => base(x) === base(lang))); }
  // What can read a text in this language, for the menu in Options: [{ id, label, indian, hindi, v }]. For English a Hindi voice counts too (it reads English with an Indian accent, sometimes stumbling), and is said to be one.
  choices(lang = 'en') {
    const out = this.clips.has(base(lang)) && AC ? [{ id: 'rec', label: 'Natural Indian voice', indian: true, rec: true }] : []; out.push(...this.device(lang).map(v => ({ id: 'd:' + v.voiceURI, v, label: what(v), indian: IN(v), fine: !!fine(v) })));
    if (base(lang) === 'en') for (const v of this.device('hi')) if (IN(v)) out.push({ id: 'd:' + v.voiceURI, v, label: `${what(v)}, reading English`, indian: true, hindi: true });
    if (this.claude(lang)) out.push({ id: 'claude', label: 'Claude voice' });
    return out;
  }
  // The automatic choice: the recorded guide, then the most natural of the rest (live): a finer Indian voice of the device, the Claude voice, a plain Indian voice, a Hindi voice for English, then anything that reads the language
  auto(lang = 'en') { return this.choices(lang).find(c => c.rec) || this.live(lang); }
  live(lang = 'en') { const C = this.choices(lang).filter(c => !c.rec); return C.find(c => c.indian && c.fine && !c.hindi) || C.find(c => c.id === 'claude') || C.find(c => c.indian && !c.hindi) || C.find(c => c.hindi) || C[0] || null; }
  chosen(lang = 'en') { return this.denied ? null : this.choices(lang).find(c => c.id === this.pref) || this.auto(lang); }
  // own: the page wrote the text itself, so its language can be named to the Claude voice (never for text that came from elsewhere)
  // en: the English texts it is made of, by which its recordings are found; next: those of the stop after it, fetched ahead; some: see plan() in js/clips.js. True says that something will be heard, false that nothing can read it.
  speak(text, { lang = 'en', own = true, en = null, next = null, some = false } = {}) {
    if (!text || this.denied || !this.on) return false; let c = this.chosen(lang); if (!c) return false; const live = c.rec ? this.live(lang) : c;
    if (c.rec) { const lines = q => q && (this.clips.plan(base(lang), q, some) || (q.length > 2 ? this.clips.plan(base(lang), q.slice(0, 2), some) : null)) /* what the guide adds may not be recorded yet: then the title and the line are heard, and the rest is read on the screen */, plan = this.on && this.ctx && en && lines(en); if (plan) { const n = this.turn = (this.turn || 0) + 1; this.quiet(); this.play(plan, n, next && lines(next)).catch(() => { if (this.turn !== n) return; this.talking = false; this.duck(false); if (live) this.read(text, live, lang, own); }); return true; } if (!live) return false; c = live; }
    return this.read(text, c, lang, own);
  }
  quiet() { try { this.src?.stop(); } catch { /* it had ended */ } this.src = null; try { this.tts?.stop?.(); } catch { /* nothing to stop */ } try { globalThis.speechSynthesis?.cancel(); } catch { /* nothing to stop */ } }
  duck(on) { if (this.ctx && this.out && this.on) this.out.gain.setTargetAtTime(on ? .45 : .9, this.ctx.currentTime, .25); }
  async play(plan, n, next) {
    this.talking = true; this.tk = performance.now(); const A = this.ctx, B = plan.map(u => this.clips.decoded(A, u)); for (const b of B) b.catch(() => { /* told below */ }); await B[0]; if (this.turn !== n) return; if (!await this.ready()) throw new Error(this.ctx.state); if (this.turn !== n) return; this.tk = performance.now(); this.duck(true);
    for (const [i, p] of B.entries()) { const b = await p; if (this.turn !== n) return; await new Promise(ok => { const s = this.src = A.createBufferSource(); s.buffer = b; s.connect(this.vo); s.onended = ok; s.start(A.currentTime + .04 + (i ? this.clips.gap || 0 : 0)); }); if (this.turn !== n) return; }
    this.talking = false; this.duck(false); if (next) for (const u of next) this.clips.decoded(A, u).catch(() => { /* it is fetched again when its turn comes */ });   // the next stop's lines are fetched ahead
  }
  read(text, c, lang, own) {
    const n = this.turn = (this.turn || 0) + 1; try { this.src?.stop(); } catch { /* it had ended */ } this.src = null; this.duck(false);
    if (c.id === 'claude') { try { globalThis.speechSynthesis?.cancel(); } catch { /* nothing to stop */ } this.talking = true; this.tk = performance.now(); const t = String(text).slice(0, 2000), tag = base(lang) === 'en' ? 'en-IN' : lang, tell = e => { if (e?.code === 'not_granted') { this.denied = true; this.ondenied?.(); } };   /* the viewer turned reading aloud off: the guide stays silent from here on, in every voice */
      Promise.resolve().then(() => own ? this.tts.speak(t, { language: tag }).catch(e => e?.code && /not_granted|busy|rate_limited/.test(e.code) || this.turn !== n ? Promise.reject(e) : this.tts.speak(t)) : this.tts.speak(t)).catch(tell).finally(() => { if (this.turn === n) this.talking = false; }); return true; }
    try { const S = speechSynthesis; S.cancel(); try { this.tts?.stop?.(); } catch { /* nothing to stop */ } const u = new SpeechSynthesisUtterance(text); u.voice = c.v; u.lang = c.v.lang; u.rate = .96; u.onend = u.onerror = () => { if (this.turn === n) this.talking = false; }; this.talking = true; this.tk = performance.now(); S.speak(u); return true; } catch { this.talking = false; return false; }
  }
  hush() { this.talking = false; this.turn = (this.turn || 0) + 1; try { this.src?.stop(); } catch { /* it had ended */ } this.src = null; try { this.tts?.stop?.(); } catch { /* nothing to stop */ } try { if ('speechSynthesis' in globalThis) speechSynthesis.cancel(); } catch { /* nothing to stop */ } }
}
