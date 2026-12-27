const CACHE = 'dashboard-v1'
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const page = await fetch('/')
    const html = await page.clone().text()
    await cache.put('/', page)
    await cache.addAll([...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
// Erst das Netz, ohne Netz der Zwischenspeicher. Nur eigene Dateien, keine Daten.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== location.origin) return
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    try {
      const response = await fetch(event.request)
      if (response.ok) await cache.put(event.request, response.clone())
      return response
    } catch {
      return (await cache.match(event.request)) ?? (await cache.match('/'))
    }
  })())
})
