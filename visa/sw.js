/* Service worker de « Visa Alerte » : affiche les notifications. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  const d = e.data ? e.data.json() : { title: "Visa Alerte" };
  e.waitUntil(self.registration.showNotification(d.title, {
    body: d.body || "", icon: "/visa/icon-192.png", tag: d.tag, renotify: !!d.tag,
    requireInteraction: !!d.urgent, vibrate: d.urgent ? [400, 150, 400, 150, 400, 150, 800] : [100], data: { url: d.url || "/visa/" },
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(new URL(e.notification.data.url, self.location.origin).href));
});
