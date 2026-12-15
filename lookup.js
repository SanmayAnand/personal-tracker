// Looks up YouTube videos and playlists (title, length) and counts PDF pages, for the planner.
// Only public pages are read, the same ones your browser would load. No API key, no account.
const fs = require('fs');
const { fileURLToPath } = require('url');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const HDR = { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'CONSENT=YES+1' };
const cache = new Map();
const ID = /^[\w-]{11}$/, LIST = /^[\w-]{10,64}$/;

function parseYouTube(raw) {
  let u; try { u = new URL(/^https?:/i.test(raw) ? raw : 'https://' + raw); } catch (e) { return null; }
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  if (!['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(h)) return null;
  let v = h === 'youtu.be' ? u.pathname.slice(1).split('/')[0] : u.searchParams.get('v');
  const m = u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/); if (m) v = m[1];
  const list = u.searchParams.get('list');
  return { v: v && ID.test(v) ? v : null, list: list && LIST.test(list) ? list : null, t: +(u.searchParams.get('t') || '').replace(/s$/, '') || 0 };
}
const get = async (url, opt = {}) => {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url, { ...opt, headers: { ...HDR, ...(opt.headers || {}) }, signal: ctl.signal }); if (!r.ok) throw new Error('YouTube answered ' + r.status); return r; }
  finally { clearTimeout(to); }
};
const clock = s => { const p = String(s || '').trim().split(':').map(Number); if (p.some(isNaN) || !p.length) return 0; return p.reduce((a, x) => a * 60 + x, 0); };
const jsonAfter = (html, marker) => {
  const i = html.indexOf(marker); if (i < 0) return null;
  let s = html.indexOf('{', i), depth = 0, inStr = false, esc = false;
  for (let k = s; k < html.length; k++) {
    const c = html[k];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '{') depth++; else if (c === '}') { depth--; if (!depth) { try { return JSON.parse(html.slice(s, k + 1)); } catch (e) { return null; } } }
  }
  return null;
};

async function video(id) {
  const html = await (await get('https://www.youtube.com/watch?v=' + id + '&hl=en')).text();
  const pr = jsonAfter(html, 'ytInitialPlayerResponse = '), d = pr && pr.videoDetails;
  let title = d && d.title, secs = d && +d.lengthSeconds, channel = d && d.author;
  if (!title) { const m = html.match(/<meta name="title" content="([^"]*)"/); title = m && m[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'); }
  if (!secs) { const m = html.match(/"lengthSeconds":"(\d+)"/); secs = m ? +m[1] : 0; }
  if (!title) throw new Error('Could not read that video. Is it private?');
  return { id, title, secs, channel: channel || '', chapters: chapters(html, d && d.shortDescription, secs) };
}

// Chapters from the player bar, or failing that from timestamps in the description ("4:40 Bitwise operators").
function chapters(html, desc, secs) {
  const out = [], seen = new Set();
  for (const m of html.matchAll(/"chapterRenderer":\{"title":\{"simpleText":"((?:[^"\\]|\\.)*)"\},"timeRangeStartMillis":(\d+)/g)) {
    const t = Math.round(+m[2] / 1000); if (seen.has(t)) continue; seen.add(t);
    let title; try { title = JSON.parse('"' + m[1] + '"'); } catch (e) { title = m[1]; }
    out.push({ t, title });
  }
  if (out.length >= 2) return out.sort((a, b) => a.t - b.t);
  const TS = '((?:\\d{1,2}:)?\\d{1,2}:\\d{2})', d = [];
  for (const line of String(desc || '').split('\n')) {
    const m = line.match(new RegExp('^\\W*' + TS + '\\W*\\s+(.+)$')), n = !m && line.match(new RegExp('^(.+?)[\\s\\-–—:|(\\[]+' + TS + '\\W*$'));
    const ts = m ? m[1] : n ? n[2] : null, title = (m ? m[2] : n ? n[1] : '').replace(/^[\s\-–—:|.)\]]+|[\s\-–—:|.(\[]+$/g, '').trim();
    if (!ts || !title) continue;
    const t = clock(ts); if ((secs && t >= secs) || (d.length && t <= d[d.length - 1].t)) continue;
    d.push({ t, title });
  }
  return d.length >= 2 && d[0].t < 60 ? d : [];
}

// Collect videos from a playlist page or a continuation response. Handles both page layouts YouTube uses.
function collect(root) {
  const vids = []; let token = null;
  const walk = o => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) {
      let hasVideo = false;
      for (const x of o) {
        if (x && x.playlistVideoRenderer) {
          const r = x.playlistVideoRenderer; hasVideo = true;
          if (r.videoId) vids.push({ id: r.videoId, title: (r.title && (r.title.simpleText || (r.title.runs || []).map(t => t.text).join(''))) || '', secs: +r.lengthSeconds || clock(r.lengthText && r.lengthText.simpleText) });
        } else if (x && x.lockupViewModel && /VIDEO/.test(x.lockupViewModel.contentType || '')) {
          const l = x.lockupViewModel; hasVideo = true;
          const md = l.metadata && l.metadata.lockupMetadataViewModel;
          let secs = 0; JSON.stringify(l.contentImage || {}).replace(/"text":"(\d{1,2}(?::\d{2}){1,2})"/, (_, t) => { secs = clock(t); });
          vids.push({ id: l.contentId, title: (md && md.title && md.title.content) || '', secs });
        }
      }
      if (hasVideo) { const last = o[o.length - 1]; const t = last && (last.continuationItemRenderer || last.continuationItemViewModel) && JSON.stringify(last).match(/"token":"([^"]+)"/); if (t) token = t[1]; return; }
      o.forEach(walk); return;
    }
    for (const k in o) walk(o[k]);
  };
  walk(root);
  return { vids, token };
}
async function playlist(list) {
  const html = await (await get('https://www.youtube.com/playlist?list=' + list + '&hl=en')).text();
  const data = jsonAfter(html, 'ytInitialData = ');
  if (!data) throw new Error('Could not read that playlist. Is it private?');
  const hdr = JSON.stringify(data.header || data.metadata || {});
  const tm = hdr.match(/"title":\{"simpleText":"((?:[^"\\]|\\.)*)"/) || hdr.match(/"title":\{"content":"((?:[^"\\]|\\.)*)"/) || JSON.stringify(data.metadata || {}).match(/"title":"((?:[^"\\]|\\.)*)"/);
  const title = tm ? JSON.parse('"' + tm[1] + '"') : 'Playlist';
  let { vids, token } = collect(data);
  const key = (html.match(/"INNERTUBE_API_KEY":"([^"]+)"/) || [])[1], ver = (html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/) || [])[1] || '2.20250101.00.00';
  for (let page = 0; token && page < 40; page++) {
    const r = await get('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false' + (key ? '&key=' + key : ''), {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://www.youtube.com' },
      body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: ver, hl: 'en' } }, continuation: token }),
    });
    const more = collect(await r.json()); vids = vids.concat(more.vids); token = more.token;
  }
  const seen = new Set();
  vids = vids.filter(v => v.id && !seen.has(v.id) && seen.add(v.id)).map((v, n) => ({ ...v, n: n + 1 }));
  if (!vids.length) throw new Error('That playlist looks empty or private.');
  return { list, title, videos: vids };
}

async function youtube(raw, want) {
  const p = parseYouTube(raw); if (!p || (!p.v && !p.list)) throw new Error('That is not a YouTube video or playlist link.');
  const asList = p.list && (want === 'playlist' || !p.v);
  const key = asList ? 'L:' + p.list : 'V:' + p.v;
  if (!cache.has(key)) cache.set(key, (asList ? playlist(p.list) : video(p.v)).catch(e => { cache.delete(key); throw e; }));
  const r = await cache.get(key);
  return asList ? { type: 'playlist', ...r } : { type: 'video', ...r, list: p.list, t: p.t };
}

// Page count of a local PDF. Works for most PDFs; returns 0 when it cannot tell.
function pdfPages(raw) {
  let p;
  if (/^file:/i.test(raw)) p = fileURLToPath(new URL(raw));
  else if (/^[a-z]:[\\/]/i.test(raw) || raw.startsWith('/')) p = raw;
  else return { pages: 0, title: '' };
  if (!fs.existsSync(p)) throw new Error('File not found: ' + p);
  const st = fs.statSync(p); if (st.size > 400e6) return { pages: 0, title: '' };
  const txt = fs.readFileSync(p).toString('latin1');
  let pages = (txt.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
  if (!pages) { const c = [...txt.matchAll(/\/Type\s*\/Pages[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages/g)].map(m => +(m[1] || m[2])); pages = c.length ? Math.max(...c) : 0; }
  const title = require('path').basename(p).replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ');
  return { pages, title };
}

module.exports = { youtube, pdfPages, parseYouTube };
