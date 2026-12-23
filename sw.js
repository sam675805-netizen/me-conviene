var CACHE = "me-conviene-v3";
var ARCH = ["./", "index.html", "estilos.css", "app.js", "datos.js", "manifest.webmanifest"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARCH); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Red primero, y siempre preguntando al servidor (cache: "reload"): asi una version
// recien publicada no se queda pegada en la cache del telefono.
// Lo que va a GitHub (raw, api) y lo que lleva ?t= se deja pasar sin tocarlo.
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin || url.search) return;
  e.respondWith(
    fetch(e.request, { cache: "reload" }).then(function (r) {
      var copia = r.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copia); }).catch(function () {});
      return r;
    }).catch(function () {
      return caches.match(e.request).then(function (r) { return r || caches.match("index.html"); });
    })
  );
});
