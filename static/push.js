// Suscripcion a notificaciones push (pagina Mi cuenta).
(function () {
  var estado = document.getElementById("estado-avisos");
  var btnActivar = document.getElementById("activar-avisos");
  var btnProbar = document.getElementById("probar-aviso");
  if (!estado) return;

  var soporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!soporta) {
    estado.textContent = "Este navegador no admite avisos. En iPhone, primero añade Tratum a la pantalla de inicio (botón Compartir → Añadir a inicio) y ábrelo desde ahí.";
    return;
  }

  function b64ToUint8(b64) {
    var pad = "=".repeat((4 - (b64.length % 4)) % 4);
    var s = (b64 + pad).replace(/-/g, "+").replace(/_/g, "/");
    var raw = atob(s);
    return Uint8Array.from(raw, function (c) { return c.charCodeAt(0); });
  }

  var reg = null;

  async function iniciar() {
    reg = await navigator.serviceWorker.register("/sw.js");
    var sub = await reg.pushManager.getSubscription();
    if (Notification.permission === "granted" && sub) {
      estado.textContent = "✓ Avisos activados en este móvil.";
      btnProbar.hidden = false;
    } else {
      estado.textContent = "Los avisos están apagados en este dispositivo.";
      btnActivar.hidden = false;
    }
  }

  async function activar() {
    btnActivar.disabled = true;
    var permiso = await Notification.requestPermission();
    if (permiso !== "granted") {
      estado.textContent = "No has dado permiso. Puedes activarlo en los ajustes del navegador.";
      btnActivar.disabled = false;
      return;
    }
    var sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64ToUint8(window.VAPID_PUBLIC),
    });
    var r = await fetch("/api/suscribir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub),
    });
    if (r.ok) {
      estado.textContent = "✓ Avisos activados en este móvil.";
      btnActivar.hidden = true;
      btnProbar.hidden = false;
    } else {
      estado.textContent = "No se pudo activar. ¿Has iniciado sesión?";
      btnActivar.disabled = false;
    }
  }

  async function probar() {
    btnProbar.disabled = true;
    estado.textContent = "Enviando aviso de prueba...";
    var r = await fetch("/api/probar-aviso", { method: "POST" });
    var d = await r.json();
    estado.textContent = d.enviados ? "Aviso enviado: míralo en tu barra de notificaciones." :
      "No hay novedades ahora mismo para probar, pero los avisos están activos.";
    btnProbar.disabled = false;
  }

  if (btnActivar) btnActivar.addEventListener("click", activar);
  if (btnProbar) btnProbar.addEventListener("click", probar);
  iniciar();
})();
