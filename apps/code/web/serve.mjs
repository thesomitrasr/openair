#!/usr/bin/env node
// Opens TheOpenAir Code's edition for Windows, Mac and ChromeOS in the browser. Own work of Timidlly. Node 22 or later, nothing to install.
// node serve.mjs   --no-open: only show the address   PORT=8780
import { spawn } from 'node:child_process'; import { createReadStream, readFileSync, statSync } from 'node:fs'; import { createServer } from 'node:http'; import { platform } from 'node:os'; import path from 'node:path';
const here = import.meta.dirname, port = +process.env.PORT || 8780, url = `http://127.0.0.1:${port}/`, quiet = process.argv.includes('--no-open');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', ttf: 'font/ttf', woff: 'font/woff', woff2: 'font/woff2', wasm: 'application/wasm', md: 'text/plain; charset=utf-8', txt: 'text/plain; charset=utf-8' };
const page = readFileSync(path.join(here, 'index.html'));
const server = createServer((q, r) => {
  // Only this computer, and only under its own names, so a website can't reach it by another one.
  if (!/^(127\.0\.0\.1|localhost|[a-z0-9.-]+\.localhost)(:\d+)?$/i.test(q.headers.host || '')) { r.writeHead(403); return r.end('Not here'); }
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); }
  let p; try { p = decodeURIComponent(new URL(q.url, url).pathname); } catch { r.writeHead(400); return r.end(); }
  if (p === '/') { r.writeHead(200, { 'Content-Type': TYPES.html, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "frame-ancestors 'self'" }); return r.end(page); }
  const f = path.join(here, path.normalize(p)); let s; try { s = statSync(f); } catch { }
  if (!f.startsWith(here + path.sep) || !s?.isFile()) { r.writeHead(404); return r.end('Not found'); }
  const h = { 'Content-Type': TYPES[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', ETag: `"${s.size}-${+s.mtime}"` };
  if (p.endsWith('/pre/service-worker.js')) h['Service-Worker-Allowed'] = '/';
  if (q.headers['if-none-match'] === h.ETag) { r.writeHead(304, { ETag: h.ETag }); return r.end(); }
  r.writeHead(200, h); q.method === 'HEAD' ? r.end() : createReadStream(f).pipe(r);
});
const show = () => { console.log(`TheOpenAir Code is open at ${url}\nKeep this window open while you use it.`); if (quiet) return; const [c, a] = platform() === 'win32' ? ['cmd', ['/c', 'start', '', url]] : platform() === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]; const x = spawn(c, a, { stdio: 'ignore' }); x.on('error', () => { }); };
server.on('error', e => { if (e.code === 'EADDRINUSE') { console.log('Port ' + port + ' is in use. If TheOpenAir Code is already open, use that window. Otherwise start this with another PORT.'); process.exit(1); } throw e; });
server.listen(port, '127.0.0.1', show);
