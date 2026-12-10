// Funciona offline depois do primeiro acesso. Rede primeiro, cache como reserva.
const V = 'controle-midi-v2';
const FILES = ['./', 'index.html', 'style.css', 'js/main.js', 'js/midi.js', 'js/ui.js',
  'profiles/index.json', 'profiles/generic.json', 'profiles/verified.json', 'profiles/models.json', 'manifest.webmanifest', 'icon.svg'];

self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    const copia = r.clone();
    caches.open(V).then(c => c.put(e.request, copia));
    return r;
  }).catch(() => caches.match(e.request)));
});
