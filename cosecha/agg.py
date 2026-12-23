import json, os, re, glob, statistics, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from grupos import aplicar_grupos

# Uso: python3 agg.py [carpeta_cruda] [fecha AAAA-MM-DD] [hora HH:MM]
# Por omision lee datos/crudos/<hoy>/ y escribe datos/ y datos.js
FECHA = sys.argv[2] if len(sys.argv) > 2 else datetime.date.today().isoformat()
HORA = sys.argv[3] if len(sys.argv) > 3 else datetime.datetime.now().strftime('%H:%M')
CRUDO = sys.argv[1] if len(sys.argv) > 1 else os.path.join('datos', 'crudos', FECHA)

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
for f in sorted(glob.glob(os.path.join(CRUDO, '*.json'))):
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

out = aplicar_grupos(out)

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
            fecha=FECHA, hora=HORA, fuente='https://www.walmart.com.mx', metodo='navegador real, sin cuenta, sin carrito',
            busquedas=sorted(set(c for v in cats.values() for c in v)), total=len(out),
            con_precio_unidad=len([r for r in out if r['precio_unidad']]), sin_tamano=len(sin), promociones=len(promos))
medianas = {}
for r in out:
    if r.get('tipo') and r.get('mediana_tipo'):
        medianas[r['tipo']] = r['mediana_tipo']
json.dump(dict(meta=meta, medianas=medianas, productos=sorted(out, key=lambda r:(r['categoria'], r['precio_unidad'] or 99999))), open(os.path.join('datos', 'captura-%s.json' % FECHA),'w'), ensure_ascii=False, indent=1)
json.dump(dict(meta=meta, medianas=medianas), open(os.path.join('datos', 'medianas.json'),'w'), ensure_ascii=False, indent=1)
# historial: se acumula, nunca se sobrescribe
HIST_PATH = os.path.join('datos', 'historial.json')
try:
    hist = json.load(open(HIST_PATH))
except Exception:
    hist = {'productos': {}}
prods = hist.setdefault('productos', {})
for r in out:
    ent = prods.setdefault(r['id'], [])
    if not any(e.get('fecha') == FECHA for e in ent):
        ent.append({'fecha': FECHA, 'precio': r['precio'], 'antes': r['antes']})
    ent.sort(key=lambda e: e.get('fecha', ''))
json.dump(hist, open(HIST_PATH,'w'), ensure_ascii=False, indent=1)
con_hist = len([1 for v in prods.values() if len(v) > 1])
print('historial: %s productos, %s con mas de una captura' % (len(prods), con_hist))
print('archivos escritos')

# datos.js: lo que carga la app
with open('datos.js', 'w') as f:
    f.write('// Datos capturados de walmart.com.mx. No editar a mano: lo genera cosecha/agg.py.\n')
    f.write('window.CAPTURA = ' + json.dumps(dict(meta=meta, medianas=medianas, productos=sorted(out, key=lambda r:(r['categoria'], r['precio_unidad'] or 99999))), ensure_ascii=False, separators=(',',':')) + ';\n')
    f.write('window.HISTORIAL = ' + json.dumps(hist, ensure_ascii=False, separators=(',',':')) + ';\n')
print('datos.js escrito')
