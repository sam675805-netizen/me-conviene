import re
import statistics
import unicodedata

VARIANTES = ['entera', 'deslactosada', 'semidescremada', 'light', 'integral', 'descremada',
             'rebanado', 'molido', 'soluble', 'instantaneo', 'blanco', 'multiusos', 'aromatica']


def sinac(s):
    return unicodedata.normalize('NFD', str(s).lower()).encode('ascii', 'ignore').decode()


def tokens(titulo):
    t = re.sub(r'[^a-z0-9 ]', ' ', sinac(titulo))
    return [w for w in t.split() if len(w) >= 4]


def claves(p):
    """Devuelve (clave fina, clave gruesa) para agrupar."""
    toks = tokens(p['titulo'])
    producto = toks[0] if toks else 'otro'
    variante = ''
    for w in toks:
        if w in VARIANTES:
            variante = w
            break
    unidad = p.get('unidad') or 'u'
    return ('fino:' + producto + '|' + variante + '|' + unidad,
            'grueso:' + producto + '|' + unidad)


def _juzgar(grupo, clave):
    orden = sorted(grupo, key=lambda x: x['precio_unidad'])
    n = len(orden)
    mediana = statistics.median([x['precio_unidad'] for x in orden])
    for pos, p in enumerate(orden):
        p['tipo'] = clave
        p['n_tipo'] = n
        p['pos_tipo'] = pos + 1
        p['mediana_tipo'] = round(mediana, 2)
        p['vs_mediana'] = round((p['precio_unidad'] / mediana - 1) * 100, 1)
        pct = pos / (n - 1) if n > 1 else 0.5
        p['semaforo'] = 'conviene' if pct <= 0.25 else ('caro' if pct >= 0.75 else 'igual')


def aplicar_grupos(out, minimo=6):
    """Cada producto pertenece a UN grupo y el grupo que se muestra es el mismo con el que se juzgó.
    Primero se intenta el grupo fino; los que no alcanzan el mínimo caen al grupo grueso,
    calculado solo con los que sobraron. Si tampoco, van a sin comparación."""
    for p in out:
        p['tipo'] = None
        p['n_tipo'] = 0
        p['pos_tipo'] = None
        p['vs_mediana'] = None
        p['mediana_tipo'] = None
        p.pop('motivo', None)
        if p.get('precio_unidad') is None:
            p['semaforo'] = 'sin_dato'
            p['motivo'] = 'falta el contenido neto en el título'
        elif p.get('unidad') == 'pza':
            p['semaforo'] = 'sin_comparacion'
            p['motivo'] = 'se mide por pieza y las piezas no son comparables entre sí'
        else:
            p['semaforo'] = 'sin_comparacion'
            p['motivo'] = 'hay menos de %d del mismo tipo para comparar' % minimo

    pendientes = [p for p in out if p['semaforo'] == 'sin_comparacion']

    # 1) grupos finos
    finos = {}
    for p in pendientes:
        fino, grueso = claves(p)
        finos.setdefault(fino, []).append(p)
    sobran = []
    for clave, grupo in finos.items():
        if len(grupo) >= minimo:
            _juzgar(grupo, clave)
        else:
            sobran.extend(grupo)

    # 2) grupos gruesos, solo con los que sobraron
    gruesos = {}
    for p in sobran:
        _, grueso = claves(p)
        gruesos.setdefault(grueso, []).append(p)
    for clave, grupo in gruesos.items():
        if len(grupo) >= minimo:
            _juzgar(grupo, clave)

    # 3) aviso de paquete
    por_tipo = {}
    for p in out:
        if p.get('tipo') and p.get('precio_unidad'):
            por_tipo.setdefault(p['tipo'], []).append(p)
    for p in out:
        p.pop('aviso_paquete', None)
        if not p.get('tipo'):
            continue
        es_pack = bool(re.search(r'\d\s*[x×]\s*\d', p.get('medida') or ''))
        if not es_pack:
            continue
        sueltos = [x for x in por_tipo[p['tipo']] if not re.search(r'\d\s*[x×]\s*\d', x.get('medida') or '')]
        if not sueltos:
            continue
        mejor = min(sueltos, key=lambda x: x['precio_unidad'])
        if p['precio_unidad'] > mejor['precio_unidad'] * 1.02:
            p['aviso_paquete'] = ('Este paquete sale %.0f%% mas caro por %s que comprarlo suelto: %s a $%.2f.' % (
                (p['precio_unidad'] / mejor['precio_unidad'] - 1) * 100,
                p.get('unidad'), mejor['titulo'][:40], mejor['precio_unidad']))
    return out
