'use strict';
/* =====================================================================
   Placement map: capture → sort → plan the day → focus → wrap up
   Everything runs locally. The planner is a plain deterministic scheduler.
   ===================================================================== */

/* ---------------- utilities ---------------- */
const KEY = 'placement-map-v2', OLD = 'placement-map-v1', BASE_TITLE = 'Placement map';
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
const relDay = s => { const n = days(today(), s); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? `${-n} days ago` : n < 7 ? short(s) : fmt(s); };
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const COLORS = ['#8B8CFF', '#4CC2F0', '#3ECF8E', '#F5B84D', '#F16A7F', '#2DD4BF', '#C084FC', '#FB923C'];
const RECOLOR = { '#4C8DF6': '#38BDF8', '#A56BE8': '#8B5CF6', '#3DBE8B': '#34D399', '#E8A33D': '#FBBF24', '#E8647C': '#FB7185', '#45B8C4': '#2DD4BF', '#2F6FED': '#38BDF8', '#8A4FD3': '#8B5CF6', '#1E8A5A': '#34D399', '#C27A0E': '#FBBF24' };
const KINDS = { course: ['Course', 'Lecture'], playlist: ['Playlist', 'Video'], book: ['Book', 'Chapter'], project: ['Project', 'Step'], practice: ['Practice', 'Problem set'], other: ['Other', 'Part'] };
const WEIGHTS = [[1, 'Low'], [2, 'Normal'], [3, 'High'], [5, 'Top']];
const wname = w => (WEIGHTS.find(x => x[0] === +w) || WEIGHTS[1])[1];

/* icons (stroke, 24 grid) */
const ICONS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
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
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  video: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
  code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  spark: '<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
};
const ic = (n, s = 16) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* links */
const URL_SRC = String.raw`(?:https?:\/\/|file:\/\/\/?|www\.)[^\s<>"'\]]+|\b[a-zA-Z]:\\[^\s<>"'|?*]+`;
const urlRe = () => new RegExp(URL_SRC, 'g');
function normUrl(u) {
  u = String(u).trim().replace(/[.,;:!?]+$/, '');
  if (u.endsWith(')') && !u.includes('(')) u = u.slice(0, -1);
  if (/^(https?|file):/i.test(u)) return u;
  if (/^[a-z]:[\\/]/i.test(u)) return 'file:///' + u.replace(/\\/g, '/');
  return 'https://' + u;
}
function prettyUrl(u) {
  try {
    const x = new URL(u);
    if (x.protocol === 'file:') return decodeURIComponent(x.pathname.split('/').pop() || x.pathname);
    if (/youtu/.test(x.hostname)) return 'YouTube' + (x.searchParams.get('list') ? ' playlist' : ' video');
    const p = decodeURIComponent(x.pathname.replace(/\/$/, '')), h = x.hostname.replace(/^www\./, '');
    return p ? h + (p.length > 34 ? '/…' + p.slice(-26) : p) : h;
  } catch (e) { return u; }
}
const linkLabel = l => l.title || prettyUrl(l.url);
const linkIcon = u => /youtu\.?be/i.test(u) ? 'video' : /github\.com/i.test(u) ? 'code' : /^file:/i.test(u) ? 'file' : /\.pdf($|\?)/i.test(u) ? 'book' : 'link';
const notesLinks = s => (String(s || '').match(urlRe()) || []).map(u => ({ id: 'n:' + u, title: '', url: normUrl(u), fromNotes: true }));
const linksOf = o => { if (!o) return []; const seen = new Set(), out = []; [...(o.links || []), ...notesLinks(o.notes)].forEach(l => { if (!seen.has(l.url)) { seen.add(l.url); out.push(l); } }); return out; };
const linkChip = l => `<a class="lk" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" title="${esc(l.url)}">${ic(linkIcon(l.url), 13)}<span>${esc(linkLabel(l))}</span></a>`;
const linkIcons = o => linksOf(o).slice(0, 3).map(l => `<a class="lki" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" title="${esc(linkLabel(l))}">${ic(linkIcon(l.url), 14)}</a>`).join('');
/* "Watch this https://…" → title + links. A bare link becomes its own title. */
function parseCapture(text) {
  const links = [];
  let title = String(text).replace(urlRe(), m => { links.push({ id: uid(), title: '', url: normUrl(m) }); return ' '; }).replace(/\s+/g, ' ').trim();
  if (!title && links.length) title = prettyUrl(links[0].url);
  return { title, links };
}

/* ---------------- data ---------------- */
const defSettings = () => ({ cap: [240, 240, 240, 240, 240, 300, 300], over: {}, focus: 50 });
const mk = (pid, parent, title, o = {}) => ({ id: uid(), pid, parent, title, notes: '', status: 'todo', start: '', due: '', est: 0, pages: 0, created: today(), links: [], priority: '', time: '', rep: '', until: '', hist: [], later: false, wake: '', plan: '', after: '', ...o });
const mkP = (name, o = {}) => ({ id: uid(), name, color: COLORS[S.projects.length % COLORS.length], start: today(), end: '', notes: '', parent: null, links: [], kind: 'other', weight: 2, unit: 45, chunk: 90, mpp: 2.5, paused: false, ...o });
function seed() {
  const t = today(), P = (name, kind, color, w) => ({ id: uid(), name, kind, color, start: t, end: addDays(t, w * 7), notes: '', parent: null, links: [], weight: 2, unit: 45, chunk: 90, mpp: 2.5, paused: false });
  const ps = [P('DSA', 'playlist', COLORS[0], 16), P('System design', 'book', COLORS[1], 12), P('Core CS', 'course', COLORS[2], 8)], items = [];
  const T = (p, title, subs = []) => { const x = mk(p.id, null, title); items.push(x); subs.forEach(n => items.push(mk(p.id, x.id, n))); };
  T(ps[0], 'Arrays and hashing', ['Lecture 1', 'Lecture 2', 'Lecture 3']);
  T(ps[1], 'Fundamentals: latency, CAP, caching');
  T(ps[2], 'OOPs, OS, DBMS, CN revision', ['OOPs', 'OS', 'DBMS', 'CN']);
  return { v: 3, settings: defSettings(), projects: ps, items, logs: [], timer: null, days: {} };
}
function migrate(d) {
  if (!d || !Array.isArray(d.projects)) return null;
  if (!d.v || d.v < 2) {
    const items = [];
    d.projects.forEach(p => (p.milestones || []).forEach(m => items.push(mk(p.id, null, m.text, { id: m.id, status: m.done ? 'done' : 'todo' }))));
    d = { v: 2, projects: d.projects.map(({ milestones, ...p }) => p), items, logs: (d.logs || []).map(l => ({ ...l, iid: null })), timer: null };
  }
  d.v = 3;
  const s = defSettings(); d.settings = { ...s, ...(d.settings || {}) };
  if (!Array.isArray(d.settings.cap) || d.settings.cap.length !== 7) d.settings.cap = s.cap;
  d.settings.over = d.settings.over || {};
  d.days = d.days || {}; d.logs = d.logs || []; d.items = d.items || []; d.timer = d.timer || null;
  d.projects.forEach((p, n) => {
    p.color = RECOLOR[p.color] || p.color || COLORS[n % COLORS.length];
    Object.entries({ links: [], parent: null, kind: 'other', weight: 2, unit: 45, chunk: 90, mpp: 2.5, paused: false, notes: '', start: '', end: '' }).forEach(([k, v]) => { if (p[k] == null) p[k] = v; });
  });
  const base = mk(null, null, '');
  d.items.forEach(i => Object.keys(base).forEach(k => { if (i[k] == null) i[k] = Array.isArray(base[k]) ? [] : k === 'id' ? uid() : base[k]; }));
  return d;
}
function local() { for (const k of [KEY, OLD]) { try { const d = migrate(JSON.parse(localStorage.getItem(k))); if (d) return d; } catch (e) {} } return null; }

let S = local() || seed(), serverMode = false, saveT, ver = 0;
let ui = { v: 'today', pid: null, sel: null, focus: null, modal: null };
const setStatus = t => { window.__status = t; const e = $('#status'); if (e) e.textContent = t; };
function save() {
  ver++;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  if (!serverMode) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S) })
    .then(r => { if (!r.ok) throw 0; setStatus('Saved to data.json'); }).catch(() => setStatus('Save failed. Is the start script running?')), 250);
}

/* lookups */
const item = id => S.items.find(i => i.id === id), proj = id => S.projects.find(p => p.id === id);
const kids = id => S.items.filter(i => i.parent === id);
const nDone = l => l.filter(x => x.status === 'done').length;
const spent = i => { const ids = [i.id, ...kids(i.id).map(k => k.id)]; return sum(S.logs.filter(l => ids.includes(l.iid)), l => l.mins); };
const kidsP = id => S.projects.filter(p => p.parent === id);
const pdesc = id => [id, ...kidsP(id).flatMap(c => pdesc(c.id))];
const ppath = p => p.parent && proj(p.parent) ? ppath(proj(p.parent)) + ' / ' + p.name : p.name;
const ordered = (par = null, d = 0) => S.projects.filter(p => (p.parent || null) === par).flatMap(p => [{ p, d }, ...ordered(p.id, d + 1)]);
const popts = sel => ordered().map(({ p, d }) => `<option value="${p.id}" ${sel === p.id ? 'selected' : ''}>${'– '.repeat(d)}${esc(p.name)}</option>`).join('');
const projPct = id => { const ids = pdesc(id), a = S.items.filter(i => ids.includes(i.pid)); return a.length ? Math.round(100 * nDone(a) / a.length) : 0; };
const colorOf = i => (proj(i && i.pid) || { color: '#6b6b76' }).color;
const tname = i => { const p = proj(i.pid); return p ? p.name : 'Inbox'; };
const loggedOn = (ds, iid) => sum(S.logs.filter(l => l.date === ds && (!iid || l.iid === iid)), l => l.mins);
const isDoneT = i => i.status === 'done' || (i.hist || []).includes(today());
const inboxItems = () => S.items.filter(i => !i.pid && !i.parent && i.status !== 'done' && !i.later && !i.due && !i.plan);
const laterItems = () => S.items.filter(i => i.later && i.status !== 'done');
const dayRec = ds => (S.days[ds] = S.days[ds] || {});
const capOf = ds => { const o = S.settings.over[ds]; return o != null ? o : S.settings.cap[dow(ds)]; };
const pagesFor = (i, mins) => { const p = proj(i.pid); return i.pages && p ? Math.max(1, Math.round(mins / (p.mpp || 2.5))) : 0; };
let toastT;
function toast(msg) { let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; document.body.appendChild(e); } e.textContent = msg; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2400); }

/* =====================================================================
   PLANNER
   For each day from today: capacity = your hours for that weekday.
   1. Pinned ("do on") items, timed items and repeats land on their date.
   2. Items with a deadline are scheduled just in time, with a 2-day buffer.
   3. Tracks with a finish date get their fair daily share (pace).
   4. Remaining time goes to tracks by priority, in each track's order.
   Big items are split into sessions no longer than the track's session length.
   ===================================================================== */
function plan(o = {}) {
  const t = today(), H = o.horizon || 366, items = o.items || S.items, projects = o.projects || S.projects;
  const P = {}, byId = {}, kidsOf = {}, spentBy = {}, loggedT = {};
  projects.forEach(p => { P[p.id] = p; });
  items.forEach(i => { byId[i.id] = i; if (i.parent) (kidsOf[i.parent] = kidsOf[i.parent] || []).push(i); });
  S.logs.forEach(l => { if (!l.iid) return; spentBy[l.iid] = (spentBy[l.iid] || 0) + l.mins; if (l.date === t) loggedT[l.iid] = (loggedT[l.iid] || 0) + l.mins; });
  const loggedToday = sum(S.logs.filter(l => l.date === t), l => l.mins);
  const openKid = i => (kidsOf[i.id] || []).some(k => k.status !== 'done');
  const ok = i => i.status !== 'done' && !i.later && !openKid(i);
  const tp = i => P[i.pid] || {};
  const rem = {}, fixed = [], dl = [], seqs = {}, rem0 = {};
  items.forEach(i => {
    if (!ok(i)) return;
    rem[i.id] = i.est ? Math.max(15, i.est - (spentBy[i.id] || 0)) : (tp(i).unit || 30);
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
  const capFn = o.capOf || capOf, capA = [], cntA = [0];
  for (let k = 0; k <= H; k++) { let c = capFn(addDays(t, k)); if (k === 0) c = Math.max(0, c - loggedToday); capA.push(c); cntA.push(cntA[k] + (c > 0 ? 1 : 0)); }
  const capDays = (k, e) => e < k ? 0 : Math.max(1, cntA[Math.min(e, H) + 1] - cntA[k]);
  const commit = !o.ignoreCommit && S.days[t] && S.days[t].plan;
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
    if (k === 0 && commit) {
      commit.forEach(e => { const i = byId[e.iid]; if (i && rem[i.id] > 0) add(i, Math.max(0, e.mins - (loggedT[i.id] || 0)), 'today'); });
      out.push(day); continue;
    }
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
  while (out.length < 15) { const k = out.length, d = addDays(t, k); out.push({ d, cap: capA[k] != null ? capA[k] : capFn(d), used: 0, list: [] }); }
  const unfinished = {}; Object.keys(seqs).forEach(id => { if (sum(seqs[id], i => Math.max(0, rem[i.id])) > 0) unfinished[id] = true; });
  return { days: out, finish, itemEnd, firstDay, rem0, unfinished, rem };
}
let memo = null;
const getPlan = () => { const k = ver + '|' + today(); if (!memo || memo.k !== k) memo = { k, r: plan() }; return memo.r; };
const why = w => ({ fixed: 'Pinned', due: 'Deadline', pace: 'On pace', today: '', fill: '' }[w] || '');

function trackStats(p, pl) {
  const ids = [p.id], all = S.items.filter(i => ids.includes(i.pid)), leaves = all.filter(i => !all.some(k => k.parent === i.id));
  const done = nDone(leaves), remM = pl.rem0[p.id] || 0, fin = pl.unfinished[p.id] ? null : pl.finish[p.id] || (remM ? null : '');
  let status = 'none', late = 0, need = 0, getting = 0;
  if (p.paused) status = 'paused';
  else if (!remM) status = leaves.length ? 'done' : 'empty';
  else if (!fin) status = 'never';
  else if (p.end) {
    late = days(p.end, fin);
    status = late > 0 ? 'late' : 'ok';
    const t = today();
    let cd = 0; for (let d = t; d <= p.end && cd < 800; d = addDays(d, 1)) if (capOf(d) > 0) cd++;
    let cf = 0; for (let d = t; d <= fin && cf < 800; d = addDays(d, 1)) if (capOf(d) > 0) cf++;
    need = remM / Math.max(1, cd); getting = remM / Math.max(1, cf);
  }
  return { total: leaves.length, done, remM, fin, status, late, need, getting, pct: leaves.length ? Math.round(100 * done / leaves.length) : 0 };
}
const badge = st => ({
  ok: `<span class="badge ok">On track</span>`, late: `<span class="badge bad">${st.late} days late</span>`, never: `<span class="badge bad">Not within a year</span>`,
  paused: `<span class="badge">Paused</span>`, done: `<span class="badge ok">Complete</span>`, empty: `<span class="badge">No units yet</span>`, none: `<span class="badge">No deadline</span>`,
}[st.status]);

/* ---------------- repeating items ---------------- */
function stepDue(k, b) {
  if (k === 'daily') return addDays(b, 1); if (k === 'weekly') return addDays(b, 7);
  if (k === 'weekdays') { let n = addDays(b, 1); while (dow(n) > 4) n = addDays(n, 1); return n; }
  const d = new Date(b + 'T00:00:00Z'), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m, Math.min(+b.slice(8), last))));
}
function complete(i) {
  const t = today();
  if (!i.rep) { i.status = 'done'; i.doneOn = t; i.plan = ''; return; }
  (i.hist = i.hist || []).push(t);
  let n = stepDue(i.rep, i.due || t), g = 0; while (n <= t && g++ < 400) n = stepDue(i.rep, n);
  if (i.until && n > i.until) { i.status = 'done'; i.doneOn = t; return; }
  if (i.start && i.due) i.start = addDays(i.start, days(i.due, n));
  i.due = n; i.status = 'todo'; i.plan = ''; kids(i.id).forEach(k => { k.status = 'todo'; });
}
function toggleDone(i) { if (i.status === 'done') { i.status = 'todo'; i.doneOn = ''; } else complete(i); }

/* =====================================================================
   VIEWS
   ===================================================================== */
function row(i, o = {}) {
  const k = kids(i.id), t = today(), late = i.due && i.status !== 'done' && i.due < t, run = S.timer && S.timer.iid === i.id, sp = spent(i);
  const col = o.collapsible && k.length ? `<button class="ib caret" data-act="fold" data-i="${i.id}" aria-label="Show or hide sub-items">${ic(ui.fold && ui.fold[i.id] ? 'right' : 'down', 14)}</button>` : '';
  return `<div class="row ${i.status} ${ui.sel === i.id ? 'sel' : ''} ${o.ind ? 'ind' : ''}" style="--c:${colorOf(i)}" draggable="true" data-act="sel" data-i="${i.id}" ${o.drop ? `data-drop="${i.id}"` : ''}>
  ${col}<button class="chk" data-act="done" data-i="${i.id}" aria-label="Toggle done">${i.status === 'done' ? ic('check', 12) : ''}</button>
  <div class="tt"><span class="t">${esc(i.title)}</span>${o.track ? `<span class="tk">${esc(tname(i))}</span>` : ''}</div>
  ${linkIcons(i)}
  ${k.length ? `<span class="chip">${nDone(k)}/${k.length}</span>` : ''}${i.pages ? `<span class="chip">${i.pages}p</span>` : ''}${i.rep ? `<span class="chip">↻ ${i.rep}</span>` : ''}${i.priority === 'high' ? '<span class="chip warn">High</span>' : ''}${i.plan && i.status !== 'done' ? `<span class="chip acc">${relDay(i.plan)}</span>` : ''}${i.due ? `<span class="chip ${late ? 'bad' : ''}">${late ? 'was due ' : 'due '}${fmt(i.due)}${i.time ? ' ' + i.time : ''}</span>` : ''}${i.est ? `<span class="chip">${hrs(i.est)}</span>` : ''}${sp ? `<span class="chip dim">${hrs(sp)} done</span>` : ''}
  ${i.status !== 'done' ? `<button class="ib play ${run ? 'on' : ''}" data-act="focus" data-i="${i.id}" aria-label="Focus on this">${ic(run ? 'stop' : 'play', 13)}</button>` : ''}</div>`;
}
const head = (title, lede, right = '') => `<header class="vh"><div><h1>${title}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}</div>${right}</header>`;
const capture = (to, ph, extra = '') => `<form class="cap" data-form="add" data-to="${to}" ${extra}><textarea name="title" rows="1" placeholder="${esc(ph)}" required></textarea><button class="btn">Add</button></form>`;

/* ---------- Today ---------- */
function todayView() {
  const t = today(), pl = getPlan(), rec = S.days[t] || {}, commit = rec.plan, logged = loggedOn(t);
  const stat = `<div class="stats"><div><b>${hrs(logged)}</b><span>focused today</span></div><div><b>${hrs(capOf(t))}</b><span>available</span></div></div>`;
  let body = '';
  const nIn = inboxItems().length;
  const nudge = nIn ? `<div class="nudge">${ic('inbox')}<span><b>${nIn}</b> unsorted ${nIn === 1 ? 'thing' : 'things'} in your Inbox. Sort ${nIn === 1 ? 'it' : 'them'} first so nothing slips.</span><button class="btn sm" data-act="nav" data-v="inbox">Sort Inbox</button></div>` : '';
  if (rec.wrapped) body = wrappedCard(pl, rec);
  else if (!commit) body = nudge + planCard(pl);
  else body = committedView(pl, commit);
  const soon = S.items.filter(i => i.status !== 'done' && !i.later && i.due && i.due <= addDays(t, 7) && !(commit || []).some(e => e.iid === i.id)).sort((a, b) => a.due.localeCompare(b.due));
  return head(`<span class="eyebrow">${long(t)}</span>Today`, '', stat) + body +
    (soon.length ? `<section class="sec"><h3>Deadlines in the next 7 days</h3>${soon.map(i => row(i, { track: 1 })).join('')}</section>` : '');
}
function planCard(pl) {
  const t = today();
  if (!ui.pk || ui.pk.d !== t) ui.pk = { d: t, off: {}, extra: [] };
  const sug = pl.days[0].list.map(s => ({ ...s })), rows = [...sug, ...ui.pk.extra.filter(x => !sug.some(s => s.iid === x.iid))].filter(x => item(x.iid));
  const on = rows.filter(r => !ui.pk.off[r.iid]), tot = sum(on, r => r.mins), free = Math.max(0, capOf(t) - loggedOn(t));
  const inPlan = new Set(rows.map(r => r.iid));
  const others = S.items.filter(i => i.status !== 'done' && !inPlan.has(i.id) && !kids(i.id).some(k => k.status !== 'done'));
  const groups = [[null, 'Inbox'], ...ordered().map(({ p }) => [p.id, p.name])].map(([id, n]) => { const l = others.filter(i => (i.pid || null) === id); return l.length ? `<optgroup label="${esc(n)}">${l.map(i => `<option value="${i.id}">${esc(i.title)}${i.later ? ' (later)' : ''}</option>`).join('')}</optgroup>` : ''; }).join('');
  const pct = Math.min(100, Math.round(100 * tot / Math.max(1, free)));
  return `<section class="card planday">
    <div class="ch"><div><h2>Plan your day</h2><p class="mute">Suggested from your tracks, deadlines and the hours you have. Untick what you won't do and add anything missing. Then start.</p></div>
    <label class="hours">I have <input type="number" step="0.5" min="0" max="20" data-todaycap value="${+(capOf(t) / 60).toFixed(2)}"> h today</label></div>
    <div class="capbar ${tot > free ? 'over' : ''}"><i style="width:${pct}%"></i></div>
    <div class="mute small">${hrs(tot)} planned of ${hrs(free)} free${tot > free ? ' — that is more than you have. Untick something.' : ''}</div>
    <div class="plist">${rows.length ? rows.map(r => { const i = item(r.iid), pg = pagesFor(i, r.mins); return `<label class="prow ${ui.pk.off[r.iid] ? 'off' : ''}" style="--c:${colorOf(i)}">
      <input type="checkbox" data-pick="${r.iid}" ${ui.pk.off[r.iid] ? '' : 'checked'}><span class="dot"></span>
      <span class="tt"><span class="t">${esc(i.title)}</span><span class="tk">${esc(tname(i))}${i.parent && item(i.parent) ? ' · ' + esc(item(i.parent).title) : ''}</span></span>
      ${why(r.why) ? `<span class="chip ${r.why === 'due' || r.why === 'fixed' ? 'warn' : ''}">${why(r.why)}</span>` : ''}${pg ? `<span class="chip">~${pg} pages</span>` : ''}<span class="mins">${hrs(r.mins)}</span></label>`; }).join('')
      : `<p class="empty">Nothing to suggest. Add tracks and units in the <button class="linkbtn" data-act="nav" data-v="planner">Planner</button>, or pick something below.</p>`}</div>
    <div class="addrow"><select data-pickadd aria-label="Add something else to today"><option value="">+ Add something else to today…</option>${groups}</select></div>
    <div class="actions"><button class="btn pri big" data-act="commit" ${on.length ? '' : 'disabled'}>Start my day ${ic('arrow')}</button></div>
  </section>`;
}
function committedView(pl, commit) {
  const t = today(), ents = commit.map(e => ({ e, i: item(e.iid) })).filter(x => x.i);
  const extra = pl.days[0].list.filter(s => s.why === 'fixed' && !commit.some(e => e.iid === s.iid)).map(s => ({ e: { iid: s.iid, mins: s.mins }, i: item(s.iid) }));
  const all = [...ents, ...extra], open = all.filter(x => !isDoneT(x.i) && !x.i.later), done = all.filter(x => isDoneT(x.i));
  const nx = open[0], run = S.timer && item(S.timer.iid);
  const planned = sum(all, x => x.e.mins), logged = loggedOn(t);
  let hero;
  if (run) hero = `<section class="next" style="--c:${colorOf(run)}"><div class="eyebrow">In focus</div><h2>${esc(run.title)}</h2><div class="meta">${esc(tname(run))} · <span class="tm"></span></div><div class="actions"><button class="btn acc big" data-act="openfocus" data-i="${run.id}">${ic('target')} Back to focus</button></div></section>`;
  else if (nx) { const pg = pagesFor(nx.i, nx.e.mins), ls = linksOf(nx.i); hero = `<section class="next" style="--c:${colorOf(nx.i)}"><div class="eyebrow">Up next</div><h2>${esc(nx.i.title)}</h2>
    <div class="meta">${esc(tname(nx.i))}${nx.i.parent && item(nx.i.parent) ? ' · ' + esc(item(nx.i.parent).title) : ''} · ${hrs(nx.e.mins)} planned${pg ? ` · ~${pg} pages` : ''}</div>
    ${ls.length ? `<div class="links">${ls.slice(0, 4).map(linkChip).join('')}</div>` : ''}
    <div class="actions"><button class="btn acc big" data-act="focus" data-i="${nx.i.id}">${ic('play')} Start focus · ${S.settings.focus ? S.settings.focus + ' min' : 'open'}</button><button class="btn" data-act="done" data-i="${nx.i.id}">${ic('check')} Mark done</button><button class="btn ghost" data-act="skip" data-i="${nx.i.id}">Not today</button></div></section>`; }
  else hero = `<section class="next calm"><div class="eyebrow">All planned work done</div><h2>You finished today's plan.</h2><div class="meta">Stop here, or pull in one more thing from your plan.</div><div class="actions"><button class="btn" data-act="pullnext">${ic('plus')} Pull the next task</button><button class="btn pri" data-act="wrap">Wrap up the day</button></div></section>`;
  const trow = x => { const i = x.i, d = isDoneT(i), lg = loggedOn(t, i.id), pg = pagesFor(i, x.e.mins); return `<div class="row today ${d ? 'done' : ''} ${ui.sel === i.id ? 'sel' : ''}" style="--c:${colorOf(i)}" data-act="sel" data-i="${i.id}">
    <button class="chk" data-act="done" data-i="${i.id}" aria-label="Toggle done">${d ? ic('check', 12) : ''}</button>
    <div class="tt"><span class="t">${esc(i.title)}</span><span class="tk">${esc(tname(i))}${pg ? ` · ~${pg} pages` : ''}</span></div>${linkIcons(i)}
    <span class="chip ${lg >= x.e.mins ? 'ok' : ''}">${lg ? hrs(lg) + ' / ' : ''}${hrs(x.e.mins)}</span>
    ${d ? '' : `<button class="ib play" data-act="focus" data-i="${i.id}" title="Focus">${ic('play', 13)}</button><button class="ib" data-act="skip" data-i="${i.id}" title="Not today. The planner moves it to another day">${ic('arrow', 14)}</button><button class="ib" data-act="later" data-i="${i.id}" title="Park in Later">${ic('later', 14)}</button>`}</div>`; };
  return `${hero}
  <section class="sec"><div class="sech"><h3>Today's plan · ${done.length} of ${all.length} done · ${hrs(logged)} of ${hrs(planned)}</h3><div class="capbar thin"><i style="width:${Math.min(100, Math.round(100 * logged / Math.max(1, planned)))}%"></i></div></div>
  ${open.map(trow).join('')}${done.map(trow).join('')}
  <form class="cap slim" data-form="add" data-to="today"><textarea name="title" rows="1" placeholder="Something must happen today? Add it here. Anything else: capture it to the Inbox (press N)." required></textarea></form>
  <div class="actions left"><button class="btn sm" data-act="pullnext">${ic('plus', 14)} Pull next task</button><button class="btn sm ghost" data-act="replan">Re-plan the day</button><span class="grow"></span><button class="btn sm" data-act="wrap">Wrap up the day</button></div></section>`;
}
function wrappedCard(pl, rec) {
  const t = today(), tm = pl.days[1] || { list: [] }, doneT = S.items.filter(i => i.doneOn === t || (i.hist || []).includes(t));
  return `<section class="next calm"><div class="eyebrow">Day closed</div><h2>${hrs(loggedOn(t))} focused · ${doneT.length} finished</h2>${rec.note ? `<p class="note">${esc(rec.note)}</p>` : ''}
  <div class="actions"><button class="btn ghost sm" data-act="unwrap">Reopen today</button></div></section>
  <section class="sec"><h3>Tomorrow, ${short(addDays(t, 1))} · ${hrs(sum(tm.list, s => s.mins))} planned</h3>${tm.list.map(s => sessRow(s)).join('') || '<p class="empty">Nothing planned yet.</p>'}</section>`;
}
const sessRow = s => { const i = item(s.iid); if (!i) return ''; const pg = pagesFor(i, s.mins); return `<div class="row slim" style="--c:${colorOf(i)}" data-act="sel" data-i="${i.id}"><span class="dot"></span><div class="tt"><span class="t">${esc(i.title)}</span><span class="tk">${esc(tname(i))}${pg ? ` · ~${pg} pages` : ''}</span></div>${why(s.why) ? `<span class="chip">${why(s.why)}</span>` : ''}<span class="mins">${hrs(s.mins)}</span></div>`; };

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
  return head('Later', 'Parked on purpose. Nothing here appears in your plan until you bring it back. Give it a date and it comes back by itself.') +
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
  const overdue = S.items.filter(i => i.due && i.due < t && i.status !== 'done' && !i.later && !i.rep).length;
  const noTrack = inboxItems().length;
  return head('Planner', 'Set your hours and when each track should finish. The planner spreads the work over your days: pinned items and deadlines first, then enough of each track to keep it on pace, then the rest by priority. It re-plans every time something changes.',
    `<button class="btn pri" data-act="wizard">${ic('spark')} Plan a course, playlist or book</button>`) +
    `<section class="card"><div class="ch"><h3 class="m0">Hours you can give each day</h3><span class="mute small">${hrs(sum(cap, x => x))} a week</span></div>
    <div class="caps">${WD.map((w, k) => `<label><span>${w}</span><input type="number" min="0" max="16" step="0.5" data-capd="${k}" value="${+(cap[k] / 60).toFixed(2)}"></label>`).join('')}</div>
    <p class="mute small">Hours of focused study, not hours awake. Be honest: a plan that fits gets done. For a single day, change it in Today.</p></section>
    ${lateItems.length || noTrack || overdue ? `<div class="nudge warnbg">${ic('clock')}<span>${lateItems.length ? `${lateItems.length} ${lateItems.length === 1 ? 'item does' : 'items do'} not fit before ${lateItems.length === 1 ? 'its' : 'their'} deadline: ${lateItems.slice(0, 3).map(i => esc(i.title)).join(', ')}. ` : ''}${overdue ? `${overdue} overdue ${overdue === 1 ? 'item is' : 'items are'} planned first, today. ` : ''}${noTrack ? `${noTrack} Inbox ${noTrack === 1 ? 'item is' : 'items are'} not planned until you sort ${noTrack === 1 ? 'it' : 'them'}.` : ''}</span></div>` : ''}
    <section class="sec"><div class="sech"><h3>Tracks</h3><button class="btn sm ghost" data-act="addp">${ic('plus', 13)} New track</button></div>
    <div class="tgrid">${tracks.map(tcard).join('') || '<p class="empty">No tracks yet.</p>'}</div></section>
    <section class="sec"><h3>The next 14 days</h3><div class="days">${D.map(drow).join('')}</div>
    <p class="mute small">Bar = planned work, faint bar = your hours. Click a day to see the sessions. Units without an estimate use the track's default length.</p></section>`;
}

/* ---------- Track (project) ---------- */
function projectView() {
  const p = proj(ui.pid); if (!p) return '';
  const pl = getPlan(), st = trackStats(p, pl), sp = kidsP(p.id), sd = !!ui.showDone;
  const tops = S.items.filter(i => i.pid === p.id && !i.parent);
  const vis = i => sd || i.status !== 'done' || kids(i.id).some(k => k.status !== 'done');
  const list = tops.filter(vis).flatMap(i => [row(i, { drop: 1, collapsible: 1 }), ...(ui.fold && ui.fold[i.id] ? [] : kids(i.id).filter(vis).map(k => row(k, { ind: 1, drop: 1 })))]).join('');
  const nDoneTop = S.items.filter(i => i.pid === p.id && i.status === 'done').length;
  const kindOpts = Object.entries(KINDS).map(([k, [n]]) => `<option value="${k}" ${p.kind === k ? 'selected' : ''}>${n}</option>`).join('');
  return `<header class="vh track"><div class="tth"><input type="color" value="${p.color}" data-f="color" data-p="${p.id}" aria-label="Colour"><input class="nm" value="${esc(p.name)}" data-f="name" data-p="${p.id}" aria-label="Track name"></div>
    <div class="row-actions"><button class="btn pri" data-act="wizard" data-p="${p.id}">${ic('spark')} Add units</button><button class="btn ghost" data-act="addp" data-p="${p.id}">Sub-track</button><button class="ib red" data-act="delp" data-p="${p.id}" title="Delete track">${ic('x')}</button></div></header>
  <section class="card tsum"><div class="tstats"><div><b>${st.pct}%</b><span>${st.done}/${st.total} done</span></div><div><b>${hrs(st.remM)}</b><span>left</span></div><div><b>${st.fin ? fmt(st.fin) : '—'}</b><span>projected finish</span></div><div>${badge(st)}</div></div>
    <div class="meter" style="--c:${p.color}"><i style="width:${st.pct}%"></i></div>
    ${st.status === 'late' || st.status === 'never' ? `<div class="warnline">Needs ~${hrs(st.need)} a day to finish by ${fmt(p.end)}, gets ~${hrs(st.getting)}.</div>` : ''}
    <div class="tset">
      <label>Kind<select data-f="kind" data-p="${p.id}">${kindOpts}</select></label>
      <label>Finish by<input type="date" data-f="end" data-p="${p.id}" value="${p.end || ''}"></label>
      <label>Priority<select data-f="weight" data-p="${p.id}">${WEIGHTS.map(([w, n]) => `<option value="${w}" ${+p.weight === w ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Default unit (min)<input type="number" min="5" step="5" data-f="unit" data-p="${p.id}" value="${p.unit}"></label>
      <label>Longest session (min)<input type="number" min="15" step="15" data-f="chunk" data-p="${p.id}" value="${p.chunk}"></label>
      ${p.kind === 'book' ? `<label>Reading speed (min/page)<input type="number" min="0.5" step="0.5" data-f="mpp" data-p="${p.id}" value="${p.mpp}"></label>` : ''}
      <label class="tog"><input type="checkbox" data-f="paused" data-p="${p.id}" ${p.paused ? 'checked' : ''}> Paused</label>
    </div></section>
  ${sp.length ? `<section class="sec"><h3>Sub-tracks</h3>${sp.map(c => `<div class="row" style="--c:${c.color}" data-act="nav" data-v="project" data-p="${c.id}"><span class="dot"></span><div class="tt"><span class="t">${esc(c.name)}</span></div><span class="chip">${projPct(c.id)}%</span></div>`).join('')}</section>` : ''}
  <section class="sec"><div class="sech"><h3>Units, in the order you will do them</h3>${nDoneTop ? `<button class="linkbtn" data-act="showdone">${sd ? 'Hide' : 'Show'} ${nDoneTop} done</button>` : ''}</div>
  ${capture('track', 'Add a unit: lecture, chapter, task. Paste a link to attach it.', `data-pid="${p.id}"`)}
  ${list || '<p class="empty">No units yet. Use “Add units” to generate a whole course, playlist or book in one go.</p>'}
  <p class="mute small">Drag units to reorder. The planner works through them top to bottom. In-progress and high-priority units go first.</p></section>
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
  const ppd = 5, a = addDays(rows.reduce((m, r) => r.s < m ? r.s : m, t), -7), b = addDays(rows.reduce((m, r) => (r.fc && r.fc > r.e ? r.fc : r.e) > m ? (r.fc && r.fc > r.e ? r.fc : r.e) : m, t), 21), W = days(a, b) * ppd;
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
  const streak = (() => { let n = 0, d = loggedOn(t) ? t : addDays(t, -1); while (loggedOn(d) > 0 && n < 999) { n++; d = addDays(d, -1); } return n; })();
  const tbl = S.projects.map(p => `<tr><td><span class="dot" style="--c:${p.color}"></span> ${esc(ppath(p))}</td><td>${hrs(s(p.id, wk, addDays(wk, 7)))}</td><td>${hrs(s(p.id, lw, wk))}</td><td>${hrs(s(p.id, '0', '9'))}</td></tr>`).join('');
  const rec = [...S.logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map(l => `<tr><td>${fmt(l.date)}</td><td>${esc(l.iid && item(l.iid) ? item(l.iid).title : (proj(l.pid) || {}).name || 'Deleted')}</td><td>${l.mins} min</td><td>${esc(l.note || '')}</td><td><button class="ib red" data-act="dell" data-l="${l.id}" aria-label="Remove">${ic('x', 13)}</button></td></tr>`).join('');
  return head('Time log', '', `<div class="stats"><div><b>${streak}</b><span>day streak</span></div><div><b>${hrs(sum(S.logs.filter(l => l.date >= wk), l => l.mins))}</b><span>this week</span></div></div>`) +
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
  ${pls.length ? `<h3>Planner sessions</h3>${pls.map(sessRow).join('')}` : ''}
  ${lg.length ? '<h3>Time logged</h3>' + lg.map(l => `<div class="lrow"><span class="grow">${esc(l.iid && item(l.iid) ? item(l.iid).title : (proj(l.pid) || {}).name || 'Time entry')}</span><b>${l.mins} min</b></div>`).join('') : ''}`;
  return `<header class="vh"><h1>Calendar</h1><div class="seg"><button class="btn sm ghost" data-act="cal" data-d="-1" aria-label="Previous">‹</button><b class="callbl">${lbl}</b><button class="btn sm ghost" data-act="cal" data-d="1" aria-label="Next">›</button><button class="btn sm" data-act="cal" data-d="0">Today</button>
  ${c.mode === 'month' ? `<button class="btn sm ${c.multi ? 'on' : ''}" data-act="multi">Select days</button>` : ''}${['month', 'week', 'day'].map(m => `<button class="btn sm ${c.mode === m ? 'on' : ''}" data-act="mode" data-m="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div></header>
  <div class="calwrap"><div>${body}<p class="mute small">${c.mode === 'month' ? 'Click a day, drag across days, shift-click for a range, Ctrl-click for separate days. ' : ''}Drag a card onto a day${c.mode === 'day' ? ' or hour' : ''} to move it.</p></div><aside class="cpanel">${panel}</aside></div>`;
}

/* =====================================================================
   OVERLAYS: detail drawer, focus mode, modals
   ===================================================================== */
function detail() {
  const i = item(ui.sel); if (!i) return '';
  const k = kids(i.id), opt = (v, l, s) => `<option value="${v}" ${s ? 'selected' : ''}>${esc(l)}</option>`, pl = getPlan();
  const nextS = pl.days.find(d => d.list.some(s => s.iid === i.id)), ses = nextS && nextS.list.find(s => s.iid === i.id);
  const par = i.parent && item(i.parent), p = proj(i.pid);
  return `<div class="dhd"><span class="crumb">${p ? esc(p.name) : 'Inbox'}${par ? ' / ' + esc(par.title) : ''}</span><button class="ib" data-act="close" aria-label="Close">${ic('x')}</button></div>
  <textarea class="dtitle" data-f="title" data-i="${i.id}" rows="1">${esc(i.title)}</textarea>
  <div class="dq">${i.status !== 'done' ? `<button class="btn acc sm" data-act="focus" data-i="${i.id}">${ic('play', 13)} Focus</button>` : ''}<button class="btn sm" data-act="done" data-i="${i.id}">${ic('check', 13)} ${i.status === 'done' ? 'Undo done' : 'Done'}</button>
  ${i.status !== 'done' ? `<button class="btn sm" data-act="today" data-i="${i.id}">Today</button>${i.later ? `<button class="btn sm" data-act="back" data-i="${i.id}">Bring back</button>` : `<button class="btn sm" data-act="later" data-i="${i.id}">${ic('later', 13)} Later</button>`}` : ''}</div>
  ${i.status !== 'done' && !i.later ? `<p class="plan-note">${ic('map', 13)} ${ses ? `Planner: ${relDay(nextS.d)}, ${hrs(ses.mins)}${pl.itemEnd[i.id] && pl.itemEnd[i.id] !== nextS.d ? `, finishes ${relDay(pl.itemEnd[i.id])}` : ''}` : i.pid ? (p && p.paused ? 'Track is paused.' : 'Not scheduled in the next year.') : 'In the Inbox: not planned until it has a track or a date.'}</p>` : i.later ? `<p class="plan-note">${ic('later', 13)} Parked in Later${i.wake ? ', comes back ' + relDay(i.wake) : ''}.</p>` : ''}
  <div class="f2">
    <label class="f">Status<select data-f="status" data-i="${i.id}">${opt('todo', 'To do', i.status === 'todo')}${opt('doing', 'In progress', i.status === 'doing')}${opt('done', 'Done', i.status === 'done')}</select></label>
    <label class="f">Track<select data-f="pid" data-i="${i.id}">${opt('', 'Inbox', !i.pid)}${ordered().map(({ p: q, d }) => opt(q.id, '– '.repeat(d) + q.name, q.id === i.pid)).join('')}</select></label>
    <label class="f">Estimate (minutes)<input type="number" min="0" step="5" data-f="est" data-i="${i.id}" value="${i.est || ''}" placeholder="${p ? p.unit : 30}"></label>
    <label class="f">Priority<select data-f="priority" data-i="${i.id}">${opt('', 'Normal', !i.priority)}${opt('high', 'High', i.priority === 'high')}</select></label>
    <label class="f">Deadline<input type="date" data-f="due" data-i="${i.id}" value="${i.due}"></label>
    <label class="f">Do on (pin to a day)<input type="date" data-f="plan" data-i="${i.id}" value="${i.plan || ''}"></label>
    <label class="f">Not before<input type="date" data-f="after" data-i="${i.id}" value="${i.after || ''}"></label>
    <div class="f">Time spent<b class="big">${hrs(spent(i))}</b></div>
    ${p && p.kind === 'book' || i.pages ? `<label class="f">Pages<input type="number" min="0" data-f="pages" data-i="${i.id}" value="${i.pages || ''}"></label>` : ''}
    ${i.later ? `<label class="f">Bring back on<input type="date" data-f="wake" data-i="${i.id}" value="${i.wake || ''}"></label>` : ''}
  </div>
  <details class="more" ${i.rep || i.time || i.start ? 'open' : ''}><summary>Time of day, repeats, date range</summary><div class="f2">
    <label class="f">Time<input type="time" data-f="time" data-i="${i.id}" value="${i.time || ''}"></label>
    <label class="f">Repeats<select data-f="rep" data-i="${i.id}">${[['', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week'], ['monthly', 'Every month']].map(([v, l]) => opt(v, l, (i.rep || '') === v)).join('')}</select></label>
    <label class="f">Repeat until<input type="date" data-f="until" data-i="${i.id}" value="${i.until || ''}"></label>
    <label class="f">Range start<input type="date" data-f="start" data-i="${i.id}" value="${i.start}"></label></div></details>
  <h3>Notes</h3><textarea class="notes" data-f="notes" data-i="${i.id}" placeholder="What is this, how will you approach it, what you learned">${esc(i.notes)}</textarea>
  <h3>Links</h3>${linksBlock(i, 'item')}
  ${i.parent ? '' : `<h3>Sub-items ${k.length ? `· ${nDone(k)}/${k.length}` : ''}</h3>${k.map(x => `<div class="sub ${x.status}"><button class="chk" data-act="done" data-i="${x.id}">${x.status === 'done' ? ic('check', 12) : ''}</button><span class="grow" data-act="sel" data-i="${x.id}">${esc(x.title)}</span></div>`).join('')}
  <form class="cap slim" data-form="sub" data-i="${i.id}"><input name="title" placeholder="Add a sub-item (lecture, chapter…)" required autocomplete="off"><button class="btn sm">Add</button></form>`}
  <div class="dfoot"><button class="linkbtn red" data-act="deli" data-i="${i.id}">Delete</button></div>`;
}

/* focus mode */
function focusView() {
  const i = item(ui.focus); if (!i) return '';
  const run = S.timer && S.timer.iid === i.id, p = proj(i.pid), par = i.parent && item(i.parent), k = kids(i.id);
  const ls = [...linksOf(i), ...(par ? linksOf(par) : [])], tls = p ? linksOf(p) : [];
  const len = run ? S.timer.len : S.settings.focus, C = 2 * Math.PI * 120;
  if (ui.fdone) {
    const nx = nextUp(i.id);
    return `<div id="focus" style="--c:${colorOf(i)}"><div class="fbar"><span></span><button class="ib" data-act="fmin" aria-label="Close">${ic('x')}</button></div>
    <div class="fdone"><div class="bigcheck">${ic('check', 40)}</div><h1>Done: ${esc(i.title)}</h1><p class="mute">${hrs(loggedOn(today(), i.id))} on it today. ${nx ? 'Next in your plan:' : 'That was the last thing in today’s plan.'}</p>
    ${nx ? `<div class="nextcard" style="--c:${colorOf(nx.i)}"><span class="dot"></span><div class="tt"><span class="t">${esc(nx.i.title)}</span><span class="tk">${esc(tname(nx.i))} · ${hrs(nx.mins)}</span></div></div>
    <div class="actions"><button class="btn ghost" data-act="fmin">Take a break</button><button class="btn acc big" data-act="focus" data-i="${nx.i.id}">${ic('play')} Start next</button></div>` : `<div class="actions"><button class="btn pri big" data-act="fmin">Back to Today</button></div>`}</div></div>`;
  }
  return `<div id="focus" class="${run ? 'running' : ''} ${run && S.timer.rang ? 'rang' : ''}" style="--c:${colorOf(i)}">
  <div class="fbar"><span class="crumb">${p ? esc(p.name) : 'Inbox'}${par ? ' / ' + esc(par.title) : ''}</span><button class="btn sm ghost" data-act="fmin">${ic('down', 14)} Minimise <kbd>Esc</kbd></button></div>
  <div class="fgrid"><div class="fmain">
    <h1 class="ftitle">${esc(i.title)}</h1>
    <div class="ring"><svg viewBox="0 0 260 260"><circle cx="130" cy="130" r="120" class="rbg"/><circle id="ring" cx="130" cy="130" r="120" class="rfg" stroke-dasharray="${C}" stroke-dashoffset="${run && len ? C : C}" ${run && len ? '' : 'style="opacity:0"'}/></svg>
      <div class="rtxt"><span class="tm big">${run ? '' : len ? len + ':00' : '0:00'}</span><span class="rsub">${run ? (len ? 'remaining' : 'elapsed') : 'ready'}</span></div></div>
    ${run ? `<div class="actions center"><button class="btn big" data-act="fstop">${ic('pause')} Stop</button><button class="btn acc big" data-act="fdone" data-i="${i.id}">${ic('check')} Done with it</button></div>`
      : `<div class="lens">${[25, 50, 90, 0].map(n => `<button class="btn sm ${S.settings.focus === n ? 'on' : ''}" data-act="flen" data-n="${n}">${n ? n + ' min' : 'Open'}</button>`).join('')}</div>
      <div class="actions center"><button class="btn acc big" data-act="fstart" data-i="${i.id}">${ic('play')} Start</button>${i.status !== 'done' ? `<button class="btn big" data-act="fdone" data-i="${i.id}">${ic('check')} Already done</button>` : ''}</div>`}
    <form class="park" data-form="park"><input name="title" placeholder="Something popped into your head? Park it here. It goes to your Inbox and you stay on track." autocomplete="off" required><button class="btn sm">Park</button></form>
  </div>
  <aside class="fside">
    ${ls.length ? `<h3>Open</h3><div class="flinks">${ls.map(linkChip).join('')}</div>` : ''}
    ${k.length ? `<h3>Checklist · ${nDone(k)}/${k.length}</h3>${k.map(x => `<div class="sub ${x.status}"><button class="chk" data-act="done" data-i="${x.id}">${x.status === 'done' ? ic('check', 12) : ''}</button><span class="grow">${esc(x.title)}</span></div>`).join('')}` : ''}
    <h3>Notes</h3><textarea class="notes" data-f="notes" data-i="${i.id}" placeholder="Key ideas, questions, where you stopped…">${esc(i.notes)}</textarea>
    ${tls.length ? `<details><summary>${esc(p.name)} resources (${tls.length})</summary><div class="flinks">${tls.map(linkChip).join('')}</div></details>` : ''}
  </aside></div></div>`;
}
function nextUp(exceptId) {
  const t = today(), commit = (S.days[t] || {}).plan;
  if (commit) { const e = commit.find(e => e.iid !== exceptId && item(e.iid) && !isDoneT(item(e.iid)) && !item(e.iid).later); if (e) return { i: item(e.iid), mins: e.mins }; }
  const pl = getPlan(); for (const d of pl.days) for (const s of d.list) if (s.iid !== exceptId && item(s.iid) && !(commit || []).some(e => e.iid === s.iid)) return { i: item(s.iid), mins: s.mins };
  return null;
}

/* wrap-up modal */
function wrapModal() {
  const t = today(), d = S.days[t] || {}, commit = d.plan || [], pl = getPlan();
  const unf = commit.map(e => item(e.iid)).filter(i => i && !isDoneT(i) && !i.later);
  const doneT = S.items.filter(i => i.doneOn === t || (i.hist || []).includes(t)), tm = pl.days[1] || { list: [] };
  return `<div class="mh"><h2>Wrap up the day</h2><button class="ib" data-act="mclose" aria-label="Close">${ic('x')}</button></div>
  <div class="stats wide"><div><b>${hrs(loggedOn(t))}</b><span>focused</span></div><div><b>${doneT.length}</b><span>finished</span></div><div><b>${unf.length}</b><span>carried over</span></div></div>
  ${unf.length ? `<h3>Not finished</h3><p class="mute small">The planner fits these into the next days on its own. Or decide now.</p>${unf.map(i => `<div class="lrow" style="--c:${colorOf(i)}"><span class="dot"></span><span class="grow">${esc(i.title)}${i.plan === addDays(t, 1) ? ' <span class="chip acc">tomorrow</span>' : ''}</span><button class="btn sm" data-act="wtom" data-i="${i.id}">Tomorrow</button><button class="btn sm" data-act="later" data-i="${i.id}">Later</button></div>`).join('')}` : ''}
  <label class="f"><h3>Note to self</h3><textarea class="notes short" data-dnote="1" placeholder="What went well? What pulled you away?">${esc(d.note || '')}</textarea></label>
  <h3>Tomorrow · ${hrs(sum(tm.list, s => s.mins))} planned</h3>${tm.list.slice(0, 6).map(sessRow).join('') || '<p class="empty">Nothing planned.</p>'}
  <div class="actions"><button class="btn pri big" data-act="wrapsave">Close the day</button></div>`;
}

/* plan maker (wizard) */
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
      if ((m = title.match(/\bpp?\.?\s*(\d+)\s*[-–]\s*(\d+)\s*\)?\s*$/i))) { pages = Math.max(1, +m[2] - +m[1] + 1); title = title.slice(0, m.index); }
      else if ((m = title.match(/[\s(]+(\d+)\s*(?:p|pp|pages?)\b\)?\s*$/i))) { pages = +m[1]; title = title.slice(0, m.index); }
      else if ((m = title.match(/(?:\s|\.{2,}|…)+(\d+)\s*$/))) { start = +m[1]; title = title.slice(0, m.index); }
    } else if ((m = title.match(/\s*\|\s*(\d+)\s*$/))) { mins = +m[1]; title = title.slice(0, m.index); }
    else if ((m = title.match(D_END)) || (m = title.match(D_START))) { mins = durMins(m) * (+w.factor || 1); title = title.replace(m[0], ' '); }
    title = title.replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '').replace(/[\s.…·|–—-]+$/, '').trim();
    if (!/[\p{L}\p{N}]/u.test(title)) { if (links.length) title = prettyUrl(links[0].url); else return; }
    if (mins == null && pend != null) mins = pend * (+w.factor || 1);
    pend = null;
    out.push({ title, mins: mins != null ? Math.max(5, Math.round(mins)) : null, pages, start, links });
  });
  if (book) { // page numbers at line ends are start pages, as in a table of contents
    out.forEach((u, n) => { if (u.start != null && !u.pages) { const nx = out.slice(n + 1).find(x => x.start != null); const end = nx ? nx.start : (+w.pages || 0) + 1; if (end > u.start) u.pages = end - u.start; } });
  }
  return out;
}
function wzUnits(w) {
  const unit = +w.unit || 45, mpp = +w.mpp || 2.5;
  if (w.mode === 'num') { const a = Math.max(0, +w.from || 1), b = Math.min(+w.to || 0, a + 499), out = []; for (let n = a; n <= b; n++) out.push({ title: `${w.prefix || 'Part'} ${n}`, mins: unit, links: [] }); return out; }
  if (w.mode === 'book') {
    let u = parseUnits(w.list || '', w);
    if (!u.length) { const n = Math.min(200, +w.chapters || 0), pg = +w.pages || 0; u = Array.from({ length: n }, (_, k) => ({ title: `Chapter ${k + 1}`, pages: pg && n ? Math.round(pg / n) : 0, links: [] })); }
    return u.map(x => ({ ...x, mins: x.pages ? Math.max(5, Math.round(x.pages * mpp)) : unit }));
  }
  return parseUnits(w.list || '', w).map(x => ({ ...x, mins: x.mins || unit }));
}
function wzDefaults(tid) {
  const p = proj(tid), kind = p ? p.kind : 'course';
  return { tid: p ? p.id : 'new', name: '', kind, mode: kind === 'book' ? 'book' : 'list', prefix: (KINDS[kind] || KINDS.other)[1], from: 1, to: 20, list: '', unit: p ? p.unit : 45, factor: 1.5, end: p ? p.end : '', weight: p ? p.weight : 2, group: '', chapters: 12, pages: 0, mpp: p ? p.mpp || 2.5 : 2.5 };
}
function wzPreview() {
  const w = ui.wz, units = wzUnits(w), tot = sum(units, u => u.mins), pgs = sum(units, u => u.pages || 0);
  if (!units.length) return `<p class="mute">Nothing to add yet.</p>`;
  const tid = w.tid === 'new' ? '__new' : w.tid, base = proj(tid);
  const tp = { ...(base || { id: tid, name: w.name || 'New track', color: COLORS[S.projects.length % COLORS.length], parent: null, chunk: 90, paused: false }), kind: w.kind, weight: +w.weight || 2, unit: +w.unit || 45, end: w.end || '' };
  const projects = [...S.projects.filter(p => p.id !== tid), tp], grp = w.group ? mk(tid, null, w.group, { id: '__g' }) : null;
  const fake = units.map((u, n) => mk(tid, grp ? '__g' : null, u.title, { id: '__u' + n, est: u.mins }));
  const pl = plan({ items: [...S.items, ...(grp ? [grp] : []), ...fake], projects, horizon: 730 });
  const done = fake.every(f => pl.itemEnd[f.id]), fin = done ? fake.reduce((m, f) => pl.itemEnd[f.id] > m ? pl.itemEnd[f.id] : m, '') : null;
  const startD = pl.firstDay[fake[0].id];
  let need = '';
  if (w.end) { let cd = 0; for (let d = today(); d <= w.end && cd < 800; d = addDays(d, 1)) if (capOf(d) > 0) cd++; need = `To finish by ${fmt(w.end)}: about <b>${hrs(tot / Math.max(1, cd))}</b> a study day${pgs ? ` (~${Math.ceil(pgs / Math.max(1, cd))} pages)` : ''}.`; }
  const late = fin && w.end && fin > w.end;
  return `<div class="wzsum"><div><b>${units.length}</b><span>units</span></div><div><b>${hrs(tot)}</b><span>of study</span></div>${pgs ? `<div><b>${pgs}</b><span>pages</span></div>` : ''}<div><b class="${late ? 'bad' : ''}">${fin ? fmt(fin) : '> 2 years'}</b><span>projected finish</span></div></div>
  <p class="small">${startD ? `Starts ${relDay(startD)}. ` : ''}${need} ${late ? `<span class="bad">That is ${days(w.end, fin)} days after your date: raise the priority, add hours or move the date.</span>` : fin && w.end ? '<span class="okc">Fits before your date.</span>' : ''}</p>
  <div class="wzlist">${units.slice(0, 8).map(u => `<div><span class="grow">${esc(u.title)}</span>${u.links.length ? ic('link', 12) : ''}${u.pages ? `<span class="mute">${u.pages}p</span>` : ''}<span class="mute">${hrs(u.mins)}</span></div>`).join('')}${units.length > 8 ? `<div class="mute">…and ${units.length - 8} more</div>` : ''}</div>`;
}
function wizardModal() {
  const w = ui.wz, inp = (f, type = 'text', a = '') => `<input type="${type}" data-wz="${f}" value="${esc(w[f])}" ${a}>`;
  const kindOpts = Object.entries(KINDS).map(([k, [n]]) => `<option value="${k}" ${w.kind === k ? 'selected' : ''}>${n}</option>`).join('');
  const modes = [['list', 'Paste a list'], ['num', 'Numbered'], ['book', 'Book (by pages)']];
  return `<div class="mh"><div><h2>${ic('spark')} Plan maker</h2><p class="mute small">Turn a course, playlist or book into units. The planner fits them into your days.</p></div><button class="ib" data-act="mclose" aria-label="Close">${ic('x')}</button></div>
  <div class="wz">
    <div class="f2">
      <label class="f">Track<select data-wz="tid" data-wzr="1"><option value="new" ${w.tid === 'new' ? 'selected' : ''}>+ New track…</option>${popts(w.tid)}</select></label>
      ${w.tid === 'new' ? `<label class="f">Track name${inp('name', 'text', 'placeholder="e.g. Striver DP, DDIA, Andrew Ng ML"')}</label>` : '<span></span>'}
      <label class="f">Kind<select data-wz="kind" data-wzr="1">${kindOpts}</select></label>
      <label class="f">Group under a topic (optional)${inp('group', 'text', `placeholder="${w.mode === 'book' ? 'e.g. Designing Data-Intensive Applications' : 'e.g. Striver Graph playlist'}"`)}</label>
    </div>
    <div class="seg tabs">${modes.map(([m, l]) => `<button class="btn sm ${w.mode === m ? 'on' : ''}" data-act="wzmode" data-m="${m}">${l}</button>`).join('')}</div>
    ${w.mode === 'num' ? `<div class="f3"><label class="f">Name${inp('prefix')}</label><label class="f">From${inp('from', 'number', 'min="0"')}</label><label class="f">To${inp('to', 'number', 'min="1"')}</label></div>
      <label class="f">Minutes per unit${inp('unit', 'number', 'min="5" step="5"')}</label>`
    : w.mode === 'book' ? `<label class="f">Table of contents (optional). One chapter per line. Page numbers at the end are read as start pages, or write “30p” or “pp 3-24”.
      <textarea class="notes short" data-wz="list" placeholder="1. Reliable, Scalable, and Maintainable Applications 3&#10;2. Data Models and Query Languages 27&#10;3. Storage and Retrieval 69">${esc(w.list)}</textarea></label>
      <div class="f3"><label class="f">Chapters (if no list)${inp('chapters', 'number', 'min="1"')}</label><label class="f">Total pages${inp('pages', 'number', 'min="0"')}</label><label class="f">Minutes per page${inp('mpp', 'number', 'min="0.5" step="0.5"')}</label></div>
      <p class="mute small">Dense technical books often take 2 to 4 minutes a page with notes. Long chapters are split over several days.</p>`
    : `<label class="f">One unit per line. Links in a line are attached. A length like 12:34, 1:02:03, 45m or “| 30” at the start or end of a line is used as its length.
      <textarea class="notes" data-wz="list" placeholder="Lecture 1: Intro to recursion 32:10&#10;Lecture 2: Recursion on arrays 41:05 https://youtu.be/…&#10;Subsets and subsequences | 60">${esc(w.list)}</textarea></label>
      <div class="f2"><label class="f">Minutes for lines without a length${inp('unit', 'number', 'min="5" step="5"')}</label><label class="f">Study time = video length ×${inp('factor', 'number', 'min="1" step="0.25"')}</label></div>`}
    <div class="f2"><label class="f">Finish by (optional)${inp('end', 'date')}</label><label class="f">Priority<select data-wz="weight">${WEIGHTS.map(([v, n]) => `<option value="${v}" ${+w.weight === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div id="wzprev" class="wzprev">${wzPreview()}</div>
    <div class="actions"><button class="btn ghost" data-act="mclose">Cancel</button><button class="btn pri big" data-act="wzcreate">Add to plan ${ic('arrow')}</button></div>
  </div>`;
}
function wzCreate() {
  const w = ui.wz, units = wzUnits(w); if (!units.length) return toast('Add some units first');
  let p = proj(w.tid);
  if (!p) { p = mkP((w.name || '').trim() || (w.group || '').trim() || 'New track', { kind: w.kind, weight: +w.weight || 2, unit: +w.unit || 45, mpp: +w.mpp || 2.5, end: w.end || '' }); S.projects.push(p); }
  else { if (w.end) p.end = w.end; p.weight = +w.weight || p.weight; if (w.mode === 'book') { p.mpp = +w.mpp || p.mpp; p.kind = 'book'; } }
  const g = w.group.trim() ? mk(p.id, null, w.group.trim()) : null; if (g) S.items.push(g);
  units.forEach(u => S.items.push(mk(p.id, g ? g.id : null, u.title, { est: u.mins, pages: u.pages || 0, links: u.links || [] })));
  ui.modal = null; ui.wz = null; ui.v = 'project'; ui.pid = p.id; save(); toast(`${units.length} units added to ${p.name}`);
}

/* =====================================================================
   RENDER
   ===================================================================== */
function wakeLater() { const t = today(); let ch = false; S.items.forEach(i => { if (i.later && i.wake && i.wake <= t) { i.later = false; i.wake = ''; ch = true; } }); if (ch) save(); }
function render() {
  wakeLater();
  const t = today(), nIn = inboxItems().length, nL = laterItems().length, commit = (S.days[t] || {}).plan;
  const nT = commit ? commit.filter(e => item(e.iid) && !isDoneT(item(e.iid)) && !item(e.iid).later).length : 0;
  const n = (v, icon, l, c) => `<button class="nav ${ui.v === v ? 'on' : ''}" data-act="nav" data-v="${v}">${ic(icon)}<span>${l}</span>${c ? `<span class="n">${c}</span>` : ''}</button>`;
  const tm = S.timer && item(S.timer.iid);
  const side = `<div class="brand"><span class="logo"></span>Placement map</div>
  <form class="qc" data-form="capture"><input name="title" placeholder="Capture a thought…" autocomplete="off" required><kbd>N</kbd></form>
  ${n('today', 'today', 'Today', nT)}${n('inbox', 'inbox', 'Inbox', nIn)}${n('later', 'later', 'Later', nL)}
  <div class="sh">Plan</div>${n('planner', 'map', 'Planner')}${n('calendar', 'cal', 'Calendar')}${n('board', 'board', 'Board')}${n('timeline', 'timeline', 'Timeline')}${n('log', 'log', 'Time log')}
  <div class="sh">Tracks<button data-act="addp" aria-label="Add track">${ic('plus', 13)}</button></div>
  ${ordered().map(({ p, d }) => `<button class="nav trk ${ui.v === 'project' && ui.pid === p.id ? 'on' : ''} ${p.paused ? 'paused' : ''}" style="padding-left:${12 + d * 16}px;--c:${p.color}" data-act="nav" data-v="project" data-p="${p.id}"><span class="dot"></span><span>${esc(p.name)}</span><span class="n dim">${projPct(p.id)}%</span></button>`).join('')}
  <div class="foot">${tm ? `<button class="timer" data-act="openfocus" data-i="${tm.id}"><span class="pulse"></span><b>${esc(tm.title)}</b><span class="tm"></span></button>` : ''}
  <span id="status">${esc(window.__status || '')}</span><div class="fbtns"><button data-act="export">Export backup</button><button data-act="import">Import</button></div></div>`;
  const views = { today: todayView, inbox: inboxView, later: laterView, planner: plannerView, timeline, log: logView, calendar: calView, board: boardView, project: projectView };
  const main = (views[ui.v] || todayView)();
  const det = ui.focus ? '' : detail();
  const key = ui.v + (ui.pid || ''), m0 = $('main'), st = m0 && ui.lastKey === key ? m0.scrollTop : 0;
  $('#app').className = (det ? 'has-det ' : '') + (ui.focus ? 'in-focus' : '');
  $('#app').innerHTML = `<aside id="side">${side}</aside><main><div class="wrap ${['calendar', 'timeline', 'board'].includes(ui.v) ? 'wide' : ''}">${main}</div></main>${det ? `<aside id="det">${det}</aside>` : ''}
  ${ui.modal ? `<div class="scrim" data-act="mclose-bg"><div class="modal ${ui.modal}" role="dialog">${ui.modal === 'wizard' ? wizardModal() : wrapModal()}</div></div>` : ''}${ui.focus ? focusView() : ''}`;
  const m1 = $('main'); if (m1) m1.scrollTop = st; ui.lastKey = key;
  const sc = $('#sc'), nl = $('.nowline'); if (sc && nl) sc.scrollLeft = Math.max(0, nl.offsetLeft - 260);
  $$('textarea.dtitle, .cap textarea').forEach(autoGrow);
  if (ui.refocus) { const e = $(ui.refocus); if (e) e.focus(); ui.refocus = null; }
  tick();
}
const autoGrow = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; };
const mmss = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
function tick() {
  if (!S.timer) { document.title = BASE_TITLE; return; }
  const el = (Date.now() - S.timer.t0) / 1000, len = (S.timer.len || 0) * 60, over = len && el > len;
  const txt = len ? (over ? '+' + mmss(el - len) : mmss(len - el)) : mmss(el);
  $$('.tm').forEach(e => { e.textContent = txt; });
  const r = $('#ring'); if (r && len) { const C = 2 * Math.PI * 120; r.style.strokeDashoffset = C * (1 - Math.min(1, el / len)); }
  const it = item(S.timer.iid); document.title = txt + ' · ' + (it ? it.title : BASE_TITLE);
  if (over && !S.timer.rang) { S.timer.rang = true; chime(); save(); const f = $('#focus'); if (f) f.classList.add('rang'); const s = $('.rsub'); if (s) s.textContent = 'over time. Take a break?'; }
}
setInterval(tick, 1000);
let actx;
const ensureAudio = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {} };
function chime() { try { ensureAudio(); [0, 0.35, 0.7].forEach((d, k) => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = [660, 880, 990][k]; o.connect(g); g.connect(actx.destination); const t0 = actx.currentTime + d; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5); o.start(t0); o.stop(t0 + 0.55); }); } catch (e) {} }

/* =====================================================================
   ACTIONS
   ===================================================================== */
function stopTimer() {
  if (!S.timer) return; const i = item(S.timer.iid), mins = Math.round((Date.now() - S.timer.t0) / 6e4);
  if (i && mins >= 1) S.logs.push({ id: uid(), iid: i.id, pid: i.pid, mins, date: today(), note: '' });
  S.timer = null;
}
function startTimer(i) { stopTimer(); ensureAudio(); S.timer = { iid: i.id, t0: Date.now(), len: S.settings.focus || 0 }; if (i.status === 'todo') i.status = 'doing'; }
function toToday(i) {
  const t = today(), rec = S.days[t];
  i.later = false; i.wake = ''; i.after = '';
  if (rec && rec.plan) { if (!rec.plan.some(e => e.iid === i.id)) { const p = proj(i.pid); rec.plan.push({ iid: i.id, mins: Math.min(i.est ? Math.max(15, i.est - spent(i)) : (p ? p.unit : 30), p ? p.chunk : 90) }); } }
  else i.plan = t;
}
const dropFromToday = i => { const rec = S.days[today()]; if (rec && rec.plan) rec.plan = rec.plan.filter(e => e.iid !== i.id); };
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

document.addEventListener('click', e => {
  const a0 = e.target.closest('a[href]');
  if (a0) { if (/^file:/i.test(a0.getAttribute('href'))) { e.preventDefault(); openFile(a0.getAttribute('href')); } return; }
  const db = e.target.closest('label.datebtn'); if (db) { const inp = db.querySelector('input'); if (e.target !== inp) { e.preventDefault(); try { inp.showPicker(); } catch (x) { inp.focus(); } } return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, i = item(el.dataset.i), t = today();
  if (a === 'mclose-bg') { if (e.target !== el) return; ui.modal = null; }
  else if (a === 'nav') { ui.v = el.dataset.v; ui.pid = el.dataset.v === 'project' ? el.dataset.p : null; ui.sel = null; }
  else if (a === 'sel') { if (window.getSelection && String(window.getSelection()).length) return; ui.sel = ui.sel === el.dataset.i && el.classList.contains('row') ? null : el.dataset.i; }
  else if (a === 'close') ui.sel = null;
  else if (a === 'done') { if (!i) return; const was = i.status === 'done'; if (S.timer && S.timer.iid === i.id && !was) stopTimer(); toggleDone(i); save(); if (!was) toast('Done: ' + i.title); }
  else if (a === 'focus') { if (!i) return; if (!(S.timer && S.timer.iid === i.id)) startTimer(i); ui.focus = i.id; ui.fdone = false; save(); }
  else if (a === 'openfocus') { ui.focus = el.dataset.i; ui.fdone = false; }
  else if (a === 'fstart') { startTimer(i); save(); }
  else if (a === 'fstop') { stopTimer(); save(); }
  else if (a === 'flen') { S.settings.focus = +el.dataset.n; save(); }
  else if (a === 'fdone') { if (S.timer && S.timer.iid === i.id) stopTimer(); if (i.status !== 'done') complete(i); ui.fdone = true; save(); }
  else if (a === 'fmin') { ui.focus = null; ui.fdone = false; }
  else if (a === 'today') { toToday(i); save(); toast('Added to today'); }
  else if (a === 'later') { i.later = true; i.plan = ''; dropFromToday(i); if (S.timer && S.timer.iid === i.id) stopTimer(); save(); toast('Parked in Later'); }
  else if (a === 'back') { i.later = false; i.wake = ''; save(); toast(i.pid ? 'Back in ' + tname(i) : 'Back in the Inbox'); }
  else if (a === 'skip') { dropFromToday(i); i.after = addDays(t, 1); if (i.plan === t) i.plan = ''; save(); toast('Moved off today. The planner will find it a new day'); }
  else if (a === 'wtom') { i.plan = addDays(t, 1); i.after = ''; dropFromToday(i); save(); }
  else if (a === 'pause') { const p = proj(el.dataset.p); p.paused = !p.paused; save(); }
  else if (a === 'commit') {
    const pl = plan({ ignoreCommit: true }), sug = pl.days[0].list.map(s => ({ iid: s.iid, mins: s.mins })), rows = [...sug, ...ui.pk.extra.filter(x => !sug.some(s => s.iid === x.iid))];
    dayRec(t).plan = rows.filter(r => !ui.pk.off[r.iid] && item(r.iid)).map(r => ({ iid: r.iid, mins: r.mins }));
    dayRec(t).plan.forEach(r => { const x = item(r.iid); if (x.later) x.later = false; });
    ui.pk = null; save();
  }
  else if (a === 'replan') { if (!confirm('Throw away today’s plan and plan again?')) return; delete dayRec(t).plan; ui.pk = null; save(); }
  else if (a === 'pullnext') { const nx = nextUp(); if (!nx) return toast('Nothing else is planned'); const rec = dayRec(t); rec.plan = rec.plan || []; rec.plan.push({ iid: nx.i.id, mins: nx.mins }); save(); toast('Added: ' + nx.i.title); }
  else if (a === 'wrap') ui.modal = 'wrap';
  else if (a === 'wrapsave') { dayRec(t).wrapped = true; if (S.timer) stopTimer(); ui.modal = null; save(); }
  else if (a === 'unwrap') { dayRec(t).wrapped = false; save(); }
  else if (a === 'mclose') { ui.modal = null; ui.wz = null; }
  else if (a === 'wizard') { ui.wz = wzDefaults(el.dataset.p); ui.modal = 'wizard'; }
  else if (a === 'wzmode') { ui.wz.mode = el.dataset.m; if (el.dataset.m === 'book') ui.wz.kind = 'book'; }
  else if (a === 'wzcreate') wzCreate();
  else if (a === 'pday') { const d = el.dataset.day; ui.pday = ui.pday === d ? null : d; }
  else if (a === 'fold') { ui.fold = ui.fold || {}; ui.fold[el.dataset.i] = !ui.fold[el.dataset.i]; }
  else if (a === 'showdone') ui.showDone = !ui.showDone;
  else if (a === 'deli') { if (!confirm('Delete "' + i.title + '" and its sub-items?')) return; const ids = [i.id, ...kids(i.id).map(k => k.id)]; S.items = S.items.filter(x => !ids.includes(x.id)); if (S.timer && ids.includes(S.timer.iid)) S.timer = null; Object.values(S.days).forEach(r => { if (r.plan) r.plan = r.plan.filter(e => !ids.includes(e.iid)); }); ui.sel = null; save(); }
  else if (a === 'delp') { const p = proj(el.dataset.p); if (!confirm('Delete track "' + p.name + '" and everything in it?')) return; const ids = pdesc(p.id); S.items = S.items.filter(x => !ids.includes(x.pid)); S.projects = S.projects.filter(x => !ids.includes(x.id)); ui = { ...ui, v: 'planner', pid: null, sel: null }; save(); }
  else if (a === 'dell') { S.logs = S.logs.filter(l => l.id !== el.dataset.l); save(); }
  else if (a === 'addp') { const nm = (prompt('Track name (a course, playlist, book or project)') || '').trim(); if (!nm) return; const par = proj(el.dataset.p); const p = mkP(nm, { color: par ? par.color : COLORS[S.projects.length % COLORS.length], parent: par ? par.id : null }); S.projects.push(p); ui = { ...ui, v: 'project', pid: p.id, sel: null }; save(); }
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
  else if (a === 'export') { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })); x.download = 'placement-map-' + t + '.json'; x.click(); return; }
  else if (a === 'import') { $('#imp').click(); return; }
  else return;
  render();
});

document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (e.key === 'Enter' && e.target.matches('.bar')) e.target.click();
  if (e.key === 'Enter' && !e.shiftKey && e.target.matches('textarea[name=title], textarea.dtitle')) { e.preventDefault(); if (e.target.form) e.target.form.requestSubmit(); else e.target.blur(); }
  if (e.key === 'Escape') { if (typing) { e.target.blur(); return; } if (ui.modal) ui.modal = null; else if (ui.focus) { ui.focus = null; ui.fdone = false; } else if (ui.sel) ui.sel = null; else return; render(); }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n' || e.key === 'N') { const q = $('.qc input'); if (q) { e.preventDefault(); q.focus(); } }
  if (e.key === 'f' && !ui.focus) { const nx = S.timer ? { i: item(S.timer.iid) } : nextUp(); if (nx && nx.i) { e.preventDefault(); if (!S.timer) startTimer(nx.i); ui.focus = nx.i.id; save(); render(); } }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.matches('.cap textarea, textarea.dtitle')) autoGrow(el);
  if (el.dataset.wz && ui.wz && !el.dataset.wzr) { ui.wz[el.dataset.wz] = el.value; clearTimeout(ui.wzT); ui.wzT = setTimeout(() => { const p = $('#wzprev'); if (p) p.innerHTML = wzPreview(); }, 150); }
});
document.addEventListener('change', e => {
  const el = e.target, t = today();
  if (el.id === 'imp') { const f = el.files[0]; if (!f) return; f.text().then(x => { const d = migrate(JSON.parse(x)); if (!d) throw 0; S = d; save(); render(); }).catch(() => alert('That file is not a Placement map backup.')); return; }
  if (el.dataset.bf) { ui.bf = el.value; return render(); }
  if (el.dataset.wz) { if (el.dataset.wzr) { ui.wz[el.dataset.wz] = el.value; if (el.dataset.wz === 'tid') { const keep = ui.wz.list; ui.wz = { ...wzDefaults(el.value === 'new' ? null : el.value), list: keep }; } if (el.dataset.wz === 'kind') { ui.wz.prefix = KINDS[el.value][1]; if (el.value === 'book') ui.wz.mode = 'book'; } return render(); } return; }
  if (el.dataset.todaycap != null) { S.settings.over[t] = Math.max(0, Math.round((+el.value || 0) * 60)); save(); return render(); }
  if (el.dataset.capd != null) { S.settings.cap[+el.dataset.capd] = Math.max(0, Math.round((+el.value || 0) * 60)); save(); return render(); }
  if (el.dataset.pick) { ui.pk.off[el.dataset.pick] = !el.checked; return render(); }
  if (el.dataset.pickadd != null) { const i = item(el.value); if (i) { const p = proj(i.pid); ui.pk.extra.push({ iid: i.id, mins: Math.min(i.est ? Math.max(15, i.est - spent(i)) : (p ? p.unit : 30), p ? p.chunk : 90), why: 'today' }); } return render(); }
  if (el.dataset.move) { const i = item(el.dataset.move); i.pid = el.value || null; kids(i.id).forEach(k => { k.pid = i.pid; }); save(); toast('Moved to ' + tname(i)); return render(); }
  if (el.dataset.dnote) { dayRec(t).note = el.value; save(); return; }
  const f = el.dataset.f; if (!f) return;
  const v = el.type === 'checkbox' ? el.checked : el.value;
  if (el.dataset.p) {
    const p = proj(el.dataset.p); p[f] = ['weight', 'unit', 'chunk', 'mpp'].includes(f) ? +v || p[f] : v;
    if (p.end && p.start && p.end < p.start) p.start = p.end;
  } else {
    const i = item(el.dataset.i); if (!i) return;
    if (f === 'status' && v === 'done') complete(i);
    else i[f] = ['est', 'pages'].includes(f) ? +v || 0 : f === 'title' ? String(v).replace(/\s*\n\s*/g, ' ').trim() || i.title : v;
    if (f === 'pages' && i.pages) { const p = proj(i.pid); if (p && !i.est) i.est = Math.round(i.pages * (p.mpp || 2.5)); }
    if (f === 'pid') { i.pid = v || null; kids(i.id).forEach(k => { k.pid = i.pid; }); }
    if (f === 'rep' && v && !i.due) i.due = t;
    if (f === 'plan' && v) { i.later = false; i.after = ''; }
    if (f === 'wake' && v) i.later = true;
  }
  save(); render();
});
document.addEventListener('submit', e => {
  const f = e.target.dataset.form; if (!f) return; e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target)), t = today(), lines = String(d.title || '').split(/\n/).map(x => x.trim()).filter(Boolean);
  let refocus = '.cap textarea';
  if (f === 'add' || f === 'capture' || f === 'park') {
    const to = e.target.dataset.to || 'inbox', pid = to === 'track' ? e.target.dataset.pid : null;
    lines.forEach(line => { const { title, links } = parseCapture(line); if (!title) return; const x = mk(pid, null, title, { links, later: to === 'later' }); S.items.push(x); if (to === 'today') toToday(x); });
    if (f === 'capture') { toast(lines.length > 1 ? `${lines.length} things captured to Inbox` : 'Captured to Inbox'); refocus = '.qc input'; }
    if (f === 'park') { toast('Parked in your Inbox. Back to it.'); refocus = '.park input'; }
  }
  if (f === 'sub') { const par = item(e.target.dataset.i); const { title, links } = parseCapture(d.title); S.items.push(mk(par.pid, par.id, title, { links })); refocus = '#det .cap input'; }
  if (f === 'link') {
    const o = e.target.dataset.k === 'proj' ? proj(e.target.dataset.id) : item(e.target.dataset.id);
    const raw = String(d.url || '').split(/\n|\s(?=https?:|www\.|file:)/).map(x => x.trim()).filter(Boolean);
    raw.forEach((u, n) => (o.links = o.links || []).push({ id: uid(), title: raw.length === 1 ? String(d.title || '').trim() : '', url: normUrl(u) }));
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
