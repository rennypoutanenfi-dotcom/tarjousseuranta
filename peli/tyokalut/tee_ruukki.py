#!/usr/bin/env python3
"""Tekee Ruukin robotit -pelin kartan (ruukki/alue.json) Karkkilan ruukinalueesta.

Tarvitsee: pip install pyarrow numpy pillow shapely scipy. Aja ensin tyhjässä hakemistossa hae_aineisto.py:n
overture() rajauksella B = (24.17, 60.515, 24.25, 60.55), sitten tämä samassa hakemistossa.
Koordinaatit: metrejä ison hallin keskeltä, käännettynä 16,1 astetta, jotta hallit ovat akselien suuntaisia.
x kasvaa hallin poikki (itään päin), z hallin pituussuuntaan (etelään päin).
"""
import io, json, math, os, urllib.request
import numpy as np, pyarrow.parquet as pq
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, minimum_filter
from shapely import wkb
from shapely.affinity import rotate
from shapely.geometry import box, Polygon
import shapely

T = lambda n: pq.read_table(f'ov/{n}.parquet').to_pylist()
O = (24.203077147507905, 60.532318993560374); KULMA = -16.1
KX = 111320*math.cos(math.radians(O[1])); KZ = 111320
def P(b): return rotate(shapely.transform(wkb.loads(b), lambda c: np.c_[(c[:, 0]-O[0])*KX, -(c[:, 1]-O[1])*KZ]), KULMA, origin=(0, 0))
def takaisin(x, z):
    a = math.radians(-KULMA); return O[0]+(x*math.cos(a)-z*math.sin(a))/KX, O[1]-(x*math.sin(a)+z*math.cos(a))/KZ

B = box(-330, -330, 330, 330); L = lambda c, d=1: [round(float(v), d) for q in c for v in q[:2]]
def polyt(g, tol=.4, ala=20):
    g = g.buffer(0).intersection(B) if g.geom_type != 'LineString' else g.intersection(B)
    return [L(p.simplify(tol).exterior.coords[:-1]) for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > ala]

# korkeudet 6 m ruudukkoon
Z = 14; n = 2**Z; tx = lambda lo: (lo+180)/360*n; ty = lambda la: (1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
X0, Y0 = int(tx(24.18)), int(ty(60.545)); X1, Y1 = int(tx(24.225)), int(ty(60.52)); A = []
for y in range(Y0, Y1+1):
    r = []
    for x in range(X0, X1+1):
        f = f'dem_{Z}_{x}_{y}.png'
        if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png').read())
        a = np.asarray(Image.open(f).convert('RGB')).astype(float); r.append(a[..., 0]*256+a[..., 1]+a[..., 2]/256-32768)
    A.append(np.hstack(r))
A = np.vstack(A); C = 5; N = 133; X, Zz = np.meshgrid(-330+np.arange(N)*C, -330+np.arange(N)*C); lo, la = np.vectorize(takaisin)(X, Zz)
g = map_coordinates(A, [(np.vectorize(ty)(la)-Y0)*256-.5, (tx(lo)-X0)*256-.5], order=1)-86
g = gaussian_filter(minimum_filter(g, 5), 2)  # aineistossa rakennukset nostavat pintaa: pienin arvo ympäristöstä on maanpinta

# pelialue: käsin piirretty raja, josta joki on leikattu pois. Alueella maa viettää tasaisesti kohti jokea, joten hallien ovet ja lattiat ovat samassa tasossa.
VESI = shapely.union_all([P(r['geometry']).buffer(0) for r in T('water') if 'Poly' in P(r['geometry']).geom_type])
RAJA = Polygon([(-80, -22), (-70, -58), (-34, -88), (0, -116), (44, -140), (84, -136), (94, -114), (114, -98), (118, -60), (118, 20), (108, 46), (106, 71), (136, 74), (136, 100), (17, 100), (17, 118), (-14, 112), (-27, 98), (-30, 60), (-30, 34), (-36, 14), (-58, 2)]).difference(VESI.buffer(2.2)).buffer(-1).buffer(1)
RAJA = max(getattr(RAJA, 'geoms', [RAJA]), key=lambda q: q.area).simplify(.6)
pist = shapely.points(X, Zz); sm = lambda a, b, v: (lambda t: t*t*(3-2*t))(np.clip((v-a)/(b-a), 0, 1))
tasa = 4.6*sm(80, -125, Zz)-.3*sm(60, 110, Zz); m = sm(4, 45, shapely.distance(pist, RAJA)); g = tasa*(1-m)+np.maximum(g, -1)*m
v = shapely.distance(pist, VESI); g = np.where(v < 7, np.minimum(g, -3.4+(g+3.4)*sm(0, 7, v)), g)

ov = {'service': 5, 'parking_aisle': 5, 'driveway': 3.6}
tiet, polut = [], []
for r in T('segment'):
    if r['subtype'] != 'road': continue
    p = P(r['geometry'])
    if not p.intersects(B): continue
    for q in getattr(p.intersection(B), 'geoms', [p.intersection(B)]):
        if q.geom_type != 'LineString' or q.length < 3: continue
        if r['class'] in ('footway', 'path', 'cycleway', 'steps', 'track', 'pedestrian'): polut.append(L(q.simplify(.3).coords))
        else: tiet.append([ov.get(r['class'], 6.5)]+L(q.simplify(.2).coords))
talot = []
for r in T('building'):
    p = P(r['geometry'])
    if p.intersects(B) and p.area > 12: talot.append(dict(p=L(p.simplify(.5).exterior.coords[:-1]), a=round(p.area), h=r['height'], n=r['num_floors'], k=r['subtype'] or ''))
metsa = [q for t in ('land', 'land_use') for r in T(t) if r['class'] in ('forest', 'wood') for q in polyt(P(r['geometry']), 1)]
vesi = [q for r in T('water') if 'Poly' in P(r['geometry']).geom_type for q in polyt(P(r['geometry']), .5)]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ruukki', 'alue.json'); os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump(dict(r=330, c=C, n=N, g=[round(float(v), 2) for v in g.ravel()], raja=L(RAJA.exterior.coords[:-1]), talot=talot, tiet=tiet, polut=polut, metsa=metsa, vesi=vesi), open(out, 'w'), separators=(',', ':'))
print('koko', os.path.getsize(out), 'taloja', len(talot), 'teitä', len(tiet), 'polkuja', len(polut), 'metsiä', len(metsa), 'vesiä', len(vesi))
print('pelialue', round(RAJA.area), 'm2')
