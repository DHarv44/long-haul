// Minimal static server for hosting (Railway etc.). No dependencies.
// Serves the built index.html, gzipped when the client accepts it.
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const file = path.join(__dirname, 'index.html');
const html = fs.readFileSync(file), gz = zlib.gzipSync(html, { level: 9 });
const port = process.env.PORT || 3000;
http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/health') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
  if (url !== '/' && url !== '/index.html') { res.writeHead(302, { location: '/' }); return res.end(); }
  const h = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', vary: 'accept-encoding' };
  if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { h['content-encoding'] = 'gzip'; res.writeHead(200, h); return res.end(gz); }
  res.writeHead(200, h); res.end(html);
}).listen(port, () => console.log(`Long Haul on :${port} (${html.length} bytes, ${gz.length} gzipped)`));
