// 앱 화면만 캐시한다. 기록과 사진(Supabase)은 여기서 다루지 않는다.
const CACHE = 'sundeok-v2'
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.add('/')).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put('/', copy))) }
      return r
    }).catch(() => caches.match('/')))
    return
  }
  if (!url.pathname.startsWith('/assets/') && !url.pathname.startsWith('/icon')) return
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))) }
    return r
  })))
})

self.addEventListener('push', e => {
  let m = {}
  try { m = e.data.json() } catch { /* 내용이 없어도 알림은 띄워야 한다 */ }
  e.waitUntil(self.registration.showNotification(m.title || '새 기록이 있어요', { body: m.body || '', icon: '/icon-192.png', tag: m.tag, renotify: !!m.tag && m.tag !== 'stop', data: { path: m.path } }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const path = e.notification.data?.path
  const url = new URL(`/#${/^\/[\w/-]*$/.test(path) ? path : '/'}`, location.origin).href
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async all => {
    const open = all[0]
    if (!open) return self.clients.openWindow(url)
    await open.focus()
    return open.navigate(url)
  }))
})
