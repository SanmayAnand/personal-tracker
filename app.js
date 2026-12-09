'use strict';
const KEY = 'placement-map-v2', OLD = 'placement-map-v1', $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9);
const iso = d => d.toISOString().slice(0, 10);
const today = () => iso(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4));
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const days = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
const fmt = s => s ? new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '';
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mondayOf = s => addDays(s, -((new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7));
const COLORS = ['#8B5CF6', '#38BDF8', '#34D399', '#FBBF24', '#FB7185', '#2DD4BF'];
const RECOLOR = { '#4C8DF6': '#38BDF8', '#A56BE8': '#8B5CF6', '#3DBE8B': '#34D399', '#E8A33D': '#FBBF24', '#E8647C': '#FB7185', '#45B8C4': '#2DD4BF', '#2F6FED': '#38BDF8', '#8A4FD3': '#8B5CF6', '#1E8A5A': '#34D399', '#C27A0E': '#FBBF24' };

/* ---------- data ---------- */
const mk = (pid, parent, title, o = {}) => ({ id: uid(), pid, parent, title, notes: '', status: 'todo', start: '', due: '', est: 0, created: today(), links: [], priority: '', time: '', rep: '', until: '', hist: [], ...o });
function seed() {
  const t = today(), P = (name, color, w) => ({ id: uid(), name, color, start: t, end: addDays(t, w * 7), notes: '' });
  const ps = [P('DSA', COLORS[0], 16), P('System design', COLORS[1], 12), P('Core CS', COLORS[2], 8), P('Resume & applications', COLORS[3], 10)], items = [];
  const T = (p, title, s, d, notes, subs = []) => { const x = mk(p.id, null, title, { start: s, due: d, notes }); items.push(x); subs.forEach(n => items.push(mk(p.id, x.id, n))); };
  T(ps[0], 'DSA lecture series', t, addDays(t, 35), 'Plan: finish the series in 5 weeks, 2 lectures a day. Solve 3 problems after each lecture.', ['Lecture 1: Arrays', 'Lecture 2: Hashing', 'Lecture 3: Two pointers']);
  T(ps[0], 'Trees and graphs', addDays(t, 36), addDays(t, 70), '');
  T(ps[1], 'Fundamentals', t, addDays(t, 21), 'Latency, throughput, CAP, caching, load balancing.');
  T(ps[2], 'OOPs, OS, DBMS, CN revision', t, addDays(t, 56), '', ['OOPs', 'OS', 'DBMS', 'CN']);
  T(ps[3], 'Resume v1', t, addDays(t, 10), '');
  return { v: 2, projects: ps, items, logs: [], timer: null };
}
function migrate(d) {
  if (!d || !d.projects) return null;
  if (d.v === 2) { d.projects.forEach(p => { p.color = RECOLOR[p.color] || p.color; }); return d; }
  const items = [];
  d.projects.forEach(p => (p.milestones || []).forEach(m => items.push(mk(p.id, null, m.text, { id: m.id, status: m.done ? 'done' : 'todo' }))));
  return { v: 2, projects: d.projects.map(({ milestones, ...p }) => p), items, logs: (d.logs || []).map(l => ({ ...l, iid: null })), timer: null };
}
function local() { for (const k of [KEY, OLD]) { try { const d = migrate(JSON.parse(localStorage.getItem(k))); if (d) return d; } catch (e) {} } return null; }
let S = local() || seed(), ui = { v: 'today', pid: null, sel: null }, serverMode = false, timer;
const setStatus = t => { const e = $('#status'); if (e) e.textContent = t; window.__status = t; };
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  if (!serverMode) return;
  clearTimeout(timer);
  timer = setTimeout(() => fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S) })
    .then(r => { if (!r.ok) throw 0; setStatus('Saved to data.json'); }).catch(() => setStatus('Save failed. Is the start script running?')), 250);
}
const item = id => S.items.find(i => i.id === id), proj = id => S.projects.find(p => p.id === id);
const kids = id => S.items.filter(i => i.parent === id);
const nDone = l => l.filter(x => x.status === 'done').length;
const prog = i => { const k = kids(i.id); return k.length ? nDone(k) / k.length : (i.status === 'done' ? 1 : 0); };
const spent = i => { const ids = [i.id, ...kids(i.id).map(k => k.id)]; return S.logs.filter(l => ids.includes(l.iid)).reduce((s, l) => s + l.mins, 0); };
const hrs = m => m >= 60 ? (m / 60).toFixed(1) + 'h' : m + 'm';
const kidsP = id => S.projects.filter(p => p.parent === id);
const pdesc = id => [id, ...kidsP(id).flatMap(c => pdesc(c.id))];
const ppath = p => p.parent && proj(p.parent) ? ppath(proj(p.parent)) + ' / ' + p.name : p.name;
const ordered = (par = null, d = 0) => S.projects.filter(p => (p.parent || null) === par).flatMap(p => [{ p, d }, ...ordered(p.id, d + 1)]);
const popts = sel => ordered().map(({ p, d }) => `<option value="${p.id}" ${sel === p.id ? 'selected' : ''}>${'– '.repeat(d)}${esc(p.name)}</option>`).join('');
const projPct = id => { const ids = pdesc(id), a = S.items.filter(i => ids.includes(i.pid)); return a.length ? Math.round(100 * nDone(a) / a.length) : 0; };

/* ---------- views ---------- */
function row(i, ind) {
  const p = proj(i.pid), k = kids(i.id), late = i.due && i.status !== 'done' && i.due < today(), run = S.timer && S.timer.iid === i.id, sp = spent(i);
  return `<div class="task ${i.status} ${ui.sel === i.id ? 'sel' : ''}" style="--c:${p ? p.color : '#777'};margin-left:${ind * 26}px" draggable="true" data-act="sel" data-i="${i.id}">
  <button class="chk" data-act="done" data-i="${i.id}" aria-label="Toggle done">${i.status === 'done' ? '✓' : ''}</button><span class="t">${esc(i.title)}</span>
  ${k.length ? `<span class="chip">${nDone(k)}/${k.length}</span>` : ''}${i.rep ? `<span class="chip">↻ ${i.rep}${(i.hist || []).length ? ' · ' + i.hist.length + '×' : ''}</span>` : ''}${i.priority === 'high' ? '<span class="chip late">High</span>' : ''}${i.due ? `<span class="chip ${late ? 'late' : ''}">${fmt(i.due)}${i.time ? ' ' + i.time : ''}</span>` : ''}${sp ? `<span class="chip">${hrs(sp)}</span>` : ''}
  <button class="play ${run ? 'on' : ''}" data-act="play" data-i="${i.id}" aria-label="Track time">${run ? '■' : '▶'}</button></div>`;
}
const tree = list => list.map(i => row(i, i.parent ? 1 : 0)).join('');
const sec = (t, l) => l.length ? `<h3>${t} (${l.length})</h3>${tree(l)}` : '';
function addBar(d = '') {
  return `<form class="add" data-form="add"><input name="title" placeholder="Add a task, topic or whim and press Enter" required autocomplete="off">
  <select name="pid" aria-label="Project"><option value="">Inbox</option>${popts(ui.pid)}</select>
  <input type="date" name="due" value="${d}" aria-label="Due date"></form>`;
}
function todayView() {
  const t = today(), open = S.items.filter(i => i.status !== 'done'), seen = new Set();
  const g = f => open.filter(i => !seen.has(i.id) && f(i)).map(i => (seen.add(i.id), i));
  const o = g(i => i.due && i.due < t), d = g(i => i.due === t), n = g(i => i.status === 'doing'),
    a = g(i => !i.parent && i.start && i.start <= t && i.due >= t), u = g(i => i.due > t && i.due <= addDays(t, 7));
  const all = o.length + d.length + n.length + a.length + u.length;
  return `<h2>Today</h2>${addBar()}${sec('Overdue', o)}${sec('Due today', d)}${sec('In progress', n)}${sec('Active plans (inside their date range)', a)}${sec('Due in the next 7 days', u)}
  ${all ? '' : '<p class="empty">Nothing scheduled. Log what you want to do above, then give it dates in the detail panel.</p>'}`;
}
function inboxView() {
  const l = S.items.filter(i => !i.pid);
  return `<h2>Inbox</h2>${addBar()}<p class="empty" style="padding-top:0">Whims and loose ideas. Open one and assign it a project when you decide to do it.</p>${tree(l) || ''}`;
}
function projectView() {
  const p = proj(ui.pid); if (!p) return '';
  const ids = pdesc(p.id), all = S.items.filter(i => ids.includes(i.pid)), pct = projPct(p.id);
  const tops = S.items.filter(i => i.pid === p.id && !i.parent), sp = kidsP(p.id);
  const subs = sp.length ? `<h3>Sub-projects</h3>${sp.map(c => `<div class="task" style="--c:${c.color}" data-act="nav" data-v="project" data-p="${c.id}"><span class="t">${esc(c.name)}</span><span class="chip">${projPct(c.id)}%</span></div>`).join('')}` : '';
  return `<div class="ph"><input type="color" value="${p.color}" data-f="color" data-p="${p.id}" aria-label="Colour"><input class="nm" value="${esc(p.name)}" data-f="name" data-p="${p.id}" aria-label="Name">
  <label>From <input type="date" value="${p.start}" data-f="start" data-p="${p.id}"></label><label>Until <input type="date" value="${p.end}" data-f="end" data-p="${p.id}"></label>
  <button class="lnk" data-act="addp" data-p="${p.id}">+ Sub-project</button><button class="lnk red" data-act="delp" data-p="${p.id}">Delete project</button></div>
  <div class="meter"><i style="width:${pct}%;background:${p.color}"></i></div><div class="empty" style="padding:0 0 12px">${pct}% of ${all.length} items done</div>
  ${subs}${addBar()}${tree(tops.flatMap(i => [i, ...kids(i.id)])) || '<p class="empty">No topics yet. Add one above, for example a lecture series or a chapter.</p>'}
  <h3>Project notes</h3><textarea data-f="notes" data-p="${p.id}" placeholder="Overall plan, resources, links">${esc(p.notes)}</textarea>${linksHtml(p, 'proj')}`;
}
function timeline() {
  const t = today(), rows = [];
  ordered().forEach(({ p, d }) => {
    const a = S.items.filter(i => i.pid === p.id);
    rows.push({ n: '– '.repeat(d) + p.name, c: p.color, s: p.start, e: p.end, top: 1, pct: a.length ? nDone(a) / a.length : 0, p: p.id });
    a.filter(i => !i.parent && (i.start || i.due)).forEach(i => rows.push({ n: i.title, c: p.color, s: i.start || i.due, e: i.due || i.start, pct: prog(i), i: i.id }));
  });
  const ppd = 5, a = addDays(rows.reduce((m, r) => r.s < m ? r.s : m, t), -7), b = addDays(rows.reduce((m, r) => r.e > m ? r.e : m, t), 21), W = days(a, b) * ppd;
  let mo = '';
  for (let d = new Date(a + 'T00:00:00Z'), f = true; iso(d) < b; f = false, d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    if (f && days(a, iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)))) < 14) continue;
    mo += `<span style="left:${Math.max(0, days(a, iso(d)) * ppd)}px">${d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' })}</span>`;
  }
  const body = rows.map(r => `<div class="row ${r.top ? 'top' : ''}"><div class="lab ${r.top ? '' : 'sub'}">${esc(r.n)}</div><div class="track" style="width:${W}px">
    <div class="bar" tabindex="0" role="button" data-act="${r.i ? 'sel' : 'nav'}" data-i="${r.i || ''}" data-v="project" data-p="${r.p || ''}" style="left:${days(a, r.s) * ppd}px;width:${Math.max(14, (days(r.s, r.e) + 1) * ppd)}px;background:${r.c}" title="${fmt(r.s)} to ${fmt(r.e)}"><i style="width:${Math.round(r.pct * 100)}%"></i></div></div></div>`).join('');
  return `<h2>Timeline</h2><div class="scroll" id="sc"><div class="inner" style="width:${180 + W}px"><div class="months">${mo}</div>${body}<div class="nowline" style="left:${180 + days(a, t) * ppd}px"></div></div></div>
  <p class="empty">Bars show the date range you gave each project and topic. The darker part is progress. Click a bar to open it.</p>`;
}
function logView() {
  const t = today(), wk = mondayOf(t), lw = addDays(wk, -7), sum = (id, f, to) => S.logs.filter(l => l.pid === id && l.date >= f && l.date < to).reduce((s, l) => s + l.mins, 0);
  const tbl = S.projects.map(p => `<tr><td>${esc(ppath(p))}</td><td>${hrs(sum(p.id, wk, addDays(wk, 7)))}</td><td>${hrs(sum(p.id, lw, wk))}</td><td>${hrs(sum(p.id, '0', '9'))}</td></tr>`).join('');
  const rec = [...S.logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map(l => `<tr><td>${fmt(l.date)}</td><td>${esc(l.iid && item(l.iid) ? item(l.iid).title : (proj(l.pid) || {}).name || 'Deleted')}</td><td>${l.mins} min</td><td>${esc(l.note || '')}</td><td><button class="lnk red" data-act="dell" data-l="${l.id}">Remove</button></td></tr>`).join('');
  return `<h2>Time log</h2><form class="add" data-form="log"><select name="pid">${popts()}</select>
  <input type="number" name="mins" min="5" step="5" value="60" style="width:90px" aria-label="Minutes"><input type="date" name="date" value="${t}"><input name="note" placeholder="What did you do?" style="flex:1"><button>Log</button></form>
  <p class="empty" style="padding-top:0">Or press the play button on any task to track it live.</p>
  <h3>Hours per project</h3><table><tr><th>Project</th><th>This week</th><th>Last week</th><th>Total</th></tr>${tbl}</table><h3>Recent entries</h3>${rec ? `<table>${rec}</table>` : '<p class="empty">Nothing logged yet.</p>'}`;
}
function detail() {
  const i = item(ui.sel); if (!i) return '';
  const k = kids(i.id), opt = (v, l, s) => `<option value="${v}" ${s ? 'selected' : ''}>${esc(l)}</option>`;
  return `<div class="dh"><span>${i.parent ? 'Sub-item of ' + esc((item(i.parent) || {}).title) : 'Topic or task'}</span><button data-act="close" aria-label="Close">✕</button></div>
  <label class="f">Title<input data-f="title" data-i="${i.id}" value="${esc(i.title)}"></label>
  <div class="f2"><label class="f">Status<select data-f="status" data-i="${i.id}">${opt('todo', 'To do', i.status === 'todo')}${opt('doing', 'In progress', i.status === 'doing')}${opt('done', 'Done', i.status === 'done')}</select></label>
  <label class="f">Project<select data-f="pid" data-i="${i.id}">${opt('', 'Inbox', !i.pid)}${ordered().map(({ p, d }) => opt(p.id, '– '.repeat(d) + p.name, p.id === i.pid)).join('')}</select></label>
  <label class="f">Start<input type="date" data-f="start" data-i="${i.id}" value="${i.start}"></label><label class="f">Finish by<input type="date" data-f="due" data-i="${i.id}" value="${i.due}"></label>
  <label class="f">Estimate (minutes)<input type="number" min="0" step="15" data-f="est" data-i="${i.id}" value="${i.est || ''}"></label><div class="f">Time spent<b style="color:var(--tx);padding:8px 0">${hrs(spent(i))}</b></div><label class="f">Priority<select data-f="priority" data-i="${i.id}">${opt('', 'Normal', !i.priority)}${opt('high', 'High', i.priority === 'high')}</select></label><label class="f">Time (optional)<input type="time" data-f="time" data-i="${i.id}" value="${i.time || ''}"></label><label class="f">Repeats<select data-f="rep" data-i="${i.id}">${[['', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Every weekday'], ['weekly', 'Every week'], ['monthly', 'Every month']].map(([v, l]) => opt(v, l, (i.rep || '') === v)).join('')}</select></label><label class="f">Repeat until<input type="date" data-f="until" data-i="${i.id}" value="${i.until || ''}"></label></div>${i.rep ? `<p class="empty" style="padding-top:0">Ticking this done logs today and moves it to the next date. Its sub-items reset. Completed ${(i.hist || []).length} times so far.</p>` : ''}
  <label class="f">Description and plan<textarea data-f="notes" data-i="${i.id}" placeholder="What is this, how will you do it, resources, links">${esc(i.notes)}</textarea></label>${linksHtml(i, 'item')}
  ${i.parent ? '' : `<h3>Sub-items (${nDone(k)}/${k.length})</h3>${k.map(x => `<div class="sub ${x.status}"><button class="chk" data-act="done" data-i="${x.id}">${x.status === 'done' ? '✓' : ''}</button><span style="flex:1;cursor:pointer" data-act="sel" data-i="${x.id}">${esc(x.title)}</span></div>`).join('')}
  <form class="add" data-form="sub" data-i="${i.id}" style="margin-top:8px"><input name="title" placeholder="Add a sub-item (lecture, chapter...)" required autocomplete="off"></form>`}
  <button class="lnk red" data-act="deli" data-i="${i.id}">Delete</button>`;
}
const linksHtml = (o, kind) => `<h3>Links</h3>${(o.links || []).map(l => `<div class="sub"><a href="${esc(l.url)}" target="_blank" rel="noopener" style="flex:1;color:var(--pri);overflow:hidden;text-overflow:ellipsis">${esc(l.title || l.url)}</a><button class="lnk red" data-act="dellink" data-k="${kind}" data-id="${o.id}" data-l="${l.id}">Remove</button></div>`).join('')}
  <form class="add" data-form="link" data-k="${kind}" data-id="${o.id}" style="margin-top:6px"><input name="title" placeholder="Label" style="width:100px"><input name="url" placeholder="Paste a link" required autocomplete="off" style="flex:1"></form>`;
function boardView() {
  const t = today(), ids = ui.bf ? pdesc(ui.bf) : null, rank = i => i.priority === 'high' ? 0 : 1;
  const list = S.items.filter(i => (!ids || ids.includes(i.pid)) && (i.status === 'done' ? i.doneOn === t : i.status === 'doing' || (i.due && i.due <= t)));
  return `<h2>Board</h2><div class="add"><select data-bf="1" aria-label="Project filter"><option value="">All projects</option>${popts(ui.bf)}</select></div><div class="board">${[['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']].map(([s, l]) => {
    const c = list.filter(i => i.status === s).sort((a, b) => rank(a) - rank(b));
    return `<div class="col" data-col="${s}"><h3>${l} (${c.length})</h3>${c.map(i => row(i, 0)).join('') || '<p class="empty">Drag cards here</p>'}</div>`;
  }).join('')}</div><p class="empty">Drag any card between columns. High priority cards sort to the top.</p>`;
}
function stepDue(k, b) {
  if (k === 'daily') return addDays(b, 1); if (k === 'weekly') return addDays(b, 7);
  if (k === 'weekdays') { let n = addDays(b, 1); while ([0, 6].includes(new Date(n + 'T00:00:00Z').getUTCDay())) n = addDays(n, 1); return n; }
  const d = new Date(b + 'T00:00:00Z'), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m, Math.min(+b.slice(8), last))));
}
function complete(i) {
  const t = today(); if (!i.rep) { i.status = 'done'; i.doneOn = t; return; }
  (i.hist = i.hist || []).push(t);
  let n = stepDue(i.rep, i.due || t), g = 0; while (n <= t && g++ < 400) n = stepDue(i.rep, n);
  if (i.until && n > i.until) { i.status = 'done'; i.doneOn = t; return; }
  if (i.start && i.due) i.start = addDays(i.start, days(i.due, n));
  i.due = n; i.status = 'todo'; kids(i.id).forEach(k => k.status = 'todo');
}
const col = i => (proj(i.pid) || { color: '#777' }).color;
const occ = (i, ds) => { if (i.until && ds > i.until) return false; const w = new Date(ds + 'T00:00:00Z').getUTCDay(), k = i.rep; return k === 'daily' || (k === 'weekdays' && w > 0 && w < 6) || (k === 'weekly' && days(i.due, ds) % 7 === 0) || (k === 'monthly' && ds.slice(8) === i.due.slice(8)); };
const chipHtml = (i, kind) => `<span class="cc ${kind === 'ghost' ? 'ghost' : kind === 'hist' ? 'done ghost' : i.status}" style="--c:${col(i)}" ${kind ? '' : 'draggable="true"'} data-act="sel" data-i="${i.id}">${kind === 'ghost' ? '↻ ' : ''}${i.time && kind !== 'hist' ? i.time + ' ' : ''}${esc(i.title)}</span>`;
const entries = ds => [...S.items.filter(i => i.due === ds).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).map(i => [i, '']), ...S.items.filter(i => (i.hist || []).includes(ds)).map(i => [i, 'hist']), ...S.items.filter(i => i.rep && i.due && ds > i.due && occ(i, ds)).map(i => [i, 'ghost'])];
const logMins = ds => S.logs.filter(l => l.date === ds).reduce((a, l) => a + l.mins, 0);
function calView() {
  const t = today(); ui.cal = ui.cal || { m: t.slice(0, 7), d: t }; const c = ui.cal; c.mode = c.mode || 'month';
  const ds0 = c.d, first = c.m + '-01', ws = mondayOf(ds0), long = x => new Date(x + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const selDays = c.sel && c.sel.length ? c.sel : [ds0], selSet = new Set(selDays), multi = selDays.length > 1, WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const lbl = c.mode === 'month' ? new Date(first + 'T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : c.mode === 'week' ? fmt(ws) + ' to ' + fmt(addDays(ws, 6)) : long(ds0);
  const cls = ds => `${ds === t ? 'istoday' : ''} ${selSet.has(ds) ? 'sel' : ''}`;
  const cell = ds => { const e = entries(ds), m = logMins(ds), pl = S.items.filter(i => !i.parent && i.start && i.start <= ds && i.due >= ds && i.due !== ds);
    return `<div class="day ${ds.slice(0, 7) !== c.m ? 'out' : ''} ${cls(ds)}" data-act="day" data-day="${ds}"><b>${+ds.slice(8)}</b>${m ? ` <em class="lg">${hrs(m)}</em>` : ''}${pl.slice(0, 3).map(i => `<i class="pl" style="background:${col(i)}" title="${esc(i.title)}"></i>`).join('')}${e.slice(0, 3).map(x => chipHtml(...x)).join('')}${e.length > 3 ? `<em class="lg">+${e.length - 3} more</em>` : ''}</div>`; };
  const hourOf = ([i, k]) => k === 'hist' || !i.time ? -1 : Math.min(23, Math.max(6, +i.time.slice(0, 2)));
  const gs = addDays(first, -((new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7));
  const body = c.mode === 'month'
    ? `<div class="cal">${WD.map(d => `<span class="wd">${d}</span>`).join('')}${Array.from({ length: 42 }, (_, k) => cell(addDays(gs, k))).join('')}</div>`
    : c.mode === 'week'
      ? `<div class="wk">${Array.from({ length: 7 }, (_, k) => { const ds = addDays(ws, k), e = entries(ds), m = logMins(ds); return `<div class="wcol ${cls(ds)}" data-act="day" data-day="${ds}"><div class="wh"><b data-act="day" data-day="${ds}" data-go="day">${WD[k]} ${+ds.slice(8)}</b>${m ? `<em class="lg">${hrs(m)}</em>` : ''}</div>${e.map(x => chipHtml(...x)).join('') || '<em class="lg">Nothing</em>'}</div>`; }).join('')}</div>`
      : (() => { const e = entries(ds0); return `<div class="dv"><div class="hr" data-day="${ds0}"><span class="hl">Anytime</span><div class="hc">${e.filter(x => hourOf(x) < 0).map(x => chipHtml(...x)).join('')}</div></div>${Array.from({ length: 18 }, (_, k) => k + 6).map(h => `<div class="hr" data-day="${ds0}" data-hour="${h}"><span class="hl">${String(h).padStart(2, '0')}:00</span><div class="hc">${e.filter(x => hourOf(x) === h).map(x => chipHtml(...x)).join('')}</div></div>`).join('')}</div>`; })();
  const due = S.items.filter(i => selDays.includes(i.due)).sort((a, b) => a.due.localeCompare(b.due)), act = multi ? [] : S.items.filter(i => !i.parent && i.start && i.start <= ds0 && i.due >= ds0 && i.due !== ds0), lg = S.logs.filter(l => selDays.includes(l.date));
  const panel = `<h3 class="ph3">${multi ? selDays.length + ' days selected' : long(ds0)}</h3>${multi ? `<p class="lg">${fmt(selDays[0])} to ${fmt(selDays[selDays.length - 1])}</p>` : ''}
  <form class="cform" data-form="calnew"><textarea name="title" rows="3" placeholder="${multi ? 'Task name. One per line to add several.' : 'New task. One per line to add several.'}" required></textarea>
  <div class="f2"><select name="pid" aria-label="Project"><option value="">Inbox</option>${popts()}</select><input type="time" name="time" aria-label="Time (optional)"></div>
  ${multi ? `<button class="go" value="each">A task on each of the ${selDays.length} days</button><button value="span">One task across the whole range</button>` : '<button class="go" value="each">Add to this day</button>'}</form>
  ${due.length ? `<h3>Due (${due.length})</h3>${tree(due)}` : '<p class="empty">Nothing due.</p>'}${sec('Plans running', act)}
  ${lg.length ? '<h3>Time logged</h3>' + lg.map(l => `<div class="sub"><span style="flex:1">${esc(l.iid && item(l.iid) ? item(l.iid).title : (proj(l.pid) || {}).name || 'Time entry')}</span><b>${l.mins} min</b></div>`).join('') : ''}`;
  return `<h2>Calendar</h2><div class="add"><button data-act="cal" data-d="-1" aria-label="Previous">‹</button><b style="min-width:190px;text-align:center;align-self:center">${lbl}</b><button data-act="cal" data-d="1" aria-label="Next">›</button><button data-act="cal" data-d="0">Today</button><span style="flex:1"></span>${c.mode === 'month' ? `<button class="${c.multi ? 'on' : ''}" data-act="multi">Select several days</button>` : ''}${['month', 'week', 'day'].map(m => `<button class="${c.mode === m ? 'on' : ''}" data-act="mode" data-m="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div>
  <div class="calwrap"><div>${body}<p class="empty">${c.mode === 'month' ? 'Click a day, drag across days, shift-click for a range, Ctrl or Cmd-click for separate days. ' : ''}Drag a task card onto a day${c.mode === 'day' ? ' or hour' : ''} to reschedule it. Dashed ↻ cards are future repeats.</p></div><aside class="cpanel">${panel}</aside></div>`;
}
function render() {
  const nIn = S.items.filter(i => !i.pid && i.status !== 'done').length, n = (v, l, c) => `<button class="nav ${ui.v === v && !ui.pid ? 'on' : ''}" data-act="nav" data-v="${v}">${l}${c ? `<span class="n">${c}</span>` : ''}</button>`;
  const tm = S.timer && item(S.timer.iid);
  const side = `<div class="brand">Placement map</div>${n('today', 'Today')}${n('inbox', 'Inbox', nIn || '')}${n('calendar', 'Calendar')}${n('board', 'Board')}${n('timeline', 'Timeline')}${n('log', 'Time log')}
  <div class="sh">Projects<button data-act="addp" aria-label="Add project">+</button></div>${ordered().map(({ p, d }) => `<button class="nav ${ui.pid === p.id ? 'on' : ''}" style="padding-left:${10 + d * 18}px" data-act="nav" data-v="project" data-p="${p.id}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</button>`).join('')}
  <div class="foot">${tm ? `<div class="timer"><b>${esc(tm.title)}</b><span id="tm"></span><button data-act="play" data-i="${tm.id}">Stop</button></div>` : ''}<span id="status">${esc(window.__status || '')}</span><button data-act="export">Export backup</button><button data-act="import">Import backup</button></div>`;
  const main = ui.v === 'today' ? todayView() : ui.v === 'inbox' ? inboxView() : ui.v === 'timeline' ? timeline() : ui.v === 'log' ? logView() : ui.v === 'calendar' ? calView() : ui.v === 'board' ? boardView() : projectView();
  const det = detail();
  $('#app').className = det ? 'has-det' : '';
  $('#app').innerHTML = `<aside id="side">${side}</aside><main>${main}</main>${det ? `<aside id="det">${det}</aside>` : ''}`;
  const sc = $('#sc'); if (sc) sc.scrollLeft = Math.max(0, $('.nowline').offsetLeft - 260);
  tick();
}
function tick() { const e = $('#tm'); if (e && S.timer) { const s = Math.floor((Date.now() - S.timer.t0) / 1000); e.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); } }
setInterval(tick, 1000);

/* ---------- actions ---------- */
function stopTimer() {
  if (!S.timer) return; const i = item(S.timer.iid), mins = Math.max(1, Math.round((Date.now() - S.timer.t0) / 6e4));
  if (i) S.logs.push({ id: uid(), iid: i.id, pid: i.pid, mins, date: today(), note: '' }); S.timer = null;
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, i = item(el.dataset.i);
  if (a === 'nav') { ui.v = el.dataset.v; ui.pid = el.dataset.v === 'project' ? el.dataset.p : null; ui.sel = null; }
  else if (a === 'sel') ui.sel = el.dataset.i;
  else if (a === 'close') ui.sel = null;
  else if (a === 'done') { if (i.status === 'done') { i.status = 'todo'; i.doneOn = ''; } else complete(i); save(); }
  else if (a === 'play') { const same = S.timer && S.timer.iid === i.id; stopTimer(); if (!same) S.timer = { iid: i.id, t0: Date.now() }; if (!same && i.status === 'todo') i.status = 'doing'; save(); }
  else if (a === 'deli') { if (!confirm('Delete "' + i.title + '" and its sub-items?')) return; const ids = [i.id, ...kids(i.id).map(k => k.id)]; S.items = S.items.filter(x => !ids.includes(x.id)); if (S.timer && ids.includes(S.timer.iid)) S.timer = null; ui.sel = null; save(); }
  else if (a === 'delp') { const p = proj(el.dataset.p); if (!confirm('Delete project "' + p.name + '" and all its items?')) return; const ids = pdesc(p.id); S.items = S.items.filter(x => !ids.includes(x.pid)); S.projects = S.projects.filter(x => !ids.includes(x.id)); ui = { v: 'today', pid: null, sel: null }; save(); }
  else if (a === 'dell') { S.logs = S.logs.filter(l => l.id !== el.dataset.l); save(); }
  else if (a === 'addp') { const n = (prompt('Project name') || '').trim(); if (!n) return; const par = proj(el.dataset.p); const t = today(), p = { id: uid(), name: n, color: par ? par.color : COLORS[S.projects.length % COLORS.length], start: t, end: addDays(t, 56), notes: '', parent: par ? par.id : null, links: [] }; S.projects.push(p); ui = { v: 'project', pid: p.id, sel: null }; save(); }
  else if (a === 'cal') { const d = +el.dataset.d, c = ui.cal; if (!d) ui.cal = { ...c, m: today().slice(0, 7), d: today(), sel: [today()] }; else if (c.mode === 'week' || c.mode === 'day') { c.d = addDays(c.d, d * (c.mode === 'week' ? 7 : 1)); c.m = c.d.slice(0, 7); c.sel = [c.d]; } else { const [y, m] = c.m.split('-').map(Number); c.m = iso(new Date(Date.UTC(y, m - 1 + d, 1))).slice(0, 7); } }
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
  else if (a === 'dellink') { const o = el.dataset.k === 'proj' ? proj(el.dataset.id) : item(el.dataset.id); o.links = (o.links || []).filter(l => l.id !== el.dataset.l); save(); }
  else if (a === 'export') { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })); x.download = 'placement-map-' + today() + '.json'; x.click(); return; }
  else if (a === 'import') { $('#imp').click(); return; }
  render();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.bar')) e.target.click(); if (e.key === 'Enter' && !e.shiftKey && e.target.matches('textarea[name=title]')) { e.preventDefault(); e.target.form.requestSubmit(); } if (e.key === 'n' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { const n = $('.add input[name=title], textarea[name=title]'); if (n) { e.preventDefault(); n.focus(); } } });
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'imp') { const f = el.files[0]; if (!f) return; f.text().then(t => { const d = migrate(JSON.parse(t)); if (!d) throw 0; S = d; save(); render(); }).catch(() => alert('That file is not a Placement map backup.')); return; }
  if (el.dataset.bf) { ui.bf = el.value; render(); return; }
  const f = el.dataset.f; if (!f) return;
  if (el.dataset.p) { const p = proj(el.dataset.p); p[f] = el.value; if (p.end < p.start) p.end = p.start; }
  else { const i = item(el.dataset.i); if (f === 'status' && el.value === 'done') complete(i); else i[f] = f === 'est' ? +el.value || 0 : el.value; if (f === 'pid') { i.pid = el.value || null; kids(i.id).forEach(k => k.pid = i.pid); } if (f === 'rep' && el.value && !i.due) i.due = today(); }
  save(); render();
});
document.addEventListener('submit', e => {
  const f = e.target.dataset.form; if (!f) return; e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
  if (f === 'add') { const x = mk(d.pid || null, null, d.title.trim(), { due: d.due || '' }); S.items.push(x); }
  if (f === 'sub') { const par = item(e.target.dataset.i); S.items.push(mk(par.pid, par.id, d.title.trim())); }
  if (f === 'link') { const o = e.target.dataset.k === 'proj' ? proj(e.target.dataset.id) : item(e.target.dataset.id); let u = d.url.trim(); if (!/^https?:\/\//i.test(u)) u = 'https://' + u; (o.links = o.links || []).push({ id: uid(), title: d.title.trim(), url: u }); }
  if (f === 'calnew') {
    const c = ui.cal, ds = c.sel && c.sel.length ? c.sel : [c.d], pid = d.pid || null, mode = (e.submitter && e.submitter.value) || 'each';
    d.title.split('\n').map(x => x.trim()).filter(Boolean).forEach(ti => { if (ds.length > 1 && mode === 'span') S.items.push(mk(pid, null, ti, { start: ds[0], due: ds[ds.length - 1], time: d.time || '' })); else ds.forEach(x => S.items.push(mk(pid, null, ti, { due: x, time: d.time || '' }))); });
  }
  if (f === 'log') S.logs.push({ id: uid(), iid: null, pid: d.pid, mins: +d.mins || 0, date: d.date, note: d.note.trim() });
  save(); render(); const n = $('.add input[name=title], textarea[name=title]'); if (n) n.focus();
});
const rangeDays = (a, b) => { if (a > b) [a, b] = [b, a]; const n = Math.min(days(a, b), 120); return Array.from({ length: n + 1 }, (_, k) => addDays(a, k)); };
let dsel = null, skipClick = false;
const paint = () => { const r = new Set(rangeDays(dsel.a, dsel.b)); document.querySelectorAll('.day').forEach(x => x.classList.toggle('rng', r.has(x.dataset.day))); };
document.addEventListener('mousedown', e => { const c = e.target.closest && e.target.closest('.day'); if (!c || e.target.closest('.cc') || e.shiftKey || e.ctrlKey || e.metaKey || e.button) return; dsel = { a: c.dataset.day, b: c.dataset.day, moved: false }; });
document.addEventListener('mouseover', e => { if (!dsel) return; const c = e.target.closest('.day'); if (!c || c.dataset.day === dsel.b) return; dsel.b = c.dataset.day; dsel.moved = true; paint(); });
document.addEventListener('mouseup', () => { if (!dsel) return; const d = dsel; dsel = null; if (!d.moved) return; ui.cal.sel = rangeDays(d.a, d.b); ui.cal.d = ui.cal.sel[0]; skipClick = true; setTimeout(() => { skipClick = false; }, 0); render(); });
let drag = null; const clr = () => document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
document.addEventListener('dragstart', e => { const t = e.target.closest && e.target.closest('[data-i][draggable]'); if (t) { drag = t.dataset.i; if (e.dataTransfer) { e.dataTransfer.setData('text/plain', drag); e.dataTransfer.effectAllowed = 'move'; } } });
document.addEventListener('dragover', e => { const z = drag && e.target.closest('[data-col],[data-day]'); if (z) { e.preventDefault(); clr(); z.classList.add('over'); } });
document.addEventListener('drop', e => { const z = drag && e.target.closest('[data-col],[data-day]'); if (!z) return; e.preventDefault(); const i = item(drag); drag = null; clr(); if (!i) return; if (z.dataset.col) { if (z.dataset.col === 'done' && i.status !== 'done') complete(i); else i.status = z.dataset.col; } else { i.due = z.dataset.day; if (z.dataset.hour !== undefined) i.time = String(z.dataset.hour).padStart(2, '0') + ':00'; if (i.start > i.due) i.start = i.due; } save(); render(); });
document.addEventListener('dragend', () => { drag = null; clr(); });
render();
fetch('/api/data').then(r => r.ok ? r.json() : Promise.reject()).then(d => {
  serverMode = true; const m = migrate(d); if (m) S = m;
  save(); render(); setStatus('Saved to data.json');
}).catch(() => { setStatus('Browser storage only. Use the start script to save to a file.'); });
