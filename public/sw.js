const CACHE_NAME = 'hanan-pos-shell-v5.12.4'
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {})),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('hanan-pos-shell-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k)),
      ),
    ),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // Never intercept cross-origin API calls (Firebase, Google Fonts, etc.)
  if (url.origin !== self.location.origin) return
  // Never cache live version manifest so update checks are always fresh
  if (url.pathname === '/version.json') return

  // Network-first for HTML navigations so updates ship immediately, with instant offline fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone()
            caches.open(CACHE_NAME).then((c) => c.put('/', clone)).catch(() => {})
          }
          return res
        })
        .catch(() => caches.match('/').then((r) => r || caches.match('/index.html'))),
    )
    return
  }

  // Cache-first for Vite content-hashed /assets/* bundles (guaranteed instant offline boot!)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone()
              caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {})
            }
            return res
          }),
      ),
    )
    return
  }

  // Stale-while-revalidate for other local static assets
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone()
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {})
          }
          return res
        })
        .catch(() => cached)
      return cached || fetchPromise
    }),
  )
})
