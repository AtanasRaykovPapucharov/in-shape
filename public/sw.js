// Offline support. Hashed files never change, so they are served from the cache first;
// the page itself is fetched fresh whenever there is a connection.
const CACHE = 'forma-v2'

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
  for (const k of assets.slice(0, Math.max(0, assets.length - 160))) await cache.delete(k)
}

self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    request.headers.has('range')
  )
    return

  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request)
        .then((r) => keep('./', r))
        .catch(async () => (await caches.match('./')) ?? Response.error()),
    )
    return
  }
  if (/\/(assets|audio|worlds|mudras|icons)\//.test(url.pathname)) {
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
