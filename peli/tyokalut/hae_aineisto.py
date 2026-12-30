#!/usr/bin/env python3
"""Hakee kartan lähtöaineiston nykyiseen hakemistoon: ov/*.parquet (Overture Maps) ja dem.npy (Terrain Tiles).

Tarvitsee: pip install pyarrow numpy pillow
Overture säilyttää vain uusimmat julkaisut: vaihda JULKAISU tarvittaessa.
"""
import os, io, sys, urllib.request, concurrent.futures as cf
from urllib.parse import urlparse
import numpy as np, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq, pyarrow.fs as fs
from PIL import Image

JULKAISU = '2026-12-16.0'; B = (24.27, 60.303, 24.385, 60.367)
OSAT = ['transportation/segment', 'buildings/building', 'base/land_use', 'base/water', 'base/land', 'base/infrastructure', 'places/place']

def overture(osa):
    opt = dict(anonymous=True, region='us-west-2'); v = os.environ.get('HTTPS_PROXY')
    if v:
        p = urlparse(v); opt['proxy_options'] = {k: x for k, x in dict(scheme='http', host=p.hostname, port=p.port, username=p.username, password=p.password).items() if x}
    if os.environ.get('SSL_CERT_FILE'): opt['tls_ca_file_path'] = os.environ['SSL_CERT_FILE']
    th, ty = osa.split('/'); b = lambda k: pc.field('bbox', k)
    d = ds.dataset(f'overturemaps-us-west-2/release/{JULKAISU}/theme={th}/type={ty}/', filesystem=fs.S3FileSystem(**opt), format='parquet')
    t = d.to_table(filter=(b('xmin') < B[2]) & (b('xmax') > B[0]) & (b('ymin') < B[3]) & (b('ymax') > B[1]))
    pq.write_table(t, f'ov/{ty}.parquet'); print(ty, t.num_rows)

def laatta(a):
    with urllib.request.urlopen('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/%d/%d.png' % a) as r: return a, np.asarray(Image.open(io.BytesIO(r.read())).convert('RGB')).astype(float)

if __name__ == '__main__':
    os.makedirs('ov', exist_ok=True)
    with cf.ThreadPoolExecutor(8) as ex:
        L = dict(ex.map(laatta, [(x, y) for x in range(4648, 4652) for y in range(2362, 2366)]))
        A = np.vstack([np.hstack([L[x, y] for x in range(4648, 4652)]) for y in range(2362, 2366)])
        np.save('dem.npy', A[..., 0]*256+A[..., 1]+A[..., 2]/256-32768)
        list(ex.map(overture, sys.argv[1:] or OSAT))
