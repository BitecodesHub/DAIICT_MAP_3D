import { accessSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:http'
import sirv from 'sirv'
import { attachRooms } from './rooms.js'

const dist = new URL('../dist/', import.meta.url)
accessSync(new URL('index.html', dist))
const serve = sirv(fileURLToPath(dist), {
  etag: true,
  gzip: true,
  brotli: true,
  setHeaders(res, path) {
    res.setHeader(
      'Cache-Control',
      path.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
    )
  },
})
const server = createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'same-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self)')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "base-uri 'none'",
      "object-src 'none'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      "img-src 'self' blob: data:",
      "media-src 'self' blob:",
      "worker-src 'self' blob:",
      "script-src 'self' 'wasm-unsafe-eval'",
      "connect-src 'self' blob: data:",
    ].join('; '),
  )
  res.setHeader('Cache-Control', 'no-store')
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' })
    res.end()
    return
  }
  if (req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('ok')
    return
  }
  // Only pass single, ordered offsets supported by the file server. For
  // other requests (including suffixes and If-Range), send a full response.
  if (req.headers.range) {
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
    const start = Number(range?.[1]),
      end = range?.[2] ? Number(range[2]) : Number.MAX_SAFE_INTEGER
    if (
      req.method !== 'GET' ||
      req.headers['if-range'] ||
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      end < start ||
      end === 0
    )
      delete req.headers.range
  }
  res.setHeader('Vary', 'Accept-Encoding')
  // sirv tests for substrings. Do not send encodings explicitly declined by a client.
  const accept = req.headers['accept-encoding'] || ''
  req.headers['accept-encoding'] = req.headers.range
    ? ''
    : accept
        .toLowerCase()
        .split(',')
        .filter((part) => /^\s*(br|gzip)\s*(?:;\s*q=(?:1(?:\.0*)?|0?\.\d*[1-9]\d*))?\s*$/.test(part))
        .join(',')
  serve(req, res)
})
const shutdown = attachRooms(server)
server.on('upgrade', (req, socket) => {
  if (req.url !== '/live') socket.destroy()
})
server.listen(Number(process.env.PORT || 3000), process.env.HOST || '127.0.0.1', () => {
  console.log('DAIICT Map listening on port', server.address().port)
})
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    shutdown()
    server.close()
  })
