// The opening of the map and the signs that it can be explored: the first hint, a preview of the place under the pointer,
// the name of the state under it, the legend button and the three heights of the phone sheet.
// The drawing itself (the camera move, the landmarks rising, rings, ripples, dots) is in js/map.js. Nothing here needs 3D,
// so the sheet and the legend also work when the map cannot start.
import { $, h, store, thumb, sheetMode } from './dom.js';
const root = document.documentElement, phone = sheetMode /* the layout with the bottom sheet (js/dom.js) */, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const session = { get(k) { try { return sessionStorage.getItem('india3d.' + k); } catch { return null; } }, set(k) { try { sessionStorage.setItem('india3d.' + k, '1'); } catch { } } };

// ---- the phone sheet ----
// Three heights: peek (the handle, the tabs and the search field, so that the map is the hero), half (a list or a place card under
// the map) and tall (nearly the whole screen). The handle moves between them by drag or tap. On wide screens the panel is fixed
// and none of this applies.
export const sheet = (() => {
  const P = $('panel'), G = $('grip'), subs = [], ORDER = ['peek', 'half', 'tall']; let st = 'peek', drag = null, live = 0, dir = 1, swallow = false, sab = 0;
  const card = () => !$('card').hidden && !$('explore').hidden, typed = () => !$('explore').hidden && !$('finder').hidden && !!$('q').value.trim();   /* typed: a search is on. Its first result then stays in sight even when the sheet is at its lowest */
  const inset = () => { const i = h('i', { style: 'position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden' }); document.body.append(i); sab = i.offsetHeight || 0; i.remove(); };
  // tall leaves the time bar and 8 px under it; peek is the handle, the tabs, the search field and its two buttons on every screen, so nothing is cut by the foot of the screen
  const H = s => s === 'tall' ? Math.max(200, innerHeight - 74) : s === 'half' ? Math.min(H('tall'), Math.max(H('peek') + 90, Math.round(innerHeight * (card() && innerHeight > 520 ? .6 : .5) /* a place's card gets more than a list, so that its photo is seen and not only a strip of it */))) : (typed() ? Math.min(344, Math.round(innerHeight * .5)) : !card() && (innerWidth < 561 || innerHeight > 520) ? 212 : 160) + sab;   /* the search field, and under it "Themed tours" and "Surprise me"; a place's card or a tour has neither */
  const emit = () => { for (const f of subs) try { f(!!drag?.moved); } catch (e) { console.error(e); } };
  function apply() {
    const ph = phone(); P.classList.toggle('up', ph && st !== 'peek'); P.classList.toggle('tall', ph && st === 'tall'); G.setAttribute('aria-expanded', st !== 'peek');
    const tall = Math.max(H('peek'), H(st)); P.style.height = ph ? tall + 'px' : ''; if (ph) root.style.setProperty('--sheet', (drag?.moved ? live : tall) + 'px'); else root.style.removeProperty('--sheet'); document.body.dataset.sheet = ph ? st : '';
  }
  // s: 'peek' | 'half' | 'tall', or 'low' (as low as makes sense: half while a place card is open) or 'up' (at least half)
  function set(s) { if (s === 'low') s = card() ? 'half' : 'peek'; if (s === 'up') s = st === 'peek' ? 'half' : st; if (!ORDER.includes(s)) return; dir = s === 'tall' ? -1 : s === 'peek' ? 1 : dir; const was = st; st = s; apply(); if (was !== s) emit(); }
  const step = d => set(ORDER[clamp(ORDER.indexOf(st) + d, 0, 2)]);
  // the handle and the header follow the finger; so does the whole sheet while it is at peek, where nothing scrolls
  P.addEventListener('pointerdown', e => { if (drag?.moved || !phone() || e.button || !(st === 'peek' || e.target.closest('#grip, header'))) return; drag = { id: e.pointerId, y: e.clientY, h: P.getBoundingClientRect().height, ly: e.clientY, lt: performance.now(), v: 0, moved: false }; });
  addEventListener('pointermove', e => { const d = drag; if (!d || e.pointerId !== d.id) return; const dy = e.clientY - d.y, now = performance.now(); if (!d.moved) { if (Math.abs(dy) < 7) return; d.moved = true; P.classList.add('drag'); try { P.setPointerCapture(d.id); } catch { } }
    if (now > d.lt) { d.v = (e.clientY - d.ly) / (now - d.lt); d.ly = e.clientY; d.lt = now; } live = clamp(d.h - dy, H('peek') - 24, H('tall')); P.style.height = live + 'px'; root.style.setProperty('--sheet', live + 'px'); emit(); });
  const end = e => { const d = drag; if (!d || e.pointerId !== d.id) return; drag = null; if (!d.moved) return; P.classList.remove('drag'); swallow = true; setTimeout(() => { swallow = false; }, 120);
    // a flick goes one state further in its direction; a slow drag settles on the nearest state
    const v = performance.now() - d.lt > 110 ? 0 : d.v /* a finger that rested before it let go did not flick */, near = ORDER.reduce((a, s) => Math.abs(H(s) - live) < Math.abs(H(a) - live) ? s : a, 'peek'), up = ORDER.find(s => H(s) > live + 4) || 'tall', down = [...ORDER].reverse().find(s => H(s) < live - 4) || 'peek', to = v < -.45 ? up : v > .45 ? down : near; st = ''; set(to); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  P.addEventListener('click', e => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);   // the click that ends a drag is not a tap on what lies under the finger
  G.onclick = () => { if (!phone()) return; if (st === 'tall') dir = -1; if (st === 'peek') dir = 1; step(dir); };
  G.onkeydown = e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); step(e.key === 'ArrowUp' ? 1 : -1); } };
  // at peek, what is tapped needs room: the tabs open to half, a field that brings up the keyboard opens the sheet fully
  $('tabs').addEventListener('click', () => { if (phone() && st === 'peek') set('half'); });
  P.addEventListener('focusin', e => { if (phone() && (st === 'peek' && e.target.matches?.('input:not([type=checkbox]),textarea,select') || st === 'half' && e.target.id === 'q' && matchMedia('(pointer:coarse)').matches /* the keyboard would cover the results */)) set(matchMedia('(pointer:coarse)').matches ? 'tall' : 'half' /* a mouse brings no keyboard on the screen: the map stays in view */); });
  // with a mouse: the wheel over the resting sheet opens it, and at the top of an open list lowers it again (one step for one turn of the wheel)
  /* a row that scrolls sideways (the kinds of place) moves under the wheel until it is at its end; only then does the wheel go on to the list */
  for (const id of ['chiprow', 'cats']) $(id)?.addEventListener('wheel', e => { const r = e.currentTarget; if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || r.scrollWidth <= r.clientWidth + 4 || getComputedStyle(r).overflowX === 'visible') return; const d = e.deltaY; if (d > 0 ? r.scrollLeft >= r.scrollWidth - r.clientWidth - 2 : r.scrollLeft <= 0) return; e.preventDefault(); r.scrollLeft += d; }, { passive: false });
  let wt = 0; P.addEventListener('wheel', e => { if (!phone() || e.defaultPrevented || e.ctrlKey || Math.abs(e.deltaY) < 4) return; const now = performance.now(), sc = e.target.closest?.('#explore, #plan'); if (now - wt < 420) return;
    if (st === 'peek' && e.deltaY > 0) { wt = now; set('half'); } else if (st === 'half' && e.deltaY < 0 && !card() && (!sc || sc.scrollTop <= 0)) { wt = now; set('peek'); } }, { passive: true });
  // a hairline under the tabs while the list or the plan is scrolled, so that what runs under them is not simply cut
  for (const id of ['explore', 'plan']) $(id)?.addEventListener('scroll', e => P.classList.toggle('scrolled', e.target.scrollTop > 2), { passive: true });
  $('tabs').addEventListener('click', () => setTimeout(() => P.classList.toggle('scrolled', ($('explore').hidden ? $('plan') : $('explore')).scrollTop > 2), 60));
  // the keyboard of a phone covers the foot of the page without resizing it: the lists get that much room at their end, so the last rows can be scrolled above the keys
  const VV = window.visualViewport; if (VV) { const kb = () => { const k = Math.max(0, Math.round(innerHeight - VV.height - VV.offsetTop)); root.style.setProperty('--kb', (k > 80 ? k : 0) + 'px'); }; VV.addEventListener('resize', kb); kb();
    // Touches do not enlarge the page (touch-action in css/app.css). Where a browser enlarged it all the same, it gives every touch back to the browser, the 3D view's too, until it is at its own size again: so it can always be made small again.
    const pz = () => root.classList.toggle('pz', VV.scale > 1.02); VV.addEventListener('resize', pz); VV.addEventListener('scroll', pz); pz(); }
  // a place card that opens, or changes to another place, lifts a sheet that is at peek
  new MutationObserver(() => { if (phone() && st === 'half') { apply(); emit(); } }).observe($('card'), { attributes: true, attributeFilter: ['hidden'] });   // half is a little higher under a card
  new MutationObserver(m => { if (phone() && st === 'peek' && m.some(r => r.type === 'attributes')) { apply(); emit(); } if (phone() && st === 'peek' && card() && m.some(r => r.type === 'attributes' || r.addedNodes.length > 2)) set('half'); }).observe($('card'), { attributes: true, attributeFilter: ['hidden'], childList: true });
  addEventListener('resize', () => { inset(); P.classList.add('drag'); apply(); void P.offsetHeight; P.classList.remove('drag'); });
  inset(); apply();
  return {
    get state() { return st; }, set, on(f) { subs.push(f); },
    // how much of the screen the sheet takes from the map at the bottom, and the time bar at the top (0 on wide screens)
    pad() { return phone() ? Math.min(drag?.moved ? live : H(st === 'tall' ? 'half' : st), innerHeight * .6) : 0; },
    top() { if (!phone()) return 0; const b = $('timebar').getBoundingClientRect(); return b.height && b.top < innerHeight / 3 ? Math.round(b.bottom + 4) : 0; },
  };
})();

// ---- the legend: a button on phones, where the box would cover the map ----
{
  const B = $('legbtn'), L = $('legend'), shut = () => { L.classList.remove('open', 'auto'); B.setAttribute('aria-expanded', 'false'); };
  if (B && L) {
    B.onclick = () => { const o = !L.classList.contains('open'); L.classList.remove('auto'); L.classList.toggle('open', o); B.setAttribute('aria-expanded', o); };
    // On a wide screen the key is open when the page opens, and folds into its button with the first touch of the map or after eight seconds;
    // it also folds while a route is being flown, so that it does not lie over the places the flight shows.
    if (innerWidth > 1080 && innerHeight > 520 && !phone()) { L.classList.add('open', 'auto'); B.setAttribute('aria-expanded', 'true'); const fold = () => { if (L.classList.contains('auto')) shut(); };
      setTimeout(fold, 8000); for (const k of ['pointerdown', 'wheel', 'touchstart']) $('stage')?.addEventListener(k, fold, { capture: true, passive: true, once: true }); addEventListener('keydown', fold, { capture: true, once: true }); }
    const SF = $('stopfollow'); if (SF) new MutationObserver(() => { if (!SF.hidden) shut(); }).observe(SF, { attributes: true, attributeFilter: ['hidden'] });
    // a tap outside closes it; on the map that is all the tap does, or it would also open whatever landmark is under the finger
    addEventListener('pointerdown', e => { if (L.classList.contains('open') && !e.target.closest?.('#legend, #legbtn')) { const own = !L.classList.contains('auto') && matchMedia('(pointer:coarse)').matches; if (L.classList.contains('auto') && !e.target.closest?.('#stage')) return; /* the key that opened by itself stays while the panel is used */ shut(); if (own && e.target.closest?.('#stage')) e.stopPropagation(); } }, true);
    addEventListener('keydown', e => { if (e.key === 'Escape' && L.classList.contains('open') && !L.classList.contains('auto')) { e.stopPropagation(); shut(); B.focus(); } }, true);
    $('how')?.addEventListener('click', shut);
    addEventListener('resize', () => { if (L.classList.contains('open') && !B.getClientRects().length) shut(); });   // the button is gone (the layout turned wide): nothing is open any more
  }
}

// ---- the map: first hint, preview of a place, name of a state, what the dots are ----
const fmt = n => n.toLocaleString('en-IN');
// Wires the page to the map and plays the opening. Resolves when the opening is over (at once when there is none).
// o.plain: a place is already open or a session was restored, so nothing is played.
export function opening(map, o = {}) {
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches, first = !store.get('intro'); let touched = false, busy = true /* the first hint is still to come, or on show */, after = null, ht = 0;
  // -- the hint: one line at a time, low over the map --
  const HN = $('maphint'), done = () => { if (!busy) return; busy = false; const f = after; after = null; f?.(); };
  const clear = b => { map.keep = b; map.dirty = true; };   // the labels of the map stay clear of the hint while it is there
  const hush = () => { clearTimeout(ht); if (!HN || HN.hidden) return done(); HN.classList.remove('on'); clear(null); ht = setTimeout(() => { HN.hidden = true; done(); }, 380); };
  const say = (t, ms) => { if (!HN) return; clearTimeout(ht); HN.textContent = t; HN.hidden = false; const r = HN.getBoundingClientRect(); clear([r.left - 4, r.top - 10, r.right + 4, r.bottom]); HN.classList.add('on'); ht = setTimeout(hush, ms); };
  sheet.on(() => { if (HN && !HN.hidden) hush(); });   // when the sheet moves, the hint goes
  // the labels of the map also stay clear of the buttons and bars that lie over it (js/map.js layout): looked up twice a second, because they move with the sheet and come and go
  let fk = ''; const fence = () => { if (!map.on || document.hidden) return; const B = []; for (const id of ['legbtn', 'ctl', 'layers', 'north', 'areabtn', 'stopfollow', 'legend', 'timebar']) { const e = $(id), r = e?.getClientRects()[0]; if (r && r.width) B.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4].map(Math.round)); } const k = B.join(';'); if (k !== fk) { fk = k; map.keeps = B; map.dirty = true; } };
  setInterval(fence, 500); fence(); sheet.on(() => setTimeout(fence, 380));
  const EV = ['pointerdown', 'wheel', 'keydown', 'touchstart'], opt = { capture: true, passive: true };
  const cut = e => { touched = true; map.skip(e); }, quiet = () => { EV.forEach(k => removeEventListener(k, quiet, opt)); hush(); };
  EV.forEach(k => addEventListener(k, cut, opt));   // any input ends the opening at once
  map.fx.intro = k => document.body.classList.toggle('opening', k === 'play');   // while it plays, the labels fade in more slowly (css/intro.css)
  // -- a preview of the place under the pointer (mouse only): it shows that every landmark and every dot opens something. It never takes a click and goes the moment the pointer does. --
  const PV = $('preview'); let pt = 0;
  if (PV && fine) {
    const im = h('img', { alt: '', width: 92, height: 69, decoding: 'async', on: { error: () => { im.style.display = 'none'; } } }), tile = h('i', { class: 'tile' }), nm = h('b'), stt = h('small'), dot = h('i', { class: 'dot' }), lv = h('span'), act = h('em'), tx = h('div', null, nm, stt, h('span', { class: 'lvl' }, dot, lv), act); PV.append(im, tile, tx);
    let cur = null;   // the local sight's dot the card is for, if it is for one
    const hide = () => { clearTimeout(pt); cur = null; PV.classList.remove('on'); PV.hidden = true; };
    const put = (x0, top0, low) => { const w = PV.offsetWidth, hh = PV.offsetHeight, m = 8, top = top0 - hh - 8, x = clamp(x0 - w / 2, (map.pad[0] || 0) + m, innerWidth - w - m), y = top < (map.pad[2] || 0) + m ? Math.min(innerHeight - hh - m, low) : top; PV.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; };   // above the mark, or below it where the top of the page is too near
    const show = p => { if (map.hov !== p || !map.on || document.hidden) return; tile.style.display = 'none'; dot.style.display = ''; act.textContent = 'Click to open'; nm.textContent = p.p.n; stt.textContent = p.p.st; lv.textContent = p.txt || ''; dot.style.background = p.lc || '#' + p.tcol.getHexString(); PV.hidden = false; put(p.sx, p.sy - (p.r || 16) * 1.35, p.gy + (p.lh || 20) + 16); PV.classList.add('on'); };
    map.fx.hover = p => { const was = !PV.hidden; hide(); if (!p) return; im.style.display = ''; thumb(im, p.p.id); pt = setTimeout(() => show(p), was ? 90 : 320); };
    // The same card for the dot of a local sight (js/nearby.js): o = { n, st, line, act, x, y, pic }, or nothing to take the card away. pic() promises { label, tile } once the
    // sight's typical model is known. The picture shows that model, never the sight itself, and the line under the name says so. A local sight has no visitor count, so none is shown.
    map.fx.peek = o => { const was = !PV.hidden; hide(); if (!o) return; cur = o; pt = setTimeout(() => { if (cur !== o || !map.on || document.hidden) return; im.style.display = 'none'; dot.style.display = 'none'; tile.style.backgroundImage = ''; tile.style.display = o.pic ? '' : 'none'; nm.textContent = o.n; stt.replaceChildren(...(o.more ? [h('span', null, o.more), ' · '] : []), h('span', null, o.st)); lv.textContent = o.line; act.textContent = o.act; PV.hidden = false; const at = () => put(o.x, o.y - 14, o.y + 34); at(); PV.classList.add('on');
      o.pic?.().then(q => { if (cur !== o) return; const t = q.tile; if (t) { tile.style.backgroundImage = `url(${t.url})`; tile.style.backgroundSize = `${t.cols * 100}% ${t.rows * 100}%`; tile.style.backgroundPosition = `${t.c / (t.cols - 1) * 100}% ${t.r / (t.rows - 1) * 100}%`; } else tile.style.display = 'none'; lv.textContent = `Model of a typical ${q.label}, not this one`; at(); }, () => { if (cur === o) { tile.style.display = 'none'; at(); } }); }, was ? 90 : 320); };
    addEventListener('blur', hide); document.addEventListener('visibilitychange', hide); addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  }
  // -- the state under the pointer, or under a tap on empty land --
  const SN = $('stname');
  if (SN) { const nm = h('b'), ct = h('span'); SN.append(nm, ct);
    const N = $('north'); if (N) { const v = N.firstElementChild; map.fx.turned = a => { const on = Math.abs(a) > .06; if (N.hidden === on) N.hidden = !on; if (on) v.style.transform = `rotate(${a}rad)`; }; }   // the compass is there only while north is not up
    map.fx.state = (s, x, y) => { if (!s || x == null || !map.coarse && (x < (map.pad[0] || 0) + 12 || x > innerWidth - 12 || y < 12 || y > innerHeight - 12) /* the pointer is leaving the map */) { SN.hidden = true; return; } nm.textContent = s.n; ct.textContent = s.places ? `${s.places} place${s.places > 1 ? 's' : ''}` : ''; SN.hidden = false; const w = SN.offsetWidth, hh = SN.offsetHeight;
      // never over the time bar: under it where it lies at the top, above it where it lies at the foot
      const tb = $('timebar').getBoundingClientRect(), up = tb.height && tb.top < innerHeight / 2, lo = up ? tb.bottom + 6 : 6, hi = (tb.height && !up ? tb.top : innerHeight) - hh - 6, x0 = (map.pad[0] || 0) + 6;
      SN.style.transform = map.coarse ? `translate(${Math.round(clamp(x - w / 2, x0, innerWidth - w - 6))}px,${Math.round(clamp(y - hh - 30, lo, hi))}px)` : `translate(${Math.round(clamp(x + 16, x0, innerWidth - w - 6))}px,${Math.round(clamp(y + 20 > hi ? y - hh - 12 : y + 20, lo, hi))}px)`; }; }
  // -- the dots: said once in the legend for good, and once as a hint to a first-time visitor --
  const KIND = [['Monuments', '#de5921'], ['Worship', '#f79905'], ['Museums', '#8f5cdb'], ['Nature', '#249945'], ['Viewpoints', '#089ea8'], ['Water', '#2475e0'], ['Beaches', '#f5b329'], ['Wildlife', '#668014'], ['Things to do', '#e84a80'], ['Other sights', '#5c7080']];   /* the colours of DOT in js/map.js */
  map.fx.dots = n => { if (!n) return; const L = $('legend'), t = `Small dots are ${fmt(n)} local sights. Zoom in to open them.`; if (L) { $('dotnote')?.remove(); $('kinds')?.remove(); L.insertBefore(h('p', { id: 'dotnote' }, `Small dots: ${fmt(n)} local sights, coloured by kind. Zoom in to open them.`), $('how')); L.insertBefore(h('ul', { id: 'kinds' }, KIND.map(k => h('li', null, h('i', { style: `background:${k[1]}`, 'aria-hidden': 'true' }), k[0]))), $('how')); }
    if (store.get('dots')) return; const tell = () => setTimeout(() => { if ($('legend')?.classList.contains('open')) return; /* the open key says it already */ if (!map.on || map.D < 30 || map.sel || map.fly || document.hidden || sheet.state !== 'peek' && phone()) return; /* not while a place is being opened or the sheet leaves little of the map; another visit will do */ store.set('dots', 1); say(t, 7000); }, 800); if (busy) after = tell; else tell(); };
  return map.intro({ plain: !!o.plain || window.INTRO === 'off', short: !first, force: window.INTRO === 'force' }).then(whole => {
    store.set('intro', 1);
    // one line on how to move, worded for the input in use; it goes with the first input and does not come back in this session
    const tell = () => { EV.forEach(k => removeEventListener(k, cut, opt)); if (touched || session.get('hint') || !map.on) return done(); session.set('hint'); say(map.coarse ? 'Drag to move, pinch to zoom, twist two fingers to turn' : 'Drag to move, scroll to zoom, hold the right button and drag to turn', innerHeight <= 520 ? 6000 : first ? 20000 : 9000); EV.forEach(k => addEventListener(k, quiet, opt)); };
    setTimeout(() => { if (document.hidden) document.addEventListener('visibilitychange', tell, { once: true }); else tell(); }, whole ? 150 : 600);   // a page that was opened in a background tab keeps the hint until it is looked at
    return whole;
  });
}
