// Service worker de Tratum: recibe notificaciones push y las muestra.
self.addEventListener("push", function (event) {
  var d = {};
  try { d = event.data.json(); } catch (e) { d = { titulo: "Tratum", cuerpo: event.data && event.data.text() }; }
  event.waitUntil(
    self.registration.showNotification(d.titulo || "Tratum", {
      body: d.cuerpo || "",
      icon: "/static/favicon.svg",
      badge: "/static/favicon.svg",
      data: { url: d.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (lista) {
      for (var i = 0; i < lista.length; i++) {
        if ("focus" in lista[i]) { lista[i].navigate(url); return lista[i].focus(); }
      }
      return clients.openWindow(url);
    })
  );
});
