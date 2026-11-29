// Push notif World (FEAT-166). Plain handler: FCM delivers {notification, data} as the push payload.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const n = payload.notification || {};
  const data = payload.data || {};
  event.waitUntil(
    self.registration.showNotification(n.title || "Toko Cung World", {
      body: n.body || "",
      icon: "/icon-192.png?v=2",
      badge: "/favicon-32.png",
      tag: data.type || "world",
      data: { path: typeof data.path === "string" && data.path.startsWith("/") ? data.path : "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.path || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin);
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
