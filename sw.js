// Service worker: app funciona offline e se atualiza sozinho. Mude VERSION a cada publicação.
const VERSION = 'cruzeiro-v0.1.0';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'assets/css/app.css', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png',
  'js/app.js', 'js/data.js', 'js/store.js', 'js/update.js', 'js/ui/chart.js', 'js/ui/interview.js', 'js/ui/scenes.js', 'js/ui/theme.js',
  'js/engine/savings.js', 'js/engine/costs.js', 'js/engine/ranking.js', 'js/engine/routes.js', 'js/engine/timeline.js', 'js/engine/freshness.js', 'js/engine/tax.js',
  'data/meta.json', 'data/sources.json', 'data/costs/official.json', 'data/costs/items.json', 'data/cities/detail.json',
  'data/visas/routes.json', 'data/consulates/brazil.json', 'data/daily-life/checklists.json', 'data/work/impostos.json', 'data/cities/base.json', 'profile.example.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // câmbio e GitHub passam direto
  e.respondWith(
    // no-cache: sempre confere com o servidor (ETag), então a versão nova chega na hora, sem esperar o cache do GitHub Pages
    (e.request.mode === 'navigate' ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request, { cache: 'no-cache' }))
      .then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
