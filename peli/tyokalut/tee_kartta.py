#!/usr/bin/env python3
"""Tekee pelin kartan (../kartta.json) avoimesta aineistosta.

Käyttö:  python3 tee_kartta.py <aineistohakemisto> ../kartta.json
  <aineistohakemisto>/ov/*.parquet   Overture Maps (hae_aineisto.py)
  <aineistohakemisto>/dem.npy        korkeusmalli, Terrarium z13 -laatat 4648-4651 / 2362-2365

Koordinaatisto: x = itään, z = etelään, metreinä pisteestä O.
"""
import sys, json, math, base64, heapq, collections
import numpy as np, pyarrow.parquet as pq
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from shapely import wkb
from shapely.geometry import box, Polygon, LineString, Point
from shapely.ops import substring, transform
from shapely.strtree import STRtree
from shapely.prepared import prep

SRC = sys.argv[1]; OUT = sys.argv[2]
O = (24.322, 60.336)
KX = 111412.84*math.cos(math.radians(O[1])) - 93.5*math.cos(3*math.radians(O[1])); KZ = 111420.0
def pr(lon, lat, *_): return ((np.asarray(lon)-O[0])*KX, -(np.asarray(lat)-O[1])*KZ)
CELL = 12.5
X0, X1 = -2600, 3000; Z0, Z1 = -3200, 3200
W = int((X1-X0)/CELL)+1; HH = int((Z1-Z0)/CELL)+1
BB = box(X0, Z0, X1, Z1)
def T(n): return pq.read_table(f'{SRC}/ov/{n}.parquet').to_pylist()
def nm(x): return (x.get('names') or {}).get('primary')
def geo(x): return transform(pr, wkb.loads(x['geometry']))

# --- maasto ---------------------------------------------------------------
dem = gaussian_filter(np.load(f'{SRC}/dem.npy'), 1.1); n = 2**13
def demat(x, z):
    lon = O[0]+x/KX; lat = np.radians(O[1]-z/KZ)
    px = ((lon+180)/360*n-4648)*256; py = ((1-np.arcsinh(np.tan(lat))/math.pi)/2*n-2362)*256
    return map_coordinates(dem, [np.atleast_1d(py)-.5, np.atleast_1d(px)-.5], order=1, mode='nearest')
gx, gz = np.meshgrid(np.arange(W)*CELL+X0, np.arange(HH)*CELL+Z0)
G = demat(gx.ravel(), gz.ravel()).reshape(HH, W)
def ter(p):  # bilineaarinen
    p = np.atleast_2d(p); return map_coordinates(G, [(p[:,1]-Z0)/CELL, (p[:,0]-X0)/CELL], order=1, mode='nearest')

# --- tiet -----------------------------------------------------------------
CLS = ['trunk','secondary','tertiary','residential','unclassified','living_street','service','parking_aisle','driveway','track']
WID = [10.5, 8.5, 7.5, 6.2, 6.2, 6, 5.2, 6, 3.6, 3.2]
LIM = [80, 60, 50, 40, 50, 20, 30, 20, 20, 30]
segs = T('segment'); roads = []; paths = []; rails = []; rail_lines = []
for s in segs:
    g = wkb.loads(s['geometry']); c = s['class']
    if s['subtype'] == 'rail':
        if c == 'standard_gauge':
            for q in [geo(s).intersection(BB)]:
                for l in getattr(q, 'geoms', [q]):
                    if l.length > 5: rails.append(l); rail_lines.append(l)
        continue
    if s['subtype'] != 'road': continue
    flags = [(f['values'], f['between'] or [0, 1]) for f in s['road_flags'] or []]
    lvl = [(l['value'], l['between'] or [0, 1]) for l in s['level_rules'] or []]
    if c in ('path', 'footway', 'cycleway', 'steps', 'pedestrian'):
        l = geo(s)
        if any('is_tunnel' in f[0] or 'is_bridge' in f[0] for f in flags): continue
        l = l.intersection(BB)
        surf = (s['road_surface'] or [{}])[0].get('value')
        for q in getattr(l, 'geoms', [l]):
            if q.length > 4: paths.append((0 if c in ('cycleway', 'footway') and surf in (None, 'paved') else 1, q.simplify(.4)))
        continue
    if c == 'service' and s['subclass'] in ('driveway', 'parking_aisle'): c = s['subclass']
    if c not in CLS: continue
    ln = geo(s); L = ln.length
    if L < 1: continue
    # leikataan rajoilla olevat: pidetään vain pätkä jos kokonaan ulkona -> pois
    if not ln.intersects(BB): continue
    surf = (s['road_surface'] or [{}])[0].get('value')
    sp = next((r['max_speed']['value'] for r in s['speed_limits'] or [] if r['max_speed'] and not r['when']), None)
    ow = 0
    for a in s['access_restrictions'] or []:
        w = a['when'] or {}
        if a['access_type'] == 'denied' and w.get('heading') == 'backward' and not w.get('mode'): ow = 1
    roads.append(dict(c=CLS.index(c), n=nm(s), ln=ln, L=L, u=int(surf in ('unpaved', 'gravel', 'dirt') or c == 'track'),
        v=int(sp or LIM[CLS.index(c)]), ow=ow, con=[(k['at']*L, k['connector_id']) for k in s['connectors']],
        br=[(b[0]*L, b[1]*L) for v, b in lvl if v and v > 0]))
# tihennys ~6 m + liittymät kärkipisteiksi
P = []; owner = []; conn = {}
for ri, r in enumerate(roads):
    ss = {0.0, r['L']}; acc = 0; co = np.array(r['ln'].coords)[:, :2]
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(co, axis=0).T))]); ss |= set(d.tolist())
    ss |= {a for a, _ in r['con']}
    ss = sorted(ss); o = [ss[0]]
    for a in ss[1:]:
        if a-o[-1] < .05: continue
        k = int((a-o[-1])//6.5)+1; b = o[-1]
        o += [b+(a-b)*i/k for i in range(1, k+1)]
    r['s'] = np.array(o); r['co'] = np.c_[np.interp(o, d, co[:, 0]), np.interp(o, d, co[:, 1])]
    r['i0'] = len(P); P += r['co'].tolist(); owner += [ri]*len(o)
    r['k'] = []
    for a, cid in r['con']:
        i = int(np.argmin(abs(r['s']-a))); conn.setdefault(cid, []).append(r['i0']+i); r['k'].append((i, cid))
P = np.array(P); owner = np.array(owner)
adj = collections.defaultdict(list)
for r in roads:
    for i in range(len(r['s'])-1):
        a = r['i0']+i; w = r['s'][i+1]-r['s'][i]; adj[a].append((a+1, w)); adj[a+1].append((a, w))
for v in conn.values():
    for a in v[1:]: adj[v[0]].append((a, 0)); adj[a].append((v[0], 0))
prof = ter(P)
for _ in range(10):  # pituussuuntainen tasoitus tieverkkoa pitkin
    new = prof.copy()
    for a, nb in adj.items():
        new[a] = .4*prof[a]+.6*np.mean([prof[b] for b, _ in nb])
    prof = new
# sillat
isbr = np.zeros(len(P), bool)
for r in roads:
    for a, b in r['br']: isbr[r['i0']:r['i0']+len(r['s'])] |= (r['s'] >= a-.1) & (r['s'] <= b+.1)
req = {}
for r in roads:
    for a, b in r['br']:
        if b-a < 6: continue
        bl = substring(r['ln'], a, b)
        if not bl.intersects(BB): continue
        under = [(q['ln'], q) for q in roads if q is not r and q['ln'].intersects(bl)]
        under += [(l, None) for l in rail_lines if l.intersects(bl)]
        hits = []
        for l, q in under:
            for pt in getattr(l.intersection(bl), 'geoms', [l.intersection(bl)]):
                pt = pt.centroid
                if q and any(np.hypot(*(r['co'][i]-[pt.x, pt.y])) < 1.5 and cid in {c for _, c in q['k']} for i, cid in r['k']): continue
                hits.append((pt.x, pt.y))
        mid = [bl.centroid.coords[0]] if not hits else hits
        ends = ter([bl.coords[0][:2], bl.coords[-1][:2]])
        i1 = r['i0']+np.where((r['s'] >= a-.1) & (r['s'] <= b+.1))[0]
        for h in mid:
            base = float(ter([h])[0]); need = base+5.6 if hits else max(ends)
            for i in i1:
                if np.hypot(*(P[i]-h)) < 12: req[i] = max(req.get(i, -1e9), need)
        print('silta', r['n'], CLS[r['c']], 'alituksia', len(hits), 'päät', ends.round(1), 'alla', [round(float(ter([h])[0]), 1) for h in mid])
best = {}; q = [(-h, i) for i, h in req.items()]; heapq.heapify(q)
while q:
    h, i = heapq.heappop(q); h = -h
    if i in best: continue
    best[i] = h
    for j, w in adj[i]:
        hj = h-.055*w
        if j not in best and hj > prof[j]+.02: heapq.heappush(q, (-hj, j))
R = prof.copy()
for i, h in best.items(): R[i] = max(R[i], h)
pinned = set(req)
for _ in range(6):
    N = R.copy()
    for i in best:
        if i not in pinned: N[i] = .5*R[i]+.5*np.mean([R[b] for b, _ in adj[i]])
    R = N
raised = (R-prof > .15) | isbr
# maasto tasataan teiden kohdalla (nostettuja lukuun ottamatta)
low = np.where(~raised)[0]; kd = cKDTree(P[low]); wid = np.array([WID[r['c']] for r in roads])[owner]
d, i = kd.query(np.c_[gx.ravel(), gz.ravel()], k=4, distance_upper_bound=30); ok = np.isfinite(d); i[~ok] = 0
w = np.where(ok, 1/(d+.5)**2, 0); wm = w.sum(1); pv = (np.where(ok, prof[low][i], 0)*w).sum(1)/np.maximum(wm, 1e-9)
hw = wid[low][i[:, 0]]/2; f = np.clip((hw+18-d[:, 0])/9, 0, 1); f[~ok[:, 0]] = 0
G = (G.ravel()*(1-f)+pv*f).reshape(HH, W)

# --- järvet ---------------------------------------------------------------
areas = []  # (tyyppi, polygoni) piirtojärjestyksessä
def add(t, g, tol=1.0):
    g = g.intersection(BB) if g.is_valid else g.buffer(0).intersection(BB)
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type == 'Polygon' and p.area > 25:
            p = p.simplify(tol)
            if p.geom_type == 'Polygon' and len(p.exterior.coords) > 3: areas.append((t, p))
LU, LA, WA, INF = T('land_use'), T('land'), T('water'), T('infrastructure')
polys = lambda t: [(x, geo(x)) for x in t if wkb.loads(x['geometry']).geom_type in ('Polygon', 'MultiPolygon')]
M = {'residential': 'piha', 'farmland': 'pelto', 'meadow': 'niitty', 'farmyard': 'piha', 'industrial': 'sora', 'retail': 'asf', 'commercial': 'sora',
     'school': 'piha', 'construction': 'sora', 'quarry': 'sora', 'brownfield': 'sora', 'landfill': 'sora', 'railway': 'sora'}
M2 = {'grass': 'nurmi', 'park': 'nurmi', 'pitch': 'kentta', 'playground': 'hiekka', 'track': 'kentta', 'allotments': 'niitty', 'garden': 'nurmi', 'cemetery': 'nurmi', 'dog_park': 'niitty', 'recreation_ground': 'nurmi'}
lu = polys(LU); la = polys(LA); wa = polys(WA); inf = polys(INF)
order = {'farmland': 0, 'meadow': 0, 'residential': 1}
for x, g in sorted((q for q in lu if q[0]['class'] in M), key=lambda q: order.get(q[0]['class'], 2)): add(M[x['class']], g)
for x, g in la:
    if x['class'] in ('wood', 'forest'): add('metsa', g, 1.5)
    elif x['class'] in ('scrub', 'wetland', 'grassland'): add('niitty', g, 1.5)
    elif x['class'] in ('sand', 'beach', 'bare_rock'): add('hiekka' if x['class'] != 'bare_rock' else 'kallio', g)
for x, g in lu:
    if x['class'] in M2: add(M2[x['class']], g, .5)
for x, g in wa:
    if x['subtype'] in ('lake', 'pond', 'water'):
        if x['subtype'] == 'lake' or g.area > 300: add('vesi', g, .8)
        gg = g.intersection(BB)
        if gg.area > 1500:
            q = prep(gg.buffer(2)); x0, z0, x1, z1 = gg.bounds; m = []
            for a in range(max(0, int((z0-Z0)/CELL)), min(HH, int((z1-Z0)/CELL)+2)):
                for b in range(max(0, int((x0-X0)/CELL)), min(W, int((x1-X0)/CELL)+2)):
                    if q.contains(Point(gx[a, b], gz[a, b])): m.append((a, b))
            if m:
                m = tuple(np.array(m).T); G[m] = np.percentile(G[m], 30)
for x, g in inf:
    if x['class'] == 'parking': add('park', g, .4)

# --- rakennukset ----------------------------------------------------------
ind = STRtree([g for x, g in lu if x['class'] in ('industrial', 'retail', 'commercial')]); res = []
roadgeo = [r['ln'] for r in roads if r['c'] < 8]; rt = STRtree(roadgeo)
wt = [g for x, g in inf if x['class'] == 'water_tower']
bl = []; bp = []; kaista = STRtree([r['ln'].buffer(WID[r['c']]/2) for r in roads])
for x in T('building'):
    g = geo(x)
    if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda q: q.area)
    if g.geom_type != 'Polygon' or not BB.contains(g.centroid) or g.area < 6 or x['is_underground']: continue
    if any(t.intersects(g) for t in wt): continue
    a = g.area; s, c = x['subtype'], x['class']; fl = x['num_floors']
    isind = len(ind.query(g.centroid, predicate='within')) > 0
    if c in ('apartments',) or (c == 'residential' and a > 330): t = 1; h = 3*(fl or 3)+.8
    elif s == 'residential' and c not in ('garage', 'garages'): t = 0; h = 3*(fl or 1)+(.5 if fl else .4)
    elif c in ('garage', 'garages', 'shed', 'carport') or s == 'outbuilding': t = 3; h = 2.5
    elif c == 'roof': t = 6; h = 4.6
    elif s == 'religious': t = 4; h = 6
    elif s in ('education', 'civic', 'medical') : t = 4; h = 3.6*(fl or 2)
    elif s in ('commercial', 'industrial', 'transportation', 'entertainment') or isind or a > 600: t = 2; h = 3.6*fl+1 if fl else (4.2 if a < 300 else 6 if a < 1500 else 7.5)
    elif a < 48: t = 3; h = 2.5
    else: t = 0; h = 3*(fl or 1)+.4
    if x['height']: h = x['height']
    g = g.simplify(.25); r = g.minimum_rotated_rectangle; rc = np.array(r.exterior.coords)[:4]
    e1, e2 = rc[1]-rc[0], rc[2]-rc[1]; l1, l2 = np.hypot(*e1), np.hypot(*e2)
    if l1 < l2: e1, l1, l2 = e2, l2, l1
    fill = g.area/max(r.area, 1); ob = None
    if t in (0, 3) and fill > .6 and l2 < 16: ob = [round(float(v), 1) for v in (*rc.mean(0), l1/2, l2/2)]+[round(math.atan2(e1[1], e1[0]), 3)]
    ov_ = [(roads[k]['c'], roads[k]['ln'].intersection(g).length, g.intersection(roads[k]['ln'].buffer(WID[roads[k]['c']]/2-.2)).area) for k in kaista.query(g) if roads[k]['c'] < 8 and not raised[roads[k]['i0']:roads[k]['i0']+len(roads[k]['s'])].any()]
    if ov_ and max(q[1] for q in ov_) > 1: t = 6; h = max(h, 5); ob = None; print('läpiajettava', nm(x), round(a))   # tie kulkee rakennuksen läpi
    elif ov_ and max(q[2] for q in ov_) > (.5 if a < 60 else 1e9): print('pois ajoradalta', round(a), g.centroid.wkt); continue
    bl.append(dict(t=t, h=round(h, 1), n=nm(x), g=g, ob=ob)); bp.append(g)
bt = STRtree(bp)

# --- kyltit ---------------------------------------------------------------
PL = T('place'); pn = {}
for x in PL:
    if nm(x) and x['confidence'] > .6 and nm(x) not in pn: pn[nm(x)] = Point(*pr(*wkb.loads(x['geometry']).coords[0]))
KY = [('SAKA', 'SAKA', '#ffffff', '#d81f2a'), ('Prisma Nummela', 'PRISMA', '#ffffff', '#00843d'), ('K-Citymarket Vihti Nummela', 'K-CITYMARKET', '#ffffff', '#e4570f'),
 ('Lidl Nummela', 'LIDL', '#ffe100', '#0050aa'), ('K-Supermarket Nummela', 'K-SUPERMARKET', '#ffffff', '#e4570f'), ('Tokmanni Nummela', 'TOKMANNI', '#ffffff', '#d5001c'),
 ('Puuilo Nummela', 'PUUILO', '#111111', '#ffd500'), ('Rusta', 'RUSTA', '#ffffff', '#c8102e'), ('ABC-Nummela', 'ABC', '#ffffff', '#0a3d8f'), ("McDonald's Suomi", "McDonald's", '#ffc72c', '#7a1a12'),
 ('Hesburger Prisma Nummela', 'HESBURGER', '#ffffff', '#c4122f'), ('St1 Vihti Nummela', 'St1', '#ffffff', '#1a9a3c'), ('Neste K Nummela', 'NESTE K', '#ffffff', '#00705c'), ('JYSK Nummela', 'JYSK', '#ffffff', '#143c8a'),
 ('Intersport Nummela', 'INTERSPORT', '#ffffff', '#0b3f8f'), ('Kino Akseli', 'KINO AKSELI', '#ffe9a8', '#5b1020'), ('Nummelan Keilahalli', 'KEILAHALLI', '#ffffff', '#36454f'), ('Vihdin Autotalo Oy', 'VIHDIN AUTOTALO', '#ffffff', '#1f3a5f'),
 ('Vihdin lukio', 'VIHDIN LUKIO', '#ffffff', '#3b4a57'), ('Vihti main library', 'KIRJASTO', '#ffffff', '#3b4a57'), ('Vihdin kunta', 'VIHDIN KUNTA', '#ffffff', '#1d4f91'), ('K-Market Nummela', 'K-MARKET', '#ffffff', '#e4570f'),
 ('K-Market', 'K-MARKET', '#ffffff', '#e4570f'), ('Nordea', 'NORDEA', '#ffffff', '#0000a0'), ('Subway', 'SUBWAY', '#ffd100', '#00753a'), ('Synsam Nummela', 'SYNSAM', '#ffffff', '#222222'), ('Kappahl', 'KAPPAHL', '#ffffff', '#111111'),
 ('Etelä-Nummelan koulu', 'ETELÄ-NUMMELAN KOULU', '#ffffff', '#3b4a57'), ('Nummelan koulu', 'NUMMELAN KOULU', '#ffffff', '#3b4a57'), ('Nummelanharjun Koulu', 'NUMMELANHARJUN KOULU', '#ffffff', '#3b4a57'),
 ('Nummelan terveysasema', 'TERVEYSASEMA', '#ffffff', '#1d4f91'), ('Nummelan Rengasmyynti', 'RENGASMYYNTI', '#ffffff', '#222222'), ('Autokorjaamo Top1', 'TOP1 AUTOKORJAAMO', '#ffffff', '#333333'),
 ('X Lounge Bar Nummela', 'X LOUNGE', '#ffffff', '#222222'), ('Nummelan Työväentalo', 'TYÖVÄENTALO', '#ffffff', '#7b1e1e'), ('Oliivi Pizzeria', 'PIZZERIA OLIIVI', '#ffffff', '#556b2f')]
signs = []; extra = []; used = []; poi = {}
for key, txt, fg, bg in KY:
    p = pn.get(key)
    if key == 'SAKA': p = Point(*pr(24.3268902, 60.3543363))
    if p is None: print('ei löydy', key); continue
    poi[txt] = [round(p.x), round(p.y)]
    near = [j for j in bt.query(p.buffer(45)) if bl[j]['t'] not in (3,)]
    if not near: print('ei rakennusta', key); continue
    j = min(near, key=lambda j: bp[j].distance(p)-min(bp[j].area, 1500)/200)
    if key == 'SAKA': print('Saka-rakennus', bp[j].area, bp[j].centroid.wkt); bl[j]['t'] = 7; bl[j]['h'] = max(bl[j]['h'], 6)
    b = bp[j]; ex = np.array(b.exterior.coords); ccw = b.exterior.is_ccw; bestv = None
    for u, v in zip(ex[:-1], ex[1:]):
        L = np.hypot(*(v-u))
        if L < 5: continue
        m = (u+v)/2; no = np.array([(v-u)[1], -(v-u)[0]])/L*(1 if ccw else -1)
        for r_ in [m]:
            i_ = rt.nearest(Point(*(m+no*6))); dr = roadgeo[i_].distance(Point(*(m+no*6)))
            sc = min(L, 30)*1.0-dr*.6-Point(*m).distance(p)*.5-sum(30 for q in used if np.hypot(*(q-m)) < 10)
            if bestv is None or sc > bestv[0]: bestv = (sc, m, no, L)
    if bestv:
        _, m, no, L = bestv; used.append(m); hh = min(2.2, bl[j]['h']*.3)
        signs.append(dict(x=round(float(m[0]), 1), z=round(float(m[1]), 1), a=round(math.atan2(no[0], no[1]), 3), w=round(min(L*.8, len(txt)*hh*.8), 1), h=round(bl[j]['h'], 1), t=txt, f=fg, b=bg))
        if key == 'SAKA':
            for u, v in zip(ex[:-1], ex[1:]):
                L = np.hypot(*(v-u)); m = (u+v)/2; no = np.array([(v-u)[1], -(v-u)[0]])/max(L, 1)*(1 if ccw else -1)
                if L > 18 and np.hypot(*(m-bestv[1])) > 1: extra.append(dict(signs[-1], x=round(float(m[0]), 1), z=round(float(m[1]), 1), a=round(math.atan2(no[0], no[1]), 3)))

# --- ulos -----------------------------------------------------------------
def enc(c, sc=10):
    c = np.round(np.asarray(c)[:, :2]*sc).astype(int); return np.concatenate([c[:1], np.diff(c, axis=0)]).ravel().tolist()
cid = {}; outr = []
for r in roads:
    i0 = r['i0']; m = len(r['s']); rs = raised[i0:i0+m]; keys = {i for i, _ in r['k']}
    if rs.any(): keep = list(range(m))
    else:
        keep = [0]; ls = LineString(r['co'])  # yksinkertaistus, liittymät säilyvät
        ks = sorted(keys | {0, m-1}); keep = []
        for a, b in zip(ks[:-1], ks[1:]):
            seg = LineString(r['co'][a:b+1]).simplify(.12); cs = {tuple(np.round(q, 4)) for q in seg.coords}
            keep += [i for i in range(a, b) if i == a or tuple(np.round(r['co'][i], 4)) in cs]
        keep.append(m-1)
    pos = {i: j for j, i in enumerate(keep)}
    o = dict(c=r['c'], p=enc(r['co'][keep]), v=r['v'], k=sum([[pos[i], cid.setdefault(c, len(cid))] for i, c in r['k']], []))
    if r['n']: o['n'] = r['n']
    if r['u']: o['u'] = 1
    if r['ow']: o['w'] = 1
    if rs.any():
        o['y'] = [int(round(v*100)) for v in R[i0:i0+m]]; o['b'] = [int(v) for v in isbr[i0:i0+m]]; 
    outr.append(o)
trees = [geo(x) for x in LA if x['class'] == 'tree']
towers = [[round(geo(x).x), round(geo(x).y), x['height'] or 40, int('mimics' in str(x['source_tags']))] for x in INF if x['class'] in ('communication_tower', 'mobile_phone_tower')]
data = dict(o=O, k=[KX, KZ], cell=CELL, x0=X0, z0=Z0, w=W, h=HH, wid=WID,
    g=base64.b64encode(np.round(G*100).astype('<u2').tobytes()).decode(), roads=outr, nn=len(cid),
    paths=[[t]+enc(l.coords) for t, l in paths], rail=[enc(l.coords) for l in rails],
    run=[[float(dict(x['source_tags']).get('width', 8))]+enc(geo(x).coords) for x in INF if x['class'] in ('runway', 'taxiway')],
    areas=[dict(t=t, r=[enc(p.exterior.coords)]+[enc(i.coords) for i in p.interiors if Polygon(i).area > 30]) for t, p in areas],
    ditch=[enc(q.coords) for x in WA if x['subtype'] == 'stream' for g in [geo(x).intersection(BB)] for q in getattr(g, 'geoms', [g]) if q.geom_type == 'LineString' and not q.is_empty],
    bld=[dict(t=b['t'], h=b['h'], p=enc(np.array(b['g'].exterior.coords)[:-1]), **({'o': b['ob']} if b['ob'] else {})) for b in bl],
    wt=[[round(g.centroid.x, 1), round(g.centroid.y, 1), round(math.sqrt(g.area/math.pi), 1)] for g in wt],
    tow=[t for t in towers if BB.contains(Point(*t[:2]))], sig=[[round(geo(x).x), round(geo(x).y)] for x in INF if x['class'] == 'traffic_signals'],
    pole=[[round(geo(x).x), round(geo(x).y)] for x in INF if x['class'] == 'power_tower' and BB.contains(geo(x))],
    bus=[[round(geo(x).x, 1), round(geo(x).y, 1)] for x in INF if x['class'] == 'bus_stop' and BB.contains(geo(x))],
    signs=signs, extra=extra, poi=poi)
json.dump(data, open(OUT, 'w'), separators=(',', ':'), ensure_ascii=False)
print({k: len(json.dumps(v)) for k, v in data.items()}, 'tiet', len(outr), 'talot', len(bl), collections.Counter(b['t'] for b in bl), 'nostettu', raised.sum(), 'max nosto', (R-prof).max())
