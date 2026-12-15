// Tiny local server: serves the app and saves your data to data.json in this folder.
const http = require('http'), fs = require('fs'), path = require('path'), { exec, execFile } = require('child_process'), { fileURLToPath } = require('url');
const lookup = require('./lookup');
const PORT = +process.env.PORT || 5174, DIR = __dirname, DATA = path.join(DIR, 'data.json'), PREV = path.join(DIR, 'data.prev.json');
const URL_ = 'http://localhost:' + PORT, ORIGINS = [URL_, 'http://127.0.0.1:' + PORT];
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
// Never launch programs or scripts from a link, only documents and folders.
const BLOCKED = /\.(exe|bat|cmd|com|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|msi|msp|scr|lnk|reg|hta|jar|sh|app|cpl|pif|application|gadget|url)$/i;
const openBrowser = () => { if (process.env.NOOPEN) return; const c = process.platform === 'win32' ? 'start ""' : process.platform === 'darwin' ? 'open' : 'xdg-open'; exec(`${c} ${URL_}`, () => {}); };
const readBody = (req, max, cb) => { let b = ''; req.on('data', c => { b += c; if (b.length > max) req.destroy(); }); req.on('end', () => cb(b)); };

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const fromApp = () => { const o = req.headers.origin; return !o || ORIGINS.includes(o); };
  if (url === '/api/data') {
    if (req.method === 'GET') {
      fs.readFile(DATA, 'utf8', (e, t) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(e ? 'null' : t); });
      return;
    }
    if (req.method === 'POST') {
      if (!fromApp()) { res.writeHead(403); return res.end(); }
      readBody(req, 5e6, b => {
        try {
          const d = JSON.parse(b); if (!d || !Array.isArray(d.projects)) throw 0;
          if (fs.existsSync(DATA)) fs.copyFileSync(DATA, PREV);
          fs.writeFileSync(DATA + '.tmp', JSON.stringify(d, null, 2)); fs.renameSync(DATA + '.tmp', DATA);
          res.writeHead(200); res.end('ok');
        } catch (e) { res.writeHead(400); res.end('bad data'); }
      });
      return;
    }
  }
  // Video lengths, playlist contents and PDF page counts for the planner.
  if ((url === '/api/yt' || url === '/api/pdf') && req.method === 'POST') {
    if (!req.headers.origin || !ORIGINS.includes(req.headers.origin)) { res.writeHead(403); return res.end(); }
    readBody(req, 1e4, async b => {
      try {
        const d = JSON.parse(b), out = url === '/api/yt' ? await lookup.youtube(String(d.url || ''), d.want) : lookup.pdfPages(String(d.url || ''));
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
      } catch (e) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: e.message || 'Lookup failed' })); }
    });
    return;
  }
  // Browsers will not open file:/// links from a web page, so the app asks the server to open them.
  if (url === '/api/open' && req.method === 'POST') {
    if (!req.headers.origin || !ORIGINS.includes(req.headers.origin)) { res.writeHead(403); return res.end(); }
    readBody(req, 1e4, b => {
      let p;
      try { const u = new URL(JSON.parse(b).url); if (u.protocol !== 'file:') throw 0; p = fileURLToPath(u); }
      catch (e) { res.writeHead(400); return res.end('That is not a local file link.'); }
      if (!fs.existsSync(p)) { res.writeHead(404); return res.end('File not found: ' + p); }
      if (BLOCKED.test(p)) { res.writeHead(403); return res.end('Programs and scripts are not opened from links.'); }
      const [cmd, args] = process.platform === 'win32' ? ['explorer.exe', [p]] : process.platform === 'darwin' ? ['open', [p]] : ['xdg-open', [p]];
      execFile(cmd, args, () => {});
      res.writeHead(200); res.end('ok');
    });
    return;
  }
  // Shows a book PDF you saved in the app in the browser, so links can jump to a page (…#page=45).
  // Only PDFs whose link is in data.json, and only for pages of this app.
  if (url === '/pdf' && req.method === 'GET') {
    const sfs = req.headers['sec-fetch-site']; if (sfs && !['same-origin', 'none'].includes(sfs)) { res.writeHead(403); return res.end(); }
    const u = new URL(req.url, URL_).searchParams.get('u') || ''; let p;
    try { const fu = new URL(u); if (fu.protocol !== 'file:') throw 0; p = fileURLToPath(fu); } catch (e) { res.writeHead(400); return res.end('That is not a local file link.'); }
    if (!/\.pdf$/i.test(p)) { res.writeHead(403); return res.end('Only PDF files are shown.'); }
    let known = false; try { known = fs.readFileSync(DATA, 'utf8').includes(JSON.stringify(u).slice(1, -1)); } catch (e) {}
    if (!known) { res.writeHead(403); return res.end('Add this book to the app first.'); }
    fs.stat(p, (e, st) => {
      if (e) { res.writeHead(404); return res.end('File not found: ' + p); }
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': st.size, 'Cache-Control': 'no-cache' }); fs.createReadStream(p).pipe(res);
    });
    return;
  }
  const f = url === '/' ? 'index.html' : url.slice(1);
  if (!['index.html', 'app.js', 'style.css'].includes(f)) { res.writeHead(404); return res.end(); }
  fs.readFile(path.join(DIR, f), (e, t) => { if (e) { res.writeHead(500); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(f)], 'Cache-Control': 'no-cache' }); res.end(t); });
});
server.on('error', e => { if (e.code === 'EADDRINUSE') { console.log('Already running. Opening ' + URL_); openBrowser(); process.exit(0); } else throw e; });
server.listen(PORT, '127.0.0.1', () => { console.log('Personal tracker running at ' + URL_ + '\nData file: ' + DATA + '\nKeep this window open while you use it. Close it to stop.'); openBrowser(); });
