'use strict';
/* =====================================================================
   Personal tracker
   Home → sit down for a session (paste videos, playlists, books) → the
   session plan → work through it → progress is remembered for next time.
   Tracks hold topics and units; the Planner spreads them over your days.
   Everything runs locally. No AI: the planners are plain arithmetic.
   ===================================================================== */

/* ---------------- utilities ---------------- */
const KEY = 'personal-tracker-v1', OLD_KEYS = ['placement-map-v2', 'placement-map-v1'], BASE_TITLE = 'Personal tracker';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 9);
const iso = d => d.toISOString().slice(0, 10);
const today = () => iso(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4));
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const days = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
const dfmt = (s, o) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { ...o, timeZone: 'UTC' });
const fmt = s => s ? dfmt(s, { day: 'numeric', month: 'short' }) : '';
const long = s => dfmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
const short = s => dfmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dow = s => (new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7; // Mon = 0
const mondayOf = s => addDays(s, -dow(s));
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const hrs = m => { m = Math.round(m || 0); if (m < 60) return m + 'm'; const h = Math.floor(m / 60), r = m % 60; return r ? `${h}h ${r}m` : `${h}h`; };
const tclock = s => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const parseClock = t => { const p = String(t || '').trim().split(':').map(Number); if (!p.length || p.some(isNaN)) return null; return p.reduce((a, x) => a * 60 + x, 0); };
const hhmm = ts => new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const relDay = s => { const n = days(today(), s); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? `${-n} days ago` : n < 7 ? short(s) : fmt(s); };
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const COLORS = ['#8B8CFF', '#4CC2F0', '#3ECF8E', '#F5B84D', '#F16A7F', '#2DD4BF', '#C084FC', '#FB923C'];
const RECOLOR = { '#4C8DF6': '#38BDF8', '#A56BE8': '#8B5CF6', '#3DBE8B': '#34D399', '#E8A33D': '#FBBF24', '#E8647C': '#FB7185', '#45B8C4': '#2DD4BF', '#2F6FED': '#38BDF8', '#8A4FD3': '#8B5CF6', '#1E8A5A': '#34D399', '#C27A0E': '#FBBF24' };
const KINDS = { course: ['Course', 'Lecture'], playlist: ['Playlist', 'Video'], book: ['Book', 'Chapter'], project: ['Project', 'Step'], practice: ['Practice', 'Problem set'], other: ['Other', 'Part'] };
const WEIGHTS = [[1, 'Low'], [2, 'Normal'], [3, 'High'], [5, 'Top']];
const BREAKS = [['0/0', 'No breaks'], ['25/5', '5 min every 25'], ['50/10', '10 min every 50'], ['90/15', '15 min every 90']];

/* icons (stroke, 24 grid) */
const ICONS = {
  home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  later: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  map: '<path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z"/><path d="M8 2v16M16 6v16"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  board: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/>',
  timeline: '<path d="M3 6h10M7 12h13M5 18h9"/>',
  log: '<path d="M12 20V10M18 20V4M6 20v-4"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  video: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
  code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  task: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 12l2 2 4-4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  spark: '<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>', right: '<path d="M9 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  coffee: '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M6 2v2M10 2v2M14 2v2"/>',
  chair: '<path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3"/><path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z"/><path d="M5 18v2M19 18v2"/>',
  skip: '<path d="M5 4l10 8-10 8z"/><path d="M19 5v14"/>',
};
const ic = (n, s = 16) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* links */
const URL_SRC = String.raw`(?:https?:\/\/|file:\/\/\/?|www\.)[^\s<>"'\]]+|\b[a-zA-Z]:\\[^\s<>"'|?*]+`;
const urlRe = () => new RegExp(URL_SRC, 'g');
function normUrl(u) {
  u = String(u).trim().replace(/^["']|["']$/g, '').replace(/[.,;:!?]+$/, '');
  if (u.endsWith(')') && !u.includes('(')) u = u.slice(0, -1);
  if (/^(https?|file):/i.test(u)) return u;
  if (/^[a-z]:[\\/]/i.test(u)) return 'file:///' + u.replace(/\\/g, '/');
  return 'https://' + u;
}
function prettyUrl(u) {
  try {
    const x = new URL(u);
    if (x.protocol === 'file:') return decodeURIComponent(x.pathname.split('/').pop() || x.pathname);
    if (/youtu/.test(x.hostname)) return 'YouTube' + (x.searchParams.get('list') && !x.searchParams.get('v') ? ' playlist' : ' video');
    const p = decodeURIComponent(x.pathname.replace(/\/$/, '')), h = x.hostname.replace(/^www\./, '');
    return p ? h + (p.length > 34 ? '/…' + p.slice(-26) : p) : h;
  } catch (e) { return u; }
}
const linkLabel = l => l.title || prettyUrl(l.url);
const linkIcon = u => /youtu\.?be/i.test(u) ? 'video' : /github\.com/i.test(u) ? 'code' : /\.pdf($|\?)/i.test(u) ? 'book' : /^file:/i.test(u) ? 'file' : 'link';
const notesLinks = s => (String(s || '').match(urlRe()) || []).map(u => ({ id: 'n:' + u, title: '', url: normUrl(u), fromNotes: true }));
const linksOf = o => { if (!o) return []; const seen = new Set(), out = []; [...(o.links || []), ...notesLinks(o.notes)].forEach(l => { if (!seen.has(l.url)) { seen.add(l.url); out.push(l); } }); return out; };
const linkChip = l => `<a class="lk" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" title="${esc(l.url)}">${ic(linkIcon(l.url), 13)}<span>${esc(linkLabel(l))}</span></a>`;
const linkIcons = o => linksOf(o).slice(0, 3).map(l => `<a class="lki" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" title="${esc(linkLabel(l))}">${ic(linkIcon(l.url), 14)}</a>`).join('');
function parseCapture(text) {
  const links = [];
  let title = String(text).replace(urlRe(), m => { links.push({ id: uid(), title: '', url: normUrl(m) }); return ' '; }).replace(/\s+/g, ' ').trim();
  if (!title && links.length) title = prettyUrl(links[0].url);
  return { title, links };
}
const ytParse = raw => {
  let u; try { u = new URL(/^https?:/i.test(raw) ? raw : 'https://' + raw); } catch (e) { return null; }
  const h = u.hostname.replace(/^(www|m|music)\./, ''); if (!['youtube.com', 'youtu.be'].includes(h)) return null;
  let v = h === 'youtu.be' ? u.pathname.slice(1).split('/')[0] : u.searchParams.get('v');
  const m = u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/); if (m) v = m[1];
  return { v: /^[\w-]{11}$/.test(v || '') ? v : null, list: u.searchParams.get('list'), t: +(u.searchParams.get('t') || '').replace(/s$/, '') || 0 };
};
const ytUrl = (vid, t, list) => 'https://www.youtube.com/watch?v=' + vid + (list ? '&list=' + list : '') + (t > 5 ? '&t=' + Math.floor(t) + 's' : '');
const isFileLike = s => /^file:/i.test(s) || /^[a-z]:[\\/]/i.test(s) || /\.pdf(\?|$)/i.test(s);

/* ---------------- data ---------------- */
const defSettings = () => ({ cap: [240, 240, 240, 240, 240, 300, 300], over: {}, focus: 50, speed: 1, vmult: 1.25, brk: '50/10', sit: 120, lastPid: '' });
const mk = (pid, parent, title, o = {}) => ({ id: uid(), pid, parent, title, notes: '', status: 'todo', start: '', due: '', est: 0, created: today(), links: [], priority: '', time: '', rep: '', until: '', hist: [], later: false, wake: '', plan: '', after: '', vid: '', secs: 0, pos: 0, pages: 0, p0: 1, at: 0, ...o });
const mkP = (name, o = {}) => ({ id: uid(), name, color: COLORS[S.projects.length % COLORS.length], start: today(), end: '', notes: '', parent: null, links: [], kind: 'other', weight: 2, unit: 45, chunk: 90, mpp: 2.5, paused: false, ...o });
function seed() {
  const t = today(), P = (name, kind, color, w) => ({ id: uid(), name, kind, color, start: t, end: addDays(t, w * 7), notes: '', parent: null, links: [], weight: 2, unit: 45, chunk: 90, mpp: 2.5, paused: false });
  const ps = [P('DSA', 'playlist', COLORS[0], 16), P('System design', 'book', COLORS[1], 12), P('Core CS', 'course', COLORS[2], 8)], items = [];
  const T = (p, title, subs = []) => { const x = mk(p.id, null, title); items.push(x); subs.forEach(n => items.push(mk(p.id, x.id, n))); };
  T(ps[0], 'Arrays and hashing', ['Lecture 1', 'Lecture 2']); T(ps[2], 'OOPs, OS, DBMS, CN revision', ['OOPs', 'OS', 'DBMS', 'CN']);
  return { v: 3, settings: defSettings(), projects: ps, items, logs: [], timer: null, session: null, sessions: [] };
}
function migrate(d) {
  if (!d || !Array.isArray(d.projects)) return null;
  if (!d.v || d.v < 2) {
    const items = [];
    d.projects.forEach(p => (p.milestones || []).forEach(m => items.push(mk(p.id, null, m.text, { id: m.id, status: m.done ? 'done' : 'todo' }))));
    d = { v: 2, projects: d.projects.map(({ milestones, ...p }) => p), items, logs: (d.logs || []).map(l => ({ ...l, iid: null })), timer: null };
  }
  d.v = 3;
  d.settings = { ...defSettings(), ...(d.settings || {}) };
  if (!Array.isArray(d.settings.cap) || d.settings.cap.length !== 7) d.settings.cap = defSettings().cap;
  d.settings.over = d.settings.over || {};
  d.logs = d.logs || []; d.items = d.items || []; d.sessions = d.sessions || []; d.session = d.session || null; d.timer = null; delete d.days;
  d.projects.forEach((p, n) => {
    p.color = RECOLOR[p.color] || p.color || COLORS[n % COLORS.length];
    Object.entries({ links: [], parent: null, kind: 'other', weight: 2, unit: 45, chunk: 90, mpp: 2.5, paused: false, notes: '', start: '', end: '' }).forEach(([k, v]) => { if (p[k] == null) p[k] = v; });
  });
  const base = mk(null, null, '');
  d.items.forEach(i => Object.keys(base).forEach(k => { if (i[k] == null) i[k] = Array.isArray(base[k]) ? [] : k === 'id' ? uid() : base[k]; }));
  return d;
}
function local() { for (const k of [KEY, ...OLD_KEYS]) { try { const d = migrate(JSON.parse(localStorage.getItem(k))); if (d) return d; } catch (e) {} } return null; }

let S = local() || seed(), serverMode = false, saveT, ver = 0;
let ui = { v: 'home', pid: null, sel: null, run: false, modal: null };
const setStatus = t => { window.__status = t; const e = $('#status'); if (e) e.textContent = t; };
function save() {
  ver++;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  if (!serverMode) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S) })
    .then(r => { if (!r.ok) throw 0; setStatus('Saved to data.json'); }).catch(() => setStatus('Save failed. Is the start script running?')), 250);
}
const api = (u, body) => {
  if (!serverMode) return Promise.reject(new Error('Run the app with the start script to look up videos and files.'));
  return fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Lookup failed'); return j; });
};

/* lookups */
const item = id => S.items.find(i => i.id === id), proj = id => S.projects.find(p => p.id === id);
const kids = id => S.items.filter(i => i.parent === id);
const openKids = id => kids(id).filter(k => k.status !== 'done');
const nDone = l => l.filter(x => x.status === 'done').length;
const spentOwn = id => sum(S.logs.filter(l => l.iid === id), l => l.mins);
const spent = i => { const ids = [i.id, ...kids(i.id).map(k => k.id)]; return sum(S.logs.filter(l => ids.includes(l.iid)), l => l.mins); };
const kidsP = id => S.projects.filter(p => p.parent === id);
const pdesc = id => [id, ...kidsP(id).flatMap(c => pdesc(c.id))];
const ppath = p => p.parent && proj(p.parent) ? ppath(proj(p.parent)) + ' / ' + p.name : p.name;
const ordered = (par = null, d = 0) => S.projects.filter(p => (p.parent || null) === par).flatMap(p => [{ p, d }, ...ordered(p.id, d + 1)]);
const popts = sel => ordered().map(({ p, d }) => `<option value="${p.id}" ${sel === p.id ? 'selected' : ''}>${'– '.repeat(d)}${esc(p.name)}</option>`).join('');
const projPct = id => { const ids = pdesc(id), a = S.items.filter(i => ids.includes(i.pid) && !kids(i.id).length); return a.length ? Math.round(100 * nDone(a) / a.length) : 0; };
const colorOf = i => (proj(i && i.pid) || { color: '#6b6b76' }).color;
const tname = i => { const p = proj(i.pid); return p ? p.name : 'Inbox'; };
const crumb = i => { const par = i.parent && item(i.parent); return tname(i) + (par ? ' · ' + par.title : ''); };
const loggedOn = (ds, iid) => sum(S.logs.filter(l => l.date === ds && (!iid || l.iid === iid)), l => l.mins);
const inboxItems = () => S.items.filter(i => !i.pid && !i.parent && i.status !== 'done' && !i.later && !i.due && !i.plan);
const laterItems = () => S.items.filter(i => i.later && i.status !== 'done');
const capOf = ds => { const o = S.settings.over[ds]; return o != null ? o : S.settings.cap[dow(ds)]; };
let toastT;
function toast(msg) { let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; document.body.appendChild(e); } e.textContent = msg; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }

/* ---------------- work left in a unit ---------------- */
const spd = () => +S.settings.speed || 1, vm = () => +S.settings.vmult || 1.25;
const vMins = secs => secs / 60 / spd() * vm();
const mppOf = (i, P) => ((P ? P[i.pid] : proj(i.pid)) || {}).mpp || 2.5;
const kindOf = i => i.vid ? 'video' : i.pages ? 'book' : 'task';
const KIC = { video: 'video', book: 'book', task: 'task', break: 'coffee', topic: 'list' };
function needOf(i, P, spentBy) {
  if (i.vid && i.secs) return Math.max(1, vMins(i.secs - (i.pos || 0)));
  if (i.pages) return Math.max(1, (i.pages - (i.at || 0)) * mppOf(i, P));
  const u = ((P ? P[i.pid] : proj(i.pid)) || {}).unit || 30;
  return i.est ? Math.max(10, i.est - (spentBy ? spentBy[i.id] || 0 : spentOwn(i.id))) : u;
}
const topicNeed = t => { const k = openKids(t.id); return k.length ? sum(k, x => needOf(x)) : needOf(t); };
const progOf = i => { if (i.status === 'done') return 1; if (i.vid && i.secs) return (i.pos || 0) / i.secs; if (i.pages) return (i.at || 0) / i.pages; const k = kids(i.id); return k.length ? nDone(k) / k.length : 0; };
const progText = i => i.vid && i.secs ? `${tclock(i.pos)} / ${tclock(i.secs)}` : i.pages ? `p ${i.p0 + (i.at || 0)}${i.at ? '' : ''} of ${i.p0 + i.pages - 1}` : kids(i.id).length ? `${nDone(kids(i.id))}/${kids(i.id).length}` : '';
function advance(i, from, mins) {
  if (i.vid && i.secs) return Math.min(i.secs, Math.round((from + mins * 60 * spd() / vm()) / 5) * 5);
  if (i.pages) return Math.min(i.pages, from + Math.max(1, Math.floor(mins / mppOf(i))));
  return null;
}
const posOf = i => i.vid ? i.pos || 0 : i.pages ? i.at || 0 : null;

/* =====================================================================
   LONG-RANGE PLANNER (over days)
   1. Pinned ("do on") items, timed items and repeats land on their date.
   2. Items with a deadline are scheduled just in time, with a 2-day buffer.
   3. Tracks with a finish date get their fair daily share (pace).
   4. Remaining time goes to tracks by priority, in each track's order.
   ===================================================================== */
function plan(o = {}) {
  const t = today(), H = o.horizon || 366, items = o.items || S.items, projects = o.projects || S.projects;
  const P = {}, byId = {}, kidsOf = {}, spentBy = {};
  projects.forEach(p => { P[p.id] = p; });
  items.forEach(i => { byId[i.id] = i; if (i.parent) (kidsOf[i.parent] = kidsOf[i.parent] || []).push(i); });
  S.logs.forEach(l => { if (l.iid) spentBy[l.iid] = (spentBy[l.iid] || 0) + l.mins; });
  const loggedToday = sum(S.logs.filter(l => l.date === t), l => l.mins);
  const openKid = i => (kidsOf[i.id] || []).some(k => k.status !== 'done');
  const ok = i => i.status !== 'done' && !i.later && !openKid(i);
  const tp = i => P[i.pid] || {};
  const rem = {}, fixed = [], dl = [], seqs = {}, rem0 = {};
  items.forEach(i => {
    if (!ok(i)) return;
    rem[i.id] = Math.round(needOf(i, P, spentBy));
    if (i.plan || i.rep || (i.time && i.due)) fixed.push(i); else if (i.due) dl.push(i);
  });
  dl.sort((a, b) => a.due.localeCompare(b.due));
  const isFixed = new Set(fixed.map(i => i.id)), rank = i => i.status === 'doing' ? 0 : i.priority === 'high' ? 1 : 2;
  projects.forEach(p => {
    if (p.paused) return;
    const s = items.filter(i => i.pid === p.id && !i.parent).flatMap(i => [...(kidsOf[i.id] || []), i]).filter(i => rem[i.id] > 0 && !isFixed.has(i.id));
    s.sort((a, b) => rank(a) - rank(b));
    if (s.length) { seqs[p.id] = s; rem0[p.id] = sum(s, i => rem[i.id]); }
  });
  const capA = [], cntA = [0];
  for (let k = 0; k <= H; k++) { let c = capOf(addDays(t, k)); if (k === 0) c = Math.max(0, c - loggedToday); capA.push(c); cntA.push(cntA[k] + (c > 0 ? 1 : 0)); }
  const capDays = (k, e) => e < k ? 0 : Math.max(1, cntA[Math.min(e, H) + 1] - cntA[k]);
  const out = [], finish = {}, itemEnd = {}, debt = {}, firstDay = {};
  let total = sum(Object.keys(rem), id => rem[id]);
  for (let k = 0; k <= H && total > 0; k++) {
    const d = addDays(t, k), day = { d, cap: capA[k], used: 0, list: [] }, usedT = {}, usedI = {};
    let left = capA[k];
    const add = (i, m, why) => {
      m = Math.round(Math.min(m, rem[i.id])); if (m <= 0) return 0;
      rem[i.id] -= m; total -= m; left -= m; day.used += m;
      usedT[i.pid] = (usedT[i.pid] || 0) + m; usedI[i.id] = (usedI[i.id] || 0) + m; debt[i.pid] = (debt[i.pid] || 0) - m;
      const ex = day.list.find(x => x.iid === i.id); if (ex) ex.mins += m; else day.list.push({ iid: i.id, pid: i.pid, mins: m, why });
      if (!firstDay[i.id]) firstDay[i.id] = d;
      if (rem[i.id] <= 0) itemEnd[i.id] = d;
      if (i.pid) finish[i.pid] = d;
      return m;
    };
    fixed.forEach(i => { const fd = i.plan || i.due; if (rem[i.id] > 0 && fd && (fd === d || (k === 0 && fd < t))) add(i, rem[i.id], 'fixed'); });
    for (const i of dl) {
      if (rem[i.id] <= 0 || (i.after && i.after > d)) continue;
      const di = days(t, i.due);
      if (di <= k) { add(i, rem[i.id], 'due'); continue; }
      if (left < 15) continue;
      const cd = capDays(k, di), ch = tp(i).chunk || 90;
      if (cd <= Math.ceil(rem[i.id] / ch) + 2) add(i, Math.min(left, Math.max(Math.ceil(rem[i.id] / cd), Math.min(rem[i.id], ch))), 'due');
    }
    const pull = (pid, amt, why) => {
      let got = 0; const ch = P[pid].chunk || 90;
      for (const i of seqs[pid]) {
        if (got >= amt || left < 15) break;
        if (rem[i.id] <= 0 || (i.after && i.after > d)) continue;
        const room = ch - (usedI[i.id] || 0); if (room < 15) continue;
        const m = Math.min(rem[i.id], room, left); if (m < 15 && m < rem[i.id]) break;
        got += add(i, m, why);
      }
      return got;
    };
    const seqRem = pid => sum(seqs[pid], i => Math.max(0, rem[i.id]));
    if (left >= 15) {
      const act = Object.keys(seqs).filter(id => P[id].end && P[id].end >= d && seqRem(id) > 0).sort((a, b) => P[a].end.localeCompare(P[b].end));
      const q = act.map(id => seqRem(id) / capDays(k, days(t, P[id].end))), tot = sum(q, x => x), sc = Math.min(1, left / (tot || 1));
      act.forEach((id, n) => { debt[id] = (debt[id] || 0) + q[n] * sc; if (debt[id] >= 15) pull(id, debt[id], 'pace'); });
      const cand = new Set(Object.keys(seqs));
      while (left >= 15 && cand.size) {
        let best = null, bv = Infinity;
        cand.forEach(id => { const v = (usedT[id] || 0) / (P[id].weight || 2); if (v < bv || (v === bv && (P[id].end || '9') < (P[best].end || '9'))) { bv = v; best = id; } });
        if (!pull(best, 1, 'fill')) cand.delete(best);
      }
    }
    out.push(day);
  }
  while (out.length < 15) { const k = out.length, d = addDays(t, k); out.push({ d, cap: capA[k] != null ? capA[k] : capOf(d), used: 0, list: [] }); }
  const unfinished = {}; Object.keys(seqs).forEach(id => { if (sum(seqs[id], i => Math.max(0, rem[i.id])) > 0) unfinished[id] = true; });
  return { days: out, finish, itemEnd, firstDay, rem0, unfinished, rem };
}
let memo = null;
const getPlan = () => { const k = ver + '|' + today(); if (!memo || memo.k !== k) memo = { k, r: plan() }; return memo.r; };
const why = w => ({ fixed: 'Pinned', due: 'Deadline', pace: 'On pace' }[w] || '');

function trackStats(p, pl) {
  const all = S.items.filter(i => i.pid === p.id), leaves = all.filter(i => !all.some(k => k.parent === i.id));
  const done = nDone(leaves), remM = pl.rem0[p.id] || 0, fin = pl.unfinished[p.id] ? null : pl.finish[p.id] || (remM ? null : '');
  let status = 'none', late = 0, need = 0, getting = 0;
  if (p.paused) status = 'paused';
  else if (!remM) status = leaves.length ? 'done' : 'empty';
  else if (!fin) status = 'never';
  else if (p.end) {
    late = days(p.end, fin); status = late > 0 ? 'late' : 'ok';
    const t = today(); let cd = 0, cf = 0;
    for (let d = t; d <= p.end && cd < 800; d = addDays(d, 1)) if (capOf(d) > 0) cd++;
    for (let d = t; d <= fin && cf < 800; d = addDays(d, 1)) if (capOf(d) > 0) cf++;
    need = remM / Math.max(1, cd); getting = remM / Math.max(1, cf);
  }
  return { total: leaves.length, done, remM, fin, status, late, need, getting, pct: leaves.length ? Math.round(100 * done / leaves.length) : 0 };
}
const badge = st => ({
  ok: `<span class="badge ok">On track</span>`, late: `<span class="badge bad">${st.late} days late</span>`, never: `<span class="badge bad">Not within a year</span>`,
  paused: `<span class="badge">Paused</span>`, done: `<span class="badge ok">Complete</span>`, empty: `<span class="badge">No units yet</span>`, none: `<span class="badge">No deadline</span>`,
}[st.status]);

/* =====================================================================
   SESSION PLANNER (one sitting)
   Work time = sitting time minus breaks. Resources you chose share it
   equally unless you set their minutes; a resource takes no more than it
   needs. Each share becomes concrete targets: "watch 12:30 → 41:10",
   "read pp 45 → 62". Long blocks are split around breaks.
   ===================================================================== */
const brkCfg = () => { const [e, l] = String(S.settings.brk || '0/0').split('/').map(Number); return { every: e || 0, len: l || 0 }; };
const unitsOf = i => { const k = openKids(i.id); return k.length ? k : i.status === 'done' ? [] : [i]; };
function buildSession(len, res) {
  const { every, len: bl } = brkCfg();
  const nb = every ? Math.max(0, Math.ceil(len / (every + bl)) - 1) : 0;
  let W = Math.max(5, len - nb * bl);
  const R = res.map(r => { const i = item(r.iid); return i ? { r, i, units: unitsOf(i), need: Math.round(sum(unitsOf(i), needOf)), a: 0 } : null; }).filter(Boolean);
  R.forEach(x => { if (x.r.lock != null) { x.a = Math.min(x.need, Math.max(0, x.r.lock)); W -= x.a; } });
  let free = R.filter(x => x.r.lock == null && x.need > 0), budget = Math.max(0, W);
  while (free.length && budget > 0.5) {
    const share = budget / free.length, next = [];
    free.forEach(x => { const g = Math.min(share, x.need - x.a); x.a += g; budget -= g; if (x.need - x.a > 0.5) next.push(x); });
    if (next.length === free.length) break; free = next;
  }
  const pieces = [];
  R.forEach(x => {
    let a = Math.round(x.a); x.a = a;
    for (const u of x.units) { if (a < 3) break; const m = Math.min(Math.round(needOf(u)), a); if (m <= 0) continue; pieces.push({ i: u, mins: m, res: x.r.iid }); a -= m; }
  });
  const steps = []; let since = 0;
  const brk = () => { if (steps.length && steps[steps.length - 1].kind !== 'break') steps.push({ kind: 'break', mins: bl, st: 'todo' }); since = 0; };
  const cursor = {};
  pieces.forEach(p => {
    let rem = p.mins; const k = kindOf(p.i);
    while (rem > 0) {
      let room = every ? every - since : Infinity;
      if (every && room < 8) { brk(); room = every; }
      const m = rem <= room + 10 ? rem : room;
      const from = cursor[p.i.id] != null ? cursor[p.i.id] : posOf(p.i), to = advance(p.i, from, m);
      steps.push({ iid: p.i.id, kind: k, mins: m, from, to, st: 'todo' }); cursor[p.i.id] = to;
      rem -= m; since += m;
      if (rem > 0) brk();
    }
  });
  const left = R.filter(x => x.need - x.a > 2).map(x => ({ i: x.i, left: x.need - x.a }));
  return { steps, R, left, work: sum(steps.filter(s => s.kind !== 'break'), s => s.mins), total: sum(steps, s => s.mins) };
}
function stepText(st, i) {
  if (!i) return '';
  if (st.kind === 'video') return st.to >= i.secs && st.from === 0 ? `Watch all of it (${tclock(i.secs)})` : `Watch ${tclock(st.from)} → ${st.to >= i.secs ? 'the end' : tclock(st.to)}`;
  if (st.kind === 'book') return `Read pp ${i.p0 + st.from} → ${i.p0 + st.to - 1}${st.to >= i.pages ? ' (end)' : ''}`;
  return `${hrs(st.mins)} on it`;
}

/* ---------------- repeating items ---------------- */
function stepDue(k, b) {
  if (k === 'daily') return addDays(b, 1); if (k === 'weekly') return addDays(b, 7);
  if (k === 'weekdays') { let n = addDays(b, 1); while (dow(n) > 4) n = addDays(n, 1); return n; }
  const d = new Date(b + 'T00:00:00Z'), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m, Math.min(+b.slice(8), last))));
}
function complete(i) {
  const t = today();
  if (!i.rep) { i.status = 'done'; i.doneOn = t; i.plan = ''; if (i.vid) i.pos = i.secs; if (i.pages) i.at = i.pages; return; }
  (i.hist = i.hist || []).push(t);
  let n = stepDue(i.rep, i.due || t), g = 0; while (n <= t && g++ < 400) n = stepDue(i.rep, n);
  if (i.until && n > i.until) { i.status = 'done'; i.doneOn = t; return; }
  if (i.start && i.due) i.start = addDays(i.start, days(i.due, n));
  i.due = n; i.status = 'todo'; i.plan = ''; kids(i.id).forEach(k => { k.status = 'todo'; });
}
function toggleDone(i) { if (i.status === 'done') { i.status = 'todo'; i.doneOn = ''; } else complete(i); }
function syncParent(i) { const p = i.parent && item(i.parent); if (!p) return; const k = kids(p.id); if (k.length && k.every(x => x.status === 'done') && p.status !== 'done') { p.status = 'done'; p.doneOn = today(); } else if (k.some(x => x.status !== 'done') && p.status === 'done') { p.status = 'todo'; p.doneOn = ''; } }

/* =====================================================================
   VIEWS
   ===================================================================== */
const progBar = i => { const p = progOf(i); return p > 0 && p < 1 ? `<span class="pbar" title="${Math.round(p * 100)}%"><i style="width:${Math.round(p * 100)}%"></i></span>` : ''; };
function row(i, o = {}) {
  const k = kids(i.id), t = today(), late = i.due && i.status !== 'done' && i.due < t, run = S.session && S.session.steps.some(s => s.iid === i.id && s.st === 'todo');
  const col = o.collapsible && k.length ? `<button class="ib caret" data-act="fold" data-i="${i.id}" aria-label="Show or hide units">${ic(ui.fold && ui.fold[i.id] ? 'right' : 'down', 14)}</button>` : '';
  const yt = i.vid ? `<a class="lki" href="${esc(ytUrl(i.vid, i.pos))}" target="_blank" rel="noopener noreferrer" title="Open on YouTube${i.pos ? ' at ' + tclock(i.pos) : ''}">${ic('video', 14)}</a>` : '';
  return `<div class="row ${i.status} ${ui.sel === i.id ? 'sel' : ''} ${o.ind ? 'ind' : ''}" style="--c:${colorOf(i)}" draggable="true" data-act="sel" data-i="${i.id}" ${o.drop ? `data-drop="${i.id}"` : ''}>
  ${col}<button class="chk" data-act="done" data-i="${i.id}" aria-label="Toggle done">${i.status === 'done' ? ic('check', 12) : ''}</button>
  <div class="tt"><span class="t">${esc(i.title)}</span>${o.track ? `<span class="tk">${esc(crumb(i))}</span>` : ''}</div>
  ${progBar(i)}${yt}${i.vid ? '' : linkIcons(i)}
  ${i.vid && i.secs ? `<span class="chip">${i.pos && i.status !== 'done' ? tclock(i.pos) + ' / ' : ''}${tclock(i.secs)}</span>` : ''}${i.pages ? `<span class="chip">${i.at && i.status !== 'done' ? 'p' + (i.p0 + i.at) + ' · ' : ''}${i.pages}p</span>` : ''}
  ${k.length ? `<span class="chip">${nDone(k)}/${k.length}</span>` : ''}${i.rep ? `<span class="chip">↻ ${i.rep}</span>` : ''}${i.priority === 'high' ? '<span class="chip warn">High</span>' : ''}${i.plan && i.status !== 'done' ? `<span class="chip acc">${relDay(i.plan)}</span>` : ''}${i.due ? `<span class="chip ${late ? 'bad' : ''}">${late ? 'was due ' : 'due '}${fmt(i.due)}${i.time ? ' ' + i.time : ''}</span>` : ''}${i.est && !i.vid && !i.pages ? `<span class="chip">${hrs(i.est)}</span>` : ''}
  ${o.topic && !i.parent ? `<button class="btn xs ghost" data-act="wizard" data-p="${i.pid}" data-topic="${i.id}" title="Add videos or units to this topic">${ic('plus', 12)} Add</button>` : ''}
  ${i.status !== 'done' ? `<button class="ib play ${run ? 'on' : ''}" data-act="quick" data-i="${i.id}" aria-label="Start a session on this" title="Start a session on this">${ic('play', 13)}</button>` : ''}</div>`;
}
const head = (title, lede, right = '') => `<header class="vh"><div><h1>${title}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}</div>${right}</header>`;
const capture = (to, ph, extra = '') => `<form class="cap" data-form="add" data-to="${to}" ${extra}><textarea name="title" rows="1" placeholder="${esc(ph)}" required></textarea><button class="btn">Add</button></form>`;

/* ---------- Home ---------- */
function streak() { let n = 0, d = loggedOn(today()) ? today() : addDays(today(), -1); while (loggedOn(d) > 0 && n < 999) { n++; d = addDays(d, -1); } return n; }
const lastTouch = i => { const ids = [i.id, ...kids(i.id).map(k => k.id)]; return S.logs.filter(l => ids.includes(l.iid)).reduce((m, l) => l.date > m ? l.date : m, i.created || ''); };
function continueList() {
  const open = S.items.filter(i => i.status !== 'done' && !i.later);
  const started = open.filter(i => !openKids(i.id).length && ((i.vid && i.pos > 0) || (i.pages && i.at > 0) || i.status === 'doing'));
  const topics = open.filter(t => !t.parent && kids(t.id).length && openKids(t.id).length && kids(t.id).some(k => k.status === 'done' || k.pos > 0 || k.at > 0) && !started.some(s => s.parent === t.id));
  return [...started, ...topics].sort((a, b) => lastTouch(b).localeCompare(lastTouch(a))).slice(0, 6);
}
function homeView() {
  const t = today(), hr = new Date().getHours(), hi = hr < 5 ? 'Up late' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const wk = mondayOf(t), pl = getPlan(), s = S.session;
  const stats = `<div class="stats"><div><b>${hrs(loggedOn(t))}</b><span>today</span></div><div><b>${hrs(sum(S.logs.filter(l => l.date >= wk), l => l.mins))}</b><span>this week</span></div><div><b>${streak()}</b><span>day streak</span></div></div>`;
  let hero;
  if (s) { const st = s.steps[s.cur], i = st && item(st.iid); hero = `<section class="hero live"><div class="eyebrow">${ic('chair', 14)} Session in progress · step ${Math.min(s.cur + 1, s.steps.length)} of ${s.steps.length}</div><h2>${st ? st.kind === 'break' ? 'Break' : esc(i ? i.title : '') : 'All steps done'}</h2>${st && i ? `<div class="meta">${esc(stepText(st, i))} · <span class="tm"></span></div>` : ''}<div class="actions"><button class="btn acc big" data-act="srun">${ic('play')} Back to the session</button><button class="btn ghost" data-act="send">End session</button></div></section>`; }
  else hero = `<section class="hero"><div class="eyebrow">${ic('chair', 14)} Sit down</div><h2>How long are you sitting?</h2>
    <p class="meta">Paste the video, playlist or book you want to get through. You get a plan for this sitting with exact timestamps and pages, and it remembers where you stop for next time.</p>
    <div class="lenbtns">${[45, 60, 90, 120, 180].map(m => `<button class="btn big" data-act="sit" data-len="${m}">${m < 60 ? m + ' min' : m / 60 + (m === 60 ? ' hour' : ' hours')}</button>`).join('')}</div></section>`;
  const cont = continueList();
  const ccard = i => { const k = kids(i.id).length, nx = k ? openKids(i.id)[0] : null; return `<div class="cc2" style="--c:${colorOf(i)}"><div class="cct"><span class="kic">${ic(k ? 'list' : KIC[kindOf(i)], 14)}</span><div class="tt"><span class="t" data-act="sel" data-i="${i.id}">${esc(i.title)}</span><span class="tk">${esc(crumb(i))}</span></div></div>
    <div class="ccp"><span class="pbar big"><i style="width:${Math.round(progOf(i) * 100)}%"></i></span><span class="mute small">${nx ? 'Next: ' + esc(nx.title) : esc(progText(i))}</span></div>
    <div class="cca"><button class="btn sm acc" data-act="quick" data-i="${i.id}">${ic('play', 12)} ${hrs(Math.min(topicNeed(i), S.settings.focus || 50))}</button><button class="btn sm" data-act="sit" data-add="${i.id}">${ic('plus', 12)} Plan a session</button><span class="grow"></span><span class="mute small">${hrs(topicNeed(i))} left</span></div></div>`; };
  const sug = pl.days[0].list.filter(x => item(x.iid) && !cont.some(c => c.id === x.iid || c.id === item(x.iid).parent)).slice(0, 5);
  const tracks = ordered().filter(({ p }) => !p.parent).map(({ p }) => ({ p, st: trackStats(p, pl) }));
  const recent = (S.sessions || []).slice(-4).reverse();
  const nIn = inboxItems().length;
  return head(`<span class="eyebrow">${long(t)}</span>${hi}`, '', stats) + hero +
    (nIn ? `<div class="nudge">${ic('inbox')}<span><b>${nIn}</b> unsorted ${nIn === 1 ? 'thing' : 'things'} in your Inbox.</span><button class="btn sm" data-act="nav" data-v="inbox">Sort Inbox</button></div>` : '') +
    (cont.length ? `<section class="sec"><h3>Continue where you left off</h3><div class="cgrid">${cont.map(ccard).join('')}</div></section>` : '') +
    (sug.length ? `<section class="sec"><div class="sech"><h3>Your planner suggests for today</h3><button class="linkbtn" data-act="sit" data-addplan="1">Plan a session with these</button></div>${sug.map(x => { const i = item(x.iid); return `<div class="row slim" style="--c:${colorOf(i)}" data-act="sel" data-i="${i.id}"><span class="dot"></span><span class="kic">${ic(KIC[kindOf(i)], 13)}</span><div class="tt"><span class="t">${esc(i.title)}</span><span class="tk">${esc(crumb(i))}</span></div>${why(x.why) ? `<span class="chip warn">${why(x.why)}</span>` : ''}<span class="mins">${hrs(x.mins)}</span><button class="ib play" data-act="quick" data-i="${i.id}" title="Start a session on this">${ic('play', 13)}</button></div>`; }).join('')}</section>` : '') +
    (tracks.length ? `<section class="sec"><div class="sech"><h3>Tracks</h3><button class="linkbtn" data-act="nav" data-v="planner">Open planner</button></div><div class="mgrid">${tracks.map(({ p, st }) => `<button class="mt" style="--c:${p.color}" data-act="nav" data-v="project" data-p="${p.id}"><span class="mth"><span class="dot"></span><b>${esc(p.name)}</b>${badge(st)}</span><span class="meter"><i style="width:${st.pct}%"></i></span><span class="mute small">${st.done}/${st.total} done · ${hrs(st.remM)} left${st.fin ? ' · ~' + fmt(st.fin) : ''}</span></button>`).join('')}</div></section>` : '') +
    (recent.length ? `<section class="sec"><h3>Recent sessions</h3>${recent.map(r => `<div class="srow"><span class="mute">${relDay(r.date)}</span><b>${hrs(r.mins)}</b><span class="grow">${esc(r.done.map(d => d.title).slice(0, 3).join(' · ') || 'No steps finished')}</span></div>`).join('')}</section>` : '');
}

/* ---------- Inbox ---------- */
function inboxView() {
  const l = inboxItems(), loose = S.items.filter(i => !i.pid && !i.parent && i.status !== 'done' && !i.later && (i.due || i.plan));
  const irow = i => `<div class="irow" style="--c:${colorOf(i)}"><div class="tt" data-act="sel" data-i="${i.id}"><span class="t">${esc(i.title)}</span>${linksOf(i).length ? `<span class="links">${linksOf(i).slice(0, 3).map(linkChip).join('')}</span>` : ''}</div>
    <div class="iact"><button class="btn sm" data-act="today" data-i="${i.id}">Today</button>
    <label class="btn sm datebtn">Pick day<input type="date" data-f="plan" data-i="${i.id}" min="${today()}"></label>
    <select class="sm" data-move="${i.id}" aria-label="Move to a track"><option value="">Into a track…</option>${popts()}</select>
    <button class="btn sm" data-act="later" data-i="${i.id}">${ic('later', 13)} Later</button>
    <button class="ib red" data-act="deli" data-i="${i.id}" aria-label="Delete">${ic('x', 14)}</button></div></div>`;
  return head('Inbox', 'Everything new lands here first, so it does not hijack what you are doing. Once a day, decide for each one: do it today, pick a day, put it in a track, park it for later, or delete it.') +
    capture('inbox', 'Capture anything. A pasted link is saved as a link. One per line to add several.') +
    `<section class="sec">${l.length ? l.map(irow).join('') : '<div class="zero">Inbox is empty. Nothing is waiting for a decision.</div>'}</section>` +
    (loose.length ? `<section class="sec"><h3>Scheduled, not in a track</h3>${loose.map(i => row(i)).join('')}</section>` : '');
}

/* ---------- Later ---------- */
function laterView() {
  const l = laterItems(), paused = S.projects.filter(p => p.paused);
  const groups = [[null, 'No track'], ...ordered().map(({ p }) => [p.id, p.name])].map(([id, n]) => { const g = l.filter(i => (i.pid || null) === id); return g.length ? `<h3>${esc(n)}</h3>${g.map(i => `<div class="irow" style="--c:${colorOf(i)}"><div class="tt" data-act="sel" data-i="${i.id}"><span class="t">${esc(i.title)}</span>${linksOf(i).length ? `<span class="links">${linksOf(i).slice(0, 3).map(linkChip).join('')}</span>` : ''}</div>
    <div class="iact"><label class="small mute">Back on <input type="date" class="sm" data-f="wake" data-i="${i.id}" value="${i.wake || ''}" min="${addDays(today(), 1)}"></label>
    <button class="btn sm" data-act="back" data-i="${i.id}">Bring back</button><button class="btn sm" data-act="today" data-i="${i.id}">Today</button><button class="ib red" data-act="deli" data-i="${i.id}" aria-label="Delete">${ic('x', 14)}</button></div></div>`).join('')}` : ''; }).join('');
  return head('Later', 'Parked on purpose. Nothing here appears in your plans until you bring it back. Give it a date and it comes back by itself.') +
    capture('later', 'Park an idea, course or video for later…') +
    `<section class="sec">${groups || '<div class="zero">Nothing parked.</div>'}</section>` +
    (paused.length ? `<section class="sec"><h3>Paused tracks</h3>${paused.map(p => `<div class="irow" style="--c:${p.color}"><div class="tt" data-act="nav" data-v="project" data-p="${p.id}"><span class="t">${esc(p.name)}</span></div><div class="iact"><button class="btn sm" data-act="pause" data-p="${p.id}">Resume</button></div></div>`).join('')}</section>` : '');
}

/* ---------- Planner ---------- */
function plannerView() {
  const pl = getPlan(), cap = S.settings.cap, t = today();
  const tracks = ordered().map(({ p, d }) => ({ p, d, st: trackStats(p, pl) }));
  const tcard = ({ p, d, st }) => `<div class="tc ${p.paused ? 'paused' : ''}" style="--c:${p.color}">
    <div class="tch"><span class="dot"></span><button class="tn" data-act="nav" data-v="project" data-p="${p.id}">${d ? '<span class="mute">' + esc(ppath(proj(p.parent))) + ' / </span>' : ''}${esc(p.name)}</button><span class="kind">${KINDS[p.kind] ? KINDS[p.kind][0] : ''}</span>${badge(st)}</div>
    <div class="meter"><i style="width:${st.pct}%"></i></div>
    <div class="tcs"><span>${st.done}/${st.total} done</span><span>${hrs(st.remM)} left</span>${st.fin ? `<span>finishes ~${fmt(st.fin)}</span>` : ''}</div>
    ${st.status === 'late' || st.status === 'never' ? `<div class="warnline">Needs ~${hrs(st.need)} a day to finish by ${fmt(p.end)}, gets ~${hrs(st.getting)}. Raise its priority, add hours or move the date.</div>` : ''}
    <div class="tcc"><label>Finish by<input type="date" data-f="end" data-p="${p.id}" value="${p.end || ''}"></label>
    <label>Priority<select data-f="weight" data-p="${p.id}">${WEIGHTS.map(([w, n]) => `<option value="${w}" ${+p.weight === w ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <span class="grow"></span><button class="btn sm ghost" data-act="pause" data-p="${p.id}">${p.paused ? 'Resume' : 'Pause'}</button><button class="btn sm ghost" data-act="wizard" data-p="${p.id}">${ic('plus', 13)} Units</button></div></div>`;
  const D = pl.days.slice(0, 14), mx = Math.max(60, ...D.map(x => Math.max(x.cap, x.used)));
  const sessRow = s => { const i = item(s.iid); if (!i) return ''; return `<div class="row slim" style="--c:${colorOf(i)}" data-act="sel" data-i="${i.id}"><span class="dot"></span><div class="tt"><span class="t">${esc(i.title)}</span><span class="tk">${esc(crumb(i))}</span></div>${why(s.why) ? `<span class="chip">${why(s.why)}</span>` : ''}<span class="mins">${hrs(s.mins)}</span></div>`; };
  const drow = x => {
    const by = {}; x.list.forEach(s => { by[s.pid || ''] = (by[s.pid || ''] || 0) + s.mins; });
    const open = ui.pday === x.d;
    return `<div class="drow ${x.d === t ? 'is-today' : ''} ${open ? 'open' : ''}" data-act="pday" data-day="${x.d}">
      <div class="dl">${x.d === t ? 'Today' : short(x.d)}</div>
      <div class="dbar"><div class="dcap" style="width:${100 * x.cap / mx}%"></div>${Object.entries(by).map(([pid, m]) => `<i style="width:${100 * m / mx}%;background:${(proj(pid) || { color: '#6b6b76' }).color}" title="${esc((proj(pid) || { name: 'Inbox' }).name)} · ${hrs(m)}"></i>`).join('')}</div>
      <div class="dt ${x.used > x.cap ? 'bad' : ''}">${hrs(x.used)}<span class="mute"> / ${hrs(x.cap)}</span></div></div>
      ${open ? `<div class="dlist">${x.list.map(sessRow).join('') || '<p class="empty">Free day.</p>'}</div>` : `<div class="dmini">${x.list.slice(0, 4).map(s => { const i = item(s.iid); return i ? `<span style="--c:${colorOf(i)}">${esc(i.title)}</span>` : ''; }).join('')}${x.list.length > 4 ? `<em>+${x.list.length - 4}</em>` : ''}</div>`}`;
  };
  const lateItems = S.items.filter(i => i.due && i.due >= t && i.status !== 'done' && !i.later && pl.itemEnd[i.id] && pl.itemEnd[i.id] > i.due);
  const overdue = S.items.filter(i => i.due && i.due < t && i.status !== 'done' && !i.later && !i.rep).length, noTrack = inboxItems().length;
  return head('Planner', 'The long view. Set your hours and when each track should finish. The planner spreads the work over your days: pinned items and deadlines first, then enough of each track to keep it on pace, then the rest by priority.',
    `<button class="btn pri" data-act="wizard">${ic('spark')} Add a course, playlist or book</button>`) +
    `<section class="card"><div class="ch"><h3 class="m0">Hours you can give each day</h3><span class="mute small">${hrs(sum(cap, x => x))} a week</span></div>
    <div class="caps">${WD.map((w, k) => `<label><span>${w}</span><input type="number" min="0" max="16" step="0.5" data-capd="${k}" value="${+(cap[k] / 60).toFixed(2)}"></label>`).join('')}</div>
    <div class="tset">
      <label>Video playback speed<select data-set="speed">${[1, 1.25, 1.5, 1.75, 2].map(v => `<option ${+S.settings.speed === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Time for notes and pausing (× video length)<select data-set="vmult">${[1, 1.25, 1.5, 2].map(v => `<option ${+S.settings.vmult === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    </div></section>
    ${lateItems.length || noTrack || overdue ? `<div class="nudge warnbg">${ic('clock')}<span>${overdue ? `${overdue} overdue ${overdue === 1 ? 'item is' : 'items are'} planned first, today. ` : ''}${lateItems.length ? `${lateItems.length} ${lateItems.length === 1 ? 'item does' : 'items do'} not fit before ${lateItems.length === 1 ? 'its' : 'their'} deadline: ${lateItems.slice(0, 3).map(i => esc(i.title)).join(', ')}. ` : ''}${noTrack ? `${noTrack} Inbox ${noTrack === 1 ? 'item is' : 'items are'} not planned until you sort ${noTrack === 1 ? 'it' : 'them'}.` : ''}</span></div>` : ''}
    <section class="sec"><div class="sech"><h3>Tracks</h3><button class="btn sm ghost" data-act="addp">${ic('plus', 13)} New track</button></div>
    <div class="tgrid">${tracks.map(tcard).join('') || '<p class="empty">No tracks yet.</p>'}</div></section>
    <section class="sec"><h3>The next 14 days</h3><div class="days">${D.map(drow).join('')}</div>
    <p class="mute small">Bar = planned work, faint bar = your hours. Click a day to see what is planned.</p></section>`;
}

/* ---------- Track ---------- */
function projectView() {
  const p = proj(ui.pid); if (!p) return '';
  const pl = getPlan(), st = trackStats(p, pl), sp = kidsP(p.id), sd = !!ui.showDone;
  const tops = S.items.filter(i => i.pid === p.id && !i.parent);
  const vis = i => sd || i.status !== 'done' || kids(i.id).some(k => k.status !== 'done');
  const list = tops.filter(vis).flatMap(i => [row(i, { drop: 1, collapsible: 1, topic: 1 }), ...(ui.fold && ui.fold[i.id] ? [] : kids(i.id).filter(vis).map(k => row(k, { ind: 1, drop: 1 })))]).join('');
  const nDoneAll = S.items.filter(i => i.pid === p.id && i.status === 'done').length;
  const kindOpts = Object.entries(KINDS).map(([k, [n]]) => `<option value="${k}" ${p.kind === k ? 'selected' : ''}>${n}</option>`).join('');
  return `<header class="vh track"><div class="tth"><input type="color" value="${p.color}" data-f="color" data-p="${p.id}" aria-label="Colour"><input class="nm" value="${esc(p.name)}" data-f="name" data-p="${p.id}" aria-label="Track name"></div>
    <div class="row-actions"><button class="btn pri" data-act="wizard" data-p="${p.id}">${ic('plus')} Add a topic</button><button class="btn ghost" data-act="addp" data-p="${p.id}">Sub-track</button><button class="ib red" data-act="delp" data-p="${p.id}" title="Delete track">${ic('x')}</button></div></header>
  <section class="card tsum"><div class="tstats"><div><b>${st.pct}%</b><span>${st.done}/${st.total} done</span></div><div><b>${hrs(st.remM)}</b><span>left</span></div><div><b>${st.fin ? fmt(st.fin) : '—'}</b><span>projected finish</span></div><div>${badge(st)}</div></div>
    <div class="meter" style="--c:${p.color}"><i style="width:${st.pct}%"></i></div>
    ${st.status === 'late' || st.status === 'never' ? `<div class="warnline">Needs ~${hrs(st.need)} a day to finish by ${fmt(p.end)}, gets ~${hrs(st.getting)}.</div>` : ''}
    <div class="tset">
      <label>Kind<select data-f="kind" data-p="${p.id}">${kindOpts}</select></label>
      <label>Finish by<input type="date" data-f="end" data-p="${p.id}" value="${p.end || ''}"></label>
      <label>Priority<select data-f="weight" data-p="${p.id}">${WEIGHTS.map(([w, n]) => `<option value="${w}" ${+p.weight === w ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Default unit (min)<input type="number" min="5" step="5" data-f="unit" data-p="${p.id}" value="${p.unit}"></label>
      <label>Longest block a day (min)<input type="number" min="15" step="15" data-f="chunk" data-p="${p.id}" value="${p.chunk}"></label>
      ${p.kind === 'book' ? `<label>Reading speed (min/page)<input type="number" min="0.5" step="0.5" data-f="mpp" data-p="${p.id}" value="${p.mpp}"></label>` : ''}
      <label class="tog"><input type="checkbox" data-f="paused" data-p="${p.id}" ${p.paused ? 'checked' : ''}> Paused</label>
    </div></section>
  ${sp.length ? `<section class="sec"><h3>Sub-tracks</h3>${sp.map(c => `<div class="row" style="--c:${c.color}" data-act="nav" data-v="project" data-p="${c.id}"><span class="dot"></span><div class="tt"><span class="t">${esc(c.name)}</span></div><span class="chip">${projPct(c.id)}%</span></div>`).join('')}</section>` : ''}
  <section class="sec"><div class="sech"><h3>Topics and units, in order</h3>${nDoneAll ? `<button class="linkbtn" data-act="showdone">${sd ? 'Hide' : 'Show'} ${nDoneAll} done</button>` : ''}</div>
  ${capture('track', 'Add a topic or unit, e.g. Recursion. Paste a link to attach it. Use “Add a topic” for playlists and books.', `data-pid="${p.id}"`)}
  ${list || '<p class="empty">Nothing yet. Use “Add a topic” to bring in a YouTube playlist (all of it or a range of videos), single videos or a book.</p>'}
  <p class="mute small">Drag to reorder. Plans work top to bottom. “Add” on a topic brings in more videos for it.</p></section>
  <section class="sec"><h3>Notes and resources</h3><textarea class="notes" data-f="notes" data-p="${p.id}" placeholder="Overall plan, resources, links…">${esc(p.notes)}</textarea>
  ${linksBlock(p, 'proj')}</section>`;
}
function linksBlock(o, kind) {
  const own = o.links || [], fromNotes = notesLinks(o.notes).filter(l => !own.some(x => x.url === l.url));
  return `<div class="lblock">${own.map(l => `<div class="lrow">${linkChip(l)}<button class="ib red" data-act="dellink" data-k="${kind}" data-id="${o.id}" data-l="${l.id}" aria-label="Remove link">${ic('x', 13)}</button></div>`).join('')}
  ${fromNotes.length ? `<div class="mute small">Links found in your notes</div><div class="links">${fromNotes.map(linkChip).join('')}</div>` : ''}
  <form class="linkf" data-form="link" data-k="${kind}" data-id="${o.id}"><input name="url" placeholder="Paste a link or file path (several: one per line)" required autocomplete="off"><input name="title" placeholder="Label (optional)" class="lbl"><button class="btn sm">${ic('link', 13)} Add link</button></form></div>`;
}

/* ---------- Board ---------- */
function boardView() {
  const t = today(), ids = ui.bf ? pdesc(ui.bf) : null, rank = i => i.priority === 'high' ? 0 : 1;
  const list = S.items.filter(i => !i.later && (!ids || ids.includes(i.pid)) && (i.status === 'done' ? i.doneOn === t : i.status === 'doing' || (i.due && i.due <= t) || (i.plan && i.plan <= t)));
  return head('Board', 'What is in play today. Drag cards between columns.', `<select data-bf="1" aria-label="Track filter"><option value="">All tracks</option>${popts(ui.bf)}</select>`) +
    `<div class="board">${[['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done today']].map(([s, l]) => { const c = list.filter(i => i.status === s).sort((a, b) => rank(a) - rank(b)); return `<div class="col" data-col="${s}"><h3>${l} · ${c.length}</h3>${c.map(i => row(i, { track: 1 })).join('') || '<p class="empty">Drop cards here</p>'}</div>`; }).join('')}</div>`;
}

/* ---------- Timeline ---------- */
function timeline() {
  const t = today(), pl = getPlan(), rows = [];
  ordered().forEach(({ p, d }) => {
    const a = S.items.filter(i => i.pid === p.id), s = p.start || t, e = p.end || pl.finish[p.id] || addDays(s, 56);
    rows.push({ n: '– '.repeat(d) + p.name, c: p.color, s, e: e < s ? s : e, top: 1, pct: a.length ? nDone(a) / a.length : 0, p: p.id, fc: pl.finish[p.id] && !pl.unfinished[p.id] ? pl.finish[p.id] : null, late: p.end && pl.finish[p.id] > p.end });
    a.filter(i => !i.parent && (i.start || i.due)).forEach(i => rows.push({ n: i.title, c: p.color, s: i.start || i.due, e: i.due || i.start, pct: i.status === 'done' ? 1 : 0, i: i.id }));
  });
  if (!rows.length) return head('Timeline', '') + '<p class="empty">No tracks yet.</p>';
  const end = r => r.fc && r.fc > r.e ? r.fc : r.e;
  const ppd = 5, a = addDays(rows.reduce((m, r) => r.s < m ? r.s : m, t), -7), b = addDays(rows.reduce((m, r) => end(r) > m ? end(r) : m, t), 21), W = days(a, b) * ppd;
  let mo = '';
  for (let d = new Date(a + 'T00:00:00Z'), f = true; iso(d) < b; f = false, d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    if (f && days(a, iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)))) < 14) continue;
    mo += `<span style="left:${Math.max(0, days(a, iso(d)) * ppd)}px">${d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' })}</span>`;
  }
  const body = rows.map(r => `<div class="trow ${r.top ? 'top' : ''}"><div class="lab ${r.top ? '' : 'sub'}">${esc(r.n)}</div><div class="track" style="width:${W}px">
    <div class="bar" tabindex="0" role="button" data-act="${r.i ? 'sel' : 'nav'}" data-i="${r.i || ''}" data-v="project" data-p="${r.p || ''}" style="left:${days(a, r.s) * ppd}px;width:${Math.max(14, (days(r.s, r.e) + 1) * ppd)}px;background:${r.c}" title="${fmt(r.s)} to ${fmt(r.e)}"><i style="width:${Math.round(r.pct * 100)}%"></i></div>
    ${r.fc ? `<div class="fc ${r.late ? 'late' : ''}" style="left:${days(a, r.fc) * ppd}px" title="Projected finish ${fmt(r.fc)}"></div>` : ''}</div></div>`).join('');
  return head('Timeline', 'Bars are the date range of each track. The tick is where the planner thinks you will finish: white is on time, red is late.') +
    `<div class="scroll" id="sc"><div class="inner" style="width:${200 + W}px"><div class="months">${mo}</div>${body}<div class="nowline" style="left:${200 + days(a, t) * ppd}px"></div></div></div>`;
}

/* ---------- Time log ---------- */
function logView() {
  const t = today(), wk = mondayOf(t), lw = addDays(wk, -7), s = (id, f, to) => sum(S.logs.filter(l => l.pid === id && l.date >= f && l.date < to), l => l.mins);
  const last = Array.from({ length: 14 }, (_, k) => addDays(t, k - 13)), per = last.map(d => loggedOn(d)), mx = Math.max(60, ...per);
  const tbl = S.projects.map(p => `<tr><td><span class="dot" style="--c:${p.color}"></span> ${esc(ppath(p))}</td><td>${hrs(s(p.id, wk, addDays(wk, 7)))}</td><td>${hrs(s(p.id, lw, wk))}</td><td>${hrs(s(p.id, '0', '9'))}</td></tr>`).join('');
  const rec = [...S.logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map(l => `<tr><td>${fmt(l.date)}</td><td>${esc(l.iid && item(l.iid) ? item(l.iid).title : (proj(l.pid) || {}).name || 'Deleted')}</td><td>${l.mins} min</td><td>${esc(l.note || '')}</td><td><button class="ib red" data-act="dell" data-l="${l.id}" aria-label="Remove">${ic('x', 13)}</button></td></tr>`).join('');
  return head('Time log', '', `<div class="stats"><div><b>${streak()}</b><span>day streak</span></div><div><b>${hrs(sum(S.logs.filter(l => l.date >= wk), l => l.mins))}</b><span>this week</span></div></div>`) +
    `<section class="card"><h3 class="m0">Last 14 days</h3><div class="spark">${last.map((d, k) => `<div title="${short(d)} · ${hrs(per[k])}"><i style="height:${Math.round(100 * per[k] / mx)}%"></i><span>${WD[dow(d)][0]}</span></div>`).join('')}</div></section>
    <form class="cap row3" data-form="log"><select name="pid" aria-label="Track">${popts()}</select><input type="number" name="mins" min="5" step="5" value="60" aria-label="Minutes"><input type="date" name="date" value="${t}" aria-label="Date"><input name="note" placeholder="What did you do?"><button class="btn">Log time</button></form>
    <section class="sec"><h3>Hours per track</h3><table><tr><th>Track</th><th>This week</th><th>Last week</th><th>Total</th></tr>${tbl}</table></section>
    <section class="sec"><h3>Recent entries</h3>${rec ? `<table>${rec}</table>` : '<p class="empty">Nothing logged yet.</p>'}</section>`;
}

/* ---------- Calendar ---------- */
const occ = (i, ds) => { if (i.until && ds > i.until) return false; const w = dow(ds), k = i.rep; return k === 'daily' || (k === 'weekdays' && w < 5) || (k === 'weekly' && days(i.due, ds) % 7 === 0) || (k === 'monthly' && ds.slice(8) === i.due.slice(8)); };
const chipHtml = (i, kind) => `<span class="cc ${kind === 'ghost' ? 'ghost' : kind === 'hist' ? 'done ghost' : i.status}" style="--c:${colorOf(i)}" ${kind ? '' : 'draggable="true"'} data-act="sel" data-i="${i.id}">${kind === 'ghost' ? '↻ ' : ''}${i.time && kind !== 'hist' ? i.time + ' ' : ''}${esc(i.title)}</span>`;
const entries = ds => [...S.items.filter(i => (i.due === ds || i.plan === ds) && !i.later).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).map(i => [i, '']), ...S.items.filter(i => (i.hist || []).includes(ds)).map(i => [i, 'hist']), ...S.items.filter(i => i.rep && i.due && ds > i.due && occ(i, ds)).map(i => [i, 'ghost'])];
function calView() {
  const t = today(); ui.cal = ui.cal || { m: t.slice(0, 7), d: t }; const c = ui.cal; c.mode = c.mode || 'month';
  const ds0 = c.d, first = c.m + '-01', ws = mondayOf(ds0), pl = getPlan(), plannedOn = ds => (pl.days.find(x => x.d === ds) || { list: [] }).list;
  const selDays = c.sel && c.sel.length ? c.sel : [ds0], selSet = new Set(selDays), multi = selDays.length > 1;
  const lbl = c.mode === 'month' ? dfmt(first, { month: 'long', year: 'numeric' }) : c.mode === 'week' ? fmt(ws) + ' – ' + fmt(addDays(ws, 6)) : long(ds0);
  const cls = ds => `${ds === t ? 'istoday' : ''} ${selSet.has(ds) ? 'sel' : ''}`;
  const cell = ds => { const e = entries(ds), m = loggedOn(ds), pm = sum(plannedOn(ds), s => s.mins);
    return `<div class="day ${ds.slice(0, 7) !== c.m ? 'out' : ''} ${cls(ds)}" data-act="day" data-day="${ds}"><div class="dh"><b>${+ds.slice(8)}</b>${m ? `<em class="lg">${hrs(m)}</em>` : pm && ds >= t ? `<em class="lg">${hrs(pm)} plan</em>` : ''}</div>${e.slice(0, 3).map(x => chipHtml(...x)).join('')}${e.length > 3 ? `<em class="lg">+${e.length - 3} more</em>` : ''}</div>`; };
  const hourOf = ([i, k]) => k === 'hist' || !i.time ? -1 : Math.min(23, Math.max(6, +i.time.slice(0, 2)));
  const gs = addDays(first, -dow(first));
  const body = c.mode === 'month'
    ? `<div class="cal">${WD.map(d => `<span class="wd">${d}</span>`).join('')}${Array.from({ length: 42 }, (_, k) => cell(addDays(gs, k))).join('')}</div>`
    : c.mode === 'week'
      ? `<div class="wk">${Array.from({ length: 7 }, (_, k) => { const ds = addDays(ws, k), e = entries(ds), m = loggedOn(ds); return `<div class="wcol ${cls(ds)}" data-act="day" data-day="${ds}"><div class="wh"><b data-act="day" data-day="${ds}" data-go="day">${WD[k]} ${+ds.slice(8)}</b>${m ? `<em class="lg">${hrs(m)}</em>` : ''}</div>${e.map(x => chipHtml(...x)).join('') || '<em class="lg">Nothing</em>'}</div>`; }).join('')}</div>`
      : (() => { const e = entries(ds0); return `<div class="dv"><div class="hr" data-day="${ds0}"><span class="hl">Anytime</span><div class="hc">${e.filter(x => hourOf(x) < 0).map(x => chipHtml(...x)).join('')}</div></div>${Array.from({ length: 18 }, (_, k) => k + 6).map(h => `<div class="hr" data-day="${ds0}" data-hour="${h}"><span class="hl">${String(h).padStart(2, '0')}:00</span><div class="hc">${e.filter(x => hourOf(x) === h).map(x => chipHtml(...x)).join('')}</div></div>`).join('')}</div>`; })();
  const due = S.items.filter(i => selDays.includes(i.due) || selDays.includes(i.plan)), lg = S.logs.filter(l => selDays.includes(l.date)), pls = multi ? [] : plannedOn(ds0).filter(s => !due.some(i => i.id === s.iid));
  const panel = `<h3 class="ph3">${multi ? selDays.length + ' days selected' : long(ds0)}</h3>${multi ? `<p class="lg">${fmt(selDays[0])} to ${fmt(selDays[selDays.length - 1])}</p>` : ''}
  <form class="cform" data-form="calnew"><textarea name="title" rows="2" placeholder="New task. One per line to add several." required></textarea>
  <div class="f2"><select name="pid" aria-label="Track"><option value="">Inbox</option>${popts()}</select><input type="time" name="time" aria-label="Time (optional)"></div>
  ${multi ? `<button class="btn pri" value="each">A task on each of the ${selDays.length} days</button><button class="btn" value="span">One task across the range</button>` : '<button class="btn pri" value="each">Add to this day</button>'}</form>
  ${due.length ? `<h3>Dated (${due.length})</h3>${due.map(i => row(i)).join('')}` : ''}
  ${pls.length ? `<h3>Planner</h3>${pls.map(s => { const i = item(s.iid); return i ? `<div class="lrow"><span class="dot" style="--c:${colorOf(i)}"></span><span class="grow" data-act="sel" data-i="${i.id}">${esc(i.title)}</span><b>${hrs(s.mins)}</b></div>` : ''; }).join('')}` : ''}
  ${lg.length ? '<h3>Time logged</h3>' + lg.map(l => `<div class="lrow"><span class="grow">${esc(l.iid && item(l.iid) ? item(l.iid).title : (proj(l.pid) || {}).name || 'Time entry')}</span><b>${l.mins} min</b></div>`).join('') : ''}`;
  return `<header class="vh"><h1>Calendar</h1><div class="seg"><button class="btn sm ghost" data-act="cal" data-d="-1" aria-label="Previous">‹</button><b class="callbl">${lbl}</b><button class="btn sm ghost" data-act="cal" data-d="1" aria-label="Next">›</button><button class="btn sm" data-act="cal" data-d="0">Today</button>
  ${c.mode === 'month' ? `<button class="btn sm ${c.multi ? 'on' : ''}" data-act="multi">Select days</button>` : ''}${['month', 'week', 'day'].map(m => `<button class="btn sm ${c.mode === m ? 'on' : ''}" data-act="mode" data-m="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div></header>
  <div class="calwrap"><div>${body}<p class="mute small">${c.mode === 'month' ? 'Click a day, drag across days, shift-click for a range, Ctrl-click for separate days. ' : ''}Drag a card onto a day${c.mode === 'day' ? ' or hour' : ''} to move it.</p></div><aside class="cpanel">${panel}</aside></div>`;
}

/* ---------- Detail drawer ---------- */
function detail() {
  const i = item(ui.sel); if (!i) return '';
  const k = kids(i.id), opt = (v, l, s) => `<option value="${v}" ${s ? 'selected' : ''}>${esc(l)}</option>`, pl = getPlan();
  const nextS = pl.days.find(d => d.list.some(s => s.iid === i.id)), ses = nextS && nextS.list.find(s => s.iid === i.id);
  const par = i.parent && item(i.parent), p = proj(i.pid);
  return `<div class="dhd"><span class="crumb">${p ? esc(p.name) : 'Inbox'}${par ? ' / ' + esc(par.title) : ''}</span><button class="ib" data-act="close" aria-label="Close">${ic('x')}</button></div>
  <textarea class="dtitle" data-f="title" data-i="${i.id}" rows="1">${esc(i.title)}</textarea>
  <div class="dq">${i.status !== 'done' ? `<button class="btn acc sm" data-act="quick" data-i="${i.id}">${ic('play', 13)} Session</button><button class="btn sm" data-act="sit" data-add="${i.id}">${ic('plus', 13)} Plan a session</button>` : ''}<button class="btn sm" data-act="done" data-i="${i.id}">${ic('check', 13)} ${i.status === 'done' ? 'Undo done' : 'Done'}</button>
  ${i.status !== 'done' ? (i.later ? `<button class="btn sm" data-act="back" data-i="${i.id}">Bring back</button>` : `<button class="btn sm" data-act="later" data-i="${i.id}">${ic('later', 13)} Later</button>`) : ''}</div>
  ${i.status !== 'done' && !i.later ? `<p class="plan-note">${ic('map', 13)} ${ses ? `Planner: ${relDay(nextS.d)}, ${hrs(ses.mins)}${pl.itemEnd[i.id] && pl.itemEnd[i.id] !== nextS.d ? `, finishes ${relDay(pl.itemEnd[i.id])}` : ''}` : k.length ? `${hrs(topicNeed(i))} left in this topic.` : i.pid ? (p && p.paused ? 'Track is paused.' : 'Not scheduled in the next year.') : 'In the Inbox: not planned until it has a track or a date.'}</p>` : i.later ? `<p class="plan-note">${ic('later', 13)} Parked in Later${i.wake ? ', comes back ' + relDay(i.wake) : ''}.</p>` : ''}
  ${i.vid ? `<div class="card mini"><div class="ch"><b>${ic('video', 14)} YouTube video · ${tclock(i.secs)}</b><a class="btn sm" href="${esc(ytUrl(i.vid, i.pos))}" target="_blank" rel="noopener noreferrer">Open${i.pos ? ' at ' + tclock(i.pos) : ''}</a></div>
    <label class="f">Watched up to (m:ss)<input data-clock="pos" data-i="${i.id}" value="${tclock(i.pos)}"></label><div class="pbar big"><i style="width:${Math.round(progOf(i) * 100)}%"></i></div></div>` : ''}
  ${i.pages || (p && p.kind === 'book' && !k.length) ? `<div class="card mini"><b>${ic('book', 14)} Pages</b><div class="f3">
    <label class="f">First page<input type="number" min="1" data-f="p0" data-i="${i.id}" value="${i.p0 || 1}"></label><label class="f">Number of pages<input type="number" min="0" data-f="pages" data-i="${i.id}" value="${i.pages || ''}"></label><label class="f">Read up to page<input type="number" min="0" data-page="${i.id}" value="${i.at ? i.p0 + i.at - 1 : ''}"></label></div>${i.pages ? `<div class="pbar big"><i style="width:${Math.round(progOf(i) * 100)}%"></i></div>` : ''}</div>` : ''}
  <div class="f2">
    <label class="f">Status<select data-f="status" data-i="${i.id}">${opt('todo', 'To do', i.status === 'todo')}${opt('doing', 'In progress', i.status === 'doing')}${opt('done', 'Done', i.status === 'done')}</select></label>
    <label class="f">Track<select data-f="pid" data-i="${i.id}">${opt('', 'Inbox', !i.pid)}${ordered().map(({ p: q, d }) => opt(q.id, '– '.repeat(d) + q.name, q.id === i.pid)).join('')}</select></label>
    ${i.vid || i.pages ? '' : `<label class="f">Estimate (minutes)<input type="number" min="0" step="5" data-f="est" data-i="${i.id}" value="${i.est || ''}" placeholder="${p ? p.unit : 30}"></label>`}
    <label class="f">Priority<select data-f="priority" data-i="${i.id}">${opt('', 'Normal', !i.priority)}${opt('high', 'High', i.priority === 'high')}</select></label>
    <label class="f">Deadline<input type="date" data-f="due" data-i="${i.id}" value="${i.due}"></label>
    <label class="f">Do on (pin to a day)<input type="date" data-f="plan" data-i="${i.id}" value="${i.plan || ''}"></label>
    <label class="f">Not before<input type="date" data-f="after" data-i="${i.id}" value="${i.after || ''}"></label>
    <div class="f">Time spent<b class="big">${hrs(spent(i))}</b></div>
    ${i.later ? `<label class="f">Bring back on<input type="date" data-f="wake" data-i="${i.id}" value="${i.wake || ''}"></label>` : ''}
  </div>
  <details class="more" ${i.rep || i.time || i.start ? 'open' : ''}><summary>Time of day, repeats, date range</summary><div class="f2">
    <label class="f">Time<input type="time" data-f="time" data-i="${i.id}" value="${i.time || ''}"></label>
    <label class="f">Repeats<select data-f="rep" data-i="${i.id}">${[['', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week'], ['monthly', 'Every month']].map(([v, l]) => opt(v, l, (i.rep || '') === v)).join('')}</select></label>
    <label class="f">Repeat until<input type="date" data-f="until" data-i="${i.id}" value="${i.until || ''}"></label>
    <label class="f">Range start<input type="date" data-f="start" data-i="${i.id}" value="${i.start}"></label></div></details>
  <h3>Notes</h3><textarea class="notes" data-f="notes" data-i="${i.id}" placeholder="What is this, how will you approach it, what you learned">${esc(i.notes)}</textarea>
  <h3>Links</h3>${linksBlock(i, 'item')}
  ${i.parent ? '' : `<div class="sech"><h3>${k.length ? `Units · ${nDone(k)}/${k.length}` : 'Units'}</h3>${i.pid ? `<button class="linkbtn" data-act="wizard" data-p="${i.pid}" data-topic="${i.id}">+ Videos or chapters</button>` : ''}</div>${k.map(x => `<div class="sub ${x.status}"><button class="chk" data-act="done" data-i="${x.id}">${x.status === 'done' ? ic('check', 12) : ''}</button><span class="grow" data-act="sel" data-i="${x.id}">${esc(x.title)}</span>${x.vid ? `<span class="mute small">${tclock(x.secs)}</span>` : ''}</div>`).join('')}
  <form class="cap slim" data-form="sub" data-i="${i.id}"><input name="title" placeholder="Add a unit (lecture, chapter…)" required autocomplete="off"><button class="btn sm">Add</button></form>`}
  <div class="dfoot"><button class="linkbtn red" data-act="deli" data-i="${i.id}">Delete</button></div>`;
}

/* =====================================================================
   SESSION: builder modal and runner
   ===================================================================== */
function openSit(len, addIds = []) {
  if (S.session) { ui.run = true; return; }
  const lp = proj(S.settings.lastPid) ? S.settings.lastPid : '';
  ui.sit = ui.sit && ui.modal === 'sit' ? ui.sit : { len: len || S.settings.sit || 120, res: [], busy: false, err: '', hint: null, pid: lp };
  if (len) ui.sit.len = len;
  addIds.forEach(id => { if (item(id) && !ui.sit.res.some(r => r.iid === id)) ui.sit.res.push({ iid: id, lock: null }); });
  ui.modal = 'sit';
}
function sitModal() {
  const z = ui.sit, plan_ = buildSession(z.len, z.res), t0 = Date.now(), inRes = new Set(z.res.map(r => r.iid));
  const cont = continueList().filter(i => !inRes.has(i.id)), sug = getPlan().days[0].list.map(x => item(x.iid)).filter(i => i && !inRes.has(i.id) && !cont.some(c => c.id === i.id || c.id === i.parent)).slice(0, 5);
  const pickGroups = [[null, 'Inbox'], ...ordered().map(({ p }) => [p.id, p.name])].map(([id, n]) => {
    const l = S.items.filter(i => (i.pid || null) === id && i.status !== 'done' && !i.later && !inRes.has(i.id) && (!i.parent || !inRes.has(i.parent)));
    const opts = l.filter(i => !i.parent).flatMap(i => [`<option value="${i.id}">${esc(i.title)}${kids(i.id).length ? ` (topic · ${openKids(i.id).length} left)` : ''}</option>`, ...openKids(i.id).slice(0, 40).map(k => `<option value="${k.id}">   ${esc(k.title)}</option>`)]);
    return opts.length ? `<optgroup label="${esc(n)}">${opts.join('')}</optgroup>` : '';
  }).join('');
  let clk = t0;
  const tl = plan_.steps.map(st => { const at = clk; clk += st.mins * 6e4; const i = item(st.iid);
    return st.kind === 'break' ? `<div class="tl brk"><span class="tlt">${hhmm(at)}</span><span class="kic">${ic('coffee', 13)}</span><span class="grow">Break · ${st.mins} min</span></div>`
      : `<div class="tl" style="--c:${colorOf(i)}"><span class="tlt">${hhmm(at)}</span><span class="kic">${ic(KIC[st.kind], 13)}</span><div class="tt"><span class="t">${esc(i.title)}</span><span class="tk">${esc(stepText(st, i))}</span></div><span class="mins">${hrs(st.mins)}</span></div>`; }).join('');
  const resRow = x => { const i = x.i, isT = kids(i.id).length > 0, k = isT ? 'topic' : kindOf(i);
    return `<div class="resr" style="--c:${colorOf(i)}"><span class="kic">${ic(KIC[k], 14)}</span><div class="tt"><span class="t">${esc(i.title)}</span><span class="tk">${esc(crumb(i))} · ${isT ? `${openKids(i.id).length} units left` : progText(i) || 'not started'} · needs ${hrs(x.need)}</span>
      ${!isT && i.pages === 0 && kindOf(i) === 'task' && /\.pdf|^file:/i.test((i.links[0] || {}).url || '') ? `<span class="tk warnc">How many pages? <input class="xs" type="number" min="1" data-sitpages="${i.id}" placeholder="pages"></span>` : ''}
      ${!isT && i.pages ? `<span class="tk">On page <input class="xs" type="number" min="${i.p0}" max="${i.p0 + i.pages - 1}" data-sitpage="${i.id}" value="${i.p0 + (i.at || 0)}"> of ${i.p0 + i.pages - 1}</span>` : ''}
      ${!isT && i.vid ? `<span class="tk">Start at <input class="xs" data-sitpos="${i.id}" value="${tclock(i.pos)}"> of ${tclock(i.secs)}</span>` : ''}</div>
      <div class="alloc"><button class="ib" data-act="sitm" data-i="${i.id}" data-d="-10" aria-label="Less time">${ic('minus', 13)}</button><b>${hrs(x.a)}</b><button class="ib" data-act="sitm" data-i="${i.id}" data-d="10" aria-label="More time">${ic('plus', 13)}</button></div>
      <button class="ib red" data-act="sitrm" data-i="${i.id}" aria-label="Remove">${ic('x', 14)}</button></div>`; };
  const custom = ![45, 60, 90, 120, 180].includes(z.len);
  return `<div class="mh"><div><h2>${ic('chair')} Sit down for a session</h2><p class="mute small">Add what you want to work on. You get exact targets for this sitting, and the rest carries over to the next one.</p></div><button class="ib" data-act="mclose" aria-label="Close">${ic('x')}</button></div>
  <div class="sitlen"><span class="lbl2">Sitting for</span>${[45, 60, 90, 120, 180].map(m => `<button class="btn sm ${z.len === m ? 'on' : ''}" data-act="sitlen" data-len="${m}">${m < 60 ? m + 'm' : m / 60 + 'h'}</button>`).join('')}<input class="xs ${custom ? 'on' : ''}" type="number" min="10" step="5" data-sitlen value="${z.len}" aria-label="Minutes"><span class="mute small">min</span>
    <span class="grow"></span><select class="sm" data-set="brk" aria-label="Breaks">${BREAKS.map(([v, l]) => `<option value="${v}" ${S.settings.brk === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  <form class="sitadd" data-form="sitadd"><input name="q" placeholder="Paste a YouTube video or playlist, a PDF or book path, or type a task" autocomplete="off" ${z.busy ? 'disabled' : ''}><button class="btn pri" ${z.busy ? 'disabled' : ''}>${z.busy ? 'Looking it up…' : 'Add'}</button></form>
  <div class="sitopts"><span class="mute small">New things go to</span><select class="sm" data-sitpid><option value="">Inbox</option>${popts(z.pid)}</select><span class="grow"></span><select class="sm pick" data-sitpick><option value="">Or pick from your tracks…</option>${pickGroups}</select></div>
  ${z.err ? `<div class="nudge warnbg">${ic('clock')}<span>${esc(z.err)}</span></div>` : ''}
  ${z.hint ? `<div class="nudge">${ic('list')}<span>This video is part of a playlist.</span><button class="btn sm" data-act="sitlist">Pick videos from the playlist</button><button class="ib" data-act="sithint" aria-label="Dismiss">${ic('x', 13)}</button></div>` : ''}
  ${cont.length || sug.length ? `<div class="chips">${cont.map(i => `<button class="chipb" data-act="sitadd" data-i="${i.id}" style="--c:${colorOf(i)}">${ic('plus', 12)} ${esc(i.title)} <span class="mute">· continue</span></button>`).join('')}${sug.map(i => `<button class="chipb" data-act="sitadd" data-i="${i.id}" style="--c:${colorOf(i)}">${ic('plus', 12)} ${esc(i.title)} <span class="mute">· planner</span></button>`).join('')}</div>` : ''}
  ${plan_.R.length ? `<h3>Working on</h3>${plan_.R.map(resRow).join('')}
    <h3>Plan for this sitting · ${hrs(plan_.work)} of work${plan_.total > plan_.work ? ` + ${hrs(plan_.total - plan_.work)} breaks` : ''} · ends ${hhmm(t0 + plan_.total * 6e4)}</h3><div class="tlist">${tl}</div>
    ${plan_.left.length ? `<p class="mute small">Carries over: ${plan_.left.map(x => `${esc(x.i.title)} (${hrs(x.left)} more)`).join(', ')}.</p>` : plan_.work < z.len - 15 - (plan_.total - plan_.work) ? `<p class="mute small">That covers everything you added, with ${hrs(z.len - plan_.total)} to spare. Add more, or keep it short.</p>` : ''}
    <div class="actions"><button class="btn ghost" data-act="mclose">Cancel</button><button class="btn acc big" data-act="sitgo">${ic('play')} Start the session</button></div>`
    : `<div class="zero small">Add a video, playlist, book or task above.</div>`}`;
}
async function sitAdd(q) {
  const z = ui.sit; q = String(q || '').trim(); if (!q) return;
  z.err = ''; z.hint = null;
  const pid = z.pid || null, addRes = i => { if (!z.res.some(r => r.iid === i.id)) z.res.push({ iid: i.id, lock: null }); };
  const yt = ytParse(q);
  try {
    if (yt && yt.list && !yt.v) { openWizardYT(pid, q, 'sit'); render(); await wzLoad(); return; }
    if (yt && yt.v) {
      z.busy = true; render();
      const ex = S.items.find(i => i.vid === yt.v);
      if (ex) { addRes(ex); if (ex.status === 'done') toast('You already finished this one'); }
      else {
        const r = await api('/api/yt', { url: q });
        const i = mk(pid, null, r.title, { vid: r.id, secs: r.secs, pos: Math.min(yt.t || 0, r.secs), links: [{ id: uid(), title: '', url: ytUrl(r.id, 0, r.list) }] });
        S.items.push(i); addRes(i); save();
        if (r.list) z.hint = { url: q };
      }
    } else if (isFileLike(q) || /^[a-z]:\\/i.test(q)) {
      const url = normUrl(q.replace(/^"|"$/g, ''));
      const ex = S.items.find(i => (i.links || []).some(l => l.url === url) && !kids(i.id).length);
      if (ex) addRes(ex);
      else {
        z.busy = true; render();
        let info = { pages: 0, title: '' };
        if (/^file:/i.test(url)) info = await api('/api/pdf', { url });
        const i = mk(pid, null, info.title || prettyUrl(url).replace(/\.pdf$/i, ''), { pages: info.pages || 0, p0: 1, links: [{ id: uid(), title: '', url }] });
        S.items.push(i); addRes(i); save();
        if (!info.pages) z.err = 'Could not count the pages. Enter how many pages it has below.';
      }
    } else {
      const { title, links } = parseCapture(q), m = title.match(/\b(\d+)\s*(?:m|min|mins|minutes)\b/i);
      const i = mk(pid, null, title.replace(m ? m[0] : '', '').trim() || title, { links, est: m ? +m[1] : 30 });
      S.items.push(i); addRes(i); save();
    }
  } catch (e) { z.err = e.message || 'Something went wrong'; }
  finally { z.busy = false; render(); const n = $('.sitadd input'); if (n) n.focus(); }
}
function startSession(len, res) {
  const b = buildSession(len, res); if (!b.steps.length) return toast('Nothing to plan. Add something first');
  S.session = { id: uid(), t0: Date.now(), date: today(), len, steps: b.steps, cur: 0, st: Date.now() };
  b.steps.forEach(st => { const i = item(st.iid); if (i && i.status === 'todo') i.status = 'doing'; });
  S.settings.sit = len; ui.modal = null; ui.sit = null; ui.run = true; ui.stop = false; ui.sum = null; ensureAudio(); save();
}
function quickSession(i) {
  if (S.session) { ui.run = true; return toast('A session is already running'); }
  const need = topicNeed(i), len = Math.max(15, Math.min(Math.round(need), S.settings.focus || 50));
  startSession(len, [{ iid: i.id, lock: null }]);
}
function closeStep(status) {
  const s = S.session, st = s && s.steps[s.cur]; if (!st) return;
  const m = Math.round((Date.now() - s.st) / 6e4);
  if (st.kind !== 'break') { const i = item(st.iid); if (i && m >= 1) S.logs.push({ id: uid(), iid: i.id, pid: i.pid, mins: m, date: today(), note: '' }); }
  st.actual = m; st.st = status; s.cur++; s.st = Date.now(); ui.stop = false;
  while (s.steps[s.cur] && s.steps[s.cur].st !== 'todo') s.cur++;
  // drop a break if nothing but breaks remain
  if (s.steps.slice(s.cur).every(x => x.kind === 'break')) s.steps.slice(s.cur).forEach(x => { x.st = 'skip'; });
}
function retarget() {
  const s = S.session, cur = {};
  s.steps.forEach((x, k) => {
    if (k < s.cur || x.kind === 'break' || x.st !== 'todo') return;
    const i = item(x.iid); if (!i || i.status === 'done') { x.st = 'skip'; return; }
    const from = cur[i.id] != null ? cur[i.id] : posOf(i); x.from = from; x.to = advance(i, from, x.mins); cur[i.id] = x.to;
    if (x.to != null && x.from >= (i.vid ? i.secs : i.pages)) x.st = 'skip';
  });
  while (s.steps[s.cur] && s.steps[s.cur].st !== 'todo') s.cur++;
}
function endSession() {
  const s = S.session; if (!s) return;
  if (s.steps[s.cur]) closeStep('skip');
  const done = s.steps.filter(x => x.kind !== 'break' && x.st === 'done').map(x => { const i = item(x.iid); return { iid: x.iid, title: i ? i.title : '', text: i ? stepText({ ...x, to: x.reached != null ? x.reached : x.to }, i) : '' }; });
  const rec = { id: s.id, date: s.date, t0: s.t0, mins: Math.round((Date.now() - s.t0) / 6e4), done, items: [...new Set(s.steps.filter(x => x.iid).map(x => x.iid))] };
  S.sessions = [...(S.sessions || []), rec].slice(-300); S.session = null; ui.sum = rec.id; ui.run = true; ui.stop = false;
  S.items.forEach(i => { if (i.status === 'doing' && rec.items.includes(i.id) && !(i.vid && i.pos) && !(i.pages && i.at)) i.status = 'todo'; });
}
function runnerView() {
  if (ui.sum) return summaryView();
  const s = S.session; if (!s) return '';
  const st = s.steps[s.cur], i = st && st.iid && item(st.iid), par = i && i.parent && item(i.parent), p = i && proj(i.pid);
  let clk = s.st;
  const list = s.steps.map((x, k) => { const it = x.iid && item(x.iid); let at = ''; if (k >= s.cur && x.st === 'todo') { at = hhmm(clk); clk += x.mins * 6e4; }
    return `<div class="tl ${x.kind === 'break' ? 'brk' : ''} ${k === s.cur ? 'now' : ''} ${x.st}" style="--c:${it ? colorOf(it) : 'var(--mute)'}"><span class="tlt">${x.st === 'done' ? ic('check', 13) : x.st === 'skip' ? '–' : at}</span><span class="kic">${ic(KIC[x.kind], 13)}</span><div class="tt"><span class="t">${x.kind === 'break' ? 'Break' : esc(it ? it.title : '')}</span><span class="tk">${x.kind === 'break' ? x.mins + ' min' : esc(stepText(x, it))}</span></div></div>`; }).join('');
  const C = 2 * Math.PI * 110, rang = st && st.rang;
  let center;
  if (!st) center = `<div class="sdone"><div class="bigcheck">${ic('check', 38)}</div><h1>Plan complete</h1><p class="mute">You got through everything planned for this sitting.</p><div class="actions center"><button class="btn pri big" data-act="send">Finish the session</button></div></div>`;
  else if (st.kind === 'break') center = `<div class="smain"><div class="eyebrow">${ic('coffee', 14)} Break</div><h1 class="ftitle">Stand up. Water. Eyes off the screen.</h1>
    ${ring(C)}<div class="actions center"><button class="btn acc big" data-act="snext">${ic('skip')} Back to work</button></div></div>`;
  else {
    const open = st.kind === 'video' ? `<a class="btn acc big" href="${esc(ytUrl(i.vid, st.from))}" target="_blank" rel="noopener noreferrer">${ic('video')} Open video at ${tclock(st.from)}</a>` : linksOf(i)[0] ? `<a class="btn acc big" href="${esc(linksOf(i)[0].url)}" target="_blank" rel="noopener noreferrer">${ic(st.kind === 'book' ? 'book' : 'link')} Open ${st.kind === 'book' ? 'the book' : 'link'}</a>` : '';
    const stopForm = ui.stop ? (st.kind === 'video' ? `<form class="stopf" data-form="stopat"><label>Where did you stop? <input name="v" value="${tclock(st.to)}" autofocus> of ${tclock(i.secs)}</label><button class="btn pri">Save</button><button type="button" class="btn" data-act="sfin">Finished the video</button></form>`
      : st.kind === 'book' ? `<form class="stopf" data-form="stopat"><label>Last page you read <input name="v" type="number" value="${i.p0 + st.to - 1}" autofocus> of ${i.p0 + i.pages - 1}</label><button class="btn pri">Save</button><button type="button" class="btn" data-act="sfin">Finished it</button></form>`
      : `<div class="stopf"><span>Did you finish “${esc(i.title)}”?</span><button class="btn pri" data-act="sfin">Yes, done</button><button class="btn" data-act="snot">Not yet</button></div>`) : '';
    center = `<div class="smain"><div class="eyebrow">${esc(p ? p.name : 'Inbox')}${par ? ' · ' + esc(par.title) : ''}</div><h1 class="ftitle">${esc(i.title)}</h1>
      <div class="target">${ic(KIC[st.kind], 16)} ${esc(stepText(st, i))}</div>
      ${ring(C)}
      ${stopForm || `<div class="actions center">${open}<button class="btn big" data-act="sstop">${ic('check')} Done with this step</button></div>`}
      <div class="actions center small"><button class="btn sm ghost" data-act="sskip">${ic('skip', 13)} Skip step</button></div>
      <form class="park" data-form="park"><input name="title" placeholder="Something popped into your head? Park it here. It goes to your Inbox." autocomplete="off" required><button class="btn sm">Park</button></form></div>`;
  }
  const side = i ? `<h3>Notes</h3><textarea class="notes" data-f="notes" data-i="${i.id}" placeholder="Key ideas, questions, where you got stuck…">${esc(i.notes)}</textarea>
    ${[...linksOf(i), ...(par ? linksOf(par) : [])].length ? `<h3>Links</h3><div class="flinks">${[...linksOf(i), ...(par ? linksOf(par) : [])].map(linkChip).join('')}</div>` : ''}
    ${p && linksOf(p).length ? `<details><summary>${esc(p.name)} resources (${linksOf(p).length})</summary><div class="flinks">${linksOf(p).map(linkChip).join('')}</div></details>` : ''}` : '';
  return `<div id="focus" class="${rang ? 'rang' : ''}" style="--c:${i ? colorOf(i) : 'var(--acc)'}">
  <div class="fbar"><span class="crumb">${ic('chair', 14)} Session · started ${hhmm(s.t0)} · <span class="tot"></span> in</span><span class="seg"><button class="btn sm ghost" data-act="smin">${ic('down', 14)} Minimise <kbd>Esc</kbd></button><button class="btn sm" data-act="send">End session</button></span></div>
  <div class="sgrid"><aside class="ssteps"><h3>This sitting</h3>${list}</aside>${center}<aside class="fside">${side}</aside></div></div>`;
}
const ring = C => `<div class="ring"><svg viewBox="0 0 240 240"><circle cx="120" cy="120" r="110" class="rbg"/><circle id="ring" cx="120" cy="120" r="110" class="rfg" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg><div class="rtxt"><span class="tm big"></span><span class="rsub">left in this step</span></div></div>`;
function summaryView() {
  const r = (S.sessions || []).find(x => x.id === ui.sum); if (!r) { ui.sum = null; ui.run = false; return ''; }
  const items = r.items.map(item).filter(Boolean), nx = items.filter(i => i.status !== 'done');
  return `<div id="focus" style="--c:var(--ok)"><div class="fbar"><span class="crumb">${ic('chair', 14)} Session finished</span><button class="ib" data-act="sclose" aria-label="Close">${ic('x')}</button></div>
  <div class="fdone"><div class="bigcheck">${ic('check', 38)}</div><h1>${r.mins >= 5 ? hrs(r.mins) + " well spent" : "Session finished"}</h1>
  ${r.done.length ? `<div class="sumlist">${r.done.map(d => `<div>${ic('check', 13)} <b>${esc(d.title)}</b> <span class="mute">${esc(d.text)}</span></div>`).join('')}</div>` : '<p class="mute">No steps were marked done this time.</p>'}
  ${nx.length ? `<p class="mute">Next time you pick up: ${nx.map(i => `<b>${esc(i.title)}</b>${progText(i) ? ' at ' + esc(progText(i)) : ''}`).join(', ')}.</p>` : ''}
  <div class="actions center"><button class="btn pri big" data-act="sclose">Done</button></div></div></div>`;
}

/* ---------- Plan maker: add a topic (YouTube, list, numbered, book) ---------- */
const DS = String.raw`(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\b|(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?\b(?:\s*(\d+)\s*m(?:in(?:ute)?s?)?\b)?|(\d+)\s*m(?:in(?:ute)?s?)?\b`;
const D_ONLY = new RegExp(`^[(\\[]?(?:${DS})[)\\]]?$`, 'i'), D_END = new RegExp(`[\\s(\\[|·•–—-]+(?:${DS})[)\\]]?\\s*$`, 'i'), D_START = new RegExp(`^[(\\[]?(?:${DS})[)\\]]?[\\s|·•–—-]+`, 'i');
const durMins = m => m[3] !== undefined ? (+(m[1] || 0)) * 60 + +m[2] + (+m[3]) / 60 : m[4] !== undefined ? (+m[4]) * 60 + (+(m[5] || 0)) : +m[6];
function parseUnits(text, w) {
  const out = [], book = w.mode === 'book'; let pend = null;
  text.split(/\r?\n/).forEach(raw => {
    const line = raw.trim(); if (!line) return;
    if (!book && /^\d+$/.test(line)) return;
    let m = !book && line.match(D_ONLY); if (m) { pend = durMins(m); return; }
    let { title, links } = parseCapture(line), mins = null, pages = 0, start = null;
    if (book) {
      if ((m = title.match(/\bpp?\.?\s*(\d+)\s*[-–]\s*(\d+)\s*\)?\s*$/i))) { start = +m[1]; pages = Math.max(1, +m[2] - +m[1] + 1); title = title.slice(0, m.index); }
      else if ((m = title.match(/[\s(]+(\d+)\s*(?:p|pp|pages?)\b\)?\s*$/i))) { pages = +m[1]; title = title.slice(0, m.index); }
      else if ((m = title.match(/(?:\s|\.{2,}|…)+(\d+)\s*$/))) { start = +m[1]; title = title.slice(0, m.index); }
    } else if ((m = title.match(/\s*\|\s*(\d+)\s*$/))) { mins = +m[1]; title = title.slice(0, m.index); }
    else if ((m = title.match(D_END)) || (m = title.match(D_START))) { mins = durMins(m) * vm() / spd(); title = title.replace(m[0], ' '); }
    title = title.replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '').replace(/[\s.…·|–—-]+$/, '').trim();
    if (!/[\p{L}\p{N}]/u.test(title)) { if (links.length) title = prettyUrl(links[0].url); else return; }
    if (mins == null && pend != null) mins = pend * vm() / spd();
    pend = null;
    out.push({ title, mins: mins != null ? Math.max(5, Math.round(mins)) : null, pages, start, links });
  });
  if (book) {
    out.forEach((u, n) => { if (u.start != null && !u.pages) { const nx = out.slice(n + 1).find(x => x.start != null); const end = nx ? nx.start : (+w.pages || 0) + 1; if (end > u.start) u.pages = end - u.start; } });
    let p = 1; out.forEach(u => { if (u.start == null) u.start = p; p = u.start + (u.pages || 0); });
  }
  return out;
}
function wzUnits(w) {
  const unit = +w.unit || 45, mpp = +w.mpp || 2.5;
  if (w.mode === 'yt') {
    const pl = w.ylist ? w.ylist.videos.filter(v => w.ysel[v.id]) : [];
    return [...pl, ...(w.yvideos || [])].map(v => ({ title: v.title, mins: v.secs ? Math.max(1, Math.round(vMins(v.secs))) : unit, vid: v.id, secs: v.secs, links: [{ id: uid(), title: '', url: ytUrl(v.id, 0, w.ylist && pl.includes(v) ? w.ylist.list : '') }] }));
  }
  if (w.mode === 'num') { const a = Math.max(0, +w.from || 1), b = Math.min(+w.to || 0, a + 499), out = []; for (let n = a; n <= b; n++) out.push({ title: `${w.prefix || 'Part'} ${n}`, mins: unit, links: [] }); return out; }
  if (w.mode === 'book') {
    let u = parseUnits(w.list || '', w);
    if (!u.length) { const n = Math.min(200, +w.chapters || 0), pg = +w.pages || 0, each = pg && n ? Math.round(pg / n) : 0; u = Array.from({ length: n }, (_, k) => ({ title: `Chapter ${k + 1}`, pages: each, start: 1 + k * each, links: [] })); }
    return u.map(x => ({ ...x, mins: x.pages ? Math.max(5, Math.round(x.pages * mpp)) : unit }));
  }
  return parseUnits(w.list || '', w).map(x => ({ ...x, mins: x.mins || unit }));
}
const topicsOf = pid => S.items.filter(i => i.pid === pid && !i.parent);
function wzDefaults(tid, topic) {
  const p = proj(tid), kind = p ? p.kind : 'playlist';
  return { tid: p ? p.id : 'new', name: '', kind, mode: kind === 'book' ? 'book' : 'yt', prefix: (KINDS[kind] || KINDS.other)[1], from: 1, to: 20, list: '', unit: p ? p.unit : 45, end: p ? p.end : '', weight: p ? p.weight : 2,
    topic: topic || '', group: '', chapters: 12, pages: 0, mpp: p ? p.mpp || 2.5 : 2.5, yurl: '', ylist: null, ysel: {}, yfrom: 1, yto: 1, yvids: '', yvideos: [], busy: false, err: '', ret: null };
}
function openWizardYT(pid, url, ret) {
  ui.wz = wzDefaults(pid || (proj(S.settings.lastPid) ? S.settings.lastPid : null)); ui.wz.mode = 'yt'; ui.wz.yurl = url; ui.wz.ret = ret; ui.modal = 'wizard';
}
async function wzLoad() {
  const w = ui.wz; if (!w || !w.yurl.trim()) return;
  w.busy = true; w.err = ''; w.mode = 'yt'; render();
  try {
    const r = await api('/api/yt', { url: w.yurl.trim(), want: 'playlist' });
    if (r.type === 'playlist') {
      w.ylist = r; const have = new Set(S.items.filter(i => i.vid).map(i => i.vid));
      w.ysel = {}; r.videos.forEach(v => { if (!have.has(v.id)) w.ysel[v.id] = true; }); w.yfrom = 1; w.yto = r.videos.length;
      if (!w.topic && !w.group) w.group = r.title;
    } else { if (!w.yvideos.some(v => v.id === r.id)) w.yvideos.push(r); w.yurl = ''; }
  } catch (e) { w.err = e.message; }
  w.busy = false; render();
}
async function wzLoadVideos() {
  const w = ui.wz, urls = (w.yvids || '').split(/\s+/).filter(x => ytParse(x) && ytParse(x).v); if (!urls.length) { w.err = 'Paste YouTube video links, one per line.'; return render(); }
  w.busy = true; w.err = ''; render();
  for (const u of urls) { try { const r = await api('/api/yt', { url: u }); if (!w.yvideos.some(v => v.id === r.id)) w.yvideos.push(r); } catch (e) { w.err = e.message; } }
  w.yvids = ''; w.busy = false; render();
}
function wzPreview() {
  const w = ui.wz, units = wzUnits(w), tot = sum(units, u => u.mins), pgs = sum(units, u => u.pages || 0);
  if (!units.length) return `<p class="mute small">Nothing selected yet.</p>`;
  const tid = w.tid === 'new' ? '__new' : w.tid, base = proj(tid);
  const tp = { ...(base || { id: tid, name: w.name || 'New track', color: COLORS[S.projects.length % COLORS.length], parent: null, chunk: 90, paused: false }), kind: w.kind, weight: +w.weight || 2, unit: +w.unit || 45, mpp: +w.mpp || 2.5, end: w.end || '' };
  const projects = [...S.projects.filter(p => p.id !== tid), tp], grp = !w.topic && w.group ? mk(tid, null, w.group, { id: '__g' }) : null, par = w.topic || (grp ? '__g' : null);
  const fake = units.map((u, n) => mk(tid, par, u.title, { id: '__u' + n, est: u.vid || u.pages ? 0 : u.mins, vid: u.vid || '', secs: u.secs || 0, pages: u.pages || 0 }));
  const pl = plan({ items: [...S.items, ...(grp ? [grp] : []), ...fake], projects, horizon: 730 });
  const done = fake.every(f => pl.itemEnd[f.id]), fin = done ? fake.reduce((m, f) => pl.itemEnd[f.id] > m ? pl.itemEnd[f.id] : m, '') : null;
  let need = '';
  if (w.end) { let cd = 0; for (let d = today(); d <= w.end && cd < 800; d = addDays(d, 1)) if (capOf(d) > 0) cd++; need = `To finish by ${fmt(w.end)}: about <b>${hrs(tot / Math.max(1, cd))}</b> a study day${pgs ? ` (~${Math.ceil(pgs / Math.max(1, cd))} pages)` : ''}.`; }
  const late = fin && w.end && fin > w.end;
  return `<div class="wzsum"><div><b>${units.length}</b><span>${w.mode === 'yt' ? 'videos' : 'units'}</span></div><div><b>${hrs(tot)}</b><span>of study${w.mode === 'yt' ? ` (at ${spd()}×, notes ×${vm()})` : ''}</span></div>${pgs ? `<div><b>${pgs}</b><span>pages</span></div>` : ''}<div><b class="${late ? 'bad' : ''}">${fin ? fmt(fin) : '> 2 years'}</b><span>projected finish</span></div></div>
  <p class="small">${need} ${late ? `<span class="bad">That is ${days(w.end, fin)} days after your date: raise the priority, add hours or move the date.</span>` : fin && w.end ? '<span class="okc">Fits before your date.</span>' : ''}</p>
  ${w.mode !== 'yt' ? `<div class="wzlist">${units.slice(0, 8).map(u => `<div><span class="grow">${esc(u.title)}</span>${u.links.length ? ic('link', 12) : ''}${u.pages ? `<span class="mute">${u.start ? 'p' + u.start + ' · ' : ''}${u.pages}p</span>` : ''}<span class="mute">${hrs(u.mins)}</span></div>`).join('')}${units.length > 8 ? `<div class="mute">…and ${units.length - 8} more</div>` : ''}</div>` : ''}`;
}
function wizardModal() {
  const w = ui.wz, inp = (f, type = 'text', a = '') => `<input type="${type}" data-wz="${f}" value="${esc(w[f])}" ${a}>`;
  const kindOpts = Object.entries(KINDS).map(([k, [n]]) => `<option value="${k}" ${w.kind === k ? 'selected' : ''}>${n}</option>`).join('');
  const modes = [['yt', 'YouTube'], ['book', 'Book'], ['list', 'Paste a list'], ['num', 'Numbered']];
  const tops = w.tid !== 'new' ? topicsOf(w.tid) : [];
  const have = new Set(S.items.filter(i => i.vid).map(i => i.vid));
  let body;
  if (w.mode === 'yt') {
    const L = w.ylist, nSel = L ? L.videos.filter(v => w.ysel[v.id]).length : 0;
    body = `<div class="f"><span>Playlist or video link</span><form class="sitadd" data-form="wzload"><input data-wz="yurl" value="${esc(w.yurl)}" placeholder="https://www.youtube.com/playlist?list=…  or a video link" autocomplete="off"><button class="btn pri" ${w.busy ? 'disabled' : ''}>${w.busy ? 'Loading…' : 'Load'}</button></form></div>
    ${L ? `<div class="ybox"><div class="ch"><div><b>${esc(L.title)}</b><div class="mute small">${L.videos.length} videos · ${hrs(sum(L.videos, v => v.secs) / 60)} total · ${nSel} selected</div></div>
      <div class="seg"><span class="mute small">Videos</span><input class="xs" type="number" min="1" max="${L.videos.length}" data-wz="yfrom" value="${w.yfrom}"><span class="mute small">to</span><input class="xs" type="number" min="1" max="${L.videos.length}" data-wz="yto" value="${w.yto}"><button class="btn sm" data-act="wzrange">Select only these</button><button class="btn sm ghost" data-act="wzall" data-v="1">All</button><button class="btn sm ghost" data-act="wzall" data-v="0">None</button></div></div>
      <div class="ylist">${L.videos.map(v => `<label class="yrow ${w.ysel[v.id] ? 'on' : ''}"><input type="checkbox" data-ysel="${v.id}" ${w.ysel[v.id] ? 'checked' : ''}><span class="yn">${v.n}</span><span class="grow">${esc(v.title)}</span>${have.has(v.id) ? '<span class="chip ok">added</span>' : ''}<span class="mute">${tclock(v.secs)}</span></label>`).join('')}</div></div>` : ''}
    <details class="more" ${w.yvideos.length ? 'open' : ''}><summary>Or add individual videos</summary>
      <textarea class="notes short" data-wz="yvids" placeholder="One YouTube link per line">${esc(w.yvids)}</textarea><button class="btn sm" data-act="wzloadv" ${w.busy ? 'disabled' : ''}>Look them up</button>
      ${w.yvideos.map((v, n) => `<div class="yrow on"><span class="yn">${ic('video', 13)}</span><span class="grow">${esc(v.title)}</span><span class="mute">${tclock(v.secs)}</span><button class="ib" data-act="wzrmv" data-n="${n}" aria-label="Remove">${ic('x', 13)}</button></div>`).join('')}</details>`;
  } else if (w.mode === 'num') body = `<div class="f3"><label class="f">Name${inp('prefix')}</label><label class="f">From${inp('from', 'number', 'min="0"')}</label><label class="f">To${inp('to', 'number', 'min="1"')}</label></div><label class="f">Minutes per unit${inp('unit', 'number', 'min="5" step="5"')}</label>`;
  else if (w.mode === 'book') body = `<label class="f">Table of contents (optional). One chapter per line. Page numbers at the end are read as start pages, or write “30p” or “pp 3-24”.
      <textarea class="notes short" data-wz="list" placeholder="1. Reliable, Scalable, and Maintainable Applications 3&#10;2. Data Models and Query Languages 27&#10;3. Storage and Retrieval 69">${esc(w.list)}</textarea></label>
      <div class="f3"><label class="f">Chapters (if no list)${inp('chapters', 'number', 'min="1"')}</label><label class="f">Total pages${inp('pages', 'number', 'min="0"')}</label><label class="f">Minutes per page${inp('mpp', 'number', 'min="0.5" step="0.5"')}</label></div>
      <p class="mute small">Dense technical books often take 2 to 4 minutes a page with notes. A session asks you which page you reached and continues from there.</p>`;
  else body = `<label class="f">One unit per line. Links in a line are attached. A length like 12:34, 45m or “| 30” is used as its length.
      <textarea class="notes" data-wz="list" placeholder="Lecture 1: Intro to recursion 32:10&#10;Subsets and subsequences | 60">${esc(w.list)}</textarea></label>
      <label class="f">Minutes for lines without a length${inp('unit', 'number', 'min="5" step="5"')}</label>`;
  return `<div class="mh"><div><h2>${ic('plus')} Add a topic</h2><p class="mute small">Bring in a playlist (all of it, a range, or picked videos), single videos, a book or a list. Each becomes a unit you can plan sessions around.</p></div><button class="ib" data-act="mclose" aria-label="Close">${ic('x')}</button></div>
  <div class="wz">
    <div class="f2">
      <label class="f">Track<select data-wz="tid" data-wzr="1"><option value="new" ${w.tid === 'new' ? 'selected' : ''}>+ New track…</option>${popts(w.tid)}</select></label>
      ${w.tid === 'new' ? `<label class="f">Track name${inp('name', 'text', 'placeholder="e.g. DSA, System design"')}</label>` : `<label class="f">Kind<select data-wz="kind" data-wzr="1">${kindOpts}</select></label>`}
      <label class="f">Topic<select data-wz="topic" data-wzr="1"><option value="">${tops.length ? '+ New topic' : 'New topic'}</option>${tops.map(t => `<option value="${t.id}" ${w.topic === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></label>
      ${w.topic ? '<span></span>' : `<label class="f">Topic name${inp('group', 'text', `placeholder="${w.mode === 'book' ? 'e.g. Designing Data-Intensive Applications' : 'e.g. Recursion'}"`)}</label>`}
    </div>
    <div class="seg tabs">${modes.map(([m, l]) => `<button class="btn sm ${w.mode === m ? 'on' : ''}" data-act="wzmode" data-m="${m}">${l}</button>`).join('')}</div>
    ${w.err ? `<div class="nudge warnbg">${ic('clock')}<span>${esc(w.err)}</span></div>` : ''}
    ${body}
    <div class="f2"><label class="f">Finish the track by (optional)${inp('end', 'date')}</label><label class="f">Priority<select data-wz="weight">${WEIGHTS.map(([v, n]) => `<option value="${v}" ${+w.weight === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div id="wzprev" class="wzprev">${wzPreview()}</div>
    <div class="actions"><button class="btn ghost" data-act="mclose">Cancel</button><button class="btn pri big" data-act="wzcreate">${w.ret === 'sit' ? 'Add and plan the session' : 'Add to track'} ${ic('arrow')}</button></div>
  </div>`;
}
function wzCreate() {
  const w = ui.wz, units = wzUnits(w); if (!units.length) return toast('Select or add something first');
  let p = proj(w.tid);
  if (!p) { p = mkP((w.name || '').trim() || (w.group || '').trim() || 'New track', { kind: w.mode === 'book' ? 'book' : w.mode === 'yt' ? 'playlist' : w.kind, weight: +w.weight || 2, unit: +w.unit || 45, mpp: +w.mpp || 2.5, end: w.end || '' }); S.projects.push(p); }
  else { if (w.end) p.end = w.end; p.weight = +w.weight || p.weight; if (w.mode === 'book') p.mpp = +w.mpp || p.mpp; }
  let parent = w.topic && item(w.topic);
  if (!parent && w.group.trim()) { parent = mk(p.id, null, w.group.trim(), { links: w.ylist ? [{ id: uid(), title: 'Playlist', url: 'https://www.youtube.com/playlist?list=' + w.ylist.list }] : [] }); S.items.push(parent); }
  const made = units.map(u => mk(p.id, parent ? parent.id : null, u.title, { est: u.vid || u.pages ? 0 : u.mins, vid: u.vid || '', secs: u.secs || 0, pages: u.pages || 0, p0: u.start || 1, links: u.links || [] }));
  if (parent) { const kidsNow = kids(parent.id), last = kidsNow.length ? S.items.indexOf(kidsNow[kidsNow.length - 1]) : S.items.indexOf(parent); S.items.splice(last + 1, 0, ...made); if (parent.status === 'done') parent.status = 'todo'; }
  else S.items.push(...made);
  S.settings.lastPid = p.id;
  const ret = w.ret; ui.wz = null;
  if (ret === 'sit') { ui.modal = 'sit'; ui.sit = ui.sit || { len: S.settings.sit || 120, res: [], pid: p.id }; ui.sit.pid = p.id; const r = parent || made[0]; if (parent) ui.sit.res.push({ iid: parent.id, lock: null }); else made.forEach(m => ui.sit.res.push({ iid: m.id, lock: null })); if (!r) ui.modal = null; }
  else { ui.modal = null; ui.v = 'project'; ui.pid = p.id; }
  save(); toast(`${made.length} ${w.mode === 'yt' ? 'videos' : 'units'} added to ${parent ? parent.title : p.name}`);
}

/* =====================================================================
   RENDER
   ===================================================================== */
function wakeLater() { const t = today(); let ch = false; S.items.forEach(i => { if (i.later && i.wake && i.wake <= t) { i.later = false; i.wake = ''; ch = true; } }); if (ch) save(); }
function render() {
  wakeLater();
  const nIn = inboxItems().length, nL = laterItems().length, s = S.session;
  const n = (v, icon, l, c) => `<button class="nav ${ui.v === v ? 'on' : ''}" data-act="nav" data-v="${v}">${ic(icon)}<span>${l}</span>${c ? `<span class="n">${c}</span>` : ''}</button>`;
  const cur = s && s.steps[s.cur], ci = cur && item(cur.iid);
  const side = `<div class="brand"><span class="logo"></span>Personal tracker</div>
  <form class="qc" data-form="capture"><input name="title" placeholder="Capture a thought…" autocomplete="off" required><kbd>N</kbd></form>
  ${n('home', 'home', 'Home')}${n('inbox', 'inbox', 'Inbox', nIn)}${n('later', 'later', 'Later', nL)}
  <button class="nav sitbtn" data-act="${s ? 'srun' : 'sit'}">${ic(s ? 'play' : 'chair')}<span>${s ? 'Back to session' : 'Sit down'}</span><kbd>S</kbd></button>
  <div class="sh">Plan</div>${n('planner', 'map', 'Planner')}${n('calendar', 'cal', 'Calendar')}${n('board', 'board', 'Board')}${n('timeline', 'timeline', 'Timeline')}${n('log', 'log', 'Time log')}
  <div class="sh">Tracks<button data-act="addp" aria-label="Add track">${ic('plus', 13)}</button></div>
  ${ordered().map(({ p, d }) => `<button class="nav trk ${ui.v === 'project' && ui.pid === p.id ? 'on' : ''} ${p.paused ? 'paused' : ''}" style="padding-left:${12 + d * 16}px;--c:${p.color}" data-act="nav" data-v="project" data-p="${p.id}"><span class="dot"></span><span>${esc(p.name)}</span><span class="n dim">${projPct(p.id)}%</span></button>`).join('')}
  <div class="foot">${s && !ui.run ? `<button class="timer" data-act="srun"><span class="pulse"></span><b>${cur ? cur.kind === 'break' ? 'Break' : esc(ci ? ci.title : '') : 'Session'}</b><span class="tm"></span></button>` : ''}
  <span id="status">${esc(window.__status || '')}</span><div class="fbtns"><button data-act="export">Export backup</button><button data-act="import">Import</button></div></div>`;
  const views = { home: homeView, inbox: inboxView, later: laterView, planner: plannerView, timeline, log: logView, calendar: calView, board: boardView, project: projectView };
  const main = (views[ui.v] || homeView)();
  const det = ui.run ? '' : detail();
  const key = ui.v + (ui.pid || ''), m0 = $('main'), st = m0 && ui.lastKey === key ? m0.scrollTop : 0;
  const ml = $('.modal'), mst = ml ? ml.parentElement.scrollTop : 0, yl = $('.ylist'), yst = yl ? yl.scrollTop : 0;
  $('#app').className = det ? 'has-det' : '';
  $('#app').innerHTML = `<aside id="side">${side}</aside><main><div class="wrap ${['calendar', 'timeline', 'board'].includes(ui.v) ? 'wide' : ''}">${main}</div></main>${det ? `<aside id="det">${det}</aside>` : ''}
  ${ui.modal && !ui.run ? `<div class="scrim" data-act="mclose-bg"><div class="modal ${ui.modal}" role="dialog">${ui.modal === 'wizard' ? wizardModal() : sitModal()}</div></div>` : ''}${ui.run ? runnerView() : ''}`;
  const m1 = $('main'); if (m1) m1.scrollTop = st; ui.lastKey = key;
  const ml2 = $('.modal'); if (ml2) ml2.parentElement.scrollTop = mst; const yl2 = $('.ylist'); if (yl2) { yl2.scrollTop = yst; if (ui.yscroll) { const r = yl2.children[ui.yscroll - 1]; if (r) yl2.scrollTop = r.offsetTop - yl2.offsetTop - 4; ui.yscroll = 0; } }
  const sc = $('#sc'), nl = $('.nowline'); if (sc && nl) sc.scrollLeft = Math.max(0, nl.offsetLeft - 260);
  $$('textarea.dtitle, .cap textarea').forEach(autoGrow);
  if (ui.refocus) { const e = $(ui.refocus); if (e) e.focus(); ui.refocus = null; }
  tick();
}
const autoGrow = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; };
function tick() {
  const s = S.session;
  if (!s) { document.title = BASE_TITLE; return; }
  const st = s.steps[s.cur], el = (Date.now() - s.st) / 1000, len = st ? st.mins * 60 : 0, over = st && el > len;
  const txt = !st ? 'done' : over ? '+' + tclock(el - len) : tclock(len - el);
  $$('.tm').forEach(e => { e.textContent = txt; });
  $$('.tot').forEach(e => { e.textContent = hrs((Date.now() - s.t0) / 6e4); });
  const r = $('#ring'); if (r && len) { const C = 2 * Math.PI * 110; r.style.strokeDashoffset = C * (1 - Math.min(1, el / len)); }
  const it = st && item(st.iid); document.title = txt + ' · ' + (st ? st.kind === 'break' ? 'Break' : it ? it.title : '' : 'Session');
  if (over && !st.rang) { st.rang = true; chime(); save(); const f = $('#focus'); if (f) f.classList.add('rang'); const x = $('.rsub'); if (x) x.textContent = st.kind === 'break' ? 'break is over' : 'time is up for this step'; }
}
setInterval(tick, 1000);
let actx;
const ensureAudio = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {} };
function chime() { try { ensureAudio(); [0, 0.35, 0.7].forEach((d, k) => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = [660, 880, 990][k]; o.connect(g); g.connect(actx.destination); const t0 = actx.currentTime + d; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5); o.start(t0); o.stop(t0 + 0.55); }); } catch (e) {} }

/* =====================================================================
   ACTIONS
   ===================================================================== */
function openFile(u) {
  if (!serverMode) return toast('Local files open only when the app runs from the start script');
  fetch('/api/open', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: u }) })
    .then(r => r.ok ? toast('Opening file…') : r.text().then(x => toast(x || 'Could not open that file'))).catch(() => toast('Could not reach the local server'));
}
function reorder(dragId, targetId) {
  const a = item(dragId), b = item(targetId); if (!a || !b || a === b || b.parent === a.id) return;
  const target = !a.parent && b.parent ? item(b.parent) : b; if (!target || target === a) return;
  S.items.splice(S.items.indexOf(a), 1); S.items.splice(S.items.indexOf(target), 0, a);
  if (a.parent && b.parent && a.parent !== b.parent) a.parent = b.parent;
}
function setProgress(i, kind, v) {
  if (kind === 'video') { const p = parseClock(v); if (p == null) return false; i.pos = Math.max(0, Math.min(i.secs || p, p)); if (i.secs && i.pos >= i.secs - 15) { i.pos = i.secs; complete(i); } else if (i.status === 'done') i.status = 'doing'; }
  else if (kind === 'book') { const pg = +v; if (!pg && pg !== 0) return false; i.at = Math.max(0, Math.min(i.pages, pg - i.p0 + 1)); if (i.pages && i.at >= i.pages) complete(i); else if (i.status === 'done') i.status = 'doing'; }
  syncParent(i); return true;
}

document.addEventListener('click', e => {
  const a0 = e.target.closest('a[href]');
  if (a0) { if (/^file:/i.test(a0.getAttribute('href'))) { e.preventDefault(); openFile(a0.getAttribute('href')); } return; }
  const db = e.target.closest('label.datebtn'); if (db) { const inp = db.querySelector('input'); if (e.target !== inp) { e.preventDefault(); try { inp.showPicker(); } catch (x) { inp.focus(); } } return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, i = item(el.dataset.i), t = today(), s = S.session;
  if (a === 'mclose-bg') { if (e.target !== el) return; ui.modal = null; }
  else if (a === 'nav') { ui.v = el.dataset.v; ui.pid = el.dataset.v === 'project' ? el.dataset.p : null; ui.sel = null; }
  else if (a === 'sel') { if (String(window.getSelection && window.getSelection()).length) return; ui.sel = ui.sel === el.dataset.i && el.classList.contains('row') ? null : el.dataset.i; }
  else if (a === 'close') ui.sel = null;
  else if (a === 'done') { if (!i) return; const was = i.status === 'done'; toggleDone(i); if (was) { if (i.vid && i.pos >= i.secs) i.pos = 0; if (i.pages && i.at >= i.pages) i.at = 0; } syncParent(i); save(); if (!was) toast('Done: ' + i.title); }
  else if (a === 'today') { i.plan = t; i.later = false; i.wake = ''; i.after = ''; save(); toast('Pinned to today in the planner'); }
  else if (a === 'later') { i.later = true; i.plan = ''; save(); toast('Parked in Later'); }
  else if (a === 'back') { i.later = false; i.wake = ''; save(); toast(i.pid ? 'Back in ' + tname(i) : 'Back in the Inbox'); }
  else if (a === 'pause') { const p = proj(el.dataset.p); p.paused = !p.paused; save(); }
  /* session builder */
  else if (a === 'sit') { const add = el.dataset.add ? [el.dataset.add] : el.dataset.addplan ? getPlan().days[0].list.map(x => x.iid) : []; openSit(+el.dataset.len || 0, add); ui.sel = null; }
  else if (a === 'sitlen') ui.sit.len = +el.dataset.len;
  else if (a === 'sitadd') { if (!ui.sit.res.some(r => r.iid === el.dataset.i)) ui.sit.res.push({ iid: el.dataset.i, lock: null }); }
  else if (a === 'sitrm') ui.sit.res = ui.sit.res.filter(r => r.iid !== el.dataset.i);
  else if (a === 'sitm') { const b = buildSession(ui.sit.len, ui.sit.res), x = b.R.find(r => r.r.iid === el.dataset.i); if (x) x.r.lock = Math.max(0, Math.round((x.a + +el.dataset.d) / 5) * 5); }
  else if (a === 'sitgo') startSession(ui.sit.len, ui.sit.res);
  else if (a === 'sithint') ui.sit.hint = null;
  else if (a === 'sitlist') { const u = ui.sit.hint.url; ui.sit.hint = null; openWizardYT(ui.sit.pid, u, 'sit'); render(); wzLoad(); return; }
  /* quick session + runner */
  else if (a === 'quick') { if (!i) return; quickSession(i); ui.sel = null; }
  else if (a === 'srun') { ui.run = true; ui.sum = null; }
  else if (a === 'smin') ui.run = false;
  else if (a === 'snext') { closeStep('done'); save(); }
  else if (a === 'sstop') { const st = s.steps[s.cur]; if (st.kind === 'task' || st.kind === 'video' || st.kind === 'book') ui.stop = true; }
  else if (a === 'sfin') { const st = s.steps[s.cur], it = item(st.iid); if (it && it.status !== 'done') complete(it); if (it) syncParent(it); st.reached = it && (it.vid ? it.secs : it.pages ? it.pages : null); closeStep('done'); retarget(); save(); }
  else if (a === 'snot') { closeStep('done'); retarget(); save(); }
  else if (a === 'sskip') { closeStep('skip'); save(); }
  else if (a === 'send') { if (s && s.steps[s.cur] && !confirm('End the session now? Time so far is logged.')) return; endSession(); save(); }
  else if (a === 'sclose') { ui.sum = null; ui.run = false; ui.v = 'home'; }
  /* wizard */
  else if (a === 'mclose') { if (ui.modal === 'wizard' && ui.wz && ui.wz.ret === 'sit') { ui.modal = 'sit'; ui.wz = null; } else { ui.modal = null; ui.wz = null; } }
  else if (a === 'wizard') { ui.wz = wzDefaults(el.dataset.p, el.dataset.topic); ui.modal = 'wizard'; }
  else if (a === 'wzmode') { ui.wz.mode = el.dataset.m; ui.wz.err = ''; if (el.dataset.m === 'book') ui.wz.kind = 'book'; }
  else if (a === 'wzcreate') wzCreate();
  else if (a === 'wzloadv') { wzLoadVideos(); return; }
  else if (a === 'wzrmv') ui.wz.yvideos.splice(+el.dataset.n, 1);
  else if (a === 'wzall') { const on = el.dataset.v === '1'; ui.wz.ylist.videos.forEach(v => { ui.wz.ysel[v.id] = on; }); }
  else if (a === 'wzrange') { const w = ui.wz, f = Math.max(1, +w.yfrom || 1), to = Math.max(f, +w.yto || f); const have = new Set(S.items.filter(i => i.vid).map(i => i.vid)); w.ysel = {}; w.ylist.videos.forEach(v => { if (v.n >= f && v.n <= to && !have.has(v.id)) w.ysel[v.id] = true; }); ui.yscroll = f; }
  /* misc */
  else if (a === 'pday') { const d = el.dataset.day; ui.pday = ui.pday === d ? null : d; }
  else if (a === 'fold') { ui.fold = ui.fold || {}; ui.fold[el.dataset.i] = !ui.fold[el.dataset.i]; }
  else if (a === 'showdone') ui.showDone = !ui.showDone;
  else if (a === 'deli') { if (!confirm('Delete "' + i.title + '" and its units?')) return; const ids = [i.id, ...kids(i.id).map(k => k.id)]; S.items = S.items.filter(x => !ids.includes(x.id)); if (s) s.steps.forEach(x => { if (ids.includes(x.iid) && x.st === 'todo') x.st = 'skip'; }); ui.sel = null; save(); }
  else if (a === 'delp') { const p = proj(el.dataset.p); if (!confirm('Delete track "' + p.name + '" and everything in it?')) return; const ids = pdesc(p.id); S.items = S.items.filter(x => !ids.includes(x.pid)); S.projects = S.projects.filter(x => !ids.includes(x.id)); ui = { ...ui, v: 'planner', pid: null, sel: null }; save(); }
  else if (a === 'dell') { S.logs = S.logs.filter(l => l.id !== el.dataset.l); save(); }
  else if (a === 'addp') { const nm = (prompt('Track name (e.g. DSA, ML, System design)') || '').trim(); if (!nm) return; const par = proj(el.dataset.p); const p = mkP(nm, { color: par ? par.color : COLORS[S.projects.length % COLORS.length], parent: par ? par.id : null }); S.projects.push(p); ui = { ...ui, v: 'project', pid: p.id, sel: null }; save(); }
  else if (a === 'dellink') { const o = el.dataset.k === 'proj' ? proj(el.dataset.id) : item(el.dataset.id); o.links = (o.links || []).filter(l => l.id !== el.dataset.l); save(); }
  else if (a === 'cal') { const d = +el.dataset.d, c = ui.cal; if (!d) ui.cal = { ...c, m: t.slice(0, 7), d: t, sel: [t] }; else if (c.mode === 'week' || c.mode === 'day') { c.d = addDays(c.d, d * (c.mode === 'week' ? 7 : 1)); c.m = c.d.slice(0, 7); c.sel = [c.d]; } else { const [y, m] = c.m.split('-').map(Number); c.m = iso(new Date(Date.UTC(y, m - 1 + d, 1))).slice(0, 7); } }
  else if (a === 'mode') { ui.cal.mode = el.dataset.m; ui.cal.m = ui.cal.d.slice(0, 7); ui.cal.sel = [ui.cal.d]; }
  else if (a === 'multi') ui.cal.multi = !ui.cal.multi;
  else if (a === 'day') {
    if (skipClick) { skipClick = false; return; }
    const ds = el.dataset.day, c = ui.cal, pick = (e.ctrlKey || e.metaKey || c.multi) && c.mode === 'month';
    if (pick) { const set = new Set(c.sel && c.sel.length ? c.sel : [c.d]); set.has(ds) ? set.delete(ds) : set.add(ds); c.sel = [...set].sort(); if (!c.sel.length) c.sel = [ds]; }
    else if (e.shiftKey && c.mode === 'month') c.sel = rangeDays(c.d, ds);
    else { c.sel = [ds]; c.m = ds.slice(0, 7); if (el.dataset.go) c.mode = el.dataset.go; }
    if (!e.shiftKey) c.d = ds;
  }
  else if (a === 'export') { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })); x.download = 'personal-tracker-' + t + '.json'; x.click(); return; }
  else if (a === 'import') { $('#imp').click(); return; }
  else return;
  render();
});

document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (e.key === 'Enter' && e.target.matches('.bar')) e.target.click();
  if (e.key === 'Enter' && !e.shiftKey && e.target.matches('textarea[name=title], textarea.dtitle')) { e.preventDefault(); if (e.target.form) e.target.form.requestSubmit(); else e.target.blur(); }
  if (e.key === 'Escape') { if (typing) { e.target.blur(); return; } if (ui.run) { if (ui.sum) ui.sum = null; ui.run = false; } else if (ui.modal) { ui.modal = ui.modal === 'wizard' && ui.wz && ui.wz.ret === 'sit' ? 'sit' : null; } else if (ui.sel) ui.sel = null; else return; render(); }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || ui.modal) return;
  if (e.key === 'n' || e.key === 'N') { const q = $('.qc input'); if (q) { e.preventDefault(); q.focus(); } }
  if ((e.key === 's' || e.key === 'S') && !ui.run) { e.preventDefault(); if (S.session) ui.run = true; else openSit(0); render(); const q = $('.sitadd input'); if (q) q.focus(); }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.matches('.cap textarea, textarea.dtitle')) autoGrow(el);
  if (el.dataset.wz && ui.wz && !el.dataset.wzr) { ui.wz[el.dataset.wz] = el.value; if (['yurl', 'yvids', 'yfrom', 'yto'].includes(el.dataset.wz)) return; clearTimeout(ui.wzT); ui.wzT = setTimeout(() => { const p = $('#wzprev'); if (p) p.innerHTML = wzPreview(); }, 150); }
});
document.addEventListener('change', e => {
  const el = e.target, t = today();
  if (el.id === 'imp') { const f = el.files[0]; if (!f) return; f.text().then(x => { const d = migrate(JSON.parse(x)); if (!d) throw 0; S = d; save(); render(); }).catch(() => alert('That file is not a Personal tracker backup.')); return; }
  if (el.dataset.bf) { ui.bf = el.value; return render(); }
  if (el.dataset.ysel) { ui.wz.ysel[el.dataset.ysel] = el.checked; return render(); }
  if (el.dataset.wz) { if (el.dataset.wzr) { const k = el.dataset.wz; ui.wz[k] = el.value; if (k === 'tid') { const keep = { ...ui.wz }; ui.wz = { ...wzDefaults(el.value === 'new' ? null : el.value), mode: keep.mode, list: keep.list, yurl: keep.yurl, ylist: keep.ylist, ysel: keep.ysel, yfrom: keep.yfrom, yto: keep.yto, yvideos: keep.yvideos, group: keep.group, ret: keep.ret }; } if (k === 'kind') { ui.wz.prefix = KINDS[el.value][1]; if (el.value === 'book') ui.wz.mode = 'book'; } return render(); } return; }
  if (el.dataset.set) { S.settings[el.dataset.set] = el.dataset.set === 'brk' ? el.value : +el.value; save(); return render(); }
  if (el.dataset.capd != null) { S.settings.cap[+el.dataset.capd] = Math.max(0, Math.round((+el.value || 0) * 60)); save(); return render(); }
  if (el.dataset.sitlen != null) { ui.sit.len = Math.max(10, Math.round(+el.value || 60)); return render(); }
  if (el.dataset.sitpid != null) { ui.sit.pid = el.value; S.settings.lastPid = el.value; save(); return; }
  if (el.dataset.sitpick != null) { if (el.value && !ui.sit.res.some(r => r.iid === el.value)) ui.sit.res.push({ iid: el.value, lock: null }); return render(); }
  if (el.dataset.sitpage) { const i = item(el.dataset.sitpage); setProgress(i, 'book', +el.value); save(); return render(); }
  if (el.dataset.sitpages) { const i = item(el.dataset.sitpages); i.pages = Math.max(0, +el.value || 0); i.p0 = 1; save(); ui.sit.err = ''; return render(); }
  if (el.dataset.sitpos) { const i = item(el.dataset.sitpos); setProgress(i, 'video', el.value); save(); return render(); }
  if (el.dataset.clock) { const i = item(el.dataset.i); setProgress(i, 'video', el.value); save(); return render(); }
  if (el.dataset.page) { const i = item(el.dataset.page); setProgress(i, 'book', +el.value); save(); return render(); }
  if (el.dataset.move) { const i = item(el.dataset.move); i.pid = el.value || null; kids(i.id).forEach(k => { k.pid = i.pid; }); save(); toast('Moved to ' + tname(i)); return render(); }
  const f = el.dataset.f; if (!f) return;
  const v = el.type === 'checkbox' ? el.checked : el.value;
  if (el.dataset.p) {
    const p = proj(el.dataset.p); p[f] = ['weight', 'unit', 'chunk', 'mpp'].includes(f) ? +v || p[f] : v;
    if (p.end && p.start && p.end < p.start) p.start = p.end;
  } else {
    const i = item(el.dataset.i); if (!i) return;
    if (f === 'status' && v === 'done') complete(i);
    else i[f] = ['est', 'pages', 'p0'].includes(f) ? Math.max(0, +v || 0) : f === 'title' ? String(v).replace(/\s*\n\s*/g, ' ').trim() || i.title : v;
    if (f === 'p0' && !i.p0) i.p0 = 1;
    if (f === 'pid') { i.pid = v || null; kids(i.id).forEach(k => { k.pid = i.pid; }); }
    if (f === 'rep' && v && !i.due) i.due = t;
    if (f === 'plan' && v) { i.later = false; i.after = ''; }
    if (f === 'wake' && v) i.later = true;
    if (f === 'status') syncParent(i);
  }
  save(); render();
});
document.addEventListener('submit', e => {
  const f = e.target.dataset.form; if (!f) return; e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target)), t = today(), lines = String(d.title || '').split(/\n/).map(x => x.trim()).filter(Boolean);
  let refocus = '.cap textarea';
  if (f === 'sitadd') { e.target.q.value = ''; sitAdd(d.q); return; }
  if (f === 'wzload') { wzLoad(); return; }
  if (f === 'stopat') {
    const s = S.session, st = s.steps[s.cur], i = item(st.iid);
    if (!setProgress(i, st.kind, d.v)) return toast(st.kind === 'video' ? 'Use minutes:seconds, like 41:10' : 'Enter a page number');
    st.reached = posOf(i); closeStep('done'); retarget(); save(); render(); return;
  }
  if (f === 'add' || f === 'capture' || f === 'park') {
    const to = e.target.dataset.to || 'inbox', pid = to === 'track' ? e.target.dataset.pid : null;
    lines.forEach(line => { const { title, links } = parseCapture(line); if (!title) return; S.items.push(mk(pid, null, title, { links, later: to === 'later' })); });
    if (f === 'capture') { toast(lines.length > 1 ? `${lines.length} things captured to Inbox` : 'Captured to Inbox'); refocus = '.qc input'; }
    if (f === 'park') { toast('Parked in your Inbox. Back to it.'); refocus = '.park input'; }
  }
  if (f === 'sub') { const par = item(e.target.dataset.i); const { title, links } = parseCapture(d.title); S.items.push(mk(par.pid, par.id, title, { links })); refocus = '#det .cap input'; }
  if (f === 'link') {
    const o = e.target.dataset.k === 'proj' ? proj(e.target.dataset.id) : item(e.target.dataset.id);
    const raw = String(d.url || '').split(/\n|\s(?=https?:|www\.|file:)/).map(x => x.trim()).filter(Boolean);
    raw.forEach(u => (o.links = o.links || []).push({ id: uid(), title: raw.length === 1 ? String(d.title || '').trim() : '', url: normUrl(u) }));
    toast(raw.length > 1 ? `${raw.length} links added` : 'Link added'); refocus = null;
  }
  if (f === 'calnew') {
    const c = ui.cal, ds = c.sel && c.sel.length ? c.sel : [c.d], pid = d.pid || null, mode = (e.submitter && e.submitter.value) || 'each';
    lines.forEach(line => { const { title, links } = parseCapture(line); if (ds.length > 1 && mode === 'span') S.items.push(mk(pid, null, title, { links, start: ds[0], due: ds[ds.length - 1], time: d.time || '' })); else ds.forEach(x => S.items.push(mk(pid, null, title, { links, due: x, time: d.time || '' }))); });
  }
  if (f === 'log') { S.logs.push({ id: uid(), iid: null, pid: d.pid, mins: +d.mins || 0, date: d.date, note: String(d.note || '').trim() }); refocus = null; }
  ui.refocus = refocus; save(); render();
});

/* drag: calendar range select, card moves, reordering */
const rangeDays = (a, b) => { if (a > b) [a, b] = [b, a]; const n = Math.min(days(a, b), 120); return Array.from({ length: n + 1 }, (_, k) => addDays(a, k)); };
let dsel = null, skipClick = false;
const paint = () => { const r = new Set(rangeDays(dsel.a, dsel.b)); $$('.day').forEach(x => x.classList.toggle('rng', r.has(x.dataset.day))); };
document.addEventListener('mousedown', e => { const c = e.target.closest && e.target.closest('.day'); if (!c || e.target.closest('.cc') || e.shiftKey || e.ctrlKey || e.metaKey || e.button) return; dsel = { a: c.dataset.day, b: c.dataset.day, moved: false }; });
document.addEventListener('mouseover', e => { if (!dsel) return; const c = e.target.closest('.day'); if (!c || c.dataset.day === dsel.b) return; dsel.b = c.dataset.day; dsel.moved = true; paint(); });
document.addEventListener('mouseup', () => { if (!dsel) return; const d = dsel; dsel = null; if (!d.moved) return; ui.cal.sel = rangeDays(d.a, d.b); ui.cal.d = ui.cal.sel[0]; skipClick = true; setTimeout(() => { skipClick = false; }, 0); render(); });
let drag = null; const clr = () => $$('.over').forEach(x => x.classList.remove('over'));
document.addEventListener('dragstart', e => { const t = e.target.closest && e.target.closest('[data-i][draggable]'); if (t) { drag = t.dataset.i; if (e.dataTransfer) { e.dataTransfer.setData('text/plain', drag); e.dataTransfer.effectAllowed = 'move'; } } });
document.addEventListener('dragover', e => { const z = drag && e.target.closest('[data-col],[data-day],[data-drop]'); if (z && z.dataset.drop !== drag) { e.preventDefault(); clr(); z.classList.add('over'); } });
document.addEventListener('drop', e => {
  const z = drag && e.target.closest('[data-col],[data-day],[data-drop]'); if (!z) return; e.preventDefault();
  const i = item(drag), id = drag; drag = null; clr(); if (!i) return;
  if (z.dataset.drop) reorder(id, z.dataset.drop);
  else if (z.dataset.col) { if (z.dataset.col === 'done' && i.status !== 'done') complete(i); else { if (i.status === 'done') i.doneOn = ''; i.status = z.dataset.col; } }
  else { if (i.plan) i.plan = z.dataset.day; else i.due = z.dataset.day; if (z.dataset.hour !== undefined) i.time = String(z.dataset.hour).padStart(2, '0') + ':00'; if (i.start > i.due) i.start = i.due; }
  save(); render();
});
document.addEventListener('dragend', () => { drag = null; clr(); });

/* boot */
render();
fetch('/api/data').then(r => r.ok ? r.json() : Promise.reject()).then(d => {
  serverMode = true; const m = migrate(d); if (m) S = m;
  save(); render(); setStatus('Saved to data.json');
}).catch(() => setStatus('Browser storage only. Run the start script to save to a file.'));
