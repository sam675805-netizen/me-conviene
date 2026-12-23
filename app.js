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
    igual: ["ESTÁ EN LO NORMAL", "s-mid"],
    caro: ["NO CONVIENE", "s-bad"],
    sin_comparacion: ["SIN COMPARACIÓN", "s-na"],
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
    "Walmart · " + (meta.tienda || "tienda") +
    (meta.precios_anteriores ? " · " + meta.precios_de_hoy + " precios de hoy, " + meta.precios_anteriores + " de la captura anterior" : "");

  // Estado de la captura: dice lo que la página sabe de sí misma, sin pedir internet.
  (function estadoCaptura() {
    var el = document.getElementById("estado-captura");
    if (!el) return;
    var HORA_CAPTURA = 9, MIN_CAPTURA = 30;   // el horario de la cosecha
    var partes = String(meta.fecha || "").split("-").map(Number);
    if (!partes[0]) { el.textContent = "No hay captura registrada."; return; }
    var horaPartes = String(meta.hora || "00:00").split(":").map(Number);
    var ultima = new Date(partes[0], partes[1] - 1, partes[2], horaPartes[0] || 0, horaPartes[1] || 0);

    var proxima = new Date(ultima.getFullYear(), ultima.getMonth(), ultima.getDate() + 1, HORA_CAPTURA, MIN_CAPTURA);
    while (proxima <= ultima) proxima = new Date(proxima.getTime() + 24 * 3600 * 1000);

    var ahora = new Date();
    var fmtFecha = function (d) {
      return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "") +
        ", " + d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false }) + " h";
    };

    // marca visible de la version cargada: cambia cuando se publica otra, sirve para comprobar la recarga
    var publi = "";
    if (meta.publicado) {
      var pd = new Date(meta.publicado);
      if (!isNaN(pd.getTime())) publi = ' · datos publicados: <strong>' + fmtFecha(pd) + "</strong>";
    }

    if (ahora >= proxima) {
      el.className = "estado-captura estado-tarde";
      el.innerHTML = "Última captura publicada: <strong>" + fmtFecha(ultima) + "</strong>. " +
        "La del " + fmtFecha(proxima) + " está <strong>en proceso</strong>: la página sigue mostrando los datos de la última captura publicada, todavía no hay precios nuevos." + publi;
    } else {
      el.className = "estado-captura";
      el.innerHTML = "Última captura: <strong>" + fmtFecha(ultima) + "</strong> · Próxima: <strong>" + fmtFecha(proxima) + "</strong>" + publi;
    }
  })();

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
    var notaFecha = "";
    if (p.fecha_precio && meta.fecha && p.fecha_precio !== meta.fecha) {
      notaFecha = '<div class="nota nota-vieja">Precio de la captura del ' + fechaLarga(p.fecha_precio) + ", no de hoy</div>";
    }
    var notaHist;
    if (hist.length > 1) {
      var prev = hist[hist.length - 2];
      var dif = Math.round((p.precio - prev.precio) * 100) / 100;
      if (Math.abs(dif) < 0.01) {
        notaHist = "Igual que lo que viste el " + fechaLarga(prev.fecha);
      } else if (dif < 0) {
        notaHist = "Bajó " + money(-dif) + " (" + Math.round((-dif / prev.precio) * 100) + "%) frente a lo que tú has visto el " + fechaLarga(prev.fecha);
      } else {
        notaHist = "Subió " + money(dif) + " (" + Math.round((dif / prev.precio) * 100) + "%) desde el " + fechaLarga(prev.fecha);
      }
    } else {
      notaHist = "Primera vez que lo vemos";
    }
    var unidad = p.precio_unidad != null
      ? money(p.precio_unidad) + " por " + (U[p.unidad] || "unidad") + " (" + esc(p.medida) + ")"
      : "Falta el tamaño en el título";
    var mediana = "";
    if (p.vs_mediana != null) {
      var signo = p.vs_mediana > 0 ? "+" : "";
      mediana = '<div class="nota">' + signo + p.vs_mediana + "% frente a la mediana de su tipo</div>";
    }
    var puesto = "";
    if (p.pos_tipo && p.n_tipo && p.tipo) {
      var etiqueta = p.pos_tipo === 1
        ? "La más barata de " + p.n_tipo + " del mismo tipo"
        : "Puesto " + p.pos_tipo + " de " + p.n_tipo + " por precio por " + (U[p.unidad] || "unidad");
      puesto = '<button class="puesto" data-tipo="' + esc(p.tipo) + '" data-id="' + esc(p.id) + '">' +
        etiqueta + " · ver los " + p.n_tipo + "</button>";
    } else if (p.semaforo === "sin_comparacion") {
      puesto = '<div class="nota">' + esc(p.motivo || "no hay con qué compararlo") + "</div>";
    }
    var avisoPaquete = p.aviso_paquete ? '<div class="aviso-falso">' + esc(p.aviso_paquete) + "</div>" : "";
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
        ((p.descuento_pct != null && p.semaforo === "caro" && p.vs_mediana != null)
          ? '<div class="aviso-falso">La rebaja existe, pero el precio sigue ' + p.vs_mediana + "% arriba de la mediana de su tipo.</div>"
          : "") +
        avisoPaquete +
        puesto +
        mediana +
        notaFecha +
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
    var si = l.filter(function (p) { return p.semaforo === "conviene"; });
    var resto = l.filter(function (p) { return p.semaforo !== "conviene"; });
    var cont = document.getElementById("lista-ofertas");
    cont.innerHTML = si.length ? si.map(function (p) { return tarjeta(p, true); }).join("")
      : '<p class="intro">Hoy ninguna promoción de esta categoría queda por debajo de la mediana de su categoría. Abajo está el resto, con su razón.</p>';
    var tsi = document.getElementById("titulo-si");
    tsi.textContent = si.length
      ? "Valen la pena: " + si.length + " de " + l.length
      : "Ninguna vale la pena (" + l.length + " promociones)";
    var btn = document.getElementById("btn-resto");
    var tresto = document.getElementById("titulo-resto");
    var lresto = document.getElementById("lista-resto");
    if (!resto.length) {
      btn.hidden = true; tresto.hidden = true; lresto.hidden = true; lresto.innerHTML = "";
      return;
    }
    btn.hidden = false;
    btn.textContent = (lresto.hidden ? "Ver las otras " : "Ocultar las otras ") + resto.length + " promociones";
    btn.onclick = function () {
      lresto.hidden = !lresto.hidden;
      tresto.hidden = lresto.hidden;
      btn.textContent = (lresto.hidden ? "Ver las otras " : "Ocultar las otras ") + resto.length + " promociones";
      if (!lresto.hidden) lresto.innerHTML = resto.map(function (p) { return tarjeta(p, true); }).join("");
    };
    if (!lresto.hidden) { lresto.innerHTML = resto.map(function (p) { return tarjeta(p, true); }).join(""); tresto.hidden = false; }
  }

  var STOP = { "caja": 1, "con": 1, "para": 1, "pack": 1, "piezas": 1, "pzas": 1, "cada": 1, "bolsa": 1,
    "sobre": 1, "sobres": 1, "botellas": 1, "rollos": 1, "sabor": 1, "tipo": 1, "granel": 1 };
  function palabrasDe(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
      .filter(function (w) { return w.length >= 4 && !STOP[w]; });
  }
  var DF = {};
  P.forEach(function (p) {
    var vistos = {};
    palabrasDe(p.titulo).forEach(function (w) { if (!vistos[w]) { vistos[w] = 1; DF[w] = (DF[w] || 0) + 1; } });
  });
  // dos productos son comparables si comparten al menos dos palabras (producto y marca)
  function parecido(a, b) {
    var pa = palabrasDe(a), pb = palabrasDe(b);
    var n = 0;
    pa.forEach(function (w) { if (pb.indexOf(w) >= 0) n++; });
    return n;
  }

  // Veredicto: lo primero que se ve
  (function veredicto() {
    var el = document.getElementById("veredicto");
    if (!el) return;
    var caras = promos.filter(function (p) { return p.semaforo === "caro"; }).length;
    var conv = promos.filter(function (p) { return p.semaforo === "conviene"; }).length;
    var otras = promos.length - caras - conv;
    var cuando = (meta.precios_anteriores ? "con los precios que tenemos" : "de hoy");
    el.innerHTML = '<p class="grande"><b>' + caras + " de " + promos.length + "</b> ofertas " + cuando + " no son oferta: " +
      "su precio por litro o kilo está entre los más caros de su tipo. <b>" + conv + "</b> sí convienen.</p>" +
      '<p class="chico">Las otras ' + otras + " no se pueden juzgar con lo que hay hoy. " +
      "Ese juicio es nuestro, no de Walmart: comparamos cada producto contra otros del mismo tipo y tamaño, no contra el «antes» que anuncia la tienda.</p>";
  })();

  // Ejemplo de arriba: una pareja real donde la presentacion grande sale mas caro por unidad
  (function ejemplo() {
    var el = document.getElementById("ejemplo");
    var grupos = {};
    P.forEach(function (p) {
      if (p.precio_unidad == null || p.categoria === "ofertas") return;
      var k = p.categoria + "|" + p.unidad;
      (grupos[k] = grupos[k] || []).push(p);
    });
    var mejor = null;
    Object.keys(grupos).forEach(function (k) {
      var g = grupos[k];
      var packs = g.filter(function (p) { return /\d\s*[x×]\s*\d/.test(p.medida || ""); });
      var sueltos = g.filter(function (p) { return !/\d\s*[x×]\s*\d/.test(p.medida || ""); });
      if (!packs.length || !sueltos.length) return;
      var pack = packs.slice().sort(function (x, y) { return x.precio_unidad - y.precio_unidad; })[0];
      var suelto = sueltos.slice().sort(function (x, y) { return x.precio_unidad - y.precio_unidad; })[0];
      if (pack.precio_unidad <= suelto.precio_unidad) return;
      var pct = Math.round((pack.precio_unidad / suelto.precio_unidad - 1) * 100);
      var par = parecido(pack.titulo, suelto.titulo);
      if (par < 2) return;
      if (!mejor || par > mejor.par || (par === mejor.par && pct > mejor.pct)) {
        mejor = { pack: pack, suelto: suelto, pct: pct, par: par };
      }
    });
    if (mejor) {
      el.innerHTML = "Ejemplo de lo que hace: <strong>" + esc(mejor.pack.titulo) + "</strong> sale a " +
        money(mejor.pack.precio_unidad) + " por " + (U[mejor.pack.unidad] || "unidad") + ", y <strong>" +
        esc(mejor.suelto.titulo) + "</strong> a " + money(mejor.suelto.precio_unidad) + " por " +
        (U[mejor.suelto.unidad] || "unidad") + ". La presentación grande cuesta " + mejor.pct + "% más por " +
        (U[mejor.pack.unidad] || "unidad") + ".";
    } else {
      el.hidden = true;
    }
  })();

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
    ["Precios de hoy", String(meta.precios_de_hoy || 0)],
    ["Precios de la captura anterior", String(meta.precios_anteriores || 0)],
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

  // Aviso de actualizacion en tiempo real: compara lo que trae la pagina con lo que
  // ya esta enviado al repositorio. Sin llaves ni tokens.
  (function vigilarActualizacion() {
    var el = document.getElementById("estado-captura");
    var RAW = "https://raw.githubusercontent.com/sam675805-netizen/me-conviene/main/datos.js";
    var API = "https://api.github.com/repos/sam675805-netizen/me-conviene/commits?path=datos.js&per_page=1";
    var aviso = false;

    function cargada() { return (meta.fecha || "") + "|" + (meta.hora || "") + "|" + (meta.publicado || ""); }

    function fechaTxt(d) {
      return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "") +
        ", " + d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false }) + " h";
    }

    function pintar(cuando) {
      if (!el) return;
      aviso = true;
      el.className = "estado-captura estado-tarde";
      el.innerHTML = "Hay una actualización enviada a GitHub" + (cuando ? " el <strong>" + cuando + "</strong>" : "") +
        ". La página sigue mostrando la última captura publicada" +
        (meta.fecha ? " (del <strong>" + fechaLarga(meta.fecha) + ", " + (meta.hora || "") + " h</strong>)" : "") +
        ". Se recargará sola en cuanto el sitio sirva los datos nuevos.";
    }

    function leerCaptura(txt) {
      // fecha y hora de la captura, mas la marca de publicacion del archivo
      var f = txt.match(/"fecha":"(\d{4}-\d{2}-\d{2})"/);
      var h = txt.match(/"hora":"([^"]*)"/);
      if (!f || !h) return null;
      var p = txt.match(/"publicado":"([^"]*)"/);
      return f[1] + "|" + h[1] + "|" + (p ? p[1] : "");
    }

    var T0 = Date.now();            // cuando se abrio esta pagina
    var cuandoPush = "";
    var temporizador = null;

    function programar() {
      clearTimeout(temporizador);
      temporizador = setTimeout(function () {
        if (!document.hidden) revisar(); else programar();
      }, aviso ? 20000 : 75000);
    }

    // Lo que de verdad importa: ¿el sitio ya sirve datos distintos a los que tiene esta pagina?
    // Si si, se recarga. Si no, se le pregunta a GitHub por el ultimo envio del archivo de datos.
    var etiquetaApi = null, ultimaFechaApi = null;

    // Se le pregunta a GitHub por el ultimo envio del archivo de datos. Con ETag, cuando no hay
    // nada nuevo la respuesta es "no cambio" y no gasta el limite de 60 consultas por hora.
    function preguntarEnvio(cb) {
      var cabeceras = { Accept: "application/vnd.github+json" };
      if (etiquetaApi) cabeceras["If-None-Match"] = etiquetaApi;
      fetch(API, { cache: "no-store", headers: cabeceras })
        .then(function (r) {
          if (r.status === 304) { cb(ultimaFechaApi); return; }
          if (!r.ok) { cb(ultimaFechaApi); return; }
          var e = r.headers.get("ETag");
          if (e) etiquetaApi = e;
          return r.json().then(function (d) {
            var f = d && d[0] && d[0].commit && d[0].commit.committer && d[0].commit.committer.date;
            if (f) ultimaFechaApi = f;
            cb(ultimaFechaApi);
          });
        })
        .catch(function () {
          // si el navegador no deja mandar If-None-Match, se pregunta una vez sin el
          if (etiquetaApi) { etiquetaApi = null; preguntarEnvio(cb); } else { cb(ultimaFechaApi); }
        });
    }

    function revisar() {
      if (!navigator.onLine) { programar(); return; }   // sin internet no se inventa nada
      fetch("datos.js?t=" + Date.now(), { cache: "no-store" })
        .then(function (r) { return r.text(); })
        .then(function (servido) {
          var enSitio = leerCaptura(servido);
          if (enSitio && enSitio !== cargada()) {
            location.replace(location.pathname + "?v=" + Date.now());
            return;
          }
          preguntarEnvio(function (fecha) {
            if (fecha) {
              var cuando = new Date(fecha);
              var pub = meta.publicado ? new Date(meta.publicado) : null;
              var referencia = (pub && !isNaN(pub.getTime())) ? pub.getTime() : T0;
              if (!isNaN(cuando.getTime()) && cuando.getTime() > referencia + 5000) pintar(fechaTxt(cuando));
            }
            programar();
          });
        })
        .catch(function () { programar(); });   // si GitHub no contesta, queda la linea por hora
    }

    revisar();
    programar();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { clearTimeout(temporizador); revisar(); } });
  })();

  // Buscador instantaneo
  var buscador = document.getElementById("buscar");
  var listaBusqueda = document.getElementById("lista-busqueda");
  var bloqueOfertas = document.getElementById("bloque-ofertas");
  function pintarBusqueda() {
    var q = sinAcentos(buscador.value.trim());
    if (q.length < 2) {
      listaBusqueda.hidden = true; listaBusqueda.innerHTML = "";
      if (bloqueOfertas) bloqueOfertas.hidden = false;
      return;
    }
    var res = P.filter(function (p) { return sinAcentos(p.titulo).indexOf(q) >= 0; });
    // cercanía: dónde aparece el término y qué tan corto es el nombre. No por precio:
    // ordenar por precio hace que todo lo que se ve diga CONVIENE y la etiqueta no sirva.
    res.sort(function (x, y) {
      var px = sinAcentos(x.titulo).indexOf(q), py = sinAcentos(y.titulo).indexOf(q);
      if (px !== py) return px - py;
      if (x.titulo.length !== y.titulo.length) return x.titulo.length - y.titulo.length;
      var ua = x.precio_unidad == null ? 1e9 : x.precio_unidad;
      var ub = y.precio_unidad == null ? 1e9 : y.precio_unidad;
      return ua - ub;
    });
    if (bloqueOfertas) bloqueOfertas.hidden = true;
    listaBusqueda.hidden = false;
    listaBusqueda.innerHTML = res.length
      ? res.slice(0, 25).map(function (p) { return tarjeta(p, p.descuento_pct != null); }).join("")
      : '<p class="intro">No aparece en lo que se cosechó hoy. Si está en la tienda y no aquí, es que no estaba en las 16 categorías.</p>';
  }
  if (buscador) buscador.oninput = pintarBusqueda;

  // Cuanto de la oferta es oferta de verdad
  var vof = document.getElementById("verdad-oferta");
  if (vof) {
    var conPromo = promos.length;
    var caras = promos.filter(function (p) { return p.semaforo === "caro"; }).length;
    var conv = promos.filter(function (p) { return p.semaforo === "conviene"; }).length;
    var dosCapturas = Object.keys(HIST.productos || {}).some(function (k) { return (HIST.productos[k] || []).length > 1; });
    vof.innerHTML = "De las " + conPromo + " promociones de hoy, " + conv + " quedan por debajo de la mediana de su categoría y " +
      caras + " siguen por arriba: en esas la rebaja es real pero el precio no conviene. " +
      (dosCapturas
        ? "Contra el precio que ya viste antes, la app lo dice en cada tarjeta."
        : "Cuántas están más baratas que su precio normal <strong>aún no se puede saber</strong>: el histórico empieza hoy. Desde la segunda captura la app lo dirá con el número de la vez anterior, no con el «antes» que anuncia la tienda.");
  }

  // Ver el grupo completo
  var modal = document.getElementById("grupo");
  var modalTitulo = document.getElementById("grupo-titulo");
  var modalSub = document.getElementById("grupo-sub");
  var modalLista = document.getElementById("grupo-lista");
  function abrirGrupo(tipo, idActual) {
    var g = P.filter(function (p) { return p.tipo === tipo; })
      .sort(function (x, y) { return x.precio_unidad - y.precio_unidad; });
    if (!g.length) return;
    var u = U[g[0].unidad] || "unidad";
    modalTitulo.textContent = g.length + " del mismo tipo, de más barato a más caro";
    modalSub.textContent = "Precio por " + u + ". La que estabas viendo va marcada.";
    modalLista.innerHTML = g.map(function (p) {
      var html = tarjeta(p, p.descuento_pct != null);
      return p.id === idActual ? html.replace('class="tarjeta"', 'class="tarjeta tarjeta-yo"') : html;
    }).join("");
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modal.scrollTop = 0;
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest(".puesto") : null;
    if (b) { abrirGrupo(b.getAttribute("data-tipo"), b.getAttribute("data-id")); }
  });
  var cerrar = document.getElementById("grupo-cerrar");
  if (cerrar) cerrar.onclick = function () {
    modal.hidden = true;
    document.body.style.overflow = "";
  };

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
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
