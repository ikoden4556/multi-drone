// Service worker — offline cache for the hosted show. Cache-first, network fills gaps.
var CACHE = 'drone-show-v5';
var ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon-512.png',
  'js/formations.js', 'js/fleet.js', 'js/render.js', 'js/sequence.js', 'js/share.js', 'js/main.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
});

self.addEventListener('fetch', function (e) {
  e.respondWith(caches.match(e.request).then(function (hit) {
    return hit || fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    });
  }));
});
