import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const PORT = Number(process.env.PORT) || 8080
const DIST = join(process.cwd(), 'dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
}

createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0]
  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('ok')
    return
  }

  const safePath = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.(\/|\\|$))+/, '')
  let filePath = join(DIST, safePath === '/' ? 'index.html' : safePath)

  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = join(DIST, 'index.html')
  }

  const ext = extname(filePath).toLowerCase()
  const isManifest = urlPath === '/manifest.json'
  const isSw = urlPath === '/sw.js'
  const isVersionJson = urlPath === '/version.json'
  const contentType = isManifest
    ? 'application/manifest+json; charset=utf-8'
    : MIME[ext] || 'application/octet-stream'
  const cacheControl =
    ext === '.html' || isManifest || isSw || isVersionJson
      ? 'no-cache, no-store, must-revalidate'
      : 'public, max-age=31536000, immutable'
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  })
  createReadStream(filePath).pipe(res)
}).listen(PORT, '0.0.0.0', () => {
  console.log(`Hanan POS listening on http://0.0.0.0:${PORT}`)
})
