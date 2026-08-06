// Filtrado, ordenacion y perfil del usuario (localStorage), client-side.
// Funciona igual en la version servidor y en la estatica.
(function () {
  var form = document.querySelector("form.filtros");
  var listas = document.querySelectorAll("ul.tarjetas");
  if (!form || !listas.length) return;

  function plano(t) {
    return (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }

  var activos = new Set();
  var ocultarFlotas = false;

  // Filtros: plegados en movil, abiertos en escritorio
  var caja = form.querySelector(".caja-filtros");
  if (caja && window.innerWidth > 640) caja.setAttribute("open", "");

  // Orden original de cada tarjeta, para poder volver a "mas urgente"
  listas.forEach(function (lista) {
    lista.querySelectorAll("li").forEach(function (li, i) { li.dataset.idx = i; });
  });

  /* ---------- zona: panel jerarquico multiseleccion ---------- */
  var zona = form.querySelector("details.zona");

  function provinciasDe(ccaa) {
    return zona ? zona.querySelectorAll('.chk-prov[data-ccaa="' + ccaa + '"]') : [];
  }

  function refrescarPadre(ccaa) {
    var padre = zona.querySelector('.chk-ccaa[value="' + ccaa + '"]');
    var hijas = provinciasDe(ccaa);
    var marcadas = 0;
    hijas.forEach(function (h) { if (h.checked) marcadas++; });
    padre.checked = marcadas === hijas.length && hijas.length > 0;
    padre.indeterminate = marcadas > 0 && marcadas < hijas.length;
  }

  function zonasElegidas() {
    // [{nombre, terminos}] de lo marcado: provincias sueltas y uniprovinciales
    var sel = [];
    if (!zona) return sel;
    zona.querySelectorAll(".chk-prov:checked").forEach(function (c) {
      sel.push({ nombre: c.value, terminos: c.dataset.terminos });
    });
    zona.querySelectorAll('.chk-ccaa:checked[data-uni="1"]').forEach(function (c) {
      sel.push({ nombre: c.value, terminos: c.dataset.terminos });
    });
    return sel;
  }

  function terminosZona() {
    var terms = [];
    zonasElegidas().forEach(function (z) {
      z.terminos.split("|").forEach(function (t) { terms.push(plano(t)); });
    });
    return terms.filter(Boolean);
  }

  function nombresZona() {
    // Para el resumen: si una comunidad esta completa, su nombre; si no, sus provincias
    var nombres = [];
    if (!zona) return nombres;
    zona.querySelectorAll(".chk-ccaa").forEach(function (c) {
      if (c.dataset.uni) { if (c.checked) nombres.push(c.value); return; }
      if (c.checked && !c.indeterminate) { nombres.push(c.value); return; }
      provinciasDe(c.value).forEach(function (h) { if (h.checked) nombres.push(h.value); });
    });
    return nombres;
  }

  function refrescarResumen() {
    if (!zona) return;
    var n = nombresZona();
    var texto = !n.length ? "Toda España"
      : n.length <= 3 ? n.join(", ") : n.slice(0, 2).join(", ") + " y " + (n.length - 2) + " más";
    zona.querySelector(".zona-resumen").textContent = texto;
  }

  function marcarZona(nombre) {
    if (!zona || !nombre) return;
    var ccaa = zona.querySelector('.chk-ccaa[value="' + nombre + '"]');
    if (ccaa) {
      ccaa.checked = true;
      provinciasDe(nombre).forEach(function (h) { h.checked = true; });
      return;
    }
    var prov = zona.querySelector('.chk-prov[value="' + nombre + '"]');
    if (prov) { prov.checked = true; refrescarPadre(prov.dataset.ccaa); }
  }

  if (zona) {
    zona.addEventListener("change", function (e) {
      var c = e.target;
      if (c.classList.contains("chk-ccaa") && !c.dataset.uni) {
        provinciasDe(c.value).forEach(function (h) { h.checked = c.checked; });
        c.indeterminate = false;
        // Al marcar una comunidad, muestra sus provincias (por si quiere quitar alguna)
        var grupo = c.closest(".zona-grupo");
        if (c.checked && grupo && grupo.querySelector(".zona-provincias")) {
          grupo.classList.add("abierto");
          grupo.querySelector(".zona-provincias").hidden = false;
        }
      } else if (c.classList.contains("chk-prov")) {
        refrescarPadre(c.dataset.ccaa);
      }
      refrescarResumen();
      aplicar();
    });
    zona.querySelector(".zona-limpiar").addEventListener("click", function () {
      zona.querySelectorAll("input").forEach(function (c) { c.checked = false; c.indeterminate = false; });
      refrescarResumen();
      aplicar();
    });
    // Acordeon por comunidad
    zona.querySelectorAll(".zona-desplegar").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var grupo = btn.closest(".zona-grupo");
        var provs = grupo.querySelector(".zona-provincias");
        grupo.classList.toggle("abierto");
        provs.hidden = !provs.hidden;
      });
    });
    // Cerrar: boton "Ver resultados" y fondo oscuro (movil)
    zona.querySelector(".zona-aplicar").addEventListener("click", function () { zona.open = false; });
    zona.querySelector(".zona-fondo").addEventListener("click", function () { zona.open = false; });

    // Contadores por opcion: cuantas tarjetas de la pagina casan con cada zona
    var todasLasTarjetas = [];
    listas.forEach(function (l) {
      l.querySelectorAll("li").forEach(function (li) { todasLasTarjetas.push(plano(li.dataset.region)); });
    });
    zona.querySelectorAll("input[data-terminos]").forEach(function (c) {
      var terms = c.dataset.terminos.split("|").map(plano);
      var n = 0;
      todasLasTarjetas.forEach(function (z) {
        if (terms.some(function (t) { return z.indexOf(t) !== -1; })) n++;
      });
      var hueco = c.closest(".zona-fila").querySelector(".cuenta");
      if (hueco) hueco.textContent = String(n);   // el 0 se dice a la cara, sin rayas
    });
  }

  function refrescarBotonResultados() {
    if (!zona) return;
    var btn = zona.querySelector(".zona-aplicar");
    var visibles = 0;
    listas.forEach(function (l) {
      l.querySelectorAll("li").forEach(function (li) { if (li.style.display !== "none") visibles++; });
    });
    btn.textContent = "Ver " + visibles + " resultado" + (visibles === 1 ? "" : "s");
  }

  function contar(terminos, limite, q) {
    var total = 0;
    listas.forEach(function (lista) {
      var cap = parseInt(lista.dataset.cap || "0", 10) || Infinity;
      var visibles = 0, mostradas = 0;
      lista.querySelectorAll("li").forEach(function (li) {
        var ok = true;
        if (q && plano(li.dataset.texto).indexOf(q) === -1) ok = false;
        if (ok && terminos.length) {
          var zona = plano(li.dataset.region);
          if (!terminos.some(function (t) { return zona.indexOf(t) !== -1; })) ok = false;
        }
        if (ok && activos.size) {
          var sec = (li.dataset.sector || "").split(" ");
          var alguno = false;
          activos.forEach(function (a) { if (sec.indexOf(a) !== -1) alguno = true; });
          if (!alguno) ok = false;
        }
        if (ok && ocultarFlotas && li.dataset.aptitud === "flota") ok = false;
        if (ok && limite && li.dataset.fin && li.dataset.fin > limite) ok = false;
        if (ok) {
          visibles++;
          // En portada cada seccion muestra hasta data-cap tarjetas,
          // pero los contadores cuentan TODAS las que casan
          li.style.display = mostradas < cap ? "" : "none";
          if (mostradas < cap) mostradas++;
        } else {
          li.style.display = "none";
        }
      });
      var contador = document.querySelector('.contador[data-de="' + lista.id + '"]');
      if (contador) contador.textContent = "(" + visibles + ")";
      var atajo = document.querySelector('.atajos a[href="#sec-' + lista.id + '"] b');
      if (atajo) atajo.textContent = visibles;
      total += visibles;
    });
    if (typeof refrescarBotonResultados === "function") refrescarBotonResultados();
    refrescarCuentaResultados(total);
    return total;
  }

  // Contador visible bajo los filtros (solo en paginas de UNA lista:
  // Abiertas/Proximas; la portada ya tiene contadores por seccion)
  var totalInicial = null;
  function refrescarCuentaResultados(total) {
    var el = form.querySelector(".cuenta-resultados");
    if (!el || listas.length !== 1) return;
    if (totalInicial === null) totalInicial = total;
    var filtros = [];
    activos.forEach(function (s) {
      var chip = form.querySelector('.chip[data-sector="' + s + '"]');
      if (chip) filtros.push(chip.textContent.trim());
    });
    var zonas = (typeof nombresZona === "function") ? nombresZona() : [];
    filtros = filtros.concat(zonas);
    if (form.q && form.q.value.trim()) filtros.push('"' + form.q.value.trim() + '"');
    el.hidden = false;
    el.innerHTML = "<b>" + total + "</b> " + (total === 1 ? "licitación" : "licitaciones") +
      (filtros.length ? " con: " + filtros.join(" · ") : "");
  }

  function aplicar() {
    var q = plano(form.q ? form.q.value : "");
    var terminos = terminosZona();
    var limite = null;
    if (form.meses) {
      var d = new Date();
      d.setMonth(d.getMonth() + parseInt(form.meses.value, 10));
      limite = d.toISOString().slice(0, 10);
    }

    var total = contar(terminos, limite, q);
    // Anti-pantalla-vacia: si tu zona no tiene nada, amplia a toda España
    var aviso = document.querySelector(".aviso-ampliado");
    if (total === 0 && terminos.length && listas.length) {
      contar([], limite, q);
      if (!aviso) {
        aviso = document.createElement("p");
        aviso.className = "aviso-ampliado";
        listas[0].parentNode.insertBefore(aviso, listas[0]);
      }
      var nombres = nombresZona().join(", ") || "tu zona";
      var enRenovaciones = location.pathname.indexOf("/renovaciones") === 0;
      aviso.innerHTML = "En <b>" + nombres + "</b> no hay nada abierto ahora mismo — " +
        "aquí debajo te enseñamos el resto de España mientras tanto." +
        (enRenovaciones ? "" :
          '<br><a href="/renovaciones?region=' + encodeURIComponent(nombresZona().join(",")) +
          '">Ver las que saldrán pronto en tu zona →</a>');
      aviso.hidden = false;
    } else if (aviso) {
      aviso.hidden = true;
    }
  }

  /* ---------- ordenacion ---------- */
  function ordenar() {
    var criterio = form.orden ? form.orden.value : "urgencia";
    listas.forEach(function (lista) {
      var items = Array.prototype.slice.call(lista.querySelectorAll("li"));
      items.sort(function (a, b) {
        if (criterio === "mes") return (parseFloat(b.dataset.mes) || 0) - (parseFloat(a.dataset.mes) || 0);
        if (criterio === "total") return (parseFloat(b.dataset.importe) || 0) - (parseFloat(a.dataset.importe) || 0);
        return (parseInt(a.dataset.idx, 10) || 0) - (parseInt(b.dataset.idx, 10) || 0);
      });
      items.forEach(function (li) { lista.appendChild(li); });
    });
  }

  /* ---------- chips ---------- */
  var chips = form.querySelectorAll(".chip");

  function pintarChips() {
    chips.forEach(function (c) {
      var s = c.dataset.sector;
      var activo = s ? activos.has(s) : activos.size === 0;
      c.classList.toggle("activo", activo);
      c.setAttribute("aria-pressed", activo ? "true" : "false");
    });
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var s = chip.dataset.sector;
      if (!s) activos.clear();
      else if (activos.has(s)) activos.delete(s);
      else activos.add(s);
      pintarChips();
      aplicar();
    });
  });

  if (form.q) form.q.addEventListener("input", aplicar);
  if (form.meses) form.meses.addEventListener("change", aplicar);
  if (form.orden) form.orden.addEventListener("change", ordenar);

  /* ---------- perfil del usuario ---------- */
  var TIPOS = { autonomo: "Taxista / autónomo", grupo: "Pequeña flota", empresa: "Empresa" };
  var dialogo = document.getElementById("dialogo-perfil");
  var resumen = form.querySelector(".perfil-resumen");

  function leerPerfil() {
    try { return JSON.parse(localStorage.getItem("tratum_perfil")); }
    catch (e) { return null; }
  }

  function aplicarPerfil() {
    var p = leerPerfil();
    // La barra de perfil se ve SIEMPRE: si no hay perfil, invita a configurarlo
    // (antes, tras "Ahora no" no quedaba forma de volver al cuestionario).
    if (resumen) {
      resumen.hidden = false;
      var boton = resumen.querySelector(".editar-perfil");
      if (!p || p.skip) {
        resumen.querySelector(".perfil-texto").textContent = "sin configurar";
        if (boton) boton.textContent = "configurar mi radar";
        return;
      }
      if (boton) boton.textContent = "cambiar";
    }
    if (!p || p.skip) return;
    if (p.provincia) { marcarZona(p.provincia); refrescarResumen(); }
    activos.clear();
    (p.sectores || []).forEach(function (s) { activos.add(s); });
    ocultarFlotas = p.tipo === "autonomo";
    if (resumen) {
      var partes = [TIPOS[p.tipo] || ""];
      if (p.provincia) partes.push(p.provincia);
      if (p.sectores && p.sectores.length) {
        var nombres = p.sectores.map(function (s) {
          var chip = form.querySelector('.chip[data-sector="' + s + '"]');
          return chip ? chip.textContent.trim() : s;
        });
        partes.push(nombres.join(", "));
      }
      resumen.querySelector(".perfil-texto").textContent = partes.filter(Boolean).join(" · ");
      resumen.hidden = false;
    }
    pintarChips();
    aplicar();
  }

  if (dialogo) {
    var formPerfil = dialogo.querySelector("form");

    dialogo.addEventListener("close", function () {
      if (dialogo.returnValue === "guardar") {
        var sectores = [];
        formPerfil.querySelectorAll('input[name="sector"]:checked').forEach(function (c) {
          sectores.push(c.value);
        });
        localStorage.setItem("tratum_perfil", JSON.stringify({
          tipo: formPerfil.tipo.value,
          provincia: formPerfil.provincia.value,
          sectores: sectores,
        }));
        aplicarPerfil();
      } else if (!leerPerfil()) {
        localStorage.setItem("tratum_perfil", JSON.stringify({ skip: true }));
      }
    });

    function abrirDialogo() {
      var p = leerPerfil();
      if (p && !p.skip) {
        var radio = formPerfil.querySelector('input[name="tipo"][value="' + p.tipo + '"]');
        if (radio) radio.checked = true;
        formPerfil.provincia.value = p.provincia || "";
        formPerfil.querySelectorAll('input[name="sector"]').forEach(function (c) {
          c.checked = (p.sectores || []).indexOf(c.value) !== -1;
        });
      }
      dialogo.showModal();
    }

    var editar = form.querySelector(".editar-perfil");
    if (editar) editar.addEventListener("click", abrirDialogo);

    // Solo en la primera visita absoluta (una vez, no en cada pagina):
    // marcamos "visto" de inmediato para no reaparecer al navegar.
    // Y nunca por encima de la puerta de codigo de la beta.
    if (leerPerfil() === null && !document.documentElement.classList.contains("bloqueado")) {
      localStorage.setItem("tratum_perfil", JSON.stringify({ skip: true }));
      abrirDialogo();
    }
  }

  /* ---------- atajos de portada: traen la seccion arriba ---------- */
  var atajos = document.querySelectorAll(".atajos a[href^='#'], a.atajo-inline");
  if (atajos.length) {
    atajos.forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var sec = document.querySelector(a.getAttribute("href"));
        var primero = document.querySelector("main .bloque");
        if (sec && primero && sec !== primero) primero.parentNode.insertBefore(sec, primero);
        atajos.forEach(function (x) { x.classList.remove("activo"); });
        a.classList.add("activo");
      });
    });
  }

  aplicarPerfil();

  /* ---------- estado inicial desde la URL (gana al perfil) ---------- */
  var params = new URLSearchParams(location.search);
  if (params.get("q") && form.q) form.q.value = params.get("q");
  (params.get("region") || "").split(",").filter(Boolean).forEach(marcarZona);
  refrescarResumen();
  var sectoresUrl = (params.get("sector") || "").split(",").filter(Boolean);
  if (sectoresUrl.length) {
    activos.clear();
    sectoresUrl.forEach(function (s) {
      if (form.querySelector('.chip[data-sector="' + s + '"]')) activos.add(s);
    });
  }
  pintarChips();
  aplicar();
})();
