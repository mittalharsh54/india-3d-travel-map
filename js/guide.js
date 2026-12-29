// The visitor guide for a place: children, weather by month, tickets, getting there, good to know.
// Everything shown is either sourced data (and says from where) or worked out by a rule stated here.
import { h, link, icon, sec, MON, MONTH, inr, ICON } from './dom.js';
import { CLIMATE, CLIMATE_SOURCE } from './climate.js';
import { ACCESS, ACCESS_SOURCE } from './access.js';
import { KIDS, KLABEL, SACRED } from './kids.js';
import { FEES, RULES, GENERAL, ASI_NOTE } from './fees.js';
import { clock } from './crowd.js';

let OBS = {};   // measured climate tables, when that file has been built
export const ready = import('./climate_obs.js').then(m => { OBS = m.CLIMATE_OBS || {}; }, () => { });
const num = n => n.toLocaleString('en-IN'), r0 = Math.round;

// ---- climate ----
const own = (o, k) => Object.hasOwn(o, k) ? o[k] : undefined;   // an id is never looked up on Object.prototype ("constructor", "toString")
export function clim(id) { const e = own(CLIMATE, id); if (!e) return null; const o = own(OBS, id); return o ? { ...e, id, hi: o.hi, lo: o.lo, rain: o.rain || e.rain, days: o.days || null, sun: o.sun || null, obs: o, rainObs: !!o.rain } : e; }   // humidity stays the daily-mean estimate: the measured tables give an afternoon reading
// Words for a month, from its average daily high and low (C) and its rain (mm).
export const feel = (hi, lo) => hi < 5 ? 'freezing' : hi < 14 ? 'cold' : hi < 21 ? 'cool' : hi < 31 ? (lo < 8 ? 'mild days, cold nights' : 'pleasant') : hi < 36 ? 'hot' : hi < 40 ? 'very hot' : 'extremely hot';
export const wet = r => r >= 300 ? 'very wet' : r >= 120 ? 'wet' : r >= 40 ? 'some rain' : 'dry';
// Weather comfort 0 to 100: full marks for highs of 20 to 30 C, minus 5 a degree above, 4 a degree below, up to 40 for rain (1 per 8 mm), 10 for frost.
export function comfort(id, m) { const c = clim(id); if (!c) return null; const hi = c.hi[m - 1], lo = c.lo[m - 1], r = c.rain[m - 1]; return r0(Math.max(0, 100 - 5 * Math.max(0, hi - 30) - 4 * Math.max(0, 20 - hi) - Math.min(40, r / 8) - (lo < 0 ? 10 : 0))); }
const CAT_WEAR = { temple: 'Clothes that cover shoulders and knees, and shoes that slip off easily.', wild: 'Dull-coloured clothes for safaris, and binoculars if you have them.', beach: 'Swimwear, sandals and a cover-up for walking through villages.', mountain: 'Shoes with grip: paths are steep and often wet.', desert: 'A scarf for wind and sand.' };
// What to wear or carry in a month, by rule from the numbers.
export function wear(c, m, cat) { const hi = c.hi[m - 1], lo = c.lo[m - 1], r = c.rain[m - 1], o = [];
  if (lo < 0) o.push('Heavy winter wear: down jacket, thermals, gloves and a warm hat.'); else if (lo < 8) o.push('A warm jacket and layers for mornings and nights.'); else if (lo < 15) o.push('A light sweater or fleece for mornings and evenings.');
  if (hi >= 35) o.push('Loose cotton, a hat, sunglasses and sunscreen. Carry water and rest at midday.'); else if (hi >= 28) o.push('Light, breathable clothes, a sun hat and sunscreen.');
  if (r >= 300) o.push('Expect downpours: a rain jacket, quick-dry shoes and a waterproof cover for your bag.'); else if (r >= 100) o.push('A rain jacket or umbrella, and shoes that cope with wet ground.');
  if (c.alt >= 2500) o.push('The sun is strong at this height: sunscreen, lip balm and sunglasses.');
  if (cat === 'wild' && lo < 15) o.push('Dawn drives in an open vehicle are much colder than the figures suggest: add a windproof layer.');
  if (CAT_WEAR[cat]) o.push(CAT_WEAR[cat]); return o; }
// Sunrise and sunset in India time (hours), standard solar formula.
export function sunTimes(lat, lon, y, m, d) { const doy = r0((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (doy - 1), R = Math.PI / 180;
  const de = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g), eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const x = Math.cos(90.833 * R) / (Math.cos(lat * R) * Math.cos(de)) - Math.tan(lat * R) * Math.tan(de); if (Math.abs(x) > 1) return null; const ha = Math.acos(x) / R; return [(720 - 4 * (lon + ha) - eq + 330) / 60, (720 - 4 * (lon - ha) - eq + 330) / 60]; }

// ---- children ----
// no: what makes a visit demanding with a toddler or small child. It is a caution, never a ban: the wording must not read as "not allowed". care: things to watch. by: 'view' is this map's judgement,
// 'calc' is worked out from height or climate, 'rule' is a published rule with a source.
const TOLD = { spiti: 4100, kedarnath: 3580, pangong: 4250, patnitop: 2024, pahalgam: 2200, yamunotri: 3290, auli: 2800, pachmarhi: 1067 };   // the height its description gives (the climate table has the height of its grid point)
export function family(id, m) { const k = own(KIDS, id), c = clim(id), no = [], care = [];
  if (k?.[2]) no.push({ t: k[2], by: 'view' });
  if (c?.alt >= 3000) no.push({ t: `This place stands at ${num(TOLD[id] || c.alt)} m, where the air is thin. Climb slowly, rest often, keep everyone warm, and ask a doctor before you travel with a baby or a very young child.`, by: 'calc' });
  else if (c?.alt >= 2500) care.push({ t: `High ground (${num(c.alt)} m): take the first day slowly.`, by: 'calc' });
  if (c && m && c.hi[m - 1] >= 38) care.push({ t: `Very hot in ${MONTH[m - 1]} (average high ${r0(c.hi[m - 1])}°C). Keep visits to the early morning.`, by: 'calc' });
  if (c && m && c.lo[m - 1] <= -5) care.push({ t: `Bitterly cold in ${MONTH[m - 1]} (average low ${r0(c.lo[m - 1])}°C).`, by: 'calc' });
  if (k?.[3]) care.push({ t: k[3], by: 'view' });
  const rules = Object.values(RULES).filter(r => r.kids && (r.places.includes(id) || (r.minAlt && c?.alt >= r.minAlt)));
  return { k: k?.[0] ?? null, why: k?.[1] || '', no, care, rules }; }
// The rating to show, or '' : only good words are shown, and none at all for a place of worship, a resting place or a memorial.
export const sacred = id => SACRED.has(id);
const DARSHAN = p => /^(kashi|ayodhya|badrinath|kedarnath|puri|kamakhya|ujjain|shirdi|somnath|dwarka|tirupati|rameswaram|sabarimala|gangotri|yamunotri|trimbakeshwar|omkareshwar|deoghar|srisailam|murudeshwar|padmanabhaswamy|srirangam|khatushyam|pallu|karnimata|salasar|mehandipur|gogamedi|ramdevra|tanot|jeenmata|osian|kailadevi|nathdwara|sanwaliya|ambaji|pavagadh|jwalaji|chintpurni|nainadevi|vindhyachal|maihar|tuljapur|kolhapur|dakshineswar)$/.test(p.id);   // temples people visit for darshan
export const kidLabel = id => sacred(id) ? '' : KLABEL[family(id).k] || '';
export const cautionTag = id => !sacred(id) && !toddlerOK(id);
export const toddlerOK = (id) => !family(id).no.length;
// One sourced rule: the text, where sources disagree, and the source it was read from.
export const ruleLine = r => h('p', { class: 'rule' }, r.t, r.warn ? [' ', h('i', null, r.warn)] : null, r.url ? [' ', h('span', { class: 'src' }, 'Source: ', link(r.url, r.src), ` (${r.kind}).`)] : null);
const BY = { view: 'This map’s view', calc: 'Worked out from height and climate', rule: 'Published rule' };
export const noTag = () => h('span', { class: 'tag no' }, icon(ICON.warn), 'Extra care with toddlers');
export function kidsBox(p, m) { const f = family(p.id, m), lab = kidLabel(p.id); if (f.k == null) return null;
  if (sacred(p.id)) return sec('kidsbox', 'Tips for families', [],
    h('p', null, f.why), f.no.length || f.care.length ? h('ul', { class: 'care' }, [...f.no, ...f.care].map(x => h('li', null, x.t))) : null, f.rules.map(ruleLine),
    h('p', { class: 'note' }, 'Planning tips from this map, not official advice.'));
  return sec('kidsbox', 'With children', [lab ? h('span', null, lab) : null, f.no.length ? noTag() : null],
    lab ? h('p', { class: 'krate' }, h('b', { class: `tag k${f.k}` }, lab)) : null, h('p', null, f.why),
    f.no.length ? h('div', { class: 'sign', role: 'note' }, icon(ICON.warn), h('div', null, h('b', null, 'Extra care with toddlers and small children'), f.no.map(x => h('p', null, x.t, ' ', h('span', { class: 'by' }, BY[x.by] + '.'))))) : h('p', { class: 'fine' }, 'No special care needed with toddlers.'),
    f.care.length ? h('ul', { class: 'care' }, f.care.map(x => h('li', null, x.t))) : null,
    f.rules.map(ruleLine),
    h('p', { class: 'note' }, 'Planning tips from this map, not official advice.')); }
// The same rating as two small buttons under the name of a place: go() opens the section and brings it into view.
export const kidTags = (p, m, go) => { const f = family(p.id, m), lab = kidLabel(p.id); if (f.k == null) return null;
  if (sacred(p.id)) return h('p', { class: 'ktags' }, h('button', { type: 'button', class: 'tag kfam', on: { click: go } }, icon(ICON.child), 'Tips for families'));
  return !lab && !f.no.length ? null : h('p', { class: 'ktags' }, lab ? h('button', { type: 'button', class: `tag k${f.k}`, on: { click: go } }, lab) : null, f.no.length ? h('button', { type: 'button', class: 'tag no', on: { click: go } }, icon(ICON.warn), 'Extra care with toddlers') : null); };

// ---- weather charts: two separate charts, one scale each ----
// Each is drawn as wide as its column (240 to 460 px) and drawn again when that width changes, so one unit of the drawing is one pixel and the labels keep their 13 px on every screen.
function charts(c, m0) { const read = h('p', { class: 'read', role: 'status' }), box = h('div', { class: 'wxs' }); let keep = m0 - 1, W0 = 0; const draw = W => { const G = 30, cw = (W - G) / 12, x = i => G + cw * (i + .5), bands = [];
  const t0 = Math.floor(Math.min(...c.lo, 0) / 5) * 5, t1 = Math.ceil(Math.max(...c.hi) / 5) * 5, TH = 96, ty = v => 8 + (t1 - v) / (t1 - t0) * TH, st = t1 - t0 > 30 ? 10 : 5;
  const T = h('svg', { class: 'wx', viewBox: `0 0 ${W} ${TH + 30}`, width: W, height: TH + 30, role: 'img', 'aria-label': `Average daily high and low by month, from ${r0(Math.min(...c.lo))} to ${r0(Math.max(...c.hi))} degrees Celsius` });
  for (let v = t0; v <= t1; v += st) T.append(h('line', { x1: G, x2: W, y1: ty(v), y2: ty(v), class: v === 0 ? 'zero' : 'grid' }), h('text', { x: G - 5, y: ty(v) + 4.5, 'text-anchor': 'end' }, v + '°'));
  const rmax = Math.max(...c.rain), top = [10, 20, 50, 100, 200, 300, 400, 600, 800, 1200, 1600, 2400, 3200].find(v => v >= rmax) || rmax, RH = 70, ry = v => 8 + (1 - v / top) * RH;
  const R = h('svg', { class: 'wx', viewBox: `0 0 ${W} ${RH + 30}`, width: W, height: RH + 30, role: 'img', 'aria-label': `Average rain by month, wettest ${MONTH[c.rain.indexOf(rmax)]} with ${r0(rmax)} millimetres` });
  for (const v of [0, top / 2, top]) R.append(h('line', { x1: G, x2: W, y1: ry(v), y2: ry(v), class: v ? 'grid' : 'zero' }), h('text', { x: G - 5, y: ry(v) + 4.5, 'text-anchor': 'end' }, v));
  for (let i = 0; i < 12; i++) { const bt = h('rect', { x: G + cw * i, y: 2, width: cw, height: TH + 12, class: 'band' }), br = h('rect', { x: G + cw * i, y: 2, width: cw, height: RH + 12, class: 'band' }); bands.push([bt, br]);
    const y1 = ty(c.hi[i]), y2 = ty(c.lo[i]), bh = RH + 8 - ry(c.rain[i]), rx = Math.min(4, bh / 2);
    T.append(bt, h('rect', { x: x(i) - 6, y: y1, width: 12, height: Math.max(3, y2 - y1), rx: 4, class: 'temp' }), h('text', { x: x(i), y: TH + 26, 'text-anchor': 'middle', class: i === m0 - 1 ? 'cur' : null, 'data-mi': i }, MON[i][0]));
    R.append(...[br, bh > .4 && h('path', { d: `M${x(i) - 7} ${RH + 8}v${-(bh - rx)}q0 ${-rx} ${rx} ${-rx}h${14 - 2 * rx}q${rx} 0 ${rx} ${rx}v${bh - rx}z`, class: 'rain' }), h('text', { x: x(i), y: RH + 26, 'text-anchor': 'middle', class: i === m0 - 1 ? 'cur' : null, 'data-mi': i }, MON[i][0])].filter(Boolean)); }
  let cur = -1; const say = i => { if (i === cur) return; cur = keep = i; bands.forEach((b, j) => b.forEach(e => e.classList.toggle('on', j === i)));
    read.replaceChildren(h('b', null, MONTH[i] + ': '), `high ${r0(c.hi[i])}°C, low ${r0(c.lo[i])}°C, ${r0(c.rain[i])} mm of rain${c.days ? (c.days[i] < 1 ? ', under 1 rain day' : `, about ${r0(c.days[i])} rain day${r0(c.days[i]) === 1 ? '' : 's'}`) : ''}. ${feel(c.hi[i], c.lo[i])[0].toUpperCase() + feel(c.hi[i], c.lo[i]).slice(1)}, ${wet(c.rain[i])}.`); };
  for (const S of [T, R]) { const at = e => { const b = S.getBoundingClientRect(); say(Math.max(0, Math.min(11, Math.floor(((e.clientX - b.left) / b.width * W - G) / cw)))); }; S.addEventListener('pointermove', at); S.addEventListener('pointerdown', at); S.addEventListener('pointerleave', () => say(m0 - 1));
    S.setAttribute('tabindex', '0'); S.addEventListener('keydown', e => { if (e.key === 'ArrowRight') say(Math.min(11, cur + 1)); else if (e.key === 'ArrowLeft') say(Math.max(0, cur - 1)); else return; e.preventDefault(); }); }
  say(keep); box.replaceChildren(h('div', { class: 'wxc' }, h('p', { class: 'cap' }, 'Temperature, average daily high and low (°C)'), T), h('div', { class: 'wxc' }, h('p', { class: 'cap' }, 'Rain in an average month (mm)'), R)); };
  const fit = () => { const w = box.clientWidth; if (!w) return; const n = w >= 550 ? 2 : 1, W = Math.round(Math.max(240, Math.min(460, (w - (n - 1) * 22) / n))); if (W !== W0) draw(W0 = W); };   /* two charts side by side from 550 px (css/app.css, .wxs) */
  draw(W0 = 336); if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(box);
  const sm = h('summary', null, 'Show the numbers'), tbl = h('details', { class: 'nums', on: { toggle: e => { sm.textContent = e.currentTarget.open ? 'Hide the numbers' : 'Show the numbers'; } } }, sm, h('table', null, h('thead', null, h('tr', null, ['Month', 'High °C', 'Low °C', 'Rain mm', c.days && 'Rain days', 'Humidity %'].filter(Boolean).map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, MON.map((mn, i) => h('tr', null, h('th', { scope: 'row' }, mn), [c.hi[i].toFixed(1), c.lo[i].toFixed(1), r0(c.rain[i]), c.days && c.days[i], r0(c.rh[i])].filter(v => v !== null && v !== false && v !== undefined).map(v => h('td', null, v)))))));
  return [box, read, tbl]; }
// Names as visitors know them, and caveats on single tables found while the tables were checked (December 2026).
const OBS_NAME = { 'Abu Raj': 'Mount Abu', 'Gaya, India': 'Gaya', 'Puri (city)': 'Puri', 'Diu, India': 'Diu' };
const OBS_NOTE = {
  shimla: 'This table was changed on Wikipedia in January 2026, lowering every month by about 2°C, and it could not be checked against the Met Department’s own publication: allow a couple of degrees either way.',
  kohima: 'Kisama stands about 200 m higher than Kohima town, so expect it slightly cooler than the table.',
  diu: 'The station’s nights read 4 to 6°C cooler than other sources for this coast.' };
function climNote(c) { const o = c.obs, src = link(CLIMATE_SOURCE.url, 'NASA POWER');
  if (o) { const at = OBS_NAME[o.at] || o.at; return h('p', { class: 'note' }, `Measured averages for ${at}${o.period ? ', ' + o.period : ''}: India Meteorological Department weather-station figures as given in the climate table on `, link(o.url, 'Wikipedia'), o.km >= 5 ? `. The table describes ${at} as a whole, not this exact spot.` : '.', OBS_NOTE[c.id] ? ' ' + OBS_NOTE[c.id] : '', c.rainObs ? ' Humidity is an estimate from ' : ' Rain and humidity are estimates from ', src, '.'); }
  if (c.q === 'a') return h('p', { class: 'note' }, 'Estimate for this spot from ', src, ` climate grids, corrected with the weather station at ${c.st}. Rain is a satellite estimate.`);
  if (c.q === 'c') return h('p', { class: 'note' }, 'Rough estimate from ', src, ' climate grids, adjusted for height. Hill country is hard to get right from 50 km squares: allow a few degrees either way, and winter nights are often milder than shown. Rain is a satellite estimate and reads low on the wettest slopes.');
  return h('p', { class: 'note' }, 'Estimate for this spot from ', src, ' climate grids, adjusted for height. At weather stations this method is usually within 1 to 2°C. Rain is a satellite estimate.'); }
export function weatherBox(p, clk, live) { const c = clim(p.id); if (!c) return null; const m = clk.m, w = wear(c, m, p.cat), s = sunTimes(p.lat, p.lon, clk.y, clk.m, clk.d);
  return sec('wxbox', 'Weather by month', `${MONTH[m - 1]}: ${r0(c.hi[m - 1])}°C by day, ${r0(c.lo[m - 1])}°C at night, ${wet(c.rain[m - 1])}`, h('div', { id: 'livewx', 'data-for': p.id }),
    h('p', null, `${MONTH[m - 1]} here is usually ${feel(c.hi[m - 1], c.lo[m - 1])} and ${wet(c.rain[m - 1])}: days around ${r0(c.hi[m - 1])}°C, nights around ${r0(c.lo[m - 1])}°C.`, c.alt >= 300 ? ` The place stands at about ${num(TOLD[p.id] || c.alt)} m.` : ''),
    charts(c, m), w.length ? [h('p', { class: 'h3', style: 'margin-top:10px' }, `What to pack for ${MONTH[m - 1]}`), h('ul', { class: 'care' }, w.map(t => h('li', null, t)))] : null,
    s && h('p', { class: 'sunline' }, icon(ICON.sun), `Sunrise ${clock(s[0])}, sunset ${clock(s[1])} on the date shown (India time).`),
    climNote(c), h('p', { class: 'note' }, 'These are long-run averages, not a forecast. ', link(`https://www.google.com/search?q=${encodeURIComponent('weather ' + p.n + ' ' + p.st)}`, 'Check the forecast for the coming days'), '.')); }
// Live weather for self-hosted copies only (the hosted page cannot call other sites).
const WMO = { 0: 'clear sky', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains', 80: 'rain showers', 81: 'rain showers', 82: 'violent showers', 85: 'snow showers', 86: 'snow showers', 95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with hail' };
// One request per place per ten minutes. The answer is written into the weather box that is on screen when it arrives (the
// box is rebuilt whenever the date changes), and only if that box still belongs to the place that was asked about.
const LIVE = new Map();
const liveNodes = (c, d) => [h('p', { class: 'livewx' }, h('b', null, `${r0(c.temperature_2m)}°C now`), `, ${WMO[c.weather_code] || 'weather code ' + c.weather_code}, wind ${r0(c.wind_speed_10m)} km/h, humidity ${r0(c.relative_humidity_2m)}%.`), h('p', { class: 'note' }, d.time.map((t, i) => `${i ? new Date(t + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }) : 'Today'} ${r0(d.temperature_2m_min[i])} to ${r0(d.temperature_2m_max[i])}°C${d.precipitation_probability_max?.[i] != null ? `, rain chance ${d.precipitation_probability_max[i]}%` : ''}`).join('. ') + '. Live weather from ', link('https://open-meteo.com/', 'Open-Meteo'), '.')];
export async function liveWeather(p, on) { if (!on || window.claude?.use || !document.getElementById('livewx')) return;
  const show = v => { const B = document.getElementById('livewx'); if (B && (B.dataset.for || '') === (p.id || '')) B.replaceChildren(...liveNodes(v.c, v.d)); };
  const had = LIVE.get(p.id); if (had && Date.now() - had.at < 6e5) return had.v ? show(had.v) : had.wait?.then(v => v && show(v));   // also while the request is on its way, and after one that failed
  const rec = { at: Date.now() }; if (p.id) LIVE.set(p.id, rec);
  rec.wait = (async () => { const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=3`)).json();
    if (!j.current || !j.daily?.time) return null; return rec.v = { c: j.current, d: j.daily }; })().catch(() => null);
  const v = await rec.wait; if (v) show(v); }

// ---- tickets and costs ----
export function feeDigest(id) { const f = own(FEES, id), a = adultFee(id); if (!f) return sacred(id) ? 'No entry price found' : 'No prices collected'; if (f.free) return f.rows.length ? 'Free entry, extras charged' : 'Free entry';
  if (a != null) { const x = f.rows.find(r => /foreign/i.test(r[0]) && !/saarc|student|online/i.test(r[0])); return `${inr(a)} for an Indian adult${x ? `, ${inr(x[1])} foreign` : ''}`; } return f.rows.length ? `${f.rows[0][0]}: ${inr(f.rows[0][1])}` : 'No current price found'; }
export function costBox(p) { const f = FEES[p.id], B = sec('costbox', !f && sacred(p.id) ? DARSHAN(p) ? 'Darshan and entry' : 'Entry' : 'Tickets and costs', feeDigest(p.id)), add = (...x) => B.lastChild.append(...x);
  if (!f && sacred(p.id)) { add(h('p', { class: 'note' }, DARSHAN(p) ? 'We found no entry price for this place. Some temples offer a paid special darshan: check with the temple.' : 'We found no entry price for this place. Please check locally before you go.')); return B; }
  if (!f) { add(h('p', { class: 'note' }, 'No ticket prices were collected for this place. Many temples, ghats, beaches and town squares are free to enter, but check locally.')); return B; }
  if (f.free) add(h('p', { class: 'free' }, 'Free entry'));
  if (f.rows?.length) add(h('table', { class: 'fees' }, h('tbody', null, f.rows.map(([a, v, u]) => h('tr', null, h('th', { scope: 'row' }, a), h('td', null, v === 0 ? 'Free' : inr(v), u ? h('small', null, ' ' + u) : null))))));
  if (f.child) add(h('p', null, f.child + '.')); if (f.note) add(h('p', null, f.note));
  for (const [k, t] of [['season', 'Season'], ['closed', 'Closed'], ['book', 'Booking']]) if (f[k]) add(h('p', null, h('b', null, t + ': '), f[k]));
  if (f.warn) add(h('p', { class: 'warn' }, f.warn));
  add(h('p', { class: 'note' }, f.url ? ['Source: ', link(f.url, f.src || 'source'), ` (${f.kind})`, f.asOf ? `, ${f.asOf}` : '', '. '] : null, 'Prices as published online in December 2026. Not checked at the ticket counter: confirm before you go.'));
  if (f.rows?.some(r => /SAARC|BIMSTEC/.test(r[0]))) add(h('p', { class: 'note' }, 'SAARC and BIMSTEC: India’s neighbours, for example Nepal, Bhutan, Bangladesh, Sri Lanka, Maldives, Myanmar, Thailand.'));
  return B; }
// The basic adult ticket for an Indian visitor, in rupees: 0 when entry is free, null when no price is known.
export const adultFee = id => { const f = own(FEES, id); if (!f) return null; if (f.free) return 0; const r = f.rows?.find(x => /indian|adult/i.test(x[0]) && !/foreign|show|gallery|student|helicopter|safari|permit|seat|express/i.test(x[0])); return r ? r[1] : null; };
// The same for a visitor from abroad: the "Foreign adult" or "Other foreign adult" row where a place has one (the SAARC and BIMSTEC price is lower and is not used), else the price everybody pays.
export const foreignFee = id => { const f = own(FEES, id); if (!f) return null; if (f.free) return 0; const r = f.rows?.find(x => /foreign/i.test(x[0]) && !/show|gallery|student|helicopter|safari|permit|seat|express/i.test(x[0])); return r ? r[1] : adultFee(id); };
export const rulesFor = id => Object.values(RULES).filter(r => !r.kids && r.places?.includes(id));

// ---- getting there ----
const HILL = p => p.cat === 'mountain' || p.lat > 30.2 || (p.lon > 88 && p.lat > 25), byRoad = (p, k) => k < 2 ? 'next to it' : `about ${num(r0(k * (HILL(p) ? 1.55 : 1.28) / (k > 40 ? 10 : 1)) * (k > 40 ? 10 : 1))} km by road`;
export const climStats = () => { const ids = Object.keys(CLIMATE); return { all: ids.length, obs: ids.filter(i => OBS[i]).length, rough: ids.filter(i => !OBS[i] && CLIMATE[i].q === 'c').length }; };
// What an ordinary day of that month looks like in the walk-through. A rule of thumb on the monthly averages, not a forecast.
// kind: clear | cloud | rain | snow.  ground: snow is lying (mean night at or below freezing).  fogAM: winter morning fog on the northern plains.
export function typical(p, m) {
  const c = clim(p.id), i = m - 1; if (!c) return { kind: 'clear', rain: 0, snow: 0, mist: 0, fogAM: 0, cloud: .4, ground: null, hi: null, text: 'no climate figures for this place' };
  const r = c.rain[i], lo = c.lo[i], hi = c.hi[i], d = c.days ? c.days[i] : r / 13, snow = lo <= -.5 && hi <= 9 && r >= 25, rain = !snow && (r >= 150 || d >= 11), cloud = !snow && !rain && (r >= 60 || d >= 5);
  const plain = p.lat > 24 && p.lat < 32.6 && p.lon > 73 && p.lon < 89.5 && c.alt < 450, fogAM = plain && (m === 12 || m === 1) ? .62 : 0, mist = rain && c.alt >= 1100 ? .42 : 0;
  const kind = snow ? 'snow' : rain ? 'rain' : cloud ? 'cloud' : 'clear', base = snow ? 'snowfall is likely' : rain ? (mist ? 'rain and mist on most days' : 'rain on most days') : cloud ? 'some cloud, with showers on a few days' : 'mostly clear and dry';
  return { kind, rain: rain ? Math.min(1, Math.max(.4, r / 420)) : 0, snow: snow ? Math.min(1, Math.max(.45, r / 160)) : 0, mist, fogAM, cloud: snow || rain ? 1 : cloud ? .68 : Math.min(.5, .22 + r / 220), ground: lo <= 0, hi: Math.round(hi), lo: Math.round(lo), text: fogAM ? `foggy mornings, then ${base}` : base };
}
export const snowsHere = p => MONTH.some((_, i) => typical(p, i + 1).kind === 'snow');
// one line for a planner leg: where the flight or train actually arrives
export const hub = (id, m) => { const a = own(ACCESS, id); if (!a) return null; if (m === 'flight') return `Lands at ${a.air[0]} (${a.air[1]}), ${a.air[5]} km from the place in a straight line`; if (m === 'train') return a.rail ? `Arrives at ${a.rail[0]}${a.rail[1] && !a.rail[6] ? ` (${a.rail[1]})` : ''}, ${a.rail[4]} km from the place in a straight line` : 'No railway within 200 km of this place: choose road or air'; return null; };
export function accessBox(p) { const a = ACCESS[p.id]; if (!a) return null; const air = (x, t) => h('li', null, icon(ICON.plane), h('div', null, h('b', null, `${x[0]} (${x[1]})`), h('span', null, `${t}${x[2] ? ', ' + x[2] : ''}. ${x[5]} km in a straight line, ${byRoad(p, x[5])}.`))), rail = (x, t) => h('li', null, icon(ICON.train), h('div', null, h('b', null, `${x[0]}${x[1] && !x[6] ? ` (${x[1]})` : ''}`), h('span', null, `${t}. ${x[4]} km in a straight line, ${byRoad(p, x[4])}.`)));
  return sec('accessbox', 'Getting there', a.rail ? `${a.rail[0]} station ${a.rail[4]} km, ${a.air[0]} ${a.air[5]} km` : `${a.air[0]} ${a.air[5]} km, no railway nearby`, h('ul', { class: 'ways' }, a.rail ? rail(a.rail, a.rail[6] ? 'Nearest station, added by hand because it opened after the station list was made' : 'Main railway station nearby') : h('li', null, icon(ICON.train), h('div', null, h('b', null, 'No railway within 200 km'), h('span', null, 'Reach it by air or sea.'))), a.rail2 && rail(a.rail2, 'Nearest major station'), air(a.air, 'Nearest airport with scheduled flights'), a.air2 && air(a.air2, 'Nearest big airport (check which flights it has)'), h('li', { class: 'wnote' }, 'Check which airlines fly to an airport before you book.')),
    h('div', { class: 'links' }, link(`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`, 'Directions on Google Maps')),
    h('p', { class: 'note' }, 'Road figures are straight-line distance with an allowance for bends, more in the hills. Airports: ', link(ACCESS_SOURCE.air[1], ACCESS_SOURCE.air[0]), '. Stations: ', link(ACCESS_SOURCE.rail[1], 'DataMeet railway data'), ' from 2016, so newer lines may be missing.')); }

// ---- good to know ----
const CAT_TIP = { temple: ['Please remove your shoes at the entrance. The stone underfoot can be hot or wet.', 'Please ask before photographing shrines or people at prayer. Cameras and phones are not allowed in many inner halls.'], monument: ['Tripods need permission at protected monuments.'], wild: ['Safaris run in fixed morning and afternoon slots and seats sell out. Book ahead.', 'Stay in the vehicle and keep your voice down.'], beach: ['Swim only where there are lifeguards and flags. Currents are strong on many beaches, most of all from June to September.'], mountain: ['Roads here can close after heavy rain or snow. Keep a spare day in your plan.'], water: ['Ask for a life jacket on every boat.'], desert: ['Carry more water than you think you need. Winter nights turn cold quickly.'], city: ['Early morning is cooler and far less crowded.'] };
export function knowBox(p) { const c = clim(p.id), t = [...(CAT_TIP[p.cat] || [])], R = rulesFor(p.id);
  if (c?.alt >= 2500) t.unshift(`At ${num(TOLD[p.id] || c.alt)} m, altitude sickness is possible. Rest on the first day, drink water, and go no higher if you get a headache or feel sick.`);
  if (c) { const w = c.rain.map((r, i) => [r, i]).filter(x => x[0] >= 150).map(x => x[1]); if (w.length) t.push(`Wettest months: ${w.map(i => MON[i]).join(', ')}. Expect delays and some closed roads or trails then.`); }
  t.push('Drones need official permission almost everywhere in India. Leave yours at home unless you have it in writing.', 'Carry some cash: card and phone payments fail where the signal is weak.');
  return sec('knowbox', 'Good to know', R.length ? 'Permits, local rules and emergency numbers' : 'Tips and emergency numbers', R.map(ruleLine), R.length ? h('p', { class: 'note' }, 'Permit rules were read from search results in December 2026 and change often. Check the official page before you travel.') : null, h('ul', { class: 'care' }, t.map(x => h('li', null, x))),
    h('p', { class: 'sos' }, h('b', null, 'Emergency: ', h('a', { href: 'tel:112' }, '112')), ' anywhere in India (police, fire, ambulance). ', h('b', null, 'Tourist helpline: ', h('a', { href: 'tel:1363' }, '1363')), ' or 1800 11 1363, free, day and night, in 12 languages.')); }
export { ASI_NOTE, MONTH, GENERAL };
// What to pack for a whole trip: the union of the monthly rules over its stops.
// Of two lines that say the same thing at different strengths (a warm jacket, a light sweater) only the stronger one stays, and a line that holds for some of the stops names them.
const TIERS = [[/^Heavy winter wear/, /^A warm jacket/, /^A light sweater/], [/^Loose cotton/, /^Light, breathable/], [/^Expect downpours/, /^A rain jacket or umbrella/]];
export function packing(stops) { const S = new Map(), N = []; for (const [p, m] of stops) { const c = clim(p.id); if (c) wear(c, m, p.cat).forEach(x => { S.has(x) || S.set(x, []); S.get(x).push(p.n); }); if (c?.alt >= 2500) N.push(p.n); }
  for (const T of TIERS) { const k = T.findIndex(r => [...S.keys()].some(t => r.test(t))); if (k >= 0) for (const t of [...S.keys()]) if (T.slice(k + 1).some(r => r.test(t))) S.delete(t); }
  const o = [...S].map(([t, L]) => L.length < stops.length ? `${t.replace(/\.$/, '')} (${L.slice(0, 3).join('; ')}${L.length > 3 ? `; and ${L.length - 3} more` : ''}).` : t); if (N.length) o.push(`Ask a doctor about altitude before ${N.slice(0, 3).join(', ')}${N.length > 3 ? ' and the other high places' : ''}.`);
  o.push('Photo ID for every traveller, tickets and permits on paper as well as on the phone, a small first-aid kit and any regular medicines.'); return o; }
