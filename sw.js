/* Service worker Next One License Server: shell tersedia offline; API Apps Script tidak pernah di-cache. */
var V = 'nextone-lic-v1.5.1', SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'qris.js', 'config.js', 'manifest.webmanifest', 'vendor/qrcode.js', 'bayar.html', 'bayar.js', 'icons/logo.png', 'icons/logo-horizontal.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {   // jaringan dulu (selalu versi terbaru), cache bila offline
    e.respondWith(fetch(r).then(function (res) { if (res.ok) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(r, cp); }); } return res; }).catch(function () { return caches.match(r).then(function (m) { return m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()); }); }));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {   // font & ikon: cache dulu
    e.respondWith(caches.match(r).then(function (m) { return m || fetch(r).then(function (res) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(r, cp); }); return res; }); }));
  }   // selain itu (API Apps Script) langsung ke jaringan
});
