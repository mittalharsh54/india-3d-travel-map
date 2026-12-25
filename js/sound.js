// Sound for the walk-through. Nothing here is a recording: rain, wind, water, birds, crickets and a bell are
// made in the browser with the Web Audio API. The guide is read out in a Claude voice where the page is opened as a
// Claude artifact that offers one, and by the device's own voice everywhere else.
// It stays silent until the visitor turns it on.
const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
export class Sound {
  constructor() { this.on = false; this.talking = false; this.m = {}; }
  get can() { return !!AC; }
  get canSpeak() { return !!this.tts || 'speechSynthesis' in globalThis && 'SpeechSynthesisUtterance' in globalThis; }
  // Looks once for the host's voice. The host may take long to answer, so the wait is capped and a late answer is still used from then on.
  voice(wait = 2500) { this.vp ||= (async () => { try { const c = globalThis.claude; if (typeof c?.use === 'function') this.tts = await c.use('tts') || null; } catch { this.tts = null; } return this.tts; })(); return Promise.race([this.vp, new Promise(r => setTimeout(r, wait, null))]); }
  get busy() { return this.talking && performance.now() - this.tk < 40000; }
  start() {
    if (!AC) return false; try { const A = this.ctx ||= new AC(); A.resume?.(); if (!this.out) this.build(A); this.on = true; this.out.gain.cancelScheduledValues(A.currentTime); this.out.gain.setTargetAtTime(.9, A.currentTime, .5); clearInterval(this.tm); this.tm = setInterval(() => this.life(), 260); return true; } catch { return false; }
  }
  stop() { this.on = false; this.hush(); clearInterval(this.tm); if (this.ctx && this.out) { this.out.gain.setTargetAtTime(0, this.ctx.currentTime, .12); setTimeout(() => { if (!this.on) this.ctx.suspend?.(); }, 800); } }
  build(A) {
    const out = this.out = A.createGain(); out.gain.value = 0; const lim = A.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; out.connect(lim); lim.connect(A.destination);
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
  speak(text) {
    if (!text) return false; const n = this.turn = (this.turn || 0) + 1;
    if (this.tts) { try { globalThis.speechSynthesis?.cancel(); } catch { /* nothing to stop */ } this.talking = true; this.tk = performance.now(); Promise.resolve().then(() => this.tts.speak(String(text).slice(0, 2000))).catch(e => { if (e?.code === 'not_granted') this.tts = null; }).finally(() => { if (this.turn === n) this.talking = false; }); return true; }
    if (!this.canSpeak) return false; try { const S = speechSynthesis; S.cancel(); const u = new SpeechSynthesisUtterance(text), V = S.getVoices(), v = V.find(x => /^en[-_]IN/i.test(x.lang)) || V.find(x => /^en[-_]GB/i.test(x.lang)) || V.find(x => /^en/i.test(x.lang)); if (v) u.voice = v; u.lang = v?.lang || 'en-IN'; u.rate = .96; u.onend = u.onerror = () => { if (this.turn === n) this.talking = false; }; this.talking = true; this.tk = performance.now(); S.speak(u); return true; } catch { this.talking = false; return false; }
  }
  hush() { this.talking = false; this.turn = (this.turn || 0) + 1; try { this.tts?.stop?.(); } catch { /* nothing to stop */ } try { if ('speechSynthesis' in globalThis) speechSynthesis.cancel(); } catch { /* nothing to stop */ } }
}
