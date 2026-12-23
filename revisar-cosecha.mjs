// Revisión de la cosecha: aplica las reglas de la bitácora sobre los archivos crudos.
// Uso: node revisar-cosecha.mjs [fecha]
import fs from "node:fs";

const fecha = process.argv[2] || "2026-12-22";
const dir = `datos/crudos/${fecha}`;
const fallas = [], ok = [];
const check = (c, m) => (c ? ok : fallas).push(m);

const archivos = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(".json") && f !== "registro.json") : [];
check(archivos.length > 0, `hay archivos crudos de ${fecha}: ${archivos.length}`);

const busquedas = archivos.filter(f => f !== "ofertas.json");
check(busquedas.length <= 6, `máximo 6 búsquedas por corrida (hay ${busquedas.length})`);

const reg = `${dir}/registro.json`;
if (fs.existsSync(reg)) {
  const r = JSON.parse(fs.readFileSync(reg, "utf8"));
  if (r.reconstruido) {
    fallas.push("el registro de esta corrida es reconstruido, no medido: la regla de espaciar y registrar nace hoy, asi que la primera corrida con registro real sera la siguiente");
    ok.push("existe un registro, aunque sea reconstruido");
  }
  const tiempos = r.cargas || [];
  let cortas = 0;
  for (let i = 1; i < tiempos.length; i++) {
    const d = (new Date(tiempos[i]) - new Date(tiempos[i - 1])) / 1000;
    if (d < 5) cortas++;
  }
  check(cortas === 0, `ninguna carga a menos de 5 segundos de la anterior (cortas: ${cortas})`);
} else {
  fallas.push("falta el registro de cargas (datos/crudos/" + fecha + "/registro.json)");
}

// cada archivo debe traer la tienda correcta en la cabecera
let sinTienda = 0, bloqueadas = 0;
for (const f of archivos) {
  const d = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"));
  const s = d.structured || {};
  const h = (s.header || "").toLowerCase();
  if (!/salina cruz/.test(h)) sinTienda++;
  if (/verifica tu identidad|blocked/.test(h) || (s.n === 0)) bloqueadas++;
}
check(sinTienda === 0, `todas las páginas son de la tienda de Salina Cruz (malas: ${sinTienda})`);
check(bloqueadas === 0, `ninguna página vino bloqueada o vacía (malas: ${bloqueadas})`);

console.log("REVISIÓN DE LA COSECHA " + fecha);
for (const m of ok) console.log("  ok  " + m);
for (const m of fallas) console.log("  FALLA  " + m);
console.log(fallas.length ? `\n${fallas.length} fallas` : "\nCosecha en regla.");
process.exit(fallas.length ? 1 : 0);
