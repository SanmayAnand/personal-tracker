// Tiny local server: serves the app and saves your data to data.json in this folder.
const http = require('http'), fs = require('fs'), path = require('path'), { exec } = require('child_process');
const PORT = 5174, DIR = __dirname, DATA = path.join(DIR, 'data.json'), PREV = path.join(DIR, 'data.prev.json');
const URL_ = 'http://localhost:' + PORT;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const openBrowser = () => { if (process.env.NOOPEN) return; const c = process.platform === 'win32' ? 'start ""' : process.platform === 'darwin' ? 'open' : 'xdg-open'; exec(`${c} ${URL_}`, () => {}); };

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api/data') {
    if (req.method === 'GET') {
      fs.readFile(DATA, 'utf8', (e, t) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(e ? 'null' : t); });
      return;
    }
    if (req.method === 'POST') {
      const o = req.headers.origin;
      if (o && o !== URL_ && o !== 'http://127.0.0.1:' + PORT) { res.writeHead(403); return res.end(); }
      let b = ''; req.on('data', c => { b += c; if (b.length > 5e6) req.destroy(); });
      req.on('end', () => {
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
  const f = url === '/' ? 'index.html' : url.slice(1);
  if (!['index.html', 'app.js', 'style.css'].includes(f)) { res.writeHead(404); return res.end(); }
  fs.readFile(path.join(DIR, f), (e, t) => { if (e) { res.writeHead(500); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(f)] }); res.end(t); });
});
server.on('error', e => { if (e.code === 'EADDRINUSE') { console.log('Already running. Opening ' + URL_); openBrowser(); process.exit(0); } else throw e; });
server.listen(PORT, '127.0.0.1', () => { console.log('Placement map running at ' + URL_ + '\nData file: ' + DATA + '\nKeep this window open while you use it. Close it to stop.'); openBrowser(); });
