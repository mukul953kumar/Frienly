self.addEventListener("push", (event) => {
  if (!event.data) return;
  let data = { title: "Frienly", body: "You have new activity on Frienly.", url: "/", tag: "frienly-alert" };
  try {
    const parsed = event.data.json();
    data = {
      title: parsed.title || data.title,
      body: parsed.body || data.body,
      url: parsed.url || "/",
      tag: parsed.tag || "frienly-alert",
    };
  } catch {
    data.body = event.data.text() || data.body;
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: data.tag,
      renotify: true,
      data: { url: data.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
