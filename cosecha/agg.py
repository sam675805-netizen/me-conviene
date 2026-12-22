import json, os, re, glob, statistics

def money(s):
    if not s: return None
    s = str(s).replace('$','').replace(' ','').strip()
    if re.match(r'^\d{1,3}(,\d{3})+(\.\d+)?$', s): s = s.replace(',','')
    else: s = s.replace(',', '.')
    s = re.sub(r'[^\d.]','',s)
    try: return round(float(s),2)
    except: return None

def num(s): return float(s.replace(',', '.'))

def norm_unit(v,u):
    u=u.lower()
    if u in ('l','lt','lts','litro','litros'): return ('l',v)
    if u in ('ml','mililitros','mililitro'): return ('l',v/1000.0)
    if u in ('kg','kilo','kilos','kilogramo','kilogramos'): return ('kg',v)
    if u in ('g','gr','grs','gramo','gramos'): return ('kg',v/1000.0)
    return (u,v)

SIZE = r'(\d+(?:\.\d+)?)\s*(ml|l|lt|lts|litros?|kg|kilos?|kilogramos?|gr|grs|g|gramos?)\b'

COUNT = r'(\d+)\s*(pzas?\.?|piezas?|paquetes?|botellas?|rollos?|sobres?|latas?|galletas?|unidades?|bolsas?|cajas?|charolas?|tarros?|tazas?)\b'

def parse_size(title):
    t = title.lower()
    t = re.sub(r'(\d),(\d)', r'\1.\2', t)
    mA = re.search(COUNT + r'\s*(?:de\s*|con\s*)?' + SIZE, t)
    if mA:
        u, v = norm_unit(num(mA.group(3)), mA.group(4))
        return (u, num(mA.group(1)) * v, '%s x %s %s' % (mA.group(1), mA.group(3), mA.group(4)), None)
    mB = re.search(r'(\d+)\s*[x\u00d7]\s*' + SIZE, t)
    if mB:
        u, v = norm_unit(num(mB.group(2)), mB.group(3))
        return (u, num(mB.group(1)) * v, '%s x %s %s' % (mB.group(1), mB.group(2), mB.group(3)), None)
    mC = re.search(r'pack\s*(?:de\s*)?(\d+)\b', t)
    if mC:
        m2 = re.search(SIZE, t)
        if m2:
            u, v = norm_unit(num(m2.group(1)), m2.group(2))
            return (u, num(mC.group(1)) * v, 'pack %s x %s %s' % (mC.group(1), m2.group(1), m2.group(2)), None)
    sizes = list(re.finditer(SIZE, t))
    counts = [m for m in re.finditer(COUNT, t) if int(m.group(1)) > 1]
    if len(sizes) == 1 and not counts:
        u, v = norm_unit(num(sizes[0].group(1)), sizes[0].group(2))
        return (u, v, '%s %s' % (sizes[0].group(1), sizes[0].group(2)), None)
    if len(sizes) >= 1 and counts:
        return (None, None, None, 'dos cantidades: ' + ', '.join(m.group(0) for m in sizes) + ' / ' + ', '.join(m.group(0) for m in counts))
    if len(sizes) > 1:
        return (None, None, None, 'varias medidas: ' + ', '.join(m.group(0) for m in sizes))
    m = re.search(r'(\d+)\s*(?:pzas?\.?|piezas?|rollos?)\b', t)
    if m: return ('pza', num(m.group(1)), '%s pzas' % m.group(1), None)
    return (None, None, None, 'sin contenido neto en el titulo')

items = {}; cats = {}
for f in sorted(glob.glob('/tmp/wm/datos/*.json')):
    cat = os.path.basename(f)[:-5]
    try: d = json.load(open(f))
    except Exception as e: print('ERR', f, e); continue
    s = d.get('structured') or {}
    if not s and d.get('content'):
        try: s = json.loads(d['content'])
        except Exception: s = {}
    for it in s.get('items', []):
        iid = it.get('id'); precio = money(it.get('precio'))
        if not iid or precio is None: continue
        antes = money(it.get('antes'))
        if antes is not None and antes <= precio: antes = None
        cats.setdefault(iid, []).append(cat)
        r = items.get(iid)
        if r is None:
            u,q,raw,motivo = parse_size(it.get('titulo') or '')
            items[iid] = dict(id=iid, titulo=(it.get('titulo') or '').strip(), precio=precio, antes=antes,
                unidad=u, cantidad=q, medida=raw, motivo=motivo, url=it.get('url'), img=it.get('img'),
                insignia=it.get('insignia'), pickup=bool(it.get('pickup')), envio=bool(it.get('envio')))
        elif r['antes'] is None and antes is not None:
            r['antes'] = antes

out=[]
for iid,r in items.items():
    cl = cats[iid]
    r['categorias'] = sorted(set(cl))
    import unicodedata
    def sinac(s):
        return unicodedata.normalize('NFD', str(s).lower()).encode('ascii','ignore').decode()
    tit = sinac(r['titulo'])
    ok = []
    for c in cl:
        if c == 'ofertas': continue
        palabras = [w for w in sinac(c).split() if len(w) >= 4]
        if any(w in tit for w in palabras): ok.append(c)
    r['categorias_ok'] = ok
    r['categoria'] = ok[0] if ok else 'ofertas'
    r['en_ofertas'] = 'ofertas' in cl
    r['precio_unidad'] = round(r['precio']/r['cantidad'], 2) if (r['unidad'] and r['cantidad']) else None
    r['descuento_pct'] = round((1 - r['precio']/r['antes'])*100, 1) if r['antes'] else None
    out.append(r)

# semaforo por categoria y unidad
for cat in sorted(set(r['categoria'] for r in out)):
    if cat == 'ofertas': continue
    for u in ('l','kg'):
        vals = [r['precio_unidad'] for r in out if r['categoria']==cat and r['unidad']==u and r['precio_unidad']]
        if len(vals) < 3: continue
        med = statistics.median(vals)
        for r in out:
            if r['categoria']==cat and r['unidad']==u and r['precio_unidad']:
                ratio = r['precio_unidad']/med
                r['vs_mediana'] = round((ratio-1)*100, 1)
                r['semaforo'] = 'conviene' if ratio <= 0.85 else ('caro' if ratio > 1.15 else 'igual')
for r in out:
    if not r['precio_unidad']: r['semaforo'] = 'sin_dato'
    elif r['unidad'] == 'pza': r['semaforo'] = 'sin_comparacion'
    elif r.get('semaforo') is None: r['semaforo'] = 'sin_comparacion'
    r.setdefault('vs_mediana', None)

promos = [r for r in out if r['descuento_pct']]
sin = [r for r in out if not r['precio_unidad']]
print('productos:', len(out))
print('con precio por unidad:', len([r for r in out if r['precio_unidad']]))
print('sin tamaño:', len(sin))
print('promociones (con precio anterior):', len(promos))
print('de esas, con precio por unidad:', len([r for r in promos if r['precio_unidad']]))
from collections import Counter
print('semaforo:', Counter(r['semaforo'] for r in out))
print('semaforo en promos:', Counter(r['semaforo'] for r in promos))
print('--- top promos por descuento con unidad ---')
for r in sorted([x for x in promos if x['precio_unidad']], key=lambda x:-x['descuento_pct'])[:10]:
    print('%-46s $%-7s antes $%-7s %4s%%  $%s/%s  [%s] %s' % (r['titulo'][:46], r['precio'], r['antes'], r['descuento_pct'], r['precio_unidad'], r['unidad'], r['categoria'], r['semaforo']))
meta = dict(tienda='SC Salina Cruz II', tienda_id=3929, ciudad='Salina Cruz, Oaxaca', cp='70613',
            fecha='2026-12-22', hora='15:07', fuente='https://www.walmart.com.mx', metodo='navegador real, sin cuenta, sin carrito',
            busquedas=sorted(set(c for v in cats.values() for c in v)), total=len(out),
            con_precio_unidad=len([r for r in out if r['precio_unidad']]), sin_tamano=len(sin), promociones=len(promos))
medianas = {}
for cat in sorted(set(r['categoria'] for r in out)):
    if cat == 'ofertas': continue
    for u in ('l','kg'):
        vals = [r['precio_unidad'] for r in out if r['categoria']==cat and r['unidad']==u and r['precio_unidad']]
        if len(vals) >= 3: medianas[cat+'|'+u] = round(statistics.median(vals),2)
json.dump(dict(meta=meta, medianas=medianas, productos=sorted(out, key=lambda r:(r['categoria'], r['precio_unidad'] or 99999))), open('/tmp/mc/datos/captura-2026-12-22.json','w'), ensure_ascii=False, indent=1)
json.dump(dict(meta=meta, medianas=medianas), open('/tmp/mc/datos/medianas.json','w'), ensure_ascii=False, indent=1)
hist = {'productos': {r['id']: [{'fecha':'2026-12-22','precio':r['precio'],'antes':r['antes']}] for r in out}}
json.dump(hist, open('/tmp/mc/datos/historial.json','w'), ensure_ascii=False, indent=1)
print('archivos escritos')
