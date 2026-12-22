(function () {
  "use strict";
  var CAP = window.CAPTURA || { productos: [], meta: {} };
  var HIST = window.HISTORIAL || { productos: {} };
  var P = CAP.productos.slice();
  var meta = CAP.meta || {};
  var nf = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
  var U = { l: "litro", kg: "kilo", pza: "pieza" };
  var SEM = {
    conviene: ["CONVIENE", "s-ok"],
    igual: ["ESTÁ IGUAL", "s-mid"],
    caro: ["ESTÁ CARO", "s-bad"],
    sin_comparacion: ["SIN CON QUÉ COMPARAR", "s-na"],
    sin_dato: ["FALTA EL TAMAÑO", "s-na"]
  };
  function money(n) { return n == null ? "—" : nf.format(n); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fechaLarga(iso) {
    var p = String(iso || "").split("-").map(Number);
    if (!p[0]) return "";
    var dt = new Date(p[0], p[1] - 1, p[2]);
    return dt.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "");
  }
  var promos = P.filter(function (p) { return p.descuento_pct != null; });

  document.getElementById("sub").textContent =
    "Walmart · " + (meta.tienda || "tienda") + " · " + fechaLarga(meta.fecha) + ", " + (meta.hora || "") + " h";

  // Resumen
  function cuenta(s) { return promos.filter(function (p) { return p.semaforo === s; }).length; }
  document.getElementById("resumen").innerHTML =
    '<span class="pill"><strong>' + promos.length + "</strong> promociones hoy</span>" +
    '<span class="pill">' + cuenta("conviene") + " convienen</span>" +
    '<span class="pill">' + cuenta("caro") + " están caras</span>" +
    '<span class="pill">' + cuenta("sin_comparacion") + " sin con qué comparar</span>" +
    '<span class="pill">' + cuenta("sin_dato") + " sin tamaño publicado</span>";

  // Chips de categoría (ofertas)
  var catsPromo = {};
  promos.forEach(function (p) { catsPromo[p.categoria] = (catsPromo[p.categoria] || 0) + 1; });
  var catsOrd = Object.keys(catsPromo).sort(function (a, b) { return catsPromo[b] - catsPromo[a]; });
  var chips = document.getElementById("chips-ofertas");
  var filtro = "todas";
  function pintarChips() {
    chips.innerHTML = "";
    [["todas", promos.length]].concat(catsOrd.map(function (c) { return [c, catsPromo[c]]; })).forEach(function (par) {
      var b = document.createElement("button");
      b.className = "chip";
      b.textContent = par[0] + " (" + par[1] + ")";
      b.setAttribute("aria-pressed", String(filtro === par[0]));
      b.onclick = function () { filtro = par[0]; pintarChips(); pintarOfertas(); };
      chips.appendChild(b);
    });
  }

  function tarjeta(p, mostrarDescuento) {
    var sem = SEM[p.semaforo] || SEM.sin_comparacion;
    var hist = (HIST.productos || {})[p.id] || [];
    var notaHist = hist.length > 1 ? "Visto " + hist.length + " veces desde " + fechaLarga(hist[0].fecha) : "Primera vez que lo vemos";
    var unidad = p.precio_unidad != null
      ? money(p.precio_unidad) + " por " + (U[p.unidad] || "unidad") + " (" + esc(p.medida) + ")"
      : "Falta el tamaño en el título";
    var mediana = "";
    if (p.vs_mediana != null) {
      var signo = p.vs_mediana > 0 ? "+" : "";
      mediana = '<div class="nota">' + signo + p.vs_mediana + "% frente a la mediana de su categoría</div>";
    }
    return '<article class="tarjeta">' +
      (p.img ? '<img src="' + esc(p.img) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' : "") +
      '<div class="cuerpo">' +
        '<p class="titulo">' + esc(p.titulo) + "</p>" +
        '<div class="fila"><span class="precio">' + money(p.precio) + "</span>" +
          (mostrarDescuento && p.antes ? '<span class="antes">' + money(p.antes) + "</span>" : "") +
          (mostrarDescuento && p.descuento_pct ? '<span class="desc">-' + p.descuento_pct + "%</span>" : "") +
        "</div>" +
        '<div class="unidad">' + unidad + "</div>" +
        '<span class="semaforo ' + sem[1] + '">' + sem[0] + "</span>" +
        mediana +
        '<div class="nota">' + esc(notaHist) + " · " + esc(p.categoria) + "</div>" +
        (p.url ? '<a class="ver" href="' + esc(p.url) + '" target="_blank" rel="noopener">Ver en Walmart</a>' : "") +
      "</div></article>";
  }

  function pintarOfertas() {
    var l = promos.slice();
    if (filtro !== "todas") l = l.filter(function (p) { return p.categoria === filtro; });
    var orden = { conviene: 0, igual: 1, sin_comparacion: 2, sin_dato: 3, caro: 4 };
    l.sort(function (a, b) {
      var d = (orden[a.semaforo] - orden[b.semaforo]);
      if (d !== 0) return d;
      return (b.descuento_pct || 0) - (a.descuento_pct || 0);
    });
    var cont = document.getElementById("lista-ofertas");
    cont.innerHTML = l.length ? l.map(function (p) { return tarjeta(p, true); }).join("")
      : '<p class="intro">No hay promociones en esta categoría con la captura de hoy.</p>';
  }

  // Comparar
  var porCat = {};
  P.forEach(function (p) {
    if (p.categoria === "ofertas" || p.precio_unidad == null) return;
    (porCat[p.categoria] = porCat[p.categoria] || []).push(p);
  });
  function unidadDominante(c) {
    var n = { l: 0, kg: 0, pza: 0 };
    porCat[c].forEach(function (p) { n[p.unidad] = (n[p.unidad] || 0) + 1; });
    return (n.l >= n.kg && n.l >= n.pza) ? "l" : (n.kg >= n.pza ? "kg" : "pza");
  }
  var catsComp = Object.keys(porCat).filter(function (c) {
    var u = unidadDominante(c);
    if (u === "pza") return false;
    return porCat[c].filter(function (p) { return p.unidad === u; }).length >= 5;
  }).sort(function (a, b) { return porCat[b].length - porCat[a].length; });
  var sel = document.getElementById("sel-categoria");
  catsComp.forEach(function (c) {
    var o = document.createElement("option");
    o.value = c; o.textContent = c + " (" + porCat[c].length + ")";
    sel.appendChild(o);
  });
  function pintarComparar() {
    var c = sel.value, u = unidadDominante(c);
    var l = (porCat[c] || []).filter(function (p) { return p.unidad === u; })
      .sort(function (a, b) { return a.precio_unidad - b.precio_unidad; });
    var dato = document.getElementById("dato-categoria");
    if (l.length) {
      var barato = l[0], caro = l[l.length - 1];
      dato.innerHTML = "En <strong>" + esc(c) + "</strong>: lo más barato por " + (U[u] || "unidad") + " es <strong>" +
        esc(barato.titulo) + "</strong> a " + money(barato.precio_unidad) + " por " + (U[u] || "unidad") +
        "; lo más caro, <strong>" + esc(caro.titulo) + "</strong> a " + money(caro.precio_unidad) +
        ". Es " + (Math.round((caro.precio_unidad / barato.precio_unidad - 1) * 100)) + "% más caro por " + (U[u] || "unidad") + ".";
    } else { dato.textContent = ""; }
    document.getElementById("lista-comparar").innerHTML = l.slice(0, 40).map(function (p) { return tarjeta(p, false); }).join("");
  }
  sel.onchange = pintarComparar;

  // Mi lista
  var LLAVE = "mc_lista_v1";
  var lista = [];
  try { lista = JSON.parse(localStorage.getItem(LLAVE) || "[]"); } catch (e) { lista = []; }
  function sinAcentos(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  function buscar(term) {
    var palabras = sinAcentos(term).split(/\s+/).filter(function (w) { return w.length >= 4; });
    if (!palabras.length) palabras = [sinAcentos(term)];
    return P.filter(function (p) {
      var t = sinAcentos(p.titulo);
      return palabras.some(function (w) { return t.indexOf(w) >= 0; });
    }).sort(function (a, b) {
      var ua = a.precio_unidad == null ? 1e9 : a.precio_unidad;
      var ub = b.precio_unidad == null ? 1e9 : b.precio_unidad;
      return ua - ub;
    }).slice(0, 3);
  }
  function pintarLista() {
    var cont = document.getElementById("lista-compras");
    if (!lista.length) {
      cont.innerHTML = '<p class="intro">Tu lista está vacía. Escribe lo que necesitas y te digo qué presentación conviene hoy.</p>';
      return;
    }
    cont.innerHTML = lista.map(function (term, i) {
      var m = buscar(term);
      var cuerpo = m.length
        ? m.map(function (p) {
            var sem = SEM[p.semaforo] || SEM.sin_comparacion;
            return '<div class="nota"><strong>' + esc(p.titulo) + "</strong> · " + money(p.precio) +
              (p.antes ? " (antes " + money(p.antes) + ")" : "") +
              (p.precio_unidad != null ? " · " + money(p.precio_unidad) + "/" + (U[p.unidad] || "u") : "") +
              ' <span class="semaforo ' + sem[1] + '">' + sem[0] + "</span></div>";
          }).join("")
        : '<div class="nota">No aparece en lo que se cosechó hoy.</div>';
      return '<div class="fila-lista"><button class="quitar" data-i="' + i + '">Quitar</button><strong>' + esc(term) + "</strong>" + cuerpo + "</div>";
    }).join("");
    Array.prototype.forEach.call(cont.querySelectorAll(".quitar"), function (b) {
      b.onclick = function () { lista.splice(Number(b.dataset.i), 1); guardar(); pintarLista(); };
    });
  }
  function guardar() { try { localStorage.setItem(LLAVE, JSON.stringify(lista)); } catch (e) {} }
  document.getElementById("form-articulo").onsubmit = function (ev) {
    ev.preventDefault();
    var inp = document.getElementById("nuevo-articulo");
    var v = inp.value.trim();
    if (!v) return;
    lista.push(v); inp.value = ""; guardar(); pintarLista();
  };

  // Fuente
  var dl = document.getElementById("meta");
  var filas = [
    ["Tienda", (meta.tienda || "") + " (" + (meta.tienda_id || "") + ")"],
    ["Dónde", (meta.ciudad || "") + ", C.P. " + (meta.cp || "")],
    ["Capturado", fechaLarga(meta.fecha) + " a las " + (meta.hora || "") + " h"],
    ["Método", meta.metodo || ""],
    ["Productos vistos", String(meta.total || P.length)],
    ["Con precio por unidad", String(meta.con_precio_unidad || 0)],
    ["Promociones con precio anterior", String(meta.promociones || promos.length)]
  ];
  dl.innerHTML = filas.map(function (f) { return "<dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd>"; }).join("");

  var sinTam = P.filter(function (p) { return p.precio_unidad == null; });
  document.getElementById("sin-dato-intro").textContent =
    sinTam.length + " productos de la captura no dicen el contenido neto en el título, así que no se puede calcular su precio por " +
    "litro, kilo o pieza. No se adivina: se quedan aquí, y si Walmart lo publica, entran solos en la siguiente cosecha.";
  document.getElementById("sin-dato").innerHTML = sinTam.slice(0, 20).map(function (p) {
    return "<li>" + esc(p.titulo) + " · " + money(p.precio) + "</li>";
  }).join("");

  // Tabs
  var tabs = document.querySelectorAll(".tab");
  Array.prototype.forEach.call(tabs, function (t) {
    t.onclick = function () {
      Array.prototype.forEach.call(tabs, function (x) { x.classList.remove("activo"); });
      t.classList.add("activo");
      Array.prototype.forEach.call(document.querySelectorAll(".vista"), function (v) { v.classList.remove("activa"); });
      var v = document.getElementById(t.dataset.vista);
      if (v) v.classList.add("activa");
      window.scrollTo(0, 0);
    };
  });

  pintarChips(); pintarOfertas(); pintarComparar(); pintarLista();
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
