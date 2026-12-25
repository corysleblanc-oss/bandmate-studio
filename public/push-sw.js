// Shows BandBase's reminders. It handles notifications only: it caches nothing and never answers page requests.
self.addEventListener("push", (event) => {
  let note = {};
  try {
    note = event.data ? event.data.json() : {};
  } catch {
    note = {};
  }
  event.waitUntil(
    self.registration.showNotification(note.title || "BandBase", {
      body: note.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: note.tag,
      data: { url: note.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((open) => {
      for (const client of open) if ("focus" in client) return client.focus();
      return self.clients.openWindow(url);
    }),
  );
});
