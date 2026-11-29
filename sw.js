// Aufräum-Service-Worker: Das alte Spiel (Chronothek) wurde entfernt.
// Diese Datei löscht den alten Offline-Speicher auf Geräten, die das Spiel installiert hatten,
// meldet sich danach selbst ab und lädt die Seite neu.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) await caches.delete(key);
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
  })());
});
