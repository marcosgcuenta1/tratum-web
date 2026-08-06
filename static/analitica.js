/* =========================================================================
   ANALÍTICA · tratum.es  (mismo sistema que zaragozataxis.com)
   -------------------------------------------------------------------------
   · goatcounter -> nombre de la cuenta en goatcounter.com (panel en
                    https://tratum.goatcounter.com). Sin cookies, sin banner.
   · ga4         -> ID de medición GA4 ('G-XXXX'). Si se rellena, aparece un
                    banner de cookies y GA4 SOLO carga si el visitante acepta.
                    OJO: al activarlo hay que actualizar /acerca (privacidad).
   ========================================================================= */

const ANALITICA = {
  goatcounter: 'tratum',
  ga4: ''
};

(function () {
  var GC = (ANALITICA.goatcounter || '').trim();
  var GA = (ANALITICA.ga4 || '').trim();

  /* ---- 1) GoatCounter (anonimo, sin cookies, carga siempre) ---- */
  if (GC) {
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.setAttribute('data-goatcounter', 'https://' + GC + '.goatcounter.com/count');
    document.head.appendChild(s);
  }

  /* Helper global de eventos: tratumEvento('ver-expediente') */
  window.tratumEvento = function (nombre) {
    try {
      if (window.goatcounter && window.goatcounter.count) {
        window.goatcounter.count({ path: nombre, event: true });
      }
    } catch (e) {}
  };

  /* Eventos de negocio (delegados, funcionan en todas las paginas) */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (a && /contrataciondelestado\.es/.test(a.href || '')) {
      window.tratumEvento('ver-expediente');
    }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f && f.name === 'avisos') window.tratumEvento('alta-avisos');
  }, true);
  document.addEventListener('close', function (e) {
    if (e.target && e.target.id === 'dialogo-perfil' && e.target.returnValue === 'guardar') {
      window.tratumEvento('perfil-guardado');
    }
  }, true);

  /* ---- 2) GA4 (dormido mientras ga4 = ''; con banner de consentimiento) ---- */
  if (!GA) return;

  function cargarGA() {
    if (window.__gaCargado) return;
    window.__gaCargado = true;
    var g = document.createElement('script');
    g.async = true;
    g.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA);
    document.head.appendChild(g);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', GA, { anonymize_ip: true });
  }

  function decision() { try { return localStorage.getItem('cookies_estadisticas'); } catch (e) { return null; } }
  function guardar(v) { try { localStorage.setItem('cookies_estadisticas', v); } catch (e) {} }

  if (decision() === 'si') { cargarGA(); return; }
  if (decision() === 'no') return;

  var b = document.createElement('div');
  b.id = 'bannerCookies';
  b.setAttribute('role', 'dialog');
  b.innerHTML = '<p>Usamos una cookie de estadísticas (Google Analytics) para mejorar la web. ' +
    '¿La aceptas?</p><div><button id="ckSi" class="boton">Aceptar</button>' +
    '<button id="ckNo" class="secundario">Rechazar</button></div>';
  document.body.appendChild(b);
  document.getElementById('ckSi').onclick = function () { guardar('si'); cargarGA(); b.remove(); };
  document.getElementById('ckNo').onclick = function () { guardar('no'); b.remove(); };
})();
