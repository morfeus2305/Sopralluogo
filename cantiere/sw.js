// Cantiere SG · app del telefono: si apre anche senza campo. Tocca solo la propria copia: quella dell'app «Sopralluogo» resta com'e'.
const V = "cantiere-sg-v1", FILES = ["./", "index.html", "app.js", "manifest.webmanifest", "icona-180.png", "icona-192.png", "icona-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("cantiere-sg-") && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(V), rete = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    rete.catch(() => {}); // senza campo: si usa la copia qui sotto
    const copia = (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === "navigate" ? await c.match("index.html") : undefined);
    if (!copia) return rete;
    /* campo debole: dopo 2,5 secondi si apre la copia salvata, senza aspettare */
    return Promise.race([rete.then((r) => (r.ok ? r : copia)).catch(() => copia), new Promise((ok) => setTimeout(() => ok(copia), 2500))]);
  })());
});
