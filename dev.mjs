// Runs the whole app on this computer: npm start, then http://localhost:3000
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
const root = path.dirname(fileURLToPath(import.meta.url)), pub = path.join(root, 'public'), PORT = +(process.env.PORT || 3000)
try { for (const l of fs.readFileSync(path.join(root, '.env'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim() } } catch { console.log('There is no .env file, so only the example works.') }
const { handle } = await import('./server/hevy.mjs'), head = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).headers[0].headers.map(h => [h.key, h.value]))
if (process.env.FRAME) { delete head['X-Frame-Options']; delete head['Content-Security-Policy'] } // only to look at phone sizes
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' }
http.createServer((q, a) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); for (const [k, v] of Object.entries(head)) a.setHeader(k, v)
  if (p.startsWith('/api/') || p === '/oauth/callback') return handle(q, a)
  const f = path.join(pub, p === '/' ? 'index.html' : ['/judges', '/limit'].includes(p) ? p + '.html' : p); if (!f.startsWith(pub) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { a.writeHead(404, { 'Content-Type': 'text/plain' }); return a.end('There is nothing here.') }
  a.writeHead(200, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); fs.createReadStream(f).pipe(a)
}).listen(PORT, 'localhost', () => console.log(`Armwise runs on http://localhost:${PORT}`))
