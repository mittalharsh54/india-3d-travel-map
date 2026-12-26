// Themed tours: ten ready-made tours of India. A row of small cards in the Explore panel starts one; a slim bar above the place
// card then leads from stop to stop while the map flies there. Every stop is the place's ordinary card, opened with the app's own
// open(), so Step inside, the guide, the weather and Add to trip are all at hand. (The guided walk inside one place is js/tour.js.)
// js/app.js loads this file and calls mount() once with what it needs from the page: open(id, o), toast(text), the trip and
// save(), the map, and X, the object that extra features hook into (X.card(place) runs whenever a place card is drawn).
// Everything timed here follows the clock, never the number of frames drawn, so a slow device gets the same tour.
// For tests: window.TRAILS = { wait, settle } in seconds, read once when this file loads. wait: how long Play stays at a stop (9).
// settle: the longest it waits for the flight to end before that time starts (6). state() is added to the same object.
import { PLACES } from './places.js';
import { KIDS } from './kids.js';
import { sheet } from './intro.js';
import { $, h, icon, reduced, km, ICON, thumb, sheetMode } from './dom.js';

const O = (typeof window !== 'undefined' && window.TRAILS) || {}, WAIT = Math.max(.05, O.wait ?? 9) * 1000, SETTLE = Math.max(0, O.settle ?? 6) * 1000, TICK = Math.min(200, Math.max(40, WAIT / 4));
const BY = Object.fromEntries(PLACES.map(p => [p.id, p])), phone = sheetMode, now = () => performance.now();

// ---- the tours ----
// "Good with children" is not typed in. It is worked out from the map's own rating (js/kids.js) when the page loads: the rating
// first (3: children love it), then places with no caution for toddlers, then places with nothing else to watch. Dozens of places
// share the top marks, so among equals the choice is spread over the country: each next place is the one farthest from those
// already chosen. The stops are then put in an order that flies well: from the northernmost, always on to the nearest.
function children(n = 8) {
  const mark = p => { const k = KIDS[p.id]; return k ? k[0] * 4 + (k[2] ? 0 : 2) + (k[3] ? 0 : 1) : -1; };
  const L = PLACES.filter(p => mark(p) >= 0).sort((a, b) => mark(b) - mark(a)), cut = L.length > n ? mark(L[n - 1]) : -1;   // the sort is stable: equals keep the order of js/places.js
  const pick = L.filter(p => mark(p) > cut), pool = L.filter(p => mark(p) === cut);
  while (pick.length < n && pool.length) { let b = 0, far = -1; if (pick.length) pool.forEach((p, i) => { const d = Math.min(...pick.map(q => km(p, q))); if (d > far) { far = d; b = i; } }); pick.push(pool.splice(b, 1)[0]); }
  const out = pick.splice(pick.reduce((m, p, i) => p.lat > pick[m].lat ? i : m, 0), 1);
  while (pick.length) { const a = out[out.length - 1]; out.push(pick.splice(pick.reduce((m, p, i) => km(a, p) < km(a, pick[m]) ? i : m, 0), 1)[0]); }
  return out.map(p => p.id);
}
// id, title, stops in order, and a one-line note that is shown at the first stop
const LIST = [
  ['heritage', 'World Heritage wonders', 'taj qutub khajuraho ajanta ellora hampi mahabalipuram konark', n => n === 8 && 'Eight sites on the UNESCO World Heritage list.'],
  ['rajasthan', 'Forts and palaces of Rajasthan', 'amber hawamahal mehrangarh jaisalmer udaipur chittor kumbhalgarh'],
  ['himalaya', 'Himalayan heights', 'srinagar gulmarg leh pangong manali shimla darjeeling gangtok'],
  ['coast', 'Coast and islands', 'goabeach gokarna varkala kanyakumari pondicherry radhanagar lakshadweep'],
  ['wild', 'Wild India', 'corbett ranthambore kaziranga sundarbans kanha bandhavgarh gir periyar'],
  ['faiths', 'Sacred places of many faiths', 'amritsar lotus fatehpur varanasi bodhgaya meenakshi oldgoa mountabu'],   // Sikh, Baha'i, Muslim (the great mosque and Salim Chishti's shrine at Fatehpur Sikri), Hindu, Buddhist, Hindu, Christian, Jain
  ['south', 'The south: temples, hills and backwaters', 'mysore hampi meenakshi thanjavur munnar alleppey fortkochi rameswaram'],
  ['northeast', 'The north-east', 'kaziranga majuli kamakhya tawang rootbridge nohkalikai kohima loktak'],
  ['water', 'Waterfalls and lakes', 'dudhsagar jog chitrakote nohkalikai pangong chilika loktak nainital'],
  ['children', 'Good with children', children, () => 'This map’s own suggestions for families with children, not official advice.'],
];
// a stop that js/places.js does not have is left out, and so is a tour with fewer than two stops
export const TOURS = LIST.map(([id, n, s, note]) => { let ids = []; try { ids = [...new Set(typeof s === 'function' ? s() : s.split(' '))].filter(d => BY[d]); } catch (e) { console.warn('A themed tour could not be worked out', e); } return { id, n, ids, note: (note && note(ids.length)) || '' }; }).filter(t => t.ids.length > 1);

// ---- state ----
// T: the tour that is running, i: its stop. away: the card shows a place outside the tour (the bar keeps the tour's place).
// playing: Play is on. t0: when the stop was opened, t1: when the map came to rest there (the time at the stop counts from t1).
let api = null, bar = null, live = null, T = null, i = 0, away = false, playing = false, timer = 0, t0 = 0, t1 = 0, skip = 0, guard = null;   // guard: where and until when a second click still belongs to the one that started the tour
const PREV = 'M17 6l-8 6 8 6zM6.5 6v12', NEXT = 'M7 6l8 6-8 6zM17.5 6v12', PLAY = 'M8 5.5v13l10.5-6.5z', PAUSE = 'M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z', AGAIN = 'M5.5 12.5a6.5 6.5 0 102-4.7M5 4.5v4h4';
const state = () => ({ tour: T ? T.id : null, stop: T ? i : -1, of: T ? T.ids.length : 0, id: T ? T.ids[i] : null, playing, away, tours: TOURS.map(t => ({ id: t.id, n: t.n, ids: t.ids.slice() })) });
if (typeof window !== 'undefined' && window.TRAILS) window.TRAILS.state = state;
const say = t => { if (live) live.textContent = t; }, name = (e, t) => { e.setAttribute('aria-label', t); e.title = t; }, path = (e, d) => e.querySelector('path').setAttribute('d', d);
const prog = f => { const u = bar?.querySelector('#trprog u'); if (u) u.style.transform = `scaleX(${f})`; };

// ---- the bar ----
function room() { const E = $('explore'); if (E && bar?.offsetHeight) E.style.setProperty('--trbar', bar.offsetHeight + 8 + 'px'); }
function paint() {
  if (!bar) return; const E = $('explore'), at = document.activeElement; bar.hidden = !T; bar.classList.toggle('playing', !!T && playing); E?.classList.toggle('touring', !!T); if (!T) return;
  const n = T.ids.length, p = BY[T.ids[i]], last = i === n - 1, S = api.trip?.stops || [], all = T.ids.every(d => S.includes(d));
  bar.classList.toggle('away', away); bar.setAttribute('aria-label', `Themed tour: ${T.n}`);
  $('trtitle').textContent = T.n; $('trtitle').title = T.n; $('trcount').textContent = `${i + 1} of ${n}`; $('trname').textContent = p.n;
  const note = i || away ? '' : T.note; $('trnote').hidden = !note; $('trnote').textContent = note;   // the tour's one-line note belongs to its first stop
  const P = $('trprev'), Y = $('trplay'), N = $('trnext'), A = $('tradd');
  P.disabled = !i && !away; name(P, away ? `Back to ${p.n}` : i ? `Previous stop: ${BY[T.ids[i - 1]].n}` : 'Previous stop');
  Y.hidden = last || reduced(); name(Y, playing ? 'Pause the tour' : 'Play the tour'); path(Y, playing ? PAUSE : PLAY);   // with reduced motion nothing moves by itself: there is no Play
  N.classList.toggle('again', last); path(N, last ? AGAIN : NEXT); N.lastChild.textContent = last ? 'Start again' : ''; name(N, last ? 'Start again from the first stop' : `Next stop: ${BY[T.ids[i + 1]].n}`);
  path(A, all ? ICON.check : ICON.plus); A.lastChild.textContent = all ? 'All in my trip' : 'Add all to my trip'; name(A, A.lastChild.textContent); A.classList.toggle('done', all);
  if ((at === P && P.disabled) || (at === Y && Y.hidden)) N.focus({ preventScroll: true });   // the button that held the focus is gone: Next, which is always there, takes it
  room();   // the bar stays at the top of the panel: what takes the focus in the card is scrolled clear of it (css/trails.css, --trbar)
}
// The card is drawn by the app's own open(). On a phone a new card lifts a sheet that is at peek (js/intro.js); during a tour a
// sheet that the visitor lowered to watch the map stays low, and the bar names the stop.
function draw(id, o) { const low = phone() && sheet.state === 'peek'; api.open(id, o); if (low) queueMicrotask(() => { if (T && phone() && sheet.state === 'half') sheet.set('peek'); }); }
// Shows stop j: the map flies there and the place's own card opens. auto: Play moved on by itself.
function go(j, auto) {
  if (!T || !BY[T.ids[j]]) return; const id = T.ids[j], p = BY[id], still = reduced(), E = $('explore');
  if (playing && (!auto || j >= T.ids.length - 1)) play(false);   // a step taken by hand pauses, and so does the last stop: there is nothing to move on to
  i = j; away = false; t0 = now(); t1 = 0; skip = E && E.scrollTop > 0 ? t0 + 2000 : 0;   // the card jumps back to its top: that scroll is not the visitor's
  try { draw(id, { quiet: true, still }); } catch (e) { console.error(e); return end('bar'); }   // quiet: the focus stays on the bar
  if (still) { const m = api.map; m?.go(m.view(m.X(p.lon), m.Z(p.lat), 13, .92), 0); }   // reduced motion: the map jumps to the view that it would have flown to
  paint(); say(`${i + 1} of ${T.ids.length}: ${p.n}`);
}
function step(d) { if (!T) return; play(false); const n = T.ids.length; if (away && d < 0) return go(i); go(d > 0 && i === n - 1 ? 0 : Math.max(0, Math.min(n - 1, i + d))); }
// Play: after WAIT at a stop the tour moves on by itself. Any tap, scroll or key ends it (see mount).
function play(v) {
  v = !!v && !!T && !reduced() && i < T.ids.length - 1; if (v === playing) return; playing = v; clearInterval(timer); timer = 0;
  if (v) { t0 = now(); t1 = 0; timer = setInterval(tick, TICK); if (phone() && sheet.state === 'tall') sheet.set('half'); }   // a sheet that covers the map is lowered: Play is for watching
  prog(0); paint();
}
function tick() {
  if (!T || !playing || document.hidden || document.body.classList.contains('in') || document.querySelector('dialog[open]') || $('explore')?.hidden) return play(false);
  const t = now(), m = api.map; if (!t1 && (!m?.fly || t - t0 >= SETTLE)) t1 = t; if (!t1) return;
  const f = Math.min(1, (t - t1) / WAIT); prog(f); if (f >= 1) go(i + 1, true);
}
function addAll() {
  if (!T) return; const S = api.trip.stops, add = T.ids.filter(d => !S.includes(d)), n = T.ids.length, k = add.length, rest = n - k;
  if (k) { S.push(...add); api.save(); }
  api.toast(!k ? `All ${n} places are already in your trip` : !rest ? `${k} places added to your trip` : `${k} place${k > 1 ? 's' : ''} added to your trip. ${rest} ${rest > 1 ? 'were' : 'was'} already in it.`);
  const B = $('addtrip'); if (k && !away && add.includes(T.ids[i]) && B) { B.setAttribute('aria-pressed', 'true'); B.lastChild.textContent = 'In your trip'; B.querySelector('path')?.setAttribute('d', ICON.check); }   // the card's own button says so too; the card is not drawn again, so a question to the guide in it stays
  paint();
}
// A tour starts with the sheet at half on a phone: the card under the map that it flies over.
function start(t, e) {
  if (!api || !t) return; globalThis.STAT?.('tour', t.id); guard = e?.detail ? { t: e.timeStamp + 600, x: e.clientX, y: e.clientY, n: e.detail } : null; if (phone() && sheet.state !== 'half') sheet.set('half'); T = t; i = 0; away = false; go(0); if (!T) return; bar.focus({ preventScroll: true });
  if (t.note && getComputedStyle($('trnote')).display === 'none') api.toast(t.note);   // no room for the note in the bar (a short phone, see css/trails.css): it is said once
}
// how: 'bar' (its Close button or Escape: the place card stays open) or 'card' (the card was closed, so the list is back)
function end(how) {
  if (!T) return; const t = T, a = document.activeElement; play(false); T = null; away = false; paint(); say(`${t.n}: tour closed`);
  if (how !== 'card') $('card')?.focus({ preventScroll: true }); else if (!a || a === document.body || a.closest('[hidden]')) document.querySelector(`.trcard[data-tour="${t.id}"]`)?.focus({ preventScroll: phone() && sheet.state === 'peek' });   // back in the list, at the tour that was running: the row scrolls to it
}
// a place card was drawn (X.card in js/app.js)
function card(p) {
  if (!T || !p) return; const j = T.ids.indexOf(p.id); if (j === i && !away) return;   // the stop it is at, drawn again: the way back from a walk-through, or fresh data
  if (j < 0) away = true; else { away = false; if (j !== i) { i = j; t0 = now(); t1 = 0; say(`${i + 1} of ${T.ids.length}: ${p.n}`); } }   // another stop, opened from the map or a list: the tour moves there
  if (playing && (away || i >= T.ids.length - 1)) play(false); paint();
}

// ---- called by js/app.js ----
// a: { open(id, o), toast(text), trip: { stops }, save(), X: the hook object, map: the IndiaMap or null }
export function mount(a) {
  const F = $('finder'), C = $('card'); if (bar || !a?.open || !a.trip || !F || !C || !TOURS.length) return; api = a;
  const row = h('ul', { id: 'trailrow' }, TOURS.map(t => h('li', null, h('button', { type: 'button', class: 'trcard', 'data-tour': t.id, title: t.note || null, on: { click: e => start(t, e) } },
    thumb(h('img', { alt: '', width: 64, height: 48 }), t.ids[0]), h('b', null, t.n), h('span', null, `${t.ids.length} places`)))));
  // A finger swipes the row and the keyboard walks through its cards. A mouse gets two small round buttons beside the heading (css/trails.css shows them to a mouse only).
  const nav = (d, t) => h('button', { type: 'button', class: 'trnav', 'data-to': d, tabindex: -1, 'aria-label': t, title: t, on: { click: () => row.scrollBy({ left: d * 250, behavior: reduced() ? 'auto' : 'smooth' }) } }, icon(d < 0 ? ICON.left : ICON.right));
  const back = nav(-1, 'Earlier tours'), on = nav(1, 'More tours'), ends = () => { back.disabled = row.scrollLeft < 4; on.disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 4; };
  const sec = h('section', { id: 'trails', 'aria-labelledby': 'trailsh' }, h('div', { id: 'trailtop' }, h('h2', { id: 'trailsh' }, 'Themed tours'), h('span', { id: 'trailnav' }, back, on)), row); sec.firstChild.firstChild.after(h('p', { id: 'trailnote' }, 'Our own pick, not a ranking.'));   /* the note stands beside the heading, in quiet type */
  const at = F.querySelector('.srow'); at ? at.after(sec) : F.prepend(sec);   // right under the search field and "Surprise me"
  // With the sheet of a phone at rest the row is out of sight: one button beside the search field says that there are tours, lifts the sheet and goes to the first of them (css/trails.css shows it only there).
  const tb = h('button', { type: 'button', id: 'tourbtn', class: 'btn', 'aria-label': `Themed tours: ${TOURS.length} ready-made tours of India`, on: { click: () => { sheet.set('half'); $('explore').scrollTop = 0; setTimeout(() => row.querySelector('.trcard')?.focus({ preventScroll: true }), 360); } } }, icon('M6 19a2 2 0 100-4 2 2 0 000 4zM18 9a2 2 0 100-4 2 2 0 000 4zM8 17h7a3 3 0 000-6H9a3 3 0 010-6h7'), h('span', null, 'Themed tours'));
  $('lucky')?.before(tb);
  // a mouse wheel turned over the row moves it sideways (the panel scrolls up and down from everywhere else)
  row.addEventListener('wheel', e => { if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || row.scrollWidth <= row.clientWidth + 4) return; const d = e.deltaY, end = d > 0 ? row.scrollLeft >= row.scrollWidth - row.clientWidth - 2 : row.scrollLeft <= 0; if (end) return; e.preventDefault(); row.scrollLeft += d; }, { passive: false });
  row.addEventListener('scroll', ends, { passive: true }); ends(); if (typeof ResizeObserver === 'function') new ResizeObserver(ends).observe(row); else addEventListener('resize', ends);   // also when the list comes back after a card
  bar = h('div', { id: 'trailbar', role: 'group', 'aria-label': 'Themed tour', tabindex: -1, hidden: true },
    h('i', { id: 'trprog', 'aria-hidden': 'true' }, h('u')),
    h('p', { id: 'trhead' }, h('span', { id: 'trtitle' }), ' ', h('b', { id: 'trcount' }), ' ', h('span', { id: 'trname' })),
    h('button', { type: 'button', id: 'trprev', class: 'trb', on: { click: () => step(-1) } }, icon(PREV)),
    h('button', { type: 'button', id: 'trplay', class: 'trb', on: { click: () => play(!playing) } }, icon(PLAY)),
    h('button', { type: 'button', id: 'trnext', class: 'trb', on: { click: () => step(1) } }, icon(NEXT), h('span')),
    h('button', { type: 'button', id: 'tradd', on: { click: addAll } }, icon(ICON.plus), h('span', null, 'Add all to my trip')),
    h('button', { type: 'button', id: 'trclose', class: 'trb', 'aria-label': 'Close the tour', title: 'Close the tour', on: { click: () => end('bar') } }, icon(ICON.x)),
    h('p', { id: 'trnote', hidden: true }));
  live = h('p', { id: 'trsay', class: 'sr', role: 'status', 'aria-live': 'polite' });   // says "2 of 8: <place>" to a screen reader at each stop
  C.before(bar, live); if (typeof ResizeObserver === 'function') new ResizeObserver(room).observe(bar);   // the bar grows and shrinks with the sheet and the window
  if (a.X) { const was = a.X.card; a.X.card = p => { was?.(p); card(p); }; }
  // The card was closed (All places, Escape, a tap on empty map): the tour is over. Or the card of a local sight took the place
  // of the stop's card (js/nearby.js draws it, with its name in h2#cardname): the tour stays at its stop and Previous leads back to it.
  new MutationObserver(() => { if (!T) return; if (C.hidden) return end('card'); if (!away && C.querySelector('#cardname')) { away = true; play(false); paint(); } }).observe(C, { attributes: true, attributeFilter: ['hidden'], childList: true });
  // the trip changed somewhere else: "Add all to my trip" says what is still true
  if ($('tripcount')) new MutationObserver(() => { if (T) paint(); }).observe($('tripcount'), { childList: true, characterData: true, subtree: true });
  // Play ends with any tap, scroll or key. Its own button is left out: that press is the button's to answer.
  const mine = e => e.target instanceof Element && !!e.target.closest('#trplay'), opt = { capture: true, passive: true };
  for (const k of ['pointerdown', 'touchstart', 'wheel', 'click']) addEventListener(k, e => { if (playing && !mine(e)) play(false); }, opt);   // click too: assistive technology presses a control without a pointer or a key
  addEventListener('click', e => { const g = guard; if (!g) return; const late = e.timeStamp > g.t; if (e.detail > g.n || (!late && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 24)) { e.stopPropagation(); e.preventDefault(); } else if (late) guard = null; }, true);   // the second click of a double click on a tour card: one the system itself counts as a double click (however slow: that time is a setting), or one at the same spot within 0.6 s. The times are those of the presses themselves, so a page that was busy drawing the card in between still knows them as one double click.
  addEventListener('keydown', e => { if (playing && !(mine(e) && (e.key === 'Enter' || e.key === ' '))) play(false); }, opt);
  document.addEventListener('scroll', e => { if (!playing) return; if (skip && e.target === $('explore')) { const own = now() < skip; skip = 0; if (own) return; } play(false); }, opt);
  document.addEventListener('visibilitychange', () => { if (document.hidden) play(false); });
  matchMedia('(prefers-reduced-motion:reduce)').addEventListener?.('change', () => { play(false); paint(); });
  // Escape closes the tour first and leaves the place card; a second Escape closes the card as always. Not inside a walk-through, a 360° photo or a dialog, which have their own.
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !T || e.cancelBubble || bar.hidden || $('explore')?.hidden || document.body.classList.contains('in') || document.querySelector('dialog[open]')) return; e.stopPropagation(); end('bar'); }, true);
}
