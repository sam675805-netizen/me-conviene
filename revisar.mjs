// Revisión automática de Me conviene. Falla (exit 1) si algo no cuadra.
// Uso: node revisar.mjs
import fs from "node:fs";
import vm from "node:vm";

const fallas = [];
const ok = [];
function check(cond, msg) { (cond ? ok : fallas).push(msg); }

// 1. archivos que la página necesita
for (const f of ["index.html", "app.js", "estilos.css", "datos.js", "manifest.webmanifest", "sw.js", ".nojekyll"]) {
  check(fs.existsSync(f), `existe ${f}`);
}

// 2. datos cargables
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync("datos.js", "utf8"), ctx);
const CAP = ctx.window.CAPTURA;
const HIST = ctx.window.HISTORIAL;
check(!!CAP && Array.isArray(CAP.productos), "datos.js define CAPTURA.productos");
const meta = CAP.meta || {};
check(!!meta.tienda && !!meta.tienda_id, "la captura dice tienda y número de tienda");
check(/^\d{4}-\d{2}-\d{2}$/.test(meta.fecha || ""), "la captura tiene fecha en formato año-mes-día");
check(!!meta.hora, "la captura tiene hora");
check(/^\d{4}-\d{2}-\d{2}$/.test((Object.values(HIST.productos)[0] || [{}])[0].fecha || ""), "el historial guarda fecha por precio");

// 3. cada producto
const P = CAP.productos;
let malPrecio = 0, malUnidad = 0, malDesc = 0, sinCat = 0, semMalos = 0;
const SEM = new Set(["conviene", "igual", "caro", "sin_comparacion", "sin_dato"]);
for (const p of P) {
  if (!(typeof p.precio === "number" && p.precio > 0)) malPrecio++;
  if (p.precio_unidad != null && p.cantidad) {
    const calc = Math.round((p.precio / p.cantidad) * 100) / 100;
    if (Math.abs(calc - p.precio_unidad) > 0.02) malUnidad++;
  }
  if (p.descuento_pct != null) {
    if (!(p.antes > p.precio)) malDesc++;
    const d = Math.round((1 - p.precio / p.antes) * 1000) / 10;
    if (Math.abs(d - p.descuento_pct) > 0.11) malDesc++;
  }
  if (!p.categoria) sinCat++;
  if (!SEM.has(p.semaforo)) semMalos++;
}
check(P.length > 300, `hay productos: ${P.length}`);
check(malPrecio === 0, `todos los precios son números positivos (malos: ${malPrecio})`);
check(malUnidad === 0, `el precio por unidad cuadra con precio ÷ contenido (malos: ${malUnidad})`);
check(malDesc === 0, `el descuento cuadra y el precio anterior es mayor (malos: ${malDesc})`);
check(sinCat === 0, `todos tienen categoría (sin categoría: ${sinCat})`);
check(semMalos === 0, `todos los semáforos son valores conocidos (malos: ${semMalos})`);

// 4. nada inventado: lo que no tiene tamaño se declara, no se calcula
const sinTam = P.filter(p => p.precio_unidad == null);
check(sinTam.every(p => p.semaforo === "sin_dato"), "los productos sin tamaño están marcados «falta el tamaño»");
check(P.filter(p => p.precio_unidad != null && !p.cantidad).length === 0, "ningún precio por unidad se calculó sin contenido neto");


// 6. la regla de las dos cantidades
const SIZE = /(\d+(?:\.\d+)?)\s*(ml|l|lt|lts|litros?|kg|kilos?|kilogramos?|gr|grs|g|gramos?)\b/g;
const COUNT = /(\d+)\s*(pzas?\.?|piezas?|paquetes?|botellas?|rollos?|sobres?|latas?|galletas?|unidades?|bolsas?|cajas?)\b/g;
const ambiguos = [];
for (const p of P) {
  if (p.precio_unidad == null) continue;
  const t = String(p.titulo).toLowerCase();
  const s = [...t.matchAll(SIZE)];
  const c = [...t.matchAll(COUNT)].filter(m => Number(m[1]) > 1);
  const explicito = /(\d+)\s*(pzas?|piezas?|paquetes?|botellas?|rollos?|sobres?|latas?)\s*(de|con)?\s*(\d+(?:\.\d+)?)\s*(ml|l|lt|kg|g|gr)\b/.test(t)
    || /\d+\s*[x\u00d7]\s*\d+(?:\.\d+)?\s*(ml|l|lt|kg|g|gr)\b/.test(t)
    || /pack\s*(de\s*)?\d+/.test(t);
  if (s.length >= 1 && c.length >= 1 && !explicito) ambiguos.push(p.titulo);
}
check(ambiguos.length === 0, 'ningun producto con dos cantidades tiene precio por unidad (ambiguos: ' + ambiguos.length + ')');

// 5. la página carga los datos y los scripts
const html = fs.readFileSync("index.html", "utf8");
check(html.includes('src="datos.js"') && html.includes('src="app.js"'), "index.html carga datos.js y app.js");
check(/lang="es-MX"/.test(html), "la página está declarada en español de México");
new Function(fs.readFileSync("app.js", "utf8"));

// reporte
console.log("REVISIÓN DE ME CONVIENE");
console.log("productos:", P.length, "· promociones:", P.filter(p => p.descuento_pct != null).length,
  "· con precio por unidad:", P.filter(p => p.precio_unidad != null).length, "· sin tamaño:", sinTam.length);
for (const m of ok) console.log("  ok  " + m);
for (const m of fallas) console.log("  FALLA  " + m);
console.log(fallas.length ? `\n${fallas.length} fallas` : "\nTodo en orden.");
process.exit(fallas.length ? 1 : 0);
