/* Service worker de la sala (Nosso Pulso). Red primero: siempre trae la versión nueva
   y, si no hay conexión, usa la última copia guardada de las páginas propias.
   Nunca toca Firebase, YouTube ni Drive (son de otro origen). */
const CACHE = "nosso-sala-v1";
const SHELL = ["/biblioteca.html","/css/nosso.css","/js/biblioteca.js","/js/ui.js","/js/firebase.js","/assets/logo.png","/assets/pwa/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("nosso-sala-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("/biblioteca.html") : undefined)))
  );
});
