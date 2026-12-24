// Visitor estimate. No public live sensor feed exists for Indian tourist places, so this spreads the last published
// yearly count over months, weekdays and hours. A real feed can replace it: see LIVE_FEED_URL in config.js.
import { FOOTFALL } from './footfall.js';
export const live = {}; // id -> {n, t} when a real feed is connected
const WK = [1.45, .82, .82, .82, .85, .95, 1.29]; // Sunday first, averages to 1
const bell = (h, m, s) => Math.exp(-((h - m) ** 2) / (2 * s * s));
const HOURS = { monument: h => bell(h, 11, 1.8) + .9 * bell(h, 15.6, 1.8), temple: h => .9 * bell(h, 8, 2.2) + .45 * bell(h, 12.5, 2.4) + bell(h, 18.5, 1.8) + .05, wild: h => bell(h, 7.5, 1.4) + .9 * bell(h, 15.4, 1.3), beach: h => .35 * bell(h, 9, 2) + bell(h, 17, 2) + .02, water: h => .6 * bell(h, 11, 2.2) + bell(h, 16.4, 2), mountain: h => bell(h, 11.5, 2.4) + .7 * bell(h, 16, 2), desert: h => .4 * bell(h, 8, 1.5) + bell(h, 17, 1.7), city: h => .6 * bell(h, 11, 2.2) + bell(h, 17.6, 2.2) + .03 };
const cache = new Map();
export const inSeason = (p, m) => !p.opt.season || p.opt.season.includes(m);
export const isOpen = (p, m, dow, h) => inSeason(p, m) && p.off !== dow && h >= p.hrs[0] && h < p.hrs[1];
const month = (p, m) => { if (!inSeason(p, m)) return 0; const w = i => !inSeason(p, i) ? 0 : p.best.includes(i) ? 1.45 : .75; let s = 0; for (let i = 1; i <= 12; i++) s += w(i); return w(m) * 12 / s; };
function occupancy(p) { // share of a day's visitors who are on site, by quarter hour
  if (cache.has(p.id)) return cache.get(p.id); const [o, c] = p.hrs, last = Math.max(o + .5, c - Math.min(p.stay, 1.5)), a = []; let s = 0; for (let i = 0; i < 96; i++) { const h = i / 4; a[i] = h >= o && h < last ? HOURS[p.cat](h) + .02 : 0; s += a[i]; } const n = Math.max(1, Math.round(p.stay * 4)), out = a.map((_, i) => { if (i / 4 < o || i / 4 >= c) return 0; let v = 0; for (let j = 0; j < n; j++) { const q = i - j; v += a[q < 0 ? (c >= 24 ? q + 96 : 0) : q] || 0; } return v / s; }); cache.set(p.id, out); return out; }
export function crowd(p, m, dow, h) {
  const oc = occupancy(p), i = h * 4, a = Math.floor(i) % 96, f = i - Math.floor(i), open = isOpen(p, m, dow, h), peak = Math.max(...oc), mm = month(p, m), wk = p.off == null ? WK[dow] : WK[dow] * 7 / (7 - WK[p.off]), o = open ? oc[a] * (1 - f) + (oc[(a + 1) % 96] || oc[a]) * f : 0;
  const src = FOOTFALL[p.id], site = src?.[1] === 'site', day = site && p.off !== dow ? src[0] / 365 * mm * wk : p.off === dow ? 0 : null; let n = site ? Math.round(day * o) : null; const L = live[p.id], isLive = L && Date.now() - L.t < 9e5; if (isLive) n = L.n;
  const lv = open ? (o / peak) * Math.min(1.25, mm / 1.2) * (WK[dow] / 1.2) : 0; const level = !open ? 0 : lv < .28 ? 1 : lv < .58 ? 2 : lv < .92 ? 3 : 4;
  return { n, day: day == null ? null : Math.round(day), open, level, lv: Math.min(1, lv), live: !!isLive, src, season: inSeason(p, m), closedDay: p.off === dow };
}
export const LEVEL = ['Closed', 'Quiet', 'Moderate', 'Busy', 'Very busy'], LCOL = ['#8f9ba0', '#f7bcd2', '#ea7aa5', '#cf2468', '#7a0c3f'];
export const ist = (d = new Date()) => { const t = new Date(d.getTime() + 198e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), dow: t.getUTCDay(), h: t.getUTCHours() + t.getUTCMinutes() / 60 }; };
export const quietest = (p, m, dow) => { const [o, c] = p.hrs; let b = null; for (let h = Math.max(5, Math.ceil(o)); h <= Math.min(20, c - p.stay * .6); h += .5) { const v = crowd(p, m, dow, h + .25); if (v.open && (!b || v.lv < b.v - .001)) b = { h, v: v.lv }; } return b?.h; };
export const fmt = n => n == null ? '' : Math.round(n).toLocaleString('en-IN');
export const nice = n => { if (n == null) return ''; if (n < 100) return String(Math.round(n / 5) * 5); const p = 10 ** (Math.floor(Math.log10(n)) - 1); return fmt(Math.round(n / p) * p); };
export const clock = h => { h = ((h % 24) + 24) % 24; let H = Math.floor(h), M = Math.round((h - H) * 60); if (M === 60) { H = (H + 1) % 24; M = 0; } return `${H % 12 || 12}:${String(M).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
