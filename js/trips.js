// Saved trips: any number of them, each under a name the visitor chose, kept in this browser (store key "trips").
// The planner always works on one open trip (js/app.js). When that trip is a saved one it carries sid, the id of its record,
// and every change goes into the record too. A trip with stops that was never saved is saved under a name of its own before
// another one takes its place, so that opening a trip or starting a new one loses nothing.
import { h, icon } from './dom.js';
const MAX = 60, tidy = s => String(s ?? '').replace(/\p{Cs}/gu, '').replace(/\s+/g, ' ').trim().slice(0, MAX).trim();
const isRec = r => r && typeof r === 'object' && typeof r.id === 'string' && r.trip && typeof r.trip === 'object' && !Array.isArray(r.trip);
const body = t => { const { sid, ...o } = t; return JSON.parse(JSON.stringify(o)); };
// a: { store, trip, adopt(raw) -> true when a start date in the past was moved, defaultName(), now() }
export function library(a) {
  const { store, trip } = a, read = () => { const v = store.get('trips'); return Array.isArray(v) ? v.filter(isRec) : []; }, write = L => store.set('trips', L) !== false;
  const title = r => tidy(r.trip.name) || 'India trip', find = id => read().find(r => r.id === id);
  const free = (n, not) => { const T = new Set(read().filter(r => r.id !== not).map(r => title(r).toLowerCase())); if (!T.has(n.toLowerCase())) return n; for (let i = 2; ; i++) { const e = ` ${i}`, m = n.slice(0, MAX - e.length).trim() + e; if (!T.has(m.toLowerCase())) return m; } };
  const newId = L => { let id; do id = 't' + Math.random().toString(36).slice(2, 10); while (L.some(r => r.id === id)); return id; };
  const lib = {
    list: read, title, find, MAX,
    saved: () => !!trip.sid && !!find(trip.sid),
    suggest: () => tidy(trip.name) || tidy(a.defaultName()) || 'India trip',
    // called on every change of the open trip; false when the browser refused to keep it
    sync() { if (!trip.sid) return true; const L = read(), r = L.find(x => x.id === trip.sid); if (!r) { delete trip.sid; return true; } /* deleted in another tab */ r.trip = body(trip); return write(L); },
    // saves the open trip, or gives a saved one another name; returns the name it got, or null when it could not be kept
    keep(name) { globalThis.STAT?.('save'); const L = read(), r = L.find(x => x.id === trip.sid), was = trip.name, n = free(tidy(name) || lib.suggest(), r?.id); trip.name = n; if (r) r.trip = body(trip); else L.unshift({ id: trip.sid = newId(L), trip: body(trip) }); if (write(L)) return n; trip.name = was; if (!r) delete trip.sid; return null; },
    rename(id, name) { if (id === trip.sid) return lib.keep(name); const L = read(), r = L.find(x => x.id === id); if (!r) return null; r.trip.name = free(tidy(name) || title(r), id); return write(L) ? r.trip.name : null; },
    copy(id) { const L = read(), i = L.findIndex(x => x.id === id); if (i < 0) return null; const t = body(L[i].trip); t.name = free(title(L[i])); L.splice(i + 1, 0, { id: newId(L), trip: t }); return write(L) ? t.name : null; },
    // before another trip takes the planner: { ok, name } name is set when the open trip had to be saved first
    leave() { if (lib.saved() || !trip.stops.length) return { ok: true }; const name = lib.keep(lib.suggest()); return { ok: !!name, name }; },
    open(id) { const r = find(id); if (!r) return { ok: false, gone: true }; if (id === trip.sid) return { ok: true, same: true }; const l = lib.leave(); if (!l.ok) return l; const moved = a.adopt(r.trip); trip.sid = id; return { ok: true, kept: l.name, moved, name: title(r) }; },
    fresh() { const l = lib.leave(); if (!l.ok) return l; const { from, pace, way, kids, n, rates, abroad } = trip; a.adopt({ from, pace, way, kids, n, rates, abroad }); return { ok: true, kept: l.name }; },
    // returns a function that puts everything back, or null when nothing was deleted
    remove(id) { const L = read(), i = L.findIndex(x => x.id === id); if (i < 0) return null; const [r] = L.splice(i, 1); if (!write(L)) return null; const open = trip.sid === id; if (open) lib.blank(); return () => { const M = read(); if (!M.some(x => x.id === id)) M.splice(Math.min(i, M.length), 0, r); if (!write(M)) return false; if (open && !trip.stops.length && !trip.sid) { a.adopt(r.trip); trip.sid = id; } return true; }; },
    blank() { const { from, pace, way, kids, n, rates, abroad } = trip; a.adopt({ from, pace, way, kids, n, rates, abroad }); },
  };
  return lib;
}
// The two parts of the planner that show it. ui: { lib, trip, toast, undo, redraw(fit), ICONS, dateOf(iso), focus(id) }
const FAIL = 'This browser did not let the page keep the trip. Copy the plan to keep it.';
let edit = null, menu = null, open = null;   // the trip whose name is being typed ("" for the open one), whose tools show, and whether the list is open
export function bar(ui) {
  const { lib, trip } = ui, saved = lib.saved();
  if (edit === '') return nameForm(ui, saved ? trip.name : lib.suggest(), v => lib.keep(v), saved);
  return h('div', { class: saved ? 'tbar on' : 'tbar', id: 'tbar' }, h('p', null, saved ? h('b', { 'data-notr': true }, trip.name) : h('b', null, 'This trip is not saved yet'), saved ? h('small', null, 'Saved. Changes are kept as you make them.') : null),
    h('button', { type: 'button', class: saved ? 'btn' : 'btn pri', id: 'savetrip', on: { click: () => { edit = ''; menu = null; ui.redraw(); const i = ui.focus('tripname'); i?.select(); } } }, saved ? 'Rename' : 'Save trip'));
}
function nameForm(ui, value, put, renaming) {
  const done = () => { edit = null; ui.redraw(); };
  return h('form', { class: 'tname', on: { submit: e => { e.preventDefault(); const n = put(e.target.elements.tripname.value); if (!n) { ui.toast(FAIL); return; } done(); ui.toast(renaming ? `Trip renamed to ${n}` : `${n} saved under My trips`); ui.focus('savetrip'); }, keydown: e => { if (e.key === 'Escape') { e.stopPropagation(); done(); ui.focus('savetrip'); } } } },
    h('label', { for: 'tripname' }, 'Trip name'), h('input', { id: 'tripname', name: 'tripname', type: 'text', maxlength: ui.lib.MAX, value, autocomplete: 'off', enterkeyhint: 'done', 'data-notr': true }),
    h('div', { class: 'acts' }, h('button', { type: 'submit', class: 'btn pri' }, 'Save'), h('button', { type: 'button', class: 'btn', on: { click: () => { done(); ui.focus('savetrip'); } } }, 'Cancel')));
}
export function mine(ui) {
  const { lib, trip } = ui, L = lib.list(); if (!L.length) return null;
  const say = (r, t) => { if (!r.ok) { ui.toast(r.gone ? 'That trip is no longer saved here' : FAIL); return; } ui.toast(r.kept ? `Your open trip was saved as ${r.kept}` : t); };
  const row = r => { const n = lib.title(r), on = r.id === trip.sid, k = Array.isArray(r.trip.stops) ? r.trip.stops.length : 0;
    if (edit === r.id) return h('li', null, nameForm(ui, n, v => lib.rename(r.id, v), true));
    const show = menu === r.id;
    return h('li', on ? { class: 'on' } : null, h('button', { type: 'button', class: 'topen', ...(on ? { 'aria-current': 'true' } : {}), on: { click: () => { const o = lib.open(r.id); menu = null; edit = null; if (o.ok && !o.same) open = false; ui.redraw(o.ok && !o.same); say(o, o.moved ? `${n} opened. Its start date had passed, so it now starts in two weeks.` : `${n} opened`); } } }, h('b', { 'data-notr': true }, n), h('span', null, on ? h('em', null, 'Open now') : null, h('span', null, k === 1 ? '1 place' : `${k} places`), r.trip.from ? h('span', null, r.trip.from) : null, h('span', null, ui.dateOf(r.trip.date)))),
      h('button', { type: 'button', class: 'ic more', id: 'tm-' + r.id, 'aria-label': `Rename, copy or delete ${n}`, 'aria-expanded': String(show), on: { click: () => { menu = show ? null : r.id; ui.redraw(); ui.focus('tm-' + r.id); } } }, icon(ui.ICONS.more)),
      show ? h('div', { class: 'mv', role: 'group', 'aria-label': `Rename, copy or delete ${n}` },
        h('button', { type: 'button', class: 'btn', on: { click: () => { edit = r.id; menu = null; ui.redraw(); ui.focus('tripname')?.select(); } } }, 'Rename'),
        h('button', { type: 'button', class: 'btn', on: { click: () => { const c = lib.copy(r.id); menu = null; ui.redraw(); ui.toast(c ? `Copied as ${c}` : FAIL); } } }, 'Make a copy'),
        h('button', { type: 'button', class: 'btn', on: { click: () => { const back = lib.remove(r.id); menu = null; if (!back) { ui.toast(FAIL); return; } ui.redraw(); ui.undo(`${n} deleted`, () => { if (!back()) ui.toast(FAIL); ui.redraw(); }); } } }, 'Delete')) : null); };
  return h('details', { class: 'trips', id: 'mytrips', ...(open ?? !trip.stops.length ? { open: true } : {}), on: { toggle: e => { if (e.target.isConnected) open = e.target.open; } } }, h('summary', null, `My trips (${L.length})`), h('ul', null, L.map(row)),
    trip.stops.length || trip.sid ? h('button', { type: 'button', class: 'btn w', id: 'newtrip', on: { click: () => { const r = lib.fresh(); menu = null; edit = null; if (r.ok) open = null; ui.redraw(); say(r, 'New trip started'); } } }, icon(ui.ICONS.plus), 'New trip') : null, h('p', { class: 'note' }, 'Saved trips stay in this browser on this device.'));
}
// ---- a trip by e-mail ----
// The page sends nothing: it opens the visitor's own mail with the subject and the text filled in. A link can hold only so much
// (and a letter of an Indian script takes nine characters in one), so a long plan goes in shorter: the full plan, or the days with
// their places, or as many of those days as fit. texts: { full, days: [line, ...], more } more: the line that asks to paste the rest.
export const LIMIT = { app: 1900, gmail: 6000 };
export function mailText(subject, { full, days, more }, limit) {
  const size = b => encodeURIComponent(subject).length + encodeURIComponent(b.replace(/\r?\n/g, '\r\n')).length + 80;
  if (size(full) <= limit) return { body: full, whole: true };
  for (let n = days.length; n >= 0; n--) { const b = [subject, '', ...days.slice(0, n), ...(n < days.length ? ['…'] : []), '', more].join('\n'); if (size(b) <= limit) return { body: b, whole: false }; }
  return { body: '', whole: false };
}
const enc = s => encodeURIComponent(s.replace(/\r?\n/g, '\r\n'));
export const appLink = (subject, body) => `mailto:?subject=${encodeURIComponent(subject)}&body=${enc(body)}`;
export const gmailLink = (subject, body) => `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(subject)}&body=${enc(body)}`;
// make() -> { subject, full, days, more } in the language of the page, worked out when a link is pressed. copy(text) -> true when it was copied
export function mail({ make, copy, toast, icon: d }) {
  const go = (limit, link) => ({ click: e => { const t = make(), m = mailText(t.subject, t, limit); e.currentTarget.href = link(t.subject, m.body); if (!m.whole) Promise.resolve(copy(t.full)).then(ok => toast(ok ? 'The plan is long, so the full text was copied. Paste it into the email.' : 'The plan is long, so the email has a short version. Use Copy the plan for the full text.')); } });
  return h('details', { class: 'mail', id: 'mail' }, h('summary', { class: 'btn' }, icon(d), h('span', null, 'Email this trip')), h('div', { class: 'acts' }, h('a', { class: 'btn', id: 'mailapp', href: 'mailto:', on: go(LIMIT.app, appLink) }, 'Open my mail app'), h('a', { class: 'btn', id: 'mailgm', href: 'https://mail.google.com/', target: '_blank', rel: 'noopener', on: go(LIMIT.gmail, gmailLink) }, 'Open Gmail')), h('p', { class: 'note' }, 'Your trip is filled in. You choose who gets it and press Send. If no mail opens, use Copy the plan and paste it.'));
}
