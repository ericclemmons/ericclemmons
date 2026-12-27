// Serves dist/ to this machine and to phones on the same network. Stands in for Cloudflare while you work.
import fs from 'node:fs'
import http from 'node:http'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { games } from './games.mjs'

const dist = fileURLToPath(new URL('dist', import.meta.url))
const port = Number(process.env.PORT ?? 8787)
const types = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css',
  json: 'application/json', wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png',
  jpg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', mp3: 'audio/mpeg', woff2: 'font/woff2',
}

// Games with their own Worker each run in `cf dev`, and requests for their path are passed on to it.
const freePort = () =>
  new Promise((done) => {
    const probe = http.createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close(() => done(port))
    })
  })
const workers = []
for (const { slug, dir } of games.filter((g) => g.server)) {
  const w = { path: `/${slug}/`, port: await freePort(), dir }
  workers.push(w)
  const args = ['exec', 'cf', 'dev', '--port', String(w.port), '--strictPort', '--host', '127.0.0.1']
  const child = spawn('pnpm', args, { cwd: w.dir, stdio: ['ignore', 'ignore', 'inherit'] })
  process.on('exit', () => child.kill())
}
process.on('SIGINT', () => process.exit())
process.on('SIGTERM', () => process.exit())
const workerFor = (url) => workers.find((w) => url.startsWith(w.path))
const pass = ({ port }, { url, method, headers }) => http.request({ host: '127.0.0.1', port, path: url, method, headers })

const server = http.createServer((req, res) => {
  const worker = workerFor(req.url)
  if (worker) {
    const on = pass(worker, req)
    on.on('response', (r) => r.pipe(res.writeHead(r.statusCode, r.headers)))
    on.on('error', () => res.headersSent ? res.destroy() : res.writeHead(502).end('This game is still starting. Reload in a moment.'))
    return req.pipe(on)
  }
  const { pathname, search } = new URL(req.url, 'http://x')
  if (workers.some((w) => w.path === pathname + '/')) return res.writeHead(301, { location: pathname + '/' + search }).end()
  let file
  try {
    file = path.join(dist, decodeURIComponent(pathname))
  } catch {
    return res.writeHead(400).end()
  }
  if (file !== dist && !file.startsWith(dist + path.sep)) return res.writeHead(403).end()
  let stat = fs.statSync(file, { throwIfNoEntry: false })
  if (stat?.isDirectory()) {
    if (!pathname.endsWith('/')) return res.writeHead(307, { location: pathname + '/' + search }).end()
    file = path.join(file, 'index.html')
    stat = fs.statSync(file, { throwIfNoEntry: false })
  }
  if (!stat) return res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found')

  const headers = {
    'content-type': types[path.extname(file).slice(1)] ?? 'application/octet-stream',
    'cache-control': 'no-store',
    'accept-ranges': 'bytes',
  }
  // Safari only plays video from servers that answer range requests.
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '')
  const start = range ? Number(range[1]) : 0
  const end = range?.[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1
  if (range && start > end) return res.writeHead(416, { 'content-range': `bytes */${stat.size}` }).end()
  if (range) headers['content-range'] = `bytes ${start}-${end}/${stat.size}`
  headers['content-length'] = stat.size ? end - start + 1 : 0
  res.writeHead(range ? 206 : 200, headers)
  if (req.method === 'HEAD' || !stat.size) return res.end()
  fs.createReadStream(file, { start, end }).pipe(res)
})
server.on('upgrade', (req, socket, head) => {
  const worker = workerFor(req.url)
  if (!worker) return socket.destroy()
  const on = pass(worker, req)
  on.on('upgrade', (r, back, first) => {
    const lines = Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`)
    socket.write(['HTTP/1.1 101 Switching Protocols', ...lines, '', ''].join('\r\n'))
    if (first.length) socket.write(first)
    if (head.length) back.write(head)
    socket.pipe(back).pipe(socket)
    socket.on('error', () => back.destroy())
    back.on('error', () => socket.destroy())
  })
  on.on('response', () => socket.destroy())
  on.on('error', () => socket.destroy())
  on.end()
})
server.listen(port, () => {
  console.log(`Arcade: http://localhost:${port}`)
  for (const a of Object.values(networkInterfaces()).flat())
    if (a.family === 'IPv4' && !a.internal) console.log(`On your phone: http://${a.address}:${port}`)
})
