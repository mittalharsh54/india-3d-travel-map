// Visitor statistics for the copy of the map on its own web address (deploy/stats.py on the same server answers /api/hit).
// Every visit is counted without a name, with what the browser tells any site and a rough place (deploy/stats.py lists it). Only after
// Allow does a random number stay on this device, so that a return visit is recognised. The question never opens by itself:
// it is behind a button under "How it works". Without the server part nothing is sent again. The hosted Claude page has no server part and never loads this file.
import { h, store } from './dom.js'; import * as L10N from './i18n.js';
const URL_ = '/api/hit', EVERY = 25000, hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const tabKey = () => { try { let k = sessionStorage.getItem('india3d.visit'); if (!k) sessionStorage.setItem('india3d.visit', k = hex()); return k; } catch { return hex(); } };
const closed = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';   // the browser already says no: not asked, treated as no
const before = store.get('lang') != null;   // a language was chosen here on an earlier visit: the map is not new to this device
const info = () => { const c = navigator.connection, w = Math.min(screen.width, screen.height); let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { }
  return { zone: z, speaks: (navigator.language || '').split('-').slice(0, 2).join('-'), size: w < 380 ? 'small' : w < 600 ? 'medium' : 'large', net: c ? (/wifi|ethernet/.test(c.type) ? c.type : c.effectiveType) || '' : '' }; };
let key = '', on = false, Q = [], last = '', timer = 0, about = null;
const allowed = () => !closed() && store.get('stats') === 'yes' && /^[0-9a-f]{32}$/.test(store.get('visitor') || '');
const device = () => { const m = Math.min(screen.width, screen.height); return !matchMedia('(pointer:coarse)').matches ? 'computer' : m < 600 ? 'phone' : 'tablet'; };
const from = () => { try { const u = new URL(document.referrer); return u.host && u.host !== location.host ? u.hostname : ''; } catch { return ''; } };
const idle = () => !document.body.classList.contains('in') && document.getElementById('card')?.hidden && document.getElementById('plan')?.hidden;
const message = more => { const m = { s: key, l: L10N.current(), d: device(), e: Q.splice(0, 20), ...more }; if (allowed()) { m.v = store.get('visitor'); if (about) m.about = about; } if (!closed()) { m.i = info(); m.r = from(); m.b = before; } if (idle()) m.at = 'map'; return JSON.stringify(m); };
async function send(more = {}) { if (!on) return false; clearTimeout(timer);
  try { const r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: message(more), keepalive: true }); if (r.status === 404 || r.status === 405 || r.status === 403) on = false; else if (r.ok && more.v === undefined) about = null; return r.status === 204; }
  catch { return false; } finally { clearTimeout(timer); if (on && !document.hidden) timer = setTimeout(send, EVERY); } }
// what the visitor does, one short word and which: STAT('place', 'taj'). Nothing typed is ever passed here.
let soon = 0; const stat = (k, v = '') => { if (!on) return; const w = k + ' ' + v; if (w === last) return; last = w; Q.push([k, String(v).replace(/[^A-Za-z0-9:_.-]/g, '-').slice(0, 48) || '-']); if (Q.length > 60) Q.splice(0, Q.length - 60); clearTimeout(soon); soon = setTimeout(send, 1200); };
const agree = () => { store.set('stats', 'yes'); if (!/^[0-9a-f]{32}$/.test(store.get('visitor') || '')) store.set('visitor', hex()); };
async function refuse() { const v = store.get('visitor'); store.set('stats', 'no'); store.set('visitor', null); about = null; if (!v) return true; const r = await send({ v, forget: true }); key = hex(); try { sessionStorage.setItem('india3d.visit', key); } catch { } if (!r) { store.set('visitor', v); store.set('stats', 'yes'); } return r; }
const pick = (id, name, L) => h('label', { class: 'cpick' }, h('span', null, name), h('select', { id }, h('option', { value: '' }, 'Prefer not to say'), ...L.map(([v, t]) => h('option', { value: v }, t))));
function dialog() {
  return new Promise(done => { if (document.getElementById('consent')) return done();
    const d = h('dialog', { id: 'consent', 'aria-labelledby': 'consenth' }), shut = () => { d.close(); };
    const first = [h('h2', { id: 'consenth', tabindex: -1, autofocus: true }, 'Help us improve this map?'),
      h('p', null, 'If you allow it, we recognise your next visits and save the answers you give.'),
      h('p', null, 'We never save your name, email or exact location. You can change this any time under “How it works”.'),
      h('div', { class: 'cbtns' }, h('button', { type: 'button', class: 'btn', on: { click: () => { store.set('stats', 'no'); shut(); } } }, 'No, thanks'), h('button', { type: 'button', class: 'btn', on: { click: () => { agree(); send(); d.replaceChildren(...second); d.querySelector('select').focus(); } } }, 'Yes, allow'))];
    const second = [h('h2', { id: 'consenth' }, 'A little about you'), h('p', null, 'This is optional. It helps us plan for the people who use the map.'),
      pick('cage', 'Age group', [['u18', 'Under 18'], ['18-24', '18–24'], ['25-34', '25–34'], ['35-44', '35–44'], ['45-54', '45–54'], ['55-64', '55–64'], ['65+', '65+']]),
      pick('cgen', 'Gender', [['woman', 'Woman'], ['man', 'Man'], ['other', 'Another gender']]),
      pick('cwith', 'Who do you travel with?', [['family', 'Family'], ['children', 'Family with small children'], ['partner', 'Partner'], ['friends', 'Friends'], ['solo', 'On my own'], ['group', 'A tour group']]),
      h('div', { class: 'cbtns' }, h('button', { type: 'button', class: 'btn', on: { click: shut } }, 'Skip'), h('button', { type: 'button', class: 'btn pri', on: { click: async () => { const v = i => document.getElementById(i).value;
        if (v('cage') === 'u18') { await refuse(); shut(); return; }   // children are not followed: the consent and what was saved with it go
        about = { age: v('cage'), gender: v('cgen'), company: v('cwith') }; send(); shut(); } } }, 'Save'))];
    d.append(...first); d.addEventListener('close', () => { if (!store.get('stats')) store.set('stats', 'no'); d.remove(); done(); }); document.body.append(d); d.showModal(); }); }
function choice() { const p = document.getElementById('privacynow'), b = document.getElementById('privacybtn'); if (!p || !b) return; const y = allowed();
  p.textContent = closed() ? 'Your browser asks sites not to track you, so we save nothing that could recognise you.' : y ? 'You have allowed us to recognise your visits.' : 'We do not recognise your visits.';
  b.hidden = closed(); b.textContent = y ? 'Stop and delete my data' : 'Change my choice';
  b.onclick = async () => { if (allowed()) { b.disabled = true; const ok = await refuse(); b.disabled = false; choice(); if (!ok) p.textContent = 'Your data could not be deleted just now. Please try again.'; } else { document.getElementById('about')?.close(); store.set('stats', null); await dialog(); choice(); } }; }
export async function start() {
  if (!globalThis.crypto?.getRandomValues) return; key = tabKey(); on = true; globalThis.STAT = stat;
  if (!await send()) { on = false; return; }   // no server part here
  document.getElementById('privacybox')?.removeAttribute('hidden'); choice(); document.getElementById('about')?.addEventListener('toggle', choice);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(timer); navigator.sendBeacon?.(URL_, message({ bye: true })); } else send(); });
  L10N.onChange(l => stat('lang', l)); }
