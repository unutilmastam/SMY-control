/* BARFF — push bildirishnomalar (B16, docs/12 §5). Workbox SW ichiga importScripts bilan ulanadi. */
self.addEventListener('push', (event) => {
  let data;
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: event.data ? event.data.text() : 'BARFF' };
  }
  const scope = self.registration.scope;
  const url = typeof data.url === 'string' ? data.url : scope;
  const options = {
    body: data.body || '',
    tag: data.tag,
    renotify: Boolean(data.tag),
    icon: scope + 'icons/icon-192.png',
    badge: scope + 'icons/icon-192.png',
    data: { url },
    requireInteraction: Boolean(data.loud),
    vibrate: data.loud ? [300, 120, 300, 120, 300] : [120],
  };
  event.waitUntil(self.registration.showNotification(data.title || 'BARFF', options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || self.registration.scope,
    self.registration.scope,
  ).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
          return c.focus().then((w) => (w && 'navigate' in w ? w.navigate(target) : w));
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
