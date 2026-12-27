// Retire old installations without interrupting an active round in another tab.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    await self.registration.unregister();
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("dartstreak-")).map(name => caches.delete(name)));
  })());
});
