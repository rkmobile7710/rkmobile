import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'
import { handle, HOST } from './mock-backend.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const dist = path.resolve('dist-e2e'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }
const server = http.createServer((req, res) => { let f = path.join(dist, req.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html'); res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res) })
await new Promise((r) => server.listen(4174, r))
const b = await chromium.launch(); let bad = 0
for (const [w, h] of [[1440, 800], [390, 844]]) for (const route of ['/', '/services']) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); await p.route(`${HOST}/**`, handle)
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/fonts|TUNNEL/.test(m.text()) && errs.push(m.text()))
  await p.goto('http://localhost:4174' + route, { waitUntil: 'networkidle' })
  const btn = p.getByRole('button', { name: /book now/i }).first(); await btn.scrollIntoViewIfNeeded(); await p.waitForTimeout(600); await btn.click(); await p.waitForTimeout(500)
  const r = await p.evaluate(() => { const d = document.querySelector('[role=dialog]'); if (!d) return { found: false }; const b = d.getBoundingClientRect(); const top = document.elementFromPoint(b.x + b.width / 2, b.y + 40); return { found: true, visible: !!top && d.contains(top), inView: b.top >= 0 && b.bottom <= innerHeight + 1 && b.width > 0, bodyScroll: getComputedStyle(document.body).overflow } })
  console.log(w, route, JSON.stringify(r), errs.join('|')); if (!r.found || !r.visible || !r.inView || errs.length) bad++
  await p.screenshot({ path: `tests/e2e/shots/modal-${w}${route === '/' ? 'home' : 'svc'}.png` })
}
await b.close(); server.close(); process.exit(bad ? 1 : 0)
