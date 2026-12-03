/* Service worker: permite abrir y llenar el formulario sin internet */
const CACHE = "app5s-v8";
const ARCHIVOS = [
  "./", "index.html", "dashboard.html", "css/styles.css", "css/fonts.css",
  "fonts/figtree-latin-400-normal.woff2", "fonts/figtree-latin-500-normal.woff2",
  "fonts/figtree-latin-600-normal.woff2", "fonts/figtree-latin-700-normal.woff2",
  "fonts/source-serif-4-normal.woff2", "fonts/source-serif-4-italic.woff2",
  "js/config.js", "js/common.js", "js/form.js", "js/dashboard.js",
  "js/vendor/chart.umd.js", "js/vendor/xlsx.full.min.js",
  "manifest.json", "icons/icon-192.png", "icons/icon-512.png"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Las consultas a Google Apps Script siempre van a la red
  if (url.hostname.includes("script.google")) return;
  // Red primero (para tener siempre la última versión), caché si no hay conexión
  e.respondWith(
    fetch(req, { cache: "no-cache" }).then(res => {
      if (res.ok || res.type === "opaque") { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
