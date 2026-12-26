// The guide's recorded lines: what the walk-throughs say, spoken in advance by Indic-TTS (AI4Bharat, IIT Madras; MIT licence), a voice
// model trained on recordings of Indian speakers. Made by tools/bake_voice.py. assets/voice/index.json says where each line is:
//   { gap: seconds of silence to keep between two lines, units: [hash, ...], langs: { hi: { files: ['hi.mp3', ...], at: [file, start, bytes, file, start, bytes, ...] } } }
// A line is one entry of the page's English texts, known by a hash of the English; at holds three numbers for each unit in the same
// order, with 0 bytes where the language has no recording. Every line is a whole MP3 of its own, one after another in a few files, and
// only the bytes of the line that is wanted are fetched where the server allows it.
const DIR = 'assets/voice/';
export const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };   // FNV-1a over UTF-16 code units, the same as in tools/voice_units.mjs
export class Clips {
  constructor(get = (u, o) => fetch(u, o)) { this.get = get; this.pos = null; this.langs = {}; this.buf = new Map(); this.whole = new Map(); this.gate = new Map(); }
  load() { return this.lp ||= (async () => { const r = await this.get(DIR + 'index.json'); if (!r.ok) throw new Error('no recordings'); const j = await r.json(); this.pos = new Map(j.units.map((h, i) => [h, i])); this.langs = j.langs; this.gap = j.gap || 0; return true; })().catch(() => { this.lp = null; /* asked for again the next time */ return false; }); }
  has(lang) { return !!this.langs[lang]; }
  unit(lang, en) { const i = this.pos?.get(hash(en)), L = this.langs[lang]; return i == null || !L || !L.at[i * 3 + 2] ? null : { file: L.files[L.at[i * 3]], from: L.at[i * 3 + 1], n: L.at[i * 3 + 2] }; }
  // The recordings that make up some English texts, in order; null unless every word of them is recorded.
  // some: for a local sight. What it quotes ("From Wikidata: ...") stands on the screen and has no recording: only that sentence, and what follows it in the same text up to the next recorded one, may be missing.
  plan(lang, texts, some = false) {
    if (!this.pos || !this.has(lang)) return null; const out = [], last = texts[texts.length - 1]; let body = 0, quote = false;
    for (const t of texts) { const s = String(t || '').trim(); quote = false; if (!s) continue; const one = this.unit(lang, s) || this.unit(lang, s.replace(/[.]$/, '')); if (one) { out.push(one); if (t === last) body++; continue; }
      const p = s.split(/(?<=[.!?…])\s+/); for (let i = 0; i < p.length;) { let j = p.length, u = null; for (; j > i; j--) if ((u = this.unit(lang, p.slice(i, j).join(' ')))) break; if (!u) { if (some && /^From Wiki/.test(p[i])) quote = true; if (!quote) return null; i++; continue; } out.push(u); quote = false; if (t === last) body++; i = j; } }
    return body ? out : null;
  }
  // The first request of a file shows whether the server sends parts: until it is answered the others wait, so that a file sent whole is not asked for twice
  async bytes(u) { const g = this.gate.get(u.file); if (g) { await g.catch(() => 0); return this.fetchLine(u); } let open; this.gate.set(u.file, new Promise(ok => open = ok)); try { return await this.fetchLine(u, open); } catch (e) { this.gate.delete(u.file); throw e; } finally { open(); } }
  async fetchLine(u, open) {
    const url = DIR + u.file, end = u.from + u.n, W = this.whole.get(u.file); if (W) return W(u.from, end);
    const r = await this.get(url, { headers: { Range: `bytes=${u.from}-${end - 1}` } }); if (r.status === 206) { const b = await r.arrayBuffer(); if (b.byteLength === u.n) return b; }
    if (!r.ok) throw new Error('recording not found'); if (r.status === 206) throw new Error('short answer');
    // the server sends the file whole: it is read once, and each line is handed out as soon as its bytes are here
    const total = [], wait = new Set(); let got = 0, done = false, bad = null; const cut = (a, b) => { const o = new Uint8Array(b - a); let at = 0; for (const c of total) { const s = Math.max(a, at), e = Math.min(b, at + c.length); if (e > s) o.set(c.subarray(s - at, e - at), s - a); at += c.length; if (at >= b) break; } return o.buffer; };
    const want = (a, b) => got >= b ? Promise.resolve(cut(a, b)) : done ? Promise.reject(bad || new Error('short file')) : new Promise((ok, no) => wait.add({ a, b, ok, no })); this.whole.set(u.file, want); open?.();
    (async () => { const R = r.body.getReader(); for (;;) { const { value, done: d } = await R.read(); if (d) break; total.push(value); got += value.length; for (const w of wait) if (got >= w.b) { wait.delete(w); w.ok(cut(w.a, w.b)); } } })().catch(e => { bad = e; this.whole.delete(u.file); }).finally(() => { done = true; for (const w of wait) w.no(bad || new Error('short file')); wait.clear(); });
    return want(u.from, end);
  }
  decoded(ctx, u) { const k = u.file + ':' + u.from; let p = this.buf.get(k); if (!p) { p = this.bytes(u).then(b => ctx.decodeAudioData(b)); p.catch(() => this.buf.delete(k)); this.buf.set(k, p); if (this.buf.size > 24) this.buf.delete(this.buf.keys().next().value); } return p; }
}
