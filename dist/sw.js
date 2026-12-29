const id = "pollen-v3.6-plantifier";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(id)
      .then((c) =>
        c.addAll([
          "./",
          "./index.html",
          "./icon.svg",
          "./manifest.webmanifest",
        ]),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("pollen-") && k !== id).map(k => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method === "GET" &&
    u.origin === location.origin &&
    !u.pathname.startsWith("/api/")
  )
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.match(e.request).then((r) => r || caches.match("./")),
      ),
    );
});
