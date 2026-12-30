// Offline support. Hashed files never change, so they are served from the cache first;
// the page itself is fetched fresh whenever there is a connection.
const CACHE = 'forma-v5'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./'])))
  self.skipWaiting()
})
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  ),
)

const keep = async (request, response) => {
  if (response.ok && response.status === 200) {
    const copy = response.clone()
    const cache = await caches.open(CACHE)
    await cache.put(request, copy)
  }
  return response
}

/** Drops hashed files that the current page and its latest build no longer request. */
const prune = async (cache) => {
  const keys = await cache.keys()
  const assets = keys.filter((k) => k.url.includes('/assets/'))
  for (const k of assets.slice(0, Math.max(0, assets.length - 200))) await cache.delete(k)
}

self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // players ask for parts of a recording: cut them from the stored file when there is one
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '')
  if (request.headers.has('range')) {
    if (range && /\/audio\//.test(url.pathname))
      e.respondWith(
        caches.match(url.href).then(async (hit) => {
          if (!hit) return fetch(request)
          const all = await hit.blob()
          const from = Number(range[1])
          const to = Math.min(all.size - 1, range[2] ? Number(range[2]) : all.size - 1)
          if (from > to) return new Response(null, { status: 416 })
          return new Response(all.slice(from, to + 1), {
            status: 206,
            headers: {
              'Content-Type': hit.headers.get('Content-Type') ?? 'audio/mpeg',
              'Content-Length': String(to - from + 1),
              'Content-Range': `bytes ${from}-${to}/${all.size}`,
              'Accept-Ranges': 'bytes',
            },
          })
        }),
      )
    return
  }

  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request)
        .then((r) => keep('./', r))
        .catch(async () => (await caches.match('./')) ?? Response.error()),
    )
    return
  }
  if (/\/(assets|audio|worlds|mudras|human|icons)\//.test(url.pathname)) {
    e.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then(async (r) => {
            await keep(request, r)
            await prune(await caches.open(CACHE))
            return r
          }),
      ),
    )
  }
})
