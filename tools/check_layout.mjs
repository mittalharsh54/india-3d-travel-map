// Checks the layout of the page at nine screen sizes, from a large monitor to the smallest phone, in a headless browser.
// It drives the page into 24 states (the map, the place cards, the walk-through, the trip planner, the two boxes that ask Claude), measures each one with
// one function that runs in the page (MEASURE below) and reports what breaks a rule: a control that cannot be reached or
// pressed, text that is cut or too small, a 3D view that the panels leave too little of, a page that does not follow a turn
// of the screen. It changes nothing on the page and fixes nothing.
//
// usage:  export NODE_PATH=$(npm root -g)
//         node tools/check_layout.mjs [base url] [--sizes a,b] [--states x,y] [--area map|cards|walk|trip] [--out <folder>] [--shots] [--add]
//   base url  defaults to http://localhost:8123
//   --sizes   desk wide pane tabp tabl phone small tiny land (see SIZES)
//   --states  names from STATES, and "resize" for the turn-of-the-screen check (rule 11); without --states every state of the
//             chosen area runs, and the resize check runs once at the end
//   --out     the folder for report.json and the pictures; defaults to bharat-layout in the system's temporary folder
//   --shots   also saves <out>/<state>-<size>.png of every state at every size
//   --add     keeps what the report in <out> already holds; what this run measures takes its place state by state, so one size
//             or one state can be checked again (after a fix, or after a run that was stopped) without running the rest
// It prints one line for each size and state, writes <out>/report.json after every size (a stopped run still leaves a report)
// and exits with 1 when a violation of severity "must" is left, with 2 when it could not run at all (bad arguments, no
// browser, not one state reached) or was stopped.
// A state that cannot be reached is reported as unreached, with the reason, and does not stop the run.
//
// One browser, one page at a time. Every area of every size starts on a fresh page in a fresh browser context, so each is
// seen as a first-time visitor sees it (the guided tour of a walk-through starts by itself, the first hints are shown).
// Nothing here waits on a count of frames: the 3D view may draw only a few frames a second. Every wait is on a condition
// of the page or on the clock.
//
// The rules (severity "must" breaks the run, "should" and "info" are listed):
//   1 hscroll    must    the page can scroll sideways
//   2 offscreen  must    a control or a piece of text sticks out of the screen and nothing scrolls it into view
//   3 clipped    must for a control, should for text: an ancestor that hides what sticks out leaves under 90 % of it
//   4 covered    must when 3 or more of 5 probe points of a control are covered, should when 1 or 2 are
//   5 target     touch: must under 40 px, should under 44 px; mouse: must under 24 px (the extent that can be pressed)
//   6 overlap    must    two controls overlap by more than 4 px both ways
//   7 inputzoom  must, touch only: a text field under 16 px (iOS zooms the page when it is focused)
//   8 smalltext  must under 11.5 px, should under 13 px
//   9 cuttext    should when text is cut off hard, info when it ends in an ellipsis
//  10 smallview  in the states marked [view]: must when under 30 % of the screen shows the 3D view, should under 40 %
//  11 resize     must    after a turn of the screen the canvas fills its container again, is not stretched, and rules 1 to 6 hold
//     sidescroll should  (an addition to the brief) a panel that scrolls up and down also scrolls sideways
// How each rule is worked out, and where its logic goes beyond the plain wording to avoid false alarms, is said in MEASURE.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import os from 'os';
const { chromium } = createRequire(import.meta.url)('playwright');

// ---- sizes: name, viewport, pointer ----
const SIZES = [
  ['desk', 1280, 800, false, 'a computer'], ['wide', 1920, 1080, false, 'a large monitor'],
  ['pane', 620, 820, false, 'the pane of the Claude app on a computer: narrow, but worked with a mouse'],
  ['tabp', 768, 1024, true, 'a tablet held upright'], ['tabl', 1024, 768, true, 'a tablet on its side'],
  ['phone', 390, 780, true, 'a phone'], ['small', 360, 640, true, 'a small phone'], ['tiny', 320, 568, true, 'the smallest phone to support'],
  ['land', 740, 360, true, 'a phone on its side'],
  // two more, measured only when named with --sizes: the band between the breakpoints at 560 and 760 px, and a mid-sized window
  ['slim', 580, 760, false, 'a slim pane, between the phone layout and the pane', true], ['mid', 900, 700, false, 'a mid-sized window', true],
].map(([name, w, h, touch, what, extra]) => ({ name, w, h, touch, what, extra: !!extra }));
const AREAS = ['map', 'cards', 'walk', 'trip'];
// Layers whose children are pinned to the 3D map and move with it. A name or a dot at the edge of the screen comes into view
// when the map is dragged, and two dots come apart when it is zoomed, so for rules 2, 3, 4 and 6 such a layer counts as an
// ancestor that scrolls both ways. Every other rule applies to what is in them as to anything else.
const PAN = ['#labels', '#lmarks'];
// Hooks the page reads before it starts: no opening sequence; the guided tour of a walk-through keeps its three-second
// countdown, then stays at a stop for an hour (the check moves it on by pressing its own buttons), walks from stop to stop
// in 1.2 s, and the hint on how to walk stays up.
const INIT = `window.INTRO = 'off'; window.TOUR = { wait: 3, dwell: 3600, leg: 1.2, hint: 3600 }; window.TRAILS = { settle: 1 };`;
const TRIP = ['taj', 'amber', 'udaipur', 'varanasi'];   // the four places of the trip states
const RAJ = [26.92, 75.79];                            // Jaipur: where the "zoomed" state looks

// The machine is shared. Where it is busy the page answers several times more slowly, so every wait is given in the time it
// takes on a quiet machine and stretched by the load: load average over the number of CPUs, between 1 and 6.
const busy = () => Math.min(6, Math.max(1, os.loadavg()[0] / os.cpus().length));
// ---- arguments ----
const argv = process.argv.slice(2); let base = 'http://localhost:8123', out = path.join(os.tmpdir(), 'bharat-layout'), shots = false, add = false, onlySizes = null, onlyStates = null, onlyArea = null;
const list = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean), stop = m => { console.error(m); process.exit(2); };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--shots') shots = true; else if (a === '--add') add = true; else if (a === '--sizes') onlySizes = list(argv[++i]); else if (a === '--states') onlyStates = list(argv[++i]);
  else if (a === '--area') onlyArea = argv[++i]; else if (a === '--out') out = argv[++i]; else if (/^https?:/.test(a)) base = a;
  else stop(`unknown argument "${a}"\nusage: node tools/check_layout.mjs [base url] [--sizes a,b] [--states x,y] [--area map|cards|walk|trip] [--out <folder>] [--shots] [--add]`);
}
base = base.replace(/\/(index\.html)?$/, ''); const URL = base + '/index.html';

// =====================================================================================================================
// The measurements. This function runs in the page and returns plain data. It is given to page.evaluate as it stands,
// so it uses nothing from outside itself.   o: { touch, w: the width of the screen, pan: [selector], rules: [name] or null for all, view: bool }
// =====================================================================================================================
function MEASURE(o) {
  const D = document, W = innerWidth, H = innerHeight, found = [], want = n => !o.rules || o.rules.includes(n), rnd = v => Math.round(v * 10) / 10;
  const CSM = new Map(), cs = e => { let s = CSM.get(e); if (!s) CSM.set(e, s = getComputedStyle(e)); return s; };
  const ROLES = new Set(['button', 'link', 'tab', 'option', 'switch', 'checkbox', 'radio', 'slider', 'menuitem']);
  // While a modal dialog is open the page behind it is inert and dimmed: only the dialog is measured. (Without this, every
  // control behind the backdrop would count as covered.)
  const modal = [...D.querySelectorAll('dialog')].filter(d => d.open && d.matches(':modal')).pop() || null, root = modal || D.body;
  const PANS = (o.pan || []).map(s => D.querySelector(s)).filter(Boolean), panOf = e => PANS.find(p => p !== e && p.contains(e)) || null;

  // ---- a short CSS path: from the nearest ancestor with an id, by tag and first class, without positions. Rows of a list
  // and the tiles of a group (ids like cat-temple, cat-beach) share one path, so one flaw of a repeated part is listed once. ----
  const fam = e => { const i = e.id.search(/[-_]/); if (i < 1 || !e.parentElement) return ''; const p = e.id.slice(0, i + 1); let n = 0; for (const s of e.parentElement.children) if (s.localName === e.localName && s.id.startsWith(p)) n++; return n >= 3 ? p : ''; };
  const seg = e => { const t = e.localName; if (e.id) { const f = fam(e); return f ? `${t}[id^="${f}"]` : `${t}#${e.id}`; } const c = (e.getAttribute('class') || '').trim().split(/\s+/)[0]; return c ? `${t}.${c}` : t; };
  const pathOf = e => { const P = []; for (let c = e; c && c !== D.body && c !== D.documentElement; c = c.parentElement) { P.unshift(seg(c)); if (c.id && !fam(c)) break; } return !P.length ? e.localName : P.length > 4 ? P[0] + ' ' + P.slice(-3).join(' > ') : P.join(' > '); };
  const label = e => { let t = e.getAttribute('aria-label') || ''; if (!t.trim()) t = (e.innerText !== undefined ? e.innerText : e.textContent) || ''; if (!t.trim() && e.labels && e.labels[0]) t = e.labels[0].textContent || ''; if (!t.trim()) t = e.placeholder || (typeof e.value === 'string' ? e.value : '') || e.title || e.alt || ''; return String(t).replace(/\s+/g, ' ').trim().slice(0, 40); };
  const add = (rule, severity, e, detail, x = {}) => { const r = e.getBoundingClientRect(); found.push({ rule, severity, path: pathOf(e) + (x.pseudo || ''), text: x.text !== undefined ? x.text : label(e), box: [rnd(r.left), rnd(r.top), rnd(r.width), rnd(r.height)], detail, ...(x.with ? { with: x.with } : {}) }); };

  // ---- what is shown ----
  // A box is cut by the viewport and by every ancestor that does not let its content show outside its own box. The ancestors
  // that count are those of the containing-block chain: a fixed element is not cut by the panel it happens to be written in.
  // A clip-path: inset() cuts like an overflow does, which is how the page hides text meant for screen readers only.
  const tf = s => s.transform !== 'none' || s.perspective !== 'none' || s.filter !== 'none' || (s.backdropFilter || 'none') !== 'none' || (s.translate || 'none') !== 'none' || (s.rotate || 'none') !== 'none' || (s.scale || 'none') !== 'none' || /paint|layout|strict|content/.test(s.contain || '') || /transform|perspective|filter/.test(s.willChange || '');
  const inset = (e, s) => { const m = /^inset\(([^)]*)\)/.exec(s.clipPath || ''); if (!m) return null; const r = e.getBoundingClientRect(), v = m[1].split(/\s+round\s+/)[0].trim().split(/\s+/), px = (t, full) => t.endsWith('%') ? parseFloat(t) / 100 * full : parseFloat(t) || 0, t = px(v[0], r.height), ri = px(v[1] ?? v[0], r.width), b = px(v[2] ?? v[0], r.height), l = px(v[3] ?? v[1] ?? v[0], r.width); return { x0: r.left + l, y0: r.top + t, x1: r.right - ri, y1: r.bottom - b }; };
  const FREE = { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9, chain: null }, scr = k => k === 'auto' || k === 'scroll';
  let ENV = new Map(), INN = new Map(), VIS = new Map();
  const flush = () => { ENV = new Map(); INN = new Map(); VIS = new Map(); };
  // what cuts the box of e
  const env = e => { let v = ENV.get(e); if (v) return v; let a = e.parentElement; if (e === modal || !a) v = FREE; else { const pos = cs(e).position; if (pos === 'fixed') while (a && !tf(cs(a))) a = a.parentElement; else if (pos === 'absolute') while (a && cs(a).position === 'static' && !tf(cs(a))) a = a.parentElement; v = a ? inner(a) : FREE; } ENV.set(e, v); return v; };
  // what cuts the content of a. chain: the cutting ancestors, nearest first. For each: whether it cuts along x and y, its
  // padding box, whether it really scrolls that way (sx, sy), and for each side whether what is cut there can be scrolled
  // into view (soft) or is gone for good (hard).
  const inner = a => {
    let v = INN.get(a); if (v) return v; const b = env(a);
    if (a === D.body || a === D.documentElement) v = b;   // their overflow belongs to the viewport
    else {
      const s = cs(a), pan = PANS.includes(a), flat = s.display === 'inline' || s.display === 'contents', ox = s.overflowX, oy = s.overflowY, cx = pan || !flat && ox !== 'visible', cy = pan || !flat && oy !== 'visible', cp = inset(a, s);
      if (!cx && !cy && !cp) v = b;
      else {
        const r = a.getBoundingClientRect(), x0 = r.left + a.clientLeft, y0 = r.top + a.clientTop, x1 = x0 + (a.clientWidth || r.width), y1 = y0 + (a.clientHeight || r.height);
        const n = { el: a, cx, cy, x0, y0, x1, y1, pan, sx: pan || scr(ox) && a.scrollWidth > a.clientWidth + 1, sy: pan || scr(oy) && a.scrollHeight > a.clientHeight + 1, softL: pan || scr(ox) && a.scrollLeft > 0, softR: pan || scr(ox), softT: pan || scr(oy) && a.scrollTop > 0, softB: pan || scr(oy), ell: s.textOverflow === 'ellipsis', clamp: (s.webkitLineClamp || 'none') !== 'none', up: b.chain };
        v = { x0: cx ? Math.max(b.x0, x0) : b.x0, y0: cy ? Math.max(b.y0, y0) : b.y0, x1: cx ? Math.min(b.x1, x1) : b.x1, y1: cy ? Math.min(b.y1, y1) : b.y1, chain: cx || cy ? n : b.chain };
        if (cp) v = { x0: Math.max(v.x0, cp.x0), y0: Math.max(v.y0, cp.y0), x1: Math.min(v.x1, cp.x1), y1: Math.min(v.y1, cp.y1), chain: v.chain };
      }
    }
    INN.set(a, v); return v;
  };
  // vis: the box of e cut by the viewport and by its cutting ancestors; null when nothing is left
  const vis = e => { let v = VIS.get(e); if (v !== undefined) return v; const r = e.getBoundingClientRect(), c = env(e), cp = inset(e, cs(e)); let x0 = Math.max(r.left, c.x0, 0), y0 = Math.max(r.top, c.y0, 0), x1 = Math.min(r.right, c.x1, W), y1 = Math.min(r.bottom, c.y1, H); if (cp) { x0 = Math.max(x0, cp.x0); y0 = Math.max(y0, cp.y0); x1 = Math.min(x1, cp.x1); y1 = Math.min(y1, cp.y1); } v = x1 - x0 > 0 && y1 - y0 > 0 ? { x0, y0, x1, y1 } : null; VIS.set(e, v); return v; };
  const SEEN = new Map(), seen = e => { if (!e || e === D.documentElement) return true; let v = SEEN.get(e); if (v === undefined) { v = parseFloat(cs(e).opacity) >= .05 && seen(e.parentElement); SEEN.set(e, v); } return v; };
  // inside a closed <details>, except what is in its own summary
  const shut = e => { for (let d = e.parentElement && e.parentElement.closest('details:not([open])'); d; d = d.parentElement && d.parentElement.closest('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (!s || !(s === e || s.contains(e))) return true; } return false; };
  const drawn = e => e.getClientRects().length > 0 && cs(e).visibility === 'visible' && seen(e) && !shut(e) && (!e.checkVisibility || e.checkVisibility());   // everything but the cut
  const shown = e => drawn(e) && !!vis(e);

  // ---- controls and text ----
  const isControl = e => {
    const t = e.localName; let ok = t === 'button' || t === 'select' || t === 'textarea' || t === 'summary' || t === 'a' && e.hasAttribute('href') || t === 'input' && e.type !== 'hidden' || t === 'label' && !!e.control;
    if (!ok) ok = ROLES.has(e.getAttribute('role') || '') || e.hasAttribute('tabindex') && e.tabIndex >= 0;
    if (!ok || e.matches(':disabled') || e.getAttribute('aria-disabled') === 'true' || t === 'label' && e.control.matches(':disabled') || e.closest('[inert]')) return false;
    return !(t === 'option' || t === 'optgroup');   // the options of a native select have no box of their own
  };
  const ownText = e => { for (const n of e.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true; return false; };
  const FIELD = /^(text|search|email|url|tel|password|number|date|time|datetime-local|month|week)$/, isField = e => e.localName === 'select' || e.localName === 'textarea' || e.localName === 'input' && FIELD.test(e.type);
  // the rectangle of an element's own words, which is what matters for text: a paragraph is as wide as its column, its last line is not.
  // A line of text is drawn in a box taller than its letters (ascent and descent of the font, about 1.7 times the font size here),
  // so a container that is exactly one line high would seem to cut a fifth of it away: each line counts for its font size, centred.
  const textBox = e => { const g = D.createRange(), fs = parseFloat(cs(e).fontSize) || 0; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const n of e.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) { g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width && r.height) { const d = fs && r.height > fs ? (r.height - fs) / 2 : 0; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top + d); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom - d); } } if (x1 < x0) { const r = e.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; } return { x0, y0, x1, y1 }; };
  const all = [root, ...root.querySelectorAll('*')], els = all.filter(shown), ctl = els.filter(isControl), isCtl = new Set(ctl), txt = els.filter(e => ownText(e) && !isCtl.has(e));
  const area = r => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);

  // ---- scrolling something clear ----
  // A control that lies under a bar that stays in place while the panel scrolls (the Step inside bar at the foot of a card,
  // the bar of a themed tour at its head) is not covered: one scroll frees it. So before a control is reported as covered,
  // too small or overlapping, it is brought to the middle, the start and the end of the scrollers that hold it, and looked
  // at again. Where two such bars leave a gap smaller than the control, none of those three is its best place: the nearest
  // panel that scrolls up and down is then moved through its whole range, the middle of the control going from the top edge
  // of the panel to its bottom edge in steps of an eighth of the control (4 to 12 px, 60 steps at most). f looks at each
  // place, keeps the best it has seen and answers true when nothing is wrong any more. The scroll positions are put back
  // at once, before the page can draw or hear of it.
  const holders = e => { const S = []; for (let n = env(e).chain; n; n = n.up) if (!n.pan && (n.sx || n.sy)) S.push(n); return S; };
  const scrolled = (e, f) => {
    const S = holders(e); if (!S.length) return false; const keep = S.map(n => [n.el, n.el.scrollLeft, n.el.scrollTop]); let ok = false;
    const put = (n, how) => { const a = n.el, r = e.getBoundingClientRect(), q = a.getBoundingClientRect(), y0 = q.top + a.clientTop, x0 = q.left + a.clientLeft; let top = a.scrollTop, left = a.scrollLeft;
      if (n.sy) top += how === 'mid' ? r.top + r.height / 2 - (y0 + a.clientHeight / 2) : how === 'start' ? r.top - y0 : r.bottom - (y0 + a.clientHeight);
      if (n.sx) left += how === 'mid' ? r.left + r.width / 2 - (x0 + a.clientWidth / 2) : how === 'start' ? r.left - x0 : r.right - (x0 + a.clientWidth);
      a.scrollTo({ top, left, behavior: 'instant' }); };
    try {
      for (const how of ['mid', 'start', 'end']) { for (const n of S) put(n, how); flush(); if (f()) { ok = true; break; } }
      const n = !ok && S.find(n => n.sy);
      if (n) { const a = n.el, step = Math.max(4, Math.min(e.getBoundingClientRect().height / 8, 12), a.clientHeight / 60); for (const m of S) if (m !== n) put(m, 'mid');
        for (let c = 0; c <= a.clientHeight + .5 && !ok; c += step) { const r = e.getBoundingClientRect(), q = a.getBoundingClientRect(); a.scrollTo({ top: a.scrollTop + r.top + r.height / 2 - (q.top + a.clientTop + c), behavior: 'instant' }); flush(); if (f()) ok = true; } }
    }
    finally { for (const [a, l, t] of keep) a.scrollTo({ top: t, left: l, behavior: 'instant' }); flush(); }
    return ok;
  };
  // what is pinned to the same spot of the map cannot be zoomed apart
  const spot = e => { const t = cs(e).transform; if (!t || t === 'none') { const r = e.getBoundingClientRect(); return [r.left, r.top]; } const m = new DOMMatrixReadOnly(t); return [m.m41, m.m42]; };
  const pinned = (e, L) => { while (e && e.parentElement !== L) e = e.parentElement; return e; }, sameSpot = (a, b) => { const p = spot(a), q = spot(b); return Math.abs(p[0] - q[0]) <= 2 && Math.abs(p[1] - q[1]) <= 2; };

  // ---- pressing ----
  // What a press on a control may land on: the control, anything inside it, a label of it (and anything inside that label:
  // the words beside a tick box), or a button, link or summary around it.
  const acts = e => { const A = [e]; if (e.labels) for (const l of e.labels) A.push(l); for (let a = e.parentElement; a && a !== D.body; a = a.parentElement) { const t = a.localName; if (t === 'button' || t === 'summary' || t === 'a' && a.hasAttribute('href') || ROLES.has(a.getAttribute('role') || '')) A.push(a); } return A; };
  // A hit test is exact at whole coordinates only. At a fraction of a pixel this browser answers for the whole pixel the
  // point lies in, with whatever is on top anywhere in it: under a bar whose box begins at 625 px, a test at 624.1 already
  // answers with the bar (found by probing). So every probe is made at whole pixels, and sizes are counted in whole pixels.
  const at = (x, y) => D.elementFromPoint(Math.floor(x), Math.floor(y));
  const hit = (A, x, y) => { const t = at(x, y); if (!t) return null; for (const a of A) if (a === t || a.contains(t)) return true; return t; };   // true, or what lies on top
  // A link that wraps over two lines has a bounding box that takes in words that are not part of it: it is probed, and compared
  // with other controls, by its own pieces.
  const pieces = e => { const v = vis(e); if (!v) return []; const R = [...e.getClientRects()]; if (R.length < 2) return [v]; const P = []; for (const r of R) { const q = { x0: Math.max(r.left, v.x0), y0: Math.max(r.top, v.y0), x1: Math.min(r.right, v.x1), y1: Math.min(r.bottom, v.y1) }; if (q.x1 - q.x0 > 0 && q.y1 - q.y0 > 0) P.push(q); } return P.length ? P : [v]; };
  const main = e => pieces(e).reduce((a, b) => area(b) > area(a) ? b : a);
  const five = v => { const w = v.x1 - v.x0, h = v.y1 - v.y0; return [[v.x0 + w / 2, v.y0 + h / 2], [v.x0 + w / 4, v.y0 + h / 4], [v.x1 - w / 4, v.y0 + h / 4], [v.x0 + w / 4, v.y1 - h / 4], [v.x1 - w / 4, v.y1 - h / 4]]; };
  const ctlOf = t => { for (; t && t !== D.body; t = t.parentElement) if (isCtl.has(t)) return t; return null; };
  const share = (a, b) => { const x = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), y = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); return x > 0 && y > 0 ? x * y : 0; };
  // A small control laid on a larger one on purpose (Back and Save on the picture of a card): at least 90 % of it lies inside
  // the larger one, and the two move together: they scroll in the same panel and neither is stuck in place while the other
  // scrolls (a button of a bar that stays at the head of the panel is not laid on the picture that scrolls under it).
  // Such a pair is layering, not a collision; what counts is how much of the larger one is left to press.
  const stuck = (e, top) => { for (let a = e; a && a !== top && a !== D.body; a = a.parentElement) { const p = cs(a).position; if (p === 'sticky' || p === 'fixed') return true; } return false; };
  const together = (c, e) => { const sc = holders(c)[0], se = holders(e)[0], top = sc ? sc.el : null; return (sc ? sc.el : null) === (se ? se.el : null) && stuck(c, top) === stuck(e, top); };
  const laidOn = (c, e) => { const a = vis(c), b = vis(e); return !!a && !!b && !c.contains(e) && !e.contains(c) && area(a) < area(b) && share(a, b) >= .9 * area(a) && together(c, e); };
  // the five probe points of a control: cover, what lies on top where a press does not reach it; over, the controls laid on it
  const probe = (e, A) => { if (!vis(e)) return null; const cover = [], over = []; for (const [x, y] of five(main(e))) { const t = hit(A, x, y); if (t === true) continue; const c = t && ctlOf(t); if (c && laidOn(c, e)) over.push(c); else cover.push(t); } return { cover, over, n: cover.length + over.length }; };
  // ---- the size of what can be pressed ----
  // walk: how many whole pixels beyond the pixel (x, y), one way, still take the press (at most max).
  const walk = (ok, x, y, dx, dy, max) => { let k = 0; while (k + 2 <= max && ok(x + dx * (k + 2), y + dy * (k + 2))) k += 2; if (k < max && ok(x + dx * (k + 1), y + dy * (k + 1))) k++; return k; };
  // span: the length of the run of pixels through (x, y) that take the press, along x (dx = 1) or y (dy = 1), up to 48 px.
  // The brief walks 24 px each way. A tick box at the left end of its label would then measure 10 + 24 px although the whole
  // row can be pressed, so the cap is on the pair: where one side ends early, the other may go on until the two make 48 px.
  // A pixel answers for a box that only touches it, so a count of pixels can be up to a pixel off at each end (a box of 44 px
  // that lies at a fraction of a pixel answers in 45, and of two that meet at a fraction the upper one takes the shared pixel).
  // The run is therefore ended at the exact edge that lies in the pixel where it stops: an edge of the control itself, of
  // its label or of the button around it, the edge of what answers for the next pixel (a bar that lies on the control), or
  // the edge where a scroller or the screen cuts the control (v: its box as shown).
  const span = (A, ok, v, x, y, dx, dy) => {
    let ca = 24, cb = 23, a = walk(ok, x, y, -dx, -dy, ca), b = walk(ok, x, y, dx, dy, cb);
    if (a < ca && b >= cb) { cb = 47 - a; b = walk(ok, x, y, dx, dy, cb); } else if (b < cb && a >= ca) { ca = 47 - b; a = walk(ok, x, y, -dx, -dy, ca); }
    const p = dx ? x : y, lo = p - a, hi = p + b + 1, own = A.flatMap(q => [...q.getClientRects()]).filter(q => x + .5 > q.left && x + .5 < q.right && y + .5 > q.top && y + .5 < q.bottom);
    const cut = (k, far) => { const t = at(x + dx * k, y + dy * k); if (!t) return []; const q = t.getBoundingClientRect(); return [dx ? (far ? q.left : q.right) : (far ? q.top : q.bottom)]; };
    let s0 = lo, s1 = hi;
    if (a < ca) { const C = [...own.map(q => dx ? q.left : q.top), dx ? v.x0 : v.y0, ...cut(-(a + 1), false)].filter(c => c > lo - 1 && c < lo + 1); if (C.length) s0 = Math.max(...C); }
    if (b < cb) { const C = [...own.map(q => dx ? q.right : q.bottom), dx ? v.x1 : v.y1, ...cut(b + 1, true)].filter(c => c > hi - 1 && c < hi + 1); if (C.length) s1 = Math.min(...C); }
    return Math.min(48, s1 - s0);
  };
  // extent: the size of the area around the middle of a control that takes a press, each way.
  // L: the map layer the control is pinned to, if any. Its neighbours on the map come and go as the map is zoomed, and a button
  // of the page that lies on it stays behind when the map is dragged, so within the control's own box nothing makes it smaller.
  const extent = (e, A, L) => { if (!vis(e)) return null; const v = main(e), x = Math.floor((v.x0 + v.x1) / 2), y = Math.floor((v.y0 + v.y1) / 2), r = e.getBoundingClientRect(); const ok = (px, py) => hit(A, px, py) === true || !!L && px >= r.left && px <= r.right && py >= r.top && py <= r.bottom; if (!ok(x, y)) return null;
    return [span(A, ok, v, x, y, 1, 0), span(A, ok, v, x, y, 0, 1)]; };

  // ---- 1 hscroll ----
  // The brief compares scrollWidth with innerWidth. On a phone that cannot fail: a page that is wider than the screen is shown
  // zoomed out, innerWidth grows with it and everything on it shrinks. So both are compared with the width the screen was
  // given (o.w).
  if (want('hscroll')) { const se = D.scrollingElement || D.documentElement, sw = se.scrollWidth, vw = o.w || W; if (sw > vw + 1 || W > vw + 1) { let worst = null, far = vw + 1; for (const e of all) { if (!e.getClientRects().length || cs(e).position === 'fixed') continue; const r = e.getBoundingClientRect(); if (r.right > far && r.width > 0 && !env(e).chain) { far = r.right; worst = e; } } add('hscroll', 'must', se, (W > vw + 1 ? `the page is laid out ${W} px wide on a screen of ${vw} px, so the browser shows it zoomed out` : `the page scrolls sideways: scrollWidth ${sw} px, the window is ${vw} px wide`) + (worst ? `; ${pathOf(worst)} reaches ${Math.round(far)} px` : ''), { text: '' }); } }

  // ---- the hard cut of a box, for rules 2 and 3 ----
  // Walking outwards, a box is cut by each ancestor that hides what sticks out of it, on the sides where nothing can be
  // scrolled into view. Along each axis the walk ends at the first ancestor that really scrolls that way: what lies beyond
  // it cuts the scroller, not the thing inside it. (The brief says "no ancestor scrolls in that direction". An ancestor
  // further out than the one that cuts cannot bring the cut part into view, so only those nearer in are counted.)
  const hard = (e, r) => { let { x0, y0, x1, y1 } = r, by = null, dir = '', fx = false, fy = false; for (let n = env(e).chain; n && !(fx && fy); n = n.up) {
      if (n.cx && !fx) { if (!n.softL && n.x0 > x0 + .5) { x0 = n.x0; by = by || n; dir += 'x'; } if (!n.softR && n.x1 < x1 - .5) { x1 = n.x1; by = by || n; dir += 'x'; } if (n.sx) fx = true; }
      if (n.cy && !fy) { if (!n.softT && n.y0 > y0 + .5) { y0 = n.y0; by = by || n; dir += 'y'; } if (!n.softB && n.y1 < y1 - .5) { y1 = n.y1; by = by || n; dir += 'y'; } if (n.sy) fy = true; } }
    return { x0, y0, x1, y1, by, dir, fx, fy }; };
  // the own box of a piece of text: its words, cut by its own overflow (which is rule 9's business)
  const wordsOf = e => { const t = textBox(e), s = cs(e); if (s.display !== 'inline' && (s.overflowX !== 'visible' || s.overflowY !== 'visible')) { const r = e.getBoundingClientRect(), x0 = r.left + e.clientLeft, y0 = r.top + e.clientTop; if (s.overflowX !== 'visible') { t.x0 = Math.max(t.x0, x0); t.x1 = Math.min(t.x1, x0 + e.clientWidth); } if (s.overflowY !== 'visible') { t.y0 = Math.max(t.y0, y0); t.y1 = Math.min(t.y1, y0 + e.clientHeight); } } return t; };
  const boxOf = e => { if (isCtl.has(e)) { const r = e.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; } return wordsOf(e); };
  // a fold that a shown control opens (aria-controls with aria-expanded="false") cuts on purpose
  const FOLD = new Set(); for (const b of ctl) if (b.getAttribute('aria-expanded') === 'false') for (const id of (b.getAttribute('aria-controls') || '').split(/\s+/)) { const f = id && D.getElementById(id); if (f) FOLD.add(f); }

  // ---- 2 offscreen, 3 clipped ----
  const flagged = new Set();
  for (const e of [...ctl, ...txt]) {
    const c = isCtl.has(e), b = boxOf(e), full = area(b); if (!(full > 0)) continue; const h = hard(e, b), left = area(h);
    if (want('clipped') && h.by && left < .9 * full) {
      let up = false; for (let a = e.parentElement; a && a !== h.by.el; a = a.parentElement) if (flagged.has(a)) up = true;   // the same cut was already listed for the control this text is in
      if (!up) { flagged.add(e); const pc = Math.round(left / full * 100), who = pathOf(h.by.el), x = h.dir.includes('x'), y = h.dir.includes('y');
        if (!c && (x && !y && h.by.ell || y && !x && h.by.clamp)) add('cuttext', 'info', e, `cut by ${who}, which ends the line in an ellipsis: ${pc} % of the words are left`);
        else if (FOLD.has(h.by.el)) add('clipped', 'info', e, `${pc} % is left: folded away by ${who}, which a control on the screen opens`);
        else add('clipped', c ? 'must' : 'should', e, `${who} hides what sticks out of it: ${pc} % of the ${c ? 'control' : 'words'} is left (${Math.round(h.x1 - h.x0)}×${Math.round(h.y1 - h.y0)} of ${Math.round(b.x1 - b.x0)}×${Math.round(b.y1 - b.y0)} px)`); }
    }
    // what the viewport itself cuts off, of the part that nothing else has cut already
    if (want('offscreen') && left > 0) { const sx = h.fx || !!panOf(e), sy = h.fy || !!panOf(e), ox = Math.max(-h.x0, h.x1 - W), oy = Math.max(-h.y0, h.y1 - H), bits = [];
      if (ox > 2 && !sx) bits.push(`sticks out of the screen ${h.x0 < -2 ? 'on the left' : 'on the right'} by ${Math.round(ox)} px and nothing scrolls sideways`);
      if (oy > 2 && !sy) bits.push(`sticks out ${h.y0 < -2 ? 'at the top' : 'at the bottom'} by ${Math.round(oy)} px and nothing scrolls up and down`);
      if (bits.length) add('offscreen', 'must', e, bits.join('; ')); }
  }
  // Beyond the wording of the brief: a control that is drawn but lies wholly outside the screen, with nothing to scroll it in,
  // is "not shown" by the definition and would escape rule 2, though it is the worst case of it.
  if (want('offscreen')) for (const e of all) { if (VIS.get(e) !== null || !isControl(e) || !drawn(e)) continue; const r = e.getBoundingClientRect(), c = env(e), x0 = Math.max(r.left, c.x0), y0 = Math.max(r.top, c.y0), x1 = Math.min(r.right, c.x1), y1 = Math.min(r.bottom, c.y1); if (!(x1 - x0 > 0 && y1 - y0 > 0) || inset(e, cs(e)) || panOf(e)) continue;
    const h = hard(e, { x0, y0, x1, y1 }), outX = x1 <= 0 || x0 >= W, outY = y1 <= 0 || y0 >= H; if (outX && !h.fx || outY && !h.fy) add('offscreen', 'must', e, `lies wholly outside the screen (${Math.round(x0)},${Math.round(y0)} to ${Math.round(x1)},${Math.round(y1)} in a ${W}×${H} window) and nothing scrolls it in`); }

  // ---- 4 covered, 5 target ----
  // Panels that a control on the screen has opened (aria-expanded="true"): what its aria-controls names, or else the element
  // the control sits in (the handle of a sheet is part of the sheet). A control of which all five probe points lie under such
  // a panel is hidden on purpose and comes back when the panel is closed: it is listed as info, not as covered. A control
  // that only partly disappears under it, or lies under anything else, is covered as the rule says.
  const OPEN = []; for (const b of ctl) if (b.getAttribute('aria-expanded') === 'true') { const P = (b.getAttribute('aria-controls') || '').split(/\s+/).map(i => i && D.getElementById(i)).filter(Boolean); if (!P.length && b.parentElement && b.parentElement !== D.body) P.push(b.parentElement); for (const p of P) OPEN.push([p, b]); }
  const under = e => { const pts = five(main(e)); for (const [p, b] of OPEN) if (!p.contains(e) && pts.every(([x, y]) => { const t = at(x, y); return !!t && p.contains(t); })) return [p, b]; return null; };
  const need = o.touch ? 44 : 24, running = e => e.localName === 'a' && cs(e).display === 'inline' && [...e.parentElement.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
  const names = L => [...new Set(L.map(t => t ? pathOf(t) : 'nothing at all'))], GONE = new Set();   // GONE: controls of which no probe point can be pressed
  for (const e of ctl) {
    const A = acts(e), L = panOf(e);
    if (cs(e).pointerEvents === 'none') {   // it takes no press of its own: the page hands the press to whatever lies under it (the dots of the map on a touch screen). Listed, not judged.
      if (want('covered')) { const v = main(e), t = at((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2); add('covered', 'info', e, `takes no pointer events of its own (pointer-events: none): a press here goes to ${t ? pathOf(t) : 'nothing'}`); }
      GONE.add(e); continue; }
    const rest = probe(e, A) || { cover: [], over: [], n: 0 }; let best = rest, skip = false;
    if (rest.n === 5) GONE.add(e);
    if (rest.n) {
      const u = rest.n === 5 ? under(e) : null;
      if (u) { skip = true; if (want('covered')) add('covered', 'info', e, `all 5 probe points lie under ${pathOf(u[0])}, the panel that ${pathOf(u[1])} has opened: hidden on purpose, closing the panel brings it back`); }
      else if (L) {   // the map can be dragged and zoomed: nothing of the page stays on top of a dot, and other dots part from it unless they share its spot
        const me = pinned(e, L), twin = rest.cover.filter(t => { if (!t || !L.contains(t)) return false; const q = pinned(t, L); return q && q !== me && sameSpot(q, me); });
        if (twin.length && want('covered')) add('covered', 'info', e, `${twin.length} of 5 probe points are covered by ${names(twin).join(' and ')}, pinned to the same spot of the map at this zoom`);
      }
      else {
        scrolled(e, () => { const q = probe(e, A); if (q && (q.n < best.n || q.n === best.n && q.cover.length < best.cover.length)) best = q; return !best.n; });
        if (best.n && want('covered')) { const sev = best.n >= 3 ? 'must' : best.cover.length ? 'should' : 'info', all = [...best.cover, ...best.over], nm = names(all);
          add('covered', sev, e, best.cover.length ? `${best.n} of 5 probe points are covered by ${nm.join(' and ')}` + (best !== rest ? ` wherever its panel is scrolled (${rest.n} as it stands, by ${names([...rest.cover, ...rest.over]).join(' and ')})` : '') : `${best.n} of 5 probe points land on ${nm.join(' and ')}, laid on this control on purpose`, { with: nm[0] }); }
      }
    }
    // 5: a tick box inside its own label is one thing to press, measured once, as the label
    if (want('target') && !skip && !running(e) && !(e.labels && [...e.labels].some(l => l.contains(e) && isCtl.has(l)))) {
      let m = extent(e, A, L); const m0 = m, low = q => !q || Math.min(q[0], q[1]) + .01 < need;
      if (low(m) && !L) scrolled(e, () => { const q = extent(e, A, L); if (q && (!m || Math.min(q[0], q[1]) > Math.min(m[0], m[1]))) m = q; return !low(m); });   // cut by the edge of a scroller, or under a bar that stays in place
      if (m) { const s = Math.min(m[0], m[1]) + .01, sev = o.touch ? (s < 40 ? 'must' : s < 44 ? 'should' : '') : s < 24 ? 'must' : ''; if (sev) add('target', sev, e, `can be pressed over ${rnd(m[0])}×${rnd(m[1])} px` + (m !== m0 ? ` at best, wherever its panel is scrolled (${m0 ? `${rnd(m0[0])}×${rnd(m0[1])} px` : 'not at its middle'} as it stands)` : '') + ` (measured up to 48); ${o.touch ? 'a finger needs 44, at least 40' : 'a mouse needs 24'}`); }
    }
  }

  // ---- 6 overlap ----
  if (want('overlap')) {
    const over = (a, b) => { let best = null; for (const p of pieces(a)) for (const q of pieces(b)) { const x = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), y = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0); if (x > 4 && y > 4 && (!best || x * y > best[0] * best[1])) best = [x, y]; } return best; };
    for (let i = 0; i < ctl.length; i++) for (let j = i + 1; j < ctl.length; j++) {
      const a = ctl[i], b = ctl[j]; if (a.contains(b) || b.contains(a) || a.control === b || b.control === a) continue; const va = vis(a), vb = vis(b); if (!va || !vb || va.x1 <= vb.x0 || vb.x1 <= va.x0 || va.y1 <= vb.y0 || vb.y1 <= va.y0) continue;
      const ov = over(a, b); if (!ov) continue;
      if (laidOn(a, b) || laidOn(b, a)) continue;   // layering: rule 4 says how much of the larger one is left
      if (GONE.has(a) || GONE.has(b)) continue;     // one of them cannot be pressed anywhere: rule 4 has listed it, with what lies on it
      const La = panOf(a), Lb = panOf(b);
      if (La || Lb) { if (La === Lb && sameSpot(pinned(a, La), pinned(b, Lb))) add('overlap', 'info', a, `shares its spot on the map with ${pathOf(b)} ("${label(b)}") at this zoom: they overlap by ${Math.round(ov[0])}×${Math.round(ov[1])} px until the map is zoomed in`, { with: pathOf(b) }); continue; }   // the map moves under the page, and zooming parts two dots
      const clear = () => !!vis(a) && !!vis(b) && !over(a, b); if (scrolled(a, clear) || scrolled(b, clear)) continue;   // one of them stays in place while the other scrolls, and a scroll parts them: what is then left of each to press is the business of rules 4 and 5
      add('overlap', 'must', a, `overlaps ${pathOf(b)} ("${label(b)}") by ${Math.round(ov[0])}×${Math.round(ov[1])} px`, { with: pathOf(b) });
    }
  }

  // ---- 7 inputzoom, 8 smalltext, 9 cuttext ----
  const cv = D.createElement('canvas').getContext('2d'), wide = (t, s) => { cv.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return cv.measureText(t).width + (parseFloat(s.letterSpacing) || 0) * t.length; };
  const small = (e, f, x) => { if (f < 13 - 1e-3) add('smalltext', f < 11.5 ? 'must' : 'should', e, `font-size ${rnd(f)} px${x && x.why ? ' ' + x.why : ''}`, x); };
  for (const e of els) {
    const s = cs(e), fs = parseFloat(s.fontSize), field = isField(e) && !e.matches(':disabled');
    if (field && o.touch && want('inputzoom') && fs < 16) add('inputzoom', 'must', e, `font-size ${rnd(fs)} px is under 16 px: iOS zooms the whole page when this field is focused`);
    if (want('smalltext')) {
      if (ownText(e)) { let f = fs, why = ''; if (e instanceof SVGElement && e.getScreenCTM) { const m = e.getScreenCTM(), k = m ? Math.hypot(m.c, m.d) : 1; if (Math.abs(k - 1) > .01) { f = fs * k; why = `(${rnd(fs)} px in a drawing shown at ${Math.round(k * 100)} % of its size)`; } } small(e, f, { why }); }   // a drawing scales its words with it
      else if (field && (e.localName === 'select' || e.value || e.placeholder)) small(e, fs);
      for (const ps of ['::before', '::after']) { const q = getComputedStyle(e, ps), c = q.content; if (c && c !== 'none' && c !== 'normal' && /"[^"]*[\p{L}\p{N}][^"]*"|counter\(/u.test(c) && q.display !== 'none') small(e, parseFloat(q.fontSize), { pseudo: ps, text: c.replace(/^"|"$/g, '').slice(0, 40) }); }   // words that the style sheet writes
    }
    if (want('cuttext')) {
      if (ownText(e) && s.display !== 'inline') {
        const hx = s.overflowX === 'hidden' || s.overflowX === 'clip', hy = s.overflowY === 'hidden' || s.overflowY === 'clip', block = /^(block|inline-block|list-item|flow-root|table-cell|table-caption)$/.test(s.display), lh = parseFloat(s.lineHeight) || fs * 1.2;
        if (hx && e.scrollWidth > e.clientWidth + 1) { const ell = s.textOverflow === 'ellipsis' && block; add('cuttext', ell ? 'info' : 'should', e, `its words are ${e.scrollWidth} px wide in a box of ${e.clientWidth} px: ${ell ? 'they end in an ellipsis' : 'cut off hard'}`); }
        // the same flaw the other way (not in the brief, which names the width only): lines that do not fit a box that hides them. Half a line of slack, because a tight line-height alone makes scrollHeight a pixel or two larger.
        else if (hy && e.scrollHeight - e.clientHeight > Math.max(1, lh * .5)) { const cl = (s.webkitLineClamp || 'none') !== 'none'; add('cuttext', cl ? 'info' : 'should', e, `its lines are ${e.scrollHeight} px high in a box of ${e.clientHeight} px: ${cl ? 'the last line shown ends in an ellipsis' : 'cut off hard'}`); }
      }
      // the words in a field: what is typed or chosen, or else the placeholder (not in the brief: a field has no text node)
      if (field && !/^(date|time|datetime-local|month|week|number|password)$/.test(e.type || '')) { const sel = e.localName === 'select', t = sel ? (e.selectedOptions[0] ? e.selectedOptions[0].textContent : '') : e.localName === 'textarea' ? '' : e.value || e.placeholder || ''; if (t.trim()) { const w = wide(t.trim(), s), room = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - (sel ? 20 : 0); if (w > room + (sel ? 4 : 1)) add('cuttext', s.textOverflow === 'ellipsis' ? 'info' : 'should', e, `"${t.trim().slice(0, 40)}" needs ${Math.round(w)} px and the field has room for ${Math.round(room)} px: ${s.textOverflow === 'ellipsis' ? 'it ends in an ellipsis' : 'cut off hard'}`, { text: t.trim().slice(0, 40) }); } }
    }
    // a panel that scrolls up and down and also sideways (an addition to the brief, in the spirit of rule 1: here the panels are the page)
    if (want('sidescroll') && s.display !== 'inline' && scr(s.overflowY) && scr(s.overflowX) && e.scrollHeight > e.clientHeight + 1 && e.scrollWidth > e.clientWidth + 1) add('sidescroll', 'should', e, `scrolls up and down and also sideways: its content is ${e.scrollWidth} px wide in ${e.clientWidth} px`, { text: '' });
  }

  // ---- 10 view ----
  let on = 0, cnv = null; for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) { const t = at((i + .5) / 24 * W, (j + .5) / 24 * H); if (t && t.localName === 'canvas') { on++; cnv = t; } } const view = Math.round(on / 576 * 1000) / 1000;
  if (o.view && want('smallview') && view < .4) add('smallview', view < .3 ? 'must' : 'should', cnv || D.querySelector('canvas') || D.body, `the 3D view can be seen and touched on ${(on / 5.76).toFixed(1)} % of the screen (${on} of 576 grid points); it should be 40 %, at least 30 %`, { text: '' });

  // one entry for each rule and path: the worst instance, and how many there are
  const rank = { info: 0, should: 1, must: 2 }, M = new Map(); for (const v of found) { const k = v.rule + '|' + v.path + '|' + (v.with || ''), w = M.get(k); if (!w) M.set(k, { ...v, n: 1 }); else { w.n++; if (rank[v.severity] > rank[w.severity]) Object.assign(w, v, { n: w.n }); } }
  // pictures on the screen that did not arrive. The small pictures of the lists are backgrounds behind a transparent pixel, cut from sheets; the page marks one with data-ok when its sheet has loaded.
  const pics = [...root.querySelectorAll('img')].filter(shown), broken = pics.filter(i => i.dataset.th !== undefined ? i.dataset.ok !== '1' : i.complete ? !i.naturalWidth : true);
  return { w: W, h: H, view, violations: [...M.values()], seen: { elements: all.length, shown: els.length, controls: ctl.length, texts: txt.length, pictures: pics.length, brokenPictures: broken.length, broken: [...new Set(broken.map(pathOf))].slice(0, 4) }, modal: modal ? pathOf(modal) : null };
}

// =====================================================================================================================
// Driving the page
// =====================================================================================================================
const now = () => Date.now(), T0 = now(), clock = () => ((now() - T0) / 1000).toFixed(0).padStart(5) + 's';
let browser = null;
// helpers the page gets before it loads; they only read and scroll
const LIB = `window.__lay = {
  // scroll one scroller, and nothing else, so that el sits at its top, middle or bottom, or just comes into view ('near')
  put(sc, el, how, pad) { pad = pad || 0; const r = el.getBoundingClientRect(), q = sc.getBoundingClientRect(), y0 = q.top + sc.clientTop, h = sc.clientHeight;
    const d = how === 'top' ? r.top - y0 - pad : how === 'mid' ? r.top + r.height / 2 - (y0 + h / 2) : how === 'bottom' ? r.bottom - (y0 + h) + pad : r.top < y0 + pad ? r.top - y0 - pad : r.bottom > y0 + h - pad ? r.bottom - (y0 + h) + pad : 0;
    sc.scrollTo({ top: sc.scrollTop + d, behavior: 'instant' }); },
  seen(el) { if (!el || !el.getClientRects().length) return false; const r = el.getBoundingClientRect(); const t = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))); return !!t && (t === el || el.contains(t) || t.contains(el)); },
};`;

class Session {
  constructor(cx, pg, size) { this.cx = cx; this.pg = pg; this.size = size; this.at = 'starting'; this.notes = []; this.errs = []; }
  T(f, a) { return this.pg.evaluate(f, a); }
  step(t) { this.at = t; }
  note(t) { if (!this.notes.includes(t)) this.notes.push(t); }
  wait(ms) { return this.pg.waitForTimeout(ms); }
  // waits for a condition of the page; what: the words for the report when it does not come
  async until(f, a, ms, what) { this.step('waiting for ' + what); ms = Math.round(ms * busy()); try { await this.pg.waitForFunction(f, a, { timeout: ms, polling: 200 }); } catch (e) { throw new Error(`${what}: not within ${Math.round(ms / 1000)} s`); } }
  soft(f, a, ms) { return this.pg.waitForFunction(f, a, { timeout: Math.round(ms * busy()), polling: 200 }).then(() => true, () => false); }
  // A real tap or click, as the visitor makes it. When it does not land within the time, the script presses the control
  // itself and says so in the notes of the state: a control that Playwright cannot press is worth a look.
  async press(sel, ms = 20000) {
    this.step('pressing ' + sel); ms = Math.round(ms * busy()); const loc = this.pg.locator(sel).first();
    try { if (this.size.touch) await loc.tap({ timeout: ms }); else { await loc.click({ timeout: ms }); await this.pg.mouse.move(2, 2); } }
    catch (e) { const ok = await this.T(s => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel); if (!ok) throw new Error(`${sel} is not on the page`); this.note(`a real ${this.size.touch ? 'tap' : 'click'} on ${sel} did not land (${String(e.message).split('\n')[0].slice(0, 80)}); the script pressed it instead`); }
  }
  // the bottom sheet of the phone layout: 'peek', 'half' or 'tall'. Where the layout has no sheet this does nothing.
  async sheet(want) {
    for (let k = 0; k < 6; k++) { const s = await this.T(() => document.body.dataset.sheet || ''); if (!s || s === want) return; this.step(`moving the sheet from ${s} to ${want}`); await this.T(() => document.getElementById('grip').click()); await this.wait(450); }
    throw new Error(`the sheet did not go to ${want}`);
  }
  hasSheet() { return this.T(() => !!document.body.dataset.sheet); }
  // nothing is moving any more: no veil, no flight of the map, no message, no transition, no picture still loading
  async settle(ms = 8000) {
    this.step('waiting for the page to come to rest');
    await this.soft(() => {
      const F = document.getElementById('fade'); if (F && F.classList.contains('on')) return false; const A = window.APP; if (A && A.map && A.map.fly && !A.inside) return false;
      const t = document.getElementById('toast'); if (t && t.classList.contains('on')) return false;
      for (const a of document.getAnimations()) { if (a.playState !== 'running') continue; const g = a.effect && a.effect.getComputedTiming(); if (g && isFinite(g.endTime)) return false; }
      for (const i of document.images) if ((i.dataset.th !== undefined ? i.dataset.ok !== '1' : !i.complete) && i.getClientRects().length) { const r = i.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) return false; }
      return true; }, null, ms);
    await this.wait(350);
  }
  async needLocal() { if (!await this.soft(() => !!(window.APP && window.APP.local && window.APP.enterLocal && window.APP.local.ready()), null, 90000)) throw new Error('the local sights did not load within 90 s'); }
  // inside a walk-through, with the entering screen gone
  inside(ms = 240000) { return this.until(() => window.APP.inside && !document.getElementById('walk').hidden && !document.getElementById('fade').classList.contains('on') && !!window.APP.walk && window.APP.walk.on, null, ms, 'the walk-through to open'); }
  async leave() { if (!await this.T(() => window.APP.inside || !document.getElementById('pano').hidden)) return; this.step('leaving the walk-through'); await this.T(() => { if (!document.getElementById('pano').hidden) document.getElementById('pback').click(); }); await this.wait(300); await this.T(() => { void window.APP.leave(); }); await this.until(() => !window.APP.inside && !document.getElementById('fade').classList.contains('on') && document.getElementById('pano').hidden, null, 60000, 'the map to come back'); await this.wait(400); }
  hud() { return this.T(() => window.APP.inside ? { ...window.APP.hud.state(), at: window.APP.walk.stop, id: window.APP.walk.p && window.APP.walk.p.id, gen: !!(window.APP.walk.p && window.APP.walk.p.gen) } : null); }
  // a tap or click on the 3D view itself, in its upper part (the sky), where it does not send the visitor walking
  async touchView() { const p = await this.T(() => { for (const fy of [.3, .36, .24, .42, .5]) for (const fx of [.5, .4, .6, .3, .7]) { const x = Math.round(innerWidth * fx), y = Math.round(innerHeight * fy), t = document.elementFromPoint(x, y); if (t && t.localName === 'canvas') return [x, y]; } return null; }); if (!p) throw new Error('no free spot of the 3D view to touch'); if (this.size.touch) await this.pg.touchscreen.tap(p[0], p[1]); else { await this.pg.mouse.click(p[0], p[1]); await this.pg.mouse.move(2, 2); } }
  async close() { try { await this.cx.close(); } catch { } }
}

async function open(size) {
  const cx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 1, hasTouch: size.touch, isMobile: size.touch });
  await cx.addInitScript(() => { try { localStorage.getItem('india3d.lang') || localStorage.setItem('india3d.lang', '"en"'); } catch { } });   // not the first-visit language box
  const pg = await cx.newPage(), S = new Session(cx, pg, size);
  try {
    pg.on('pageerror', e => S.errs.push(String(e.message).slice(0, 200)));
    await pg.addInitScript(INIT + LIB);
    await pg.goto(URL, { waitUntil: 'commit', timeout: Math.round(60000 * busy()) });
    await pg.waitForFunction(() => window.APP && (!document.getElementById('load') || document.getElementById('load').hidden), null, { timeout: Math.round(180000 * busy()), polling: 250 });
    await S.soft(() => !!(window.APP.local && window.APP.enterLocal), null, 60000);   // the local sights, 2 MB to read: the states that need them ask again
    await S.T(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 6000))]));
    return S;
  } catch (e) { await S.close(); throw new Error('the page did not start: ' + String(e.message).split('\n')[0]); }
}

// ---- the states. Each go() brings the page to its state from a fresh page or from the states before it in its area. ----
// back to the list of places: no dialog, no card, no search, no filters
const toList = S => S.T(() => { const $ = i => document.getElementById(i); for (const d of document.querySelectorAll('dialog[open]')) d.close(); if ($('legend').classList.contains('open')) $('legbtn').click(); if ($('tab-explore').getAttribute('aria-selected') !== 'true') $('tab-explore').click(); if (!$('card').hidden) $('cardback').click(); if ($('q').value) { $('q').value = ''; $('q').dispatchEvent(new Event('input', { bubbles: true })); } if (!$('fmore').hidden) $('fbtn').click(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); $('explore').scrollTo({ top: 0, behavior: 'instant' }); if (!window.APP.map.atHome) window.APP.map.home(0); });
// the card of the Taj Mahal, at its top
async function tajCard(S) {
  await S.T(() => { const $ = i => document.getElementById(i); for (const d of document.querySelectorAll('dialog[open]')) d.close(); if ($('legend').classList.contains('open')) $('legbtn').click(); });
  if (!await S.T(() => !document.getElementById('card').hidden && !document.getElementById('cardname') && document.querySelector('#card h2')?.textContent === 'Taj Mahal' && !document.getElementById('explore').hidden)) await S.T(() => { window.APP.open('taj'); });
  await S.until(() => !document.getElementById('card').hidden && document.querySelector('#card h2')?.textContent === 'Taj Mahal', null, 30000, 'the card of the Taj Mahal');
  await S.soft(() => !window.APP.map.fly, null, 30000); await S.soft(() => /^Photos of/.test(document.querySelector('#card .hero .shot')?.getAttribute('aria-label') || ''), null, 6000);   // the list of photographs loads by itself, and the card is drawn again when it has
  await S.T(() => document.getElementById('explore').scrollTo({ top: 0, behavior: 'instant' }));
}
// inside the Taj Mahal with the guided tour running and standing at a stop
async function tajTour(S) {
  let h = await S.hud();
  if (h && (h.id !== 'taj' || h.gen)) { await S.leave(); h = null; }
  if (!h) { await S.leave(); S.step('stepping inside the Taj Mahal'); await S.T(() => { void window.APP.enter('taj'); }); await S.inside(); await S.soft(() => window.APP.hud.state().mode !== 'count' && window.APP.hud.state().mode !== 'free', null, 45000); h = await S.hud(); if (h.mode === 'count' || h.mode === 'free') { S.note(`the guided tour did not start by itself (the screen stayed in "${h.mode}" for 45 s): started with its button`); if (h.mode === 'count') await S.touchView(); await S.press('#wtour'); } }
  if (await S.T(() => document.getElementById('wopt').classList.contains('open'))) await S.press('#woptx');
  h = await S.hud(); if (h.mode === 'paused') await S.press('#wpause'); else if (h.mode === 'end' || h.mode === 'free') await S.press('#wtour');
  await S.until(() => { const s = window.APP.hud.state(); return s.mode === 'tour' && !s.leg && window.APP.walk.stop === s.stop && !document.getElementById('fade').classList.contains('on'); }, null, 120000, 'the guided tour to stand at a stop');
}
const planTab = async S => { if (await S.T(() => document.getElementById('plan').hidden)) { await S.T(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); await S.press('#tab-plan'); } await S.until(() => !document.getElementById('plan').hidden && document.getElementById('plan').childElementCount > 0, null, 15000, 'the trip planner'); };
// the four places of the trip states, added with the planner's own "Add a place" list
const fourStops = async S => {
  await planTab(S);
  for (const id of TRIP) { const st = await S.T(id => ({ n: document.querySelectorAll('#stops > li').length, can: !!document.querySelector(`#addplace option[value="${id}"]`) }), id); if (!st.can) continue; S.step('adding ' + id + ' to the trip'); await S.pg.selectOption('#addplace', id); await S.until(n => document.querySelectorAll('#stops > li').length > n, st.n, 15000, `${id} in the list of stops`); }
  const n = await S.T(() => document.querySelectorAll('#stops > li').length); if (n !== 4) throw new Error(`the trip has ${n} stops, not 4`);
  if (!await S.T(() => !!document.querySelector('#plan .day'))) throw new Error('the planner shows no day plan');
  await S.T(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
};

// The two boxes that ask Claude ("Ask the guide" on a place card, "Or describe the trip you want" in the planner) exist only where the page runs as a
// Claude artifact. For their two states the page is loaded once more, with a stand-in for that bridge and an empty trip: the stand-in answers from this
// script, at once, and nothing leaves the machine. They are the last states of their area, so no other state is measured with the stand-in.
const BRIDGE = `(() => { const A = 'The Taj Mahal is open from about 30 minutes before sunrise to 30 minutes before sunset, and it is closed every Friday except for prayers at the mosque in the afternoon. The ticket windows at the east and west gates shut 45 minutes before sunset. On five nights around each full moon there is night viewing in eight slots of 30 minutes, which has to be booked a day ahead. I could not confirm whether today is a special closing day: check with the Archaeological Survey of India before you set out.';
  const S = async (q, o) => { if (o && o.onText) o.onText({ text: A.slice(0, 90) }); await new Promise(r => setTimeout(r, 250)); return { text: A, sources: [{ url: 'https://asi.nic.in/', title: 'Archaeological Survey of India: ticketed monuments and their hours' }, { url: 'https://www.tajmahal.gov.in/', title: 'Taj Mahal, official site: timings, tickets and night viewing' }] }; };
  S.json = () => new Promise(() => { }); S.limits = async () => ({ webSearch: true }); window.claude = { use: async k => k === 'sample' ? S : null }; })();`;
const withBridge = async S => {
  if (S.bridge) return; S.step('loading the page again with a stand-in for Claude');
  await S.T(() => { try { localStorage.removeItem('india3d.trip'); } catch { } }); await S.pg.addInitScript(BRIDGE); await S.pg.reload({ waitUntil: 'commit', timeout: Math.round(60000 * busy()) });
  await S.until(() => window.APP && (!document.getElementById('load') || document.getElementById('load').hidden), null, 180000, 'the page to start again');
  await S.T(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 6000))])); S.bridge = true;
};

const STATES = [
  // ---- map ----
  { name: 'home', area: 'map', view: true, what: 'opening skipped, settled', go: async S => { await toList(S); await S.sheet('peek'); if (!await S.T(() => window.APP.map.atHome)) await S.T(() => { window.APP.map.home(0); }); await S.soft(() => /local sights/.test(document.getElementById('sub').textContent), null, 20000); } },
  { name: 'explore', area: 'map', what: 'the list of places in view; a bottom sheet lifted as far as it goes', go: async S => { await toList(S); await S.sheet('tall'); await S.settle(3000); await S.T(() => window.__lay.put(document.getElementById('explore'), document.getElementById('count'), 'top', 4)); } },
  { name: 'search', area: 'map', what: 'the query "fort" typed, results showing', go: async S => {
    await toList(S); await S.press('#q'); await S.pg.fill('#q', 'fort'); await S.until(() => /^\d+ place|^Nothing/.test(document.getElementById('count').textContent) && document.getElementById('q').value === 'fort', null, 10000, 'the results of the search');
    if (!await S.soft(() => !!document.querySelector('#lmore li'), null, 8000)) S.note('no local sights among the results (the local sights had not loaded, or none matches)'); await S.settle(3000);
    const r = await S.T(() => { const E = document.getElementById('explore'), first = document.querySelector('#list li') || document.querySelector('#lmore li'); if (!first) return { none: true }; E.scrollTo({ top: 0, behavior: 'instant' }); window.__lay.put(E, first, 'near', 6); const q = document.getElementById('q').getBoundingClientRect(), b = E.getBoundingClientRect(); return { field: q.top >= b.top - 1 && q.bottom <= innerHeight, moved: Math.round(E.scrollTop) }; });
    if (r.none) throw new Error('the search for "fort" shows no result'); if (!r.field) S.note(`the search field and the first result do not fit on the screen together: the panel had to be scrolled by ${r.moved} px to show a result, and the field is then out of view`);
  } },
  { name: 'filters', area: 'map', what: 'the filters open', go: async S => { await toList(S); await S.sheet('tall'); await S.T(() => window.__lay.put(document.getElementById('explore'), document.getElementById('fbtn'), 'mid')); await S.press('#fbtn'); await S.until(() => !document.getElementById('fmore').hidden, null, 8000, 'the filters'); await S.T(() => window.__lay.put(document.getElementById('explore'), document.getElementById('fmore'), 'mid')); } },
  { name: 'zoomed', area: 'map', view: true, what: 'the map zoomed into Rajasthan with local sights showing', go: async S => {
    await S.needLocal(); await toList(S); await S.sheet('peek'); await S.settle(3000);
    await S.T(([lat, lon]) => { const m = window.APP.map; m.go(m.view(m.X(lon), m.Z(lat), 6.5, .8), 0); }, RAJ);
    await S.until(() => document.querySelectorAll('#lmarks .lm:not([hidden])').length > 2 && !document.getElementById('areabtn').hidden, null, 45000, 'the dots of the local sights');
  } },
  { name: 'tours', area: 'map', what: 'the row of themed tours in view', go: async S => { await toList(S); await S.sheet('half'); await S.until(() => !!document.getElementById('trailrow'), null, 15000, 'the row of themed tours'); await S.settle(3000); await S.T(() => { document.getElementById('trailrow').scrollTo({ left: 0, behavior: 'instant' }); window.__lay.put(document.getElementById('explore'), document.getElementById('trails'), 'near', 4); window.__lay.put(document.getElementById('explore'), document.getElementById('trailrow'), 'near', 4); }); } },
  { name: 'tour', area: 'map', view: true, what: 'a themed tour at its first stop with its bar', go: async S => {
    await toList(S); await S.sheet('half'); await S.until(() => !!document.querySelector('.trcard[data-tour="heritage"]'), null, 15000, 'the row of themed tours'); await S.settle(3000);
    await S.T(() => { document.getElementById('trailrow').scrollTo({ left: 0, behavior: 'instant' }); window.__lay.put(document.getElementById('explore'), document.getElementById('trailrow'), 'near', 4); });
    await S.press('.trcard[data-tour="heritage"]'); await S.until(() => !document.getElementById('trailbar').hidden && /^1 of \d+$/.test(document.getElementById('trcount').textContent) && !document.getElementById('card').hidden, null, 15000, 'the bar of the themed tour'); await S.soft(() => !window.APP.map.fly, null, 30000);
  } },
  // ---- cards ----
  { name: 'card', area: 'cards', what: 'the card of the place with id taj, at its top', go: tajCard },
  { name: 'card-mid', area: 'cards', what: 'the same card scrolled to its weather section (opened, as a reader would)', go: async S => { await tajCard(S); if (!await S.T(() => !!document.getElementById('wxbox'))) throw new Error('the card of taj has no weather section (#wxbox)'); await S.T(() => window.__lay.put(document.getElementById('explore'), document.getElementById('wxbox'), 'mid')); if (!await S.T(() => document.getElementById('wxbox').open)) await S.press('#wxbox > summary'); await S.until(() => document.getElementById('wxbox').open, null, 8000, 'the weather section to open'); await S.T(() => window.__lay.put(document.getElementById('explore'), document.getElementById('wxbox'), 'top', 0)); } },
  { name: 'card-end', area: 'cards', what: 'the same card scrolled to its end', go: async S => { await tajCard(S); await S.T(() => { const E = document.getElementById('explore'); E.scrollTo({ top: E.scrollHeight, behavior: 'instant' }); }); await S.wait(400); await S.T(() => { const E = document.getElementById('explore'); E.scrollTo({ top: E.scrollHeight, behavior: 'instant' }); }); } },
  { name: 'gallery', area: 'cards', what: 'its photo viewer open', go: async S => { await tajCard(S); if (!await S.T(() => /^Photos of/.test(document.querySelector('#card .hero .shot')?.getAttribute('aria-label') || ''))) throw new Error('no photographs are bundled for taj: the picture on its card steps inside instead of opening a viewer'); await S.press('#card .hero .shot'); await S.until(() => { const d = document.getElementById('gal'); return !!d && d.open; }, null, 20000, 'the photo viewer'); await S.soft(() => { const i = document.querySelector('#gal img'); return !!i && i.complete; }, null, 20000); } },
  { name: 'local-card', area: 'cards', what: 'the card of a local sight (the first one listed near the Taj Mahal)', go: async S => {
    await S.needLocal(); await tajCard(S); await S.until(() => !!document.querySelector('#nearbox .near.local:not(#nearmain) li > button'), null, 20000, 'the local sights listed on the card of taj');
    if (!await S.T(() => document.getElementById('nearbox').open)) await S.T(() => { document.getElementById('nearbox').open = true; });
    await S.T(() => window.__lay.put(document.getElementById('explore'), document.querySelector('#nearbox .near.local:not(#nearmain) li > button'), 'mid')); await S.press('#nearbox .near.local:not(#nearmain) li > button:first-child');
    await S.until(() => !!document.getElementById('lstep') && !!document.getElementById('cardname'), null, 15000, 'the card of the local sight'); await S.soft(() => !/model of this kind of place/.test(document.getElementById('lnote')?.textContent || ''), null, 25000); await S.soft(() => !window.APP.map.fly, null, 15000);
    await S.T(() => document.getElementById('explore').scrollTo({ top: 0, behavior: 'instant' }));
  } },
  { name: 'about', area: 'cards', what: 'the panel "What is real and what is estimated"', go: async S => {
    await S.T(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
    const see = sel => S.T(s => window.__lay.seen(document.querySelector(s)), sel);
    if (await see('#how')) await S.press('#how');
    else if (await see('#legbtn')) { await S.press('#legbtn'); await S.until(() => document.getElementById('legend').classList.contains('open'), null, 8000, 'the legend to open'); await S.settle(2000); if (await see('#how')) await S.press('#how'); else { S.note('the legend opens, but its link "How it’s worked out" cannot be pressed at this size: the script opened the panel itself'); await S.T(() => document.getElementById('about').showModal()); } }
    else { S.note('nothing on the screen opens this panel at this size (neither the legend nor its button is shown): the script opened it itself'); await S.T(() => document.getElementById('about').showModal()); }
    await S.until(() => document.getElementById('about').open, null, 8000, 'the panel');
  } },
  // ---- walk ----
  { name: 'walk', area: 'walk', view: true, ms: 420000, what: 'inside taj with the guided tour running (at its first stop)', go: tajTour },
  { name: 'walk-paused', area: 'walk', view: true, ms: 420000, what: 'the guided tour paused', go: async S => { await tajTour(S); await S.press('#wpause'); await S.until(() => window.APP.hud.state().mode === 'paused', null, 15000, 'the tour to pause'); } },
  { name: 'walk-options', area: 'walk', ms: 420000, what: 'the Options panel open, over the running guided tour', go: async S => { await tajTour(S); if (!await S.T(() => document.getElementById('wopt').classList.contains('open'))) await S.press('#woptb'); await S.until(() => document.getElementById('wopt').classList.contains('open') && parseFloat(getComputedStyle(document.getElementById('wopt')).opacity) > .99, null, 15000, 'the Options panel'); } },
  { name: 'walk-end', area: 'walk', ms: 480000, what: 'the end of the guided tour with its choices', go: async S => {
    let h = await S.hud(); if (!h || h.id !== 'taj' || h.mode === 'free' || h.mode === 'count') await tajTour(S); else if (await S.T(() => document.getElementById('wopt').classList.contains('open'))) await S.press('#woptx');
    for (let k = 0; k < 8; k++) { h = await S.hud(); if (h.mode === 'end') break; const was = h.stop; await S.press('#wfwd'); await S.until(w => { const s = window.APP.hud.state(); return s.mode === 'end' || s.stop !== w; }, was, 30000, 'the tour to move on'); }
    await S.until(() => window.APP.hud.state().mode === 'end' && document.getElementById('wend').getClientRects().length > 0 && !document.getElementById('fade').classList.contains('on'), null, 30000, 'the end of the tour');
  } },
  { name: 'local-walk', area: 'walk', view: true, ms: 480000, what: 'inside a local sight (the best-known one near the Taj Mahal), the visitor walking: the bar for walking yourself and the first hint', go: async S => {
    await S.needLocal(); await S.leave(); S.step('stepping inside a local sight');
    const n = await S.T(() => { const p = window.APP.map.by.taj.p, L = window.APP.local, b = L.bestNear(p.lat, p.lon, 25) || L.bestNear(p.lat, p.lon, 60); if (!b) return null; void window.APP.enterLocal(b[0], { from: { place: 'taj' } }); return L.rowOf(b[0])[0]; });
    if (!n) throw new Error('no local sight is listed within 60 km of taj'); await S.inside(); S.note('the local sight: ' + n);
    await S.wait(600); let h = await S.hud(); if (h.mode === 'count') { await S.touchView(); await S.soft(() => window.APP.hud.state().mode !== 'count', null, 6000); h = await S.hud(); }
    if (h.mode !== 'free') { await S.press('#wtour'); }   // the tour had begun before the touch, which then only pauses it: "Stop the tour" hands over
    await S.until(() => window.APP.hud.state().mode === 'free' && !document.getElementById('fade').classList.contains('on'), null, 30000, 'the bar for walking yourself'); await S.soft(() => document.getElementById('whint').classList.contains('on'), null, 4000);
  } },
  { name: 'pano', area: 'walk', ms: 300000, what: 'the 360-degree photo viewer of the place with id gateway', go: async S => {
    await S.leave(); await S.T(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); window.APP.open('gateway', { still: true }); });
    await S.until(() => !document.getElementById('card').hidden && !document.getElementById('cardname') && /Gateway/.test(document.querySelector('#card h2')?.textContent || ''), null, 20000, 'the card of gateway');
    if (!await S.soft(() => !!document.querySelector('#card .heropano'), null, 12000)) throw new Error('no 360-degree photo is bundled for gateway: its card has no "360° photo" button');
    await S.T(() => document.getElementById('explore').scrollTo({ top: 0, behavior: 'instant' })); await S.settle(4000); await S.press('#card .heropano');
    await S.until(() => !document.getElementById('pano').hidden && !document.getElementById('fade').classList.contains('on'), null, 90000, 'the 360-degree photo');
  } },
  // ---- trip ----
  { name: 'trip-empty', area: 'trip', what: 'the trip planner with nothing in it', go: async S => { await planTab(S); if (await S.T(() => !!document.querySelector('#stops li'))) throw new Error('the trip is not empty any more on this page'); await S.sheet('half'); await S.T(() => document.getElementById('plan').scrollTo({ top: 0, behavior: 'instant' })); } },
  { name: 'trip', area: 'trip', what: 'four places added (Taj Mahal, Amber Fort, Udaipur, Varanasi), the route on the map', go: async S => { await fourStops(S); await S.sheet('half'); await S.T(() => document.getElementById('plan').scrollTo({ top: 0, behavior: 'instant' })); await S.soft(() => !window.APP.map.fly, null, 20000); } },
  { name: 'trip-plan', area: 'trip', what: 'the plan it writes, scrolled to its middle (a bottom sheet lifted as far as it goes, as for reading)', go: async S => { await fourStops(S); await S.sheet('tall'); await S.T(() => { const P = document.getElementById('plan'); P.scrollTo({ top: (P.scrollHeight - P.clientHeight) / 2, behavior: 'instant' }); }); } },
  // ---- the boxes that ask Claude (see withBridge above) ----
  { name: 'ask-trip', area: 'trip', what: '"Or describe the trip you want" in the empty planner, its field pressed and a sentence typed (the page loaded with a stand-in for Claude)', go: async S => {
    await withBridge(S); await planTab(S); await S.until(() => { const b = document.getElementById('aibox'); return !!b && !b.hidden; }, null, 15000, 'the box "Or describe the trip you want"');
    await S.T(() => { const P = document.getElementById('plan'), a = document.getElementById('aibox'); P.scrollTo({ top: P.scrollTop + a.getBoundingClientRect().top - P.getBoundingClientRect().top - 8, behavior: 'instant' }); }); await S.press('#aiq'); await S.pg.fill('#aiq', 'Six days in Kerala in January with a toddler, not too much driving'); await S.wait(900); await S.settle(4000);
  } },
  { name: 'ask-guide', area: 'trip', what: '"Ask the guide" on the card of the Taj Mahal, a question typed, asked and answered with two sources (stand-in for Claude)', go: async S => {
    await withBridge(S); await tajCard(S); await S.until(() => { const b = document.getElementById('askbox'); return !!b && !b.hidden; }, null, 15000, 'the box "Ask the guide"');
    await S.T(() => { const b = document.getElementById('askbox'); b.open = true; const P = document.getElementById('explore'); P.scrollTo({ top: P.scrollTop + b.getBoundingClientRect().top - P.getBoundingClientRect().top - 8, behavior: 'instant' }); }); await S.press('#askq'); await S.pg.fill('#askq', 'Is it open today, and what are the hours?'); await S.press('#askbox .askf .btn');
    await S.until(() => { const a = document.querySelector('#askbox .ans'); return !!a && a.textContent.length > 200 && !a.classList.contains('wait') && document.querySelectorAll('#askbox .srcs li').length === 2; }, null, 15000, 'the answer and its sources');
    await S.T(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }); await S.wait(600); await S.settle(4000);
  } },
];

// =====================================================================================================================
// The run
// =====================================================================================================================
const bad = (L, K) => L.filter(x => !K.includes(x));
if (onlySizes && bad(onlySizes, SIZES.map(s => s.name)).length) stop(`unknown size: ${bad(onlySizes, SIZES.map(s => s.name)).join(', ')}. Sizes: ${SIZES.map(s => s.name).join(' ')}`);
if (onlyStates && bad(onlyStates, [...STATES.map(s => s.name), 'resize']).length) stop(`unknown state: ${bad(onlyStates, [...STATES.map(s => s.name), 'resize']).join(', ')}. States: ${STATES.map(s => s.name).join(' ')} resize`);
if (onlyArea && !AREAS.includes(onlyArea)) stop(`unknown area: ${onlyArea}. Areas: ${AREAS.join(' ')}`);
const sizes = SIZES.filter(s => onlySizes ? onlySizes.includes(s.name) : !s.extra), states = STATES.filter(s => (!onlyStates || onlyStates.includes(s.name)) && (!onlyArea || s.area === onlyArea));
const doResize = onlyStates ? onlyStates.includes('resize') : true;
fs.mkdirSync(out, { recursive: true });

const RAW = [], RESIZE = [], rank = { info: 0, should: 1, must: 2 }, started = new Date().toISOString(); let env = null, runs = [];
// --add: the report that is already in the folder, taken apart again into what each state showed. Each state and each
// resize step this run measures takes the place of the old one when it is done, so a run that is stopped loses nothing.
if (add && fs.existsSync(path.join(out, 'report.json'))) {
  const old = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8'));
  for (const x of old.results) { const found = []; for (const y of old.results) if (y.size === x.size) for (const v of y.violations) if (v.states.includes(x.state)) { const { states: _s, sev, ...w } = v; found.push({ ...w, severity: sev && sev[x.state] || v.severity }); }
    RAW.push({ size: x.size, state: x.state, area: x.area, reached: x.reached, why: x.why, view: x.view, found, notes: x.notes || [], seen: x.seen, seconds: x.seconds }); }
  for (const z of old.resize || []) RESIZE.push(z);
  env = old.env || null; runs = old.runs || [{ started: old.started, finished: old.finished, complete: old.complete }];
}
const keep = r => { const i = RAW.findIndex(x => x.size === r.size && x.state === r.state); if (i >= 0) RAW.splice(i, 1); RAW.push(r); };
const keepStep = z => { const i = RESIZE.findIndex(x => x.name === z.name); if (i >= 0) RESIZE.splice(i, 1); RESIZE.push(z); };
const limit = (p, ms, why) => { let t; ms = Math.round(ms * busy()); return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(why(ms))), ms); })]).finally(() => clearTimeout(t)); };

// The same element breaking the same rule in several states of one size is listed once, under the first of those states, with
// the names of all of them. counts says what is on the screen in each state, whether it is listed there or under an earlier one.
function build(complete) {
  const seen = new Map(), results = [], si = n => SIZES.findIndex(s => s.name === n), ti = n => STATES.findIndex(s => s.name === n), ri = n => ['home 390x780 to 780x390', 'walk 390x780 to 780x390', 'home 768x1024 to 1024x768'].indexOf(n);
  RAW.sort((a, b) => si(a.size) - si(b.size) || ti(a.state) - ti(b.state)); RESIZE.sort((a, b) => ri(a.name) - ri(b.name));
  for (const r of RAW) {
    const counts = { must: 0, should: 0, info: 0 }, mine = [];
    for (const v of r.found) { counts[v.severity]++; const k = [r.size, v.rule, v.path, v.with || ''].join('|'), w = seen.get(k); if (!w) { const x = { ...v, states: [r.state] }; seen.set(k, x); mine.push(x); } else { if (v.severity !== w.severity) { w.sev = w.sev || Object.fromEntries(w.states.map(s => [s, w.severity])); } if (w.sev) w.sev[r.state] = v.severity; w.states.push(r.state); w.n = Math.max(w.n, v.n); if (rank[v.severity] > rank[w.severity]) Object.assign(w, { severity: v.severity, detail: v.detail, box: v.box, text: v.text }); } }
    results.push({ size: r.size, state: r.state, area: r.area, reached: r.reached, ...(r.reached ? {} : { why: r.why }), view: r.view, counts, violations: mine, ...(r.notes.length ? { notes: r.notes } : {}), ...(r.seen ? { seen: r.seen } : {}), seconds: r.seconds });
  }
  const sum = { must: 0, should: 0, info: 0, bySize: {}, byRule: {}, byArea: {}, unreached: [...RAW.filter(r => !r.reached).map(r => ({ size: r.size, state: r.state, why: r.why })), ...RESIZE.filter(z => !z.reached).map(z => ({ size: 'resize', state: z.name, why: z.why }))] }, areaOf = Object.fromEntries(STATES.map(s => [s.name, s.area]));
  const tally = (o, k, sev) => { o[k] = o[k] || { must: 0, should: 0, info: 0 }; o[k][sev]++; };
  for (const [k, v] of seen) { sum[v.severity]++; tally(sum.bySize, k.split('|')[0], v.severity); tally(sum.byRule, v.rule, v.severity); for (const a of new Set(v.states.map(s => areaOf[s]))) tally(sum.byArea, a, v.severity); }   // a flaw that shows in two areas counts in both
  for (const z of RESIZE) for (const v of z.violations) { sum[v.severity]++; tally(sum.bySize, 'resize', v.severity); tally(sum.byRule, 'resize', v.severity); tally(sum.byArea, z.area, v.severity); }
  const S = SIZES.filter(s => sizes.includes(s) || RAW.some(r => r.size === s.name)), T = STATES.filter(s => states.includes(s) || RAW.some(r => r.state === s.name)), finished = new Date().toISOString();
  return { tool: 'tools/check_layout.mjs', base, started, finished, complete, ...(runs.length ? { runs: [...runs, { started, finished, complete, sizes: sizes.map(s => s.name), states: states.map(s => s.name) }] } : {}), env, sizes: S.map(s => ({ name: s.name, width: s.w, height: s.h, pointer: s.touch ? 'touch' : 'mouse', what: s.what })), states: T.map(s => ({ name: s.name, area: s.area, view: !!s.view, what: s.what })), results, resize: RESIZE, summary: sum };
}
const save = complete => { const rep = build(complete); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(rep, null, 1)); return rep; };
const shoot = async (S, file) => { if (!shots) return; try { await S.pg.screenshot({ path: path.join(out, file), timeout: 60000 }); } catch (e) { S.note('no picture: ' + String(e.message).split('\n')[0].slice(0, 80)); } };

async function runState(S, size, st) {
  const t0 = now(), r = { size: size.name, state: st.name, area: st.area, reached: false, view: null, found: [], notes: [], seconds: 0 }; S.notes = r.notes;
  try {
    await limit((async () => { await st.go(S); await S.settle(); })(), st.ms || 180000, ms => `no end within ${Math.round(ms / 1000)} s, while ${S.at}`);
    await shoot(S, `${st.name}-${size.name}.png`);
    const m = await limit(S.T(MEASURE, { touch: size.touch, w: size.w, pan: PAN, view: !!st.view, rules: null }), 120000, ms => `the measurements did not end within ${Math.round(ms / 1000)} s`);
    Object.assign(r, { reached: true, view: m.view, found: m.violations, seen: m.seen });
    if (m.seen.brokenPictures) r.notes.push(`${m.seen.brokenPictures} of the ${m.seen.pictures} pictures on the screen had not loaded: ${m.seen.broken.join(', ')}`);
    if (S.errs.length) { r.notes.push('page errors: ' + [...new Set(S.errs)].slice(0, 3).join(' | ')); S.errs.length = 0; }
  } catch (e) { r.why = String(e.message).split('\n')[0]; await shoot(S, `${st.name}-${size.name}.unreached.png`).catch(() => { }); }
  r.seconds = Math.round((now() - t0) / 100) / 10; return r;
}
const line = r => { const c = { must: 0, should: 0, info: 0 }; for (const v of r.found) c[v.severity]++; return `${clock()}  ${r.size.padEnd(6)} ${r.state.padEnd(13)} ` + (r.reached ? `must ${String(c.must).padStart(2)}  should ${String(c.should).padStart(2)}  info ${String(c.info).padStart(2)}  view ${r.view.toFixed(2)}` : `unreached: ${r.why}`) + (r.notes.length && r.reached ? `   (${r.notes.length} note${r.notes.length > 1 ? 's' : ''})` : ''); };

// ---- 11 resize: the screen is turned while the page is open ----
// For each step: the canvas must fill its container again, its drawing buffer must have the shape of its box (within 2 %), and
// rules 1 to 6 must hold. Every violation of those rules after the turn is listed under rule "resize" with its own severity.
// To tell a page that did not follow the turn from a layout that is wrong at that size anyway, the same state is then opened
// on a fresh page at the new size: "fresh: true" marks what is found there too.
const CANVAS = () => { const c = document.querySelector('#stage canvas'), p = c && c.parentElement; if (!c) return null; const r = c.getBoundingClientRect(), q = p.getBoundingClientRect(); return { css: [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10], buffer: [c.width, c.height], container: [Math.round(q.width * 10) / 10, Math.round(q.height * 10) / 10], window: [innerWidth, innerHeight], fills: Math.abs(r.left - q.left) <= 1 && Math.abs(r.top - q.top) <= 1 && Math.abs(r.width - q.width) <= 1 && Math.abs(r.height - q.height) <= 1 && Math.abs(q.width - innerWidth) <= 1 && Math.abs(q.height - innerHeight) <= 1, shape: r.width && r.height && c.height ? Math.round(c.width / c.height / (r.width / r.height) * 1000) / 1000 : 0 }; };
const R16 = ['hscroll', 'offscreen', 'clipped', 'covered', 'target', 'overlap'];
async function resizeStep(name, area, from, to, touch, prepare) {
  const z = { name, area, from: `${from[0]}x${from[1]}`, to: `${to[0]}x${to[1]}`, reached: false, canvas: null, violations: [] }, t0 = now(); let S = null, F = null;
  const size = (w, h) => ({ name: 'resize', w, h, touch }), key = v => v.rule + '|' + v.path + '|' + (v.with || '');
  try {
    S = await open(size(...from)); await limit((async () => { await prepare(S); await S.settle(); })(), 480000, ms => `no end within ${Math.round(ms / 1000)} s, while ${S.at}`);
    await S.pg.setViewportSize({ width: to[0], height: to[1] }); await S.wait(1000);
    z.canvas = await S.T(CANVAS); const m = await S.T(MEASURE, { touch, w: to[0], pan: PAN, view: false, rules: R16 }); await shoot(S, `resize-${name.replace(/[^a-z0-9]+/gi, '-')}.png`); z.reached = true;
    if (!z.canvas) z.violations.push({ rule: 'resize', severity: 'must', path: 'canvas', text: '', box: null, detail: 'no canvas on the page after the turn' });
    else { if (!z.canvas.fills) z.violations.push({ rule: 'resize', severity: 'must', path: 'div#stage > canvas', text: '', box: [0, 0, ...z.canvas.css], detail: `after ${z.from} → ${z.to} the canvas does not fill its container: it is ${z.canvas.css.join('×')} px in a container of ${z.canvas.container.join('×')} px (window ${z.canvas.window.join('×')})` });
      if (Math.abs(z.canvas.shape - 1) > .02) z.violations.push({ rule: 'resize', severity: 'must', path: 'div#stage > canvas', text: '', box: [0, 0, ...z.canvas.css], detail: `after ${z.from} → ${z.to} the picture is stretched: the canvas draws ${z.canvas.buffer.join('×')} pixels into a box of ${z.canvas.css.join('×')} px (ratio of the two shapes ${z.canvas.shape}, allowed 0.98 to 1.02)` }); }
    let fresh = null; try { F = await open(size(...to)); await limit((async () => { await prepare(F); await F.settle(); })(), 480000, () => 'the fresh page did not get there'); fresh = new Set((await F.T(MEASURE, { touch, w: to[0], pan: PAN, view: false, rules: R16 })).violations.filter(v => v.severity !== 'info').map(key)); } catch (e) { z.freshNote = 'the same state could not be opened on a fresh page at the new size: ' + String(e.message).split('\n')[0]; }
    for (const v of m.violations) if (v.severity !== 'info') z.violations.push({ rule: 'resize', after: v.rule, severity: v.severity, path: v.path, text: v.text, box: v.box, detail: `after ${z.from} → ${z.to}, rule ${v.rule}: ${v.detail}`, n: v.n, ...(fresh ? { fresh: fresh.has(key(v)) } : {}) });
  } catch (e) { z.why = String(e.message).split('\n')[0]; }
  finally { if (S) await S.close(); if (F) await F.close(); }
  z.seconds = Math.round((now() - t0) / 100) / 10; if (stopped) return; keepStep(z); tried++; if (z.reached) got++;
  const c = { must: 0, should: 0 }; for (const v of z.violations) c[v.severity]++; console.log(`${clock()}  resize ${name.padEnd(28)} ` + (z.reached ? `must ${String(c.must).padStart(2)}  should ${String(c.should).padStart(2)}  canvas ${z.canvas ? z.canvas.css.join('x') + (z.canvas.fills ? ' fills' : ' DOES NOT FILL') + ', shape ' + z.canvas.shape : 'missing'}` : `unreached: ${z.why}`));
}

// A stop from outside (Ctrl-C, kill) or a browser that has gone ends the run where it is: the state that was cut short is
// not counted, the report keeps what was finished, and nothing is marked unreached that was never tried.
let code = 0, stopped = '', tried = 0, got = 0;
const halt = why => { if (stopped) return; stopped = why; if (browser) browser.close().catch(() => { }); };
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => halt('stopped by ' + sig));
try {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  browser.on('disconnected', () => halt('the browser has gone'));
  console.log(`check_layout: ${URL}   sizes: ${sizes.map(s => s.name).join(' ')}   states: ${states.length}${doResize ? ' + resize' : ''}   out: ${out}`);
  for (const size of sizes) {
    for (const ar of AREAS) {
      const L = states.filter(s => s.area === ar); if (!L.length || stopped) continue; let S = null;
      for (const st of L) {
        let r; if (stopped) break;
        if (!S) try { S = await open(size); if (!env) env = await S.T(() => ({ userAgent: navigator.userAgent, fonts: { Mukta: document.fonts.check('16px Mukta'), 'Rozha One': document.fonts.check('16px "Rozha One"') }, places: document.querySelectorAll('#list li').length })); } catch (e) { S = null; r = { size: size.name, state: st.name, area: st.area, reached: false, view: null, found: [], notes: [], seconds: 0, why: String(e.message).split('\n')[0] }; }
        if (S) r = await runState(S, size, st);
        if (stopped) break;
        keep(r); tried++; if (r.reached) got++; console.log(line(r));
        if (!r.reached && S) { await S.close(); S = null; }   // whatever went wrong, the next state starts on a fresh page
      }
      if (S) await S.close();
    }
    save(false); if (stopped) break;
  }
  if (stopped) { console.log(`\n${stopped}: the run ends here. The report holds what was finished: ${path.join(out, 'report.json')}`); code = 2; }
  else {
  if (doResize) {
    const home = async S => { await STATES[0].go(S); };
    if (!onlyArea || onlyArea === 'map') await resizeStep('home 390x780 to 780x390', 'map', [390, 780], [780, 390], true, home);
    if (!onlyArea || onlyArea === 'walk') await resizeStep('walk 390x780 to 780x390', 'walk', [390, 780], [780, 390], true, tajTour);
    if (!onlyArea || onlyArea === 'map') await resizeStep('home 768x1024 to 1024x768', 'map', [768, 1024], [1024, 768], true, home);
  }
  const rep = save(true), s = rep.summary;
  console.log(`\n${runs.length ? 'with what the report already held: ' : ''}${s.must} must, ${s.should} should, ${s.info} info` + (s.unreached.length ? `; ${s.unreached.length} state${s.unreached.length > 1 ? 's' : ''} not reached (listed in the report with the reason)` : '') + `   report: ${path.join(out, 'report.json')}`);
  for (const [k, v] of Object.entries(s.byRule).sort((a, b) => b[1].must - a[1].must || b[1].should - a[1].should)) console.log(`  ${k.padEnd(11)} must ${String(v.must).padStart(3)}  should ${String(v.should).padStart(3)}  info ${String(v.info).padStart(3)}`);
  if (env && !(env.fonts.Mukta && env.fonts['Rozha One'])) console.log('  note: the web fonts of the page did not load here, so every width was measured with the fallback fonts');
  if (tried && !got) console.log('  nothing could be reached in this run: is the page being served at ' + base + '?');
  code = stopped ? 2 : s.must ? 1 : tried && !got ? 2 : 0;
  }
} catch (e) { console.error('check_layout could not run: ' + (e && e.stack || e)); try { save(false); } catch { } code = 2; }
finally { if (browser) await browser.close().catch(() => { }); }
process.exit(code);
