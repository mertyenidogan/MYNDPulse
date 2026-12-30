/* Uygulama dosyalarını cihazda tutar: ilk açılıştan sonra internetsiz çalışır. Çizim verisine dokunmaz. */
const AD = 'mynd-eskiz-__YAPI__';
const LISTE = [/*__LISTE__*/];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(AD).then((c) => c.addAll(LISTE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('mynd-eskiz-') && x !== AD).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // Paylaşım menüsünden gelen metin ve dosya: sayfa açılınca alsın diye bırakılır (bkz. src/kopru.ts)
  if (e.request.method === 'POST' && u.href === new URL('./paylas', self.registration.scope).href) { e.respondWith((async () => {
    try { const f = await e.request.formData(); await caches.delete('mynd-paylasim'); const c = await caches.open('mynd-paylasim'), y = (a) => new URL('./paylasim/' + a, self.registration.scope).href; await c.put(y('metin'), new Response([f.get('metin'), f.get('adres')].filter(Boolean).join('\n')));
      let n = 0; for (const d of f.getAll('dosya')) if (d instanceof File && d.size) await c.put(y(n++), new Response(d, { headers: { 'content-type': d.type || 'application/octet-stream', 'x-ad': encodeURIComponent(d.name) } })); } catch { /* sayfa boş paylaşımı söyler */ }
    return Response.redirect(new URL('./?paylasim=1', self.registration.scope).href, 303); })()); return; }
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  // Google girişinin dönüş sayfası: ana sayfanın yerine saklanmaz, internet yavaşken de açılır
  if (u.pathname === new URL('./oturum.html', self.registration.scope).pathname) { e.respondWith(caches.open(AD).then((c) => c.match('./oturum.html', { ignoreVary: true })).then((r) => r ?? fetch(e.request))); return; }
  // Sayfa: önce ağ, ki yeni sürüm hemen gelsin; ağ yoksa cihazdaki kopya
  if (e.request.mode === 'navigate') { e.respondWith((async () => { const c = await caches.open(AD); try { const r = await Promise.race([fetch(e.request), new Promise((_, no) => setTimeout(() => no(new Error('yavaş')), 3500))]); if (r.ok) { await c.put('./', r.clone()); return r; } throw new Error(String(r.status)); } catch { return (await c.match('./', { ignoreVary: true })) ?? fetch(e.request); } })()); return; }
  e.respondWith((async () => { const c = await caches.open(AD), h = await c.match(e.request, { ignoreSearch: true, ignoreVary: true }); if (h) return h; const r = await fetch(e.request); if (r.ok && /\/assets\//.test(u.pathname)) c.put(e.request, r.clone()); return r; })());
});
