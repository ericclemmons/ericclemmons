// Serves dist/ to this machine and to phones on the same network. Stands in for Cloudflare while you work.
import fs from 'node:fs'
import http from 'node:http'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('dist', import.meta.url))
const port = Number(process.env.PORT ?? 8787)
const types = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css',
  json: 'application/json', wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png',
  jpg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', mp3: 'audio/mpeg', woff2: 'font/woff2',
}

http.createServer((req, res) => {
  const { pathname, search } = new URL(req.url, 'http://x')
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
}).listen(port, () => {
  console.log(`Arcade: http://localhost:${port}`)
  for (const a of Object.values(networkInterfaces()).flat())
    if (a.family === 'IPv4' && !a.internal) console.log(`On your phone: http://${a.address}:${port}`)
})
