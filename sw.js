// CashSync Service Worker — network-first for HTML (always latest), cache-first for assets
var CACHE_NAME = 'cashsync-v38';
var ASSETS = [
  '/expanse-master/',
  '/expanse-master/index.html',
  '/expanse-master/manifest.json'
];

// Install - pre-cache core assets, activate immediately
self.addEventListener('install', function(e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(ASSETS).catch(function(){});
    })
  );
});

// Activate - delete all old caches, take control right away
self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k){ return k !== CACHE_NAME; })
            .map(function(k){ return caches.delete(k); })
      );
    }).then(function(){ return self.clients.claim(); })
  );
});

// Fetch strategy
self.addEventListener('fetch', function(e) {
  if (e.request.method !== 'GET') return;
  if (e.request.url.indexOf(self.location.origin) !== 0) return;

  var accept = e.request.headers.get('accept') || '';
  var isHTML = e.request.mode === 'navigate' || accept.indexOf('text/html') !== -1;

  if (isHTML) {
    // NETWORK-FIRST for the app page -> you always get the latest index.html
    e.respondWith(
      fetch(e.request.url,{cache:'no-store'}).then(function(res) {
        var clone = res.clone();
        caches.open(CACHE_NAME).then(function(c){ c.put(e.request, clone); });
        return res;
      }).catch(function() {
        return caches.match(e.request).then(function(m) {
          return m || caches.match('/expanse-master/index.html');
        });
      })
    );
  } else {
    // CACHE-FIRST for other assets (icons, manifest, etc.)
    e.respondWith(
      caches.match(e.request).then(function(cached) {
        return cached || fetch(e.request).then(function(res) {
          if (res && res.status === 200) {
            var clone = res.clone();
            caches.open(CACHE_NAME).then(function(c){ c.put(e.request, clone); });
          }
          return res;
        });
      })
    );
  }
});
