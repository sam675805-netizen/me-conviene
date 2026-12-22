// Se pega en la consola del navegador (o se corre con el navegador en la nube) sobre una
// pagina de resultados de walmart.com.mx ya cargada. Devuelve los productos visibles.
(() => {
  const tiles = [...document.querySelectorAll("[data-item-id]")];
  const seen = new Set(); const items = [];
  for (const t of tiles) {
    const id = t.getAttribute("data-item-id");
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const a = t.querySelector("a[href*='/ip/']");
    const title = a ? (a.textContent || "").replace(/\s+/g, " ").trim() : "";
    let href = a ? a.getAttribute("href") : "";
    const mrd = href && href.match(/rd=([^&]+)/);
    if (mrd) { try { href = decodeURIComponent(mrd[1]); } catch (e) {} }
    const ecos = [...t.querySelectorAll("span.ld_Ec")].map(e => e.textContent.trim());
    const priceStr = ecos.find(s => /^precio actual/.test(s)) || "";
    const pm = priceStr.match(/precio actual \$([\d.,]+?)(?:, Antes \$([\d.,]+))?$/);
    const txt = (t.textContent || "").replace(/\s+/g, " ").trim();
    const img = t.querySelector("img");
    items.push({
      id, titulo: title,
      precio: pm ? pm[1] : null,
      antes: pm && pm[2] ? pm[2] : null,
      url: href || null,
      img: img ? (img.currentSrc || img.getAttribute("src")) : null,
      insignia: /Mas vendido|Más vendido/.test(txt) ? "mas vendido" : (/Destacado/.test(txt) ? "destacado" : null),
      pickup: /Pickup/i.test(txt), envio: /Envio|Envío/i.test(txt)
    });
  }
  const head = document.querySelector("header");
  return { consulta: new URL(location.href).searchParams.get("q"), header: head ? head.textContent.replace(/\s+/g, " ").slice(0, 140) : "", n: items.length, items };
})()
