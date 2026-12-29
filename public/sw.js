/* Uygulama dosyalarını cihazda tutar: ilk açılıştan sonra internetsiz çalışır. Çizim verisine dokunmaz. */
const AD = 'mynd-eskiz-__YAPI__';
const LISTE = [/*__LISTE__*/];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(AD).then((c) => c.addAll(LISTE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('mynd-eskiz-') && x !== AD).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  // Sayfa: önce ağ, ki yeni sürüm hemen gelsin; ağ yoksa cihazdaki kopya
  if (e.request.mode === 'navigate') { e.respondWith((async () => { const c = await caches.open(AD); try { const r = await Promise.race([fetch(e.request), new Promise((_, no) => setTimeout(() => no(new Error('yavaş')), 3500))]); if (r.ok) { await c.put('./', r.clone()); return r; } throw new Error(String(r.status)); } catch { return (await c.match('./', { ignoreVary: true })) ?? fetch(e.request); } })()); return; }
  e.respondWith((async () => { const c = await caches.open(AD), h = await c.match(e.request, { ignoreSearch: true, ignoreVary: true }); if (h) return h; const r = await fetch(e.request); if (r.ok && /\/assets\//.test(u.pathname)) c.put(e.request, r.clone()); return r; })());
});
