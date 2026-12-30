#!/usr/bin/env python3
"""Hakee Saka Nummelan myynnissä olevat autot saka.fistä tiedostoon ../autot.json.

Käyttää samaa julkista hakua kuin myymäläsivu https://saka.fi/fi/autoliike/nummela (24 autoa kerrallaan) ja noudattaa sivuston robots.txt-tiedoston
hakuväliä. Ei tarvitse lisäkirjastoja. Vanha lista jää voimaan, jos haku epäonnistuu.
"""
import json, sys, time, urllib.parse, urllib.request, pathlib, datetime

API = 'https://saka.fi/api/add-search'
ULOS = pathlib.Path(__file__).resolve().parent.parent / 'autot.json'

def hae(n):
    k = dict(customField=json.dumps({'fieldName': 'documentType', 'value': 'vehicle'}), filter=json.dumps({'and': [{'custom_fields.location_name': 'Nummela'}]}),
             lang='fi', limit=24, order='desc', page=n, sort='custom_fields.year_month_added', term='')
    q = urllib.request.Request(API + '?' + urllib.parse.urlencode(k), headers={'User-Agent': 'Mozilla/5.0 (compatible; nummela-ajot/1.0)', 'Accept': 'application/json'})
    with urllib.request.urlopen(q, timeout=40) as r: d = json.load(r)
    d = d.get('data', d)
    return {c['alkaliId']: c for c in (h.get('custom_fields', {}) for h in d['hits']) if c.get('alkaliId') and c.get('location_name') == 'Nummela'}, d.get('total_hits')

def num(v):
    try: return float(str(v).replace(',', '.').replace(' ', ''))
    except ValueError: return None

def kori(c):
    b = f"{c.get('body_type') or ''}".lower(); m = f"{c.get('make')} {c.get('model')}".lower(); L = num(c.get('length')) or 4400; H = num(c.get('height')) or 1480
    if 'lava' in b: return 'lava'
    if 'paketti' in f"{c.get('vehicle_type')}".lower() or 'paketti' in b: return 'paku'
    for k, v in (('farmari', 'farmari'), ('maasto', 'maasturi'), ('suv', 'maasturi'), ('crossover', 'maasturi'), ('tila-auto', 'tila'), ('coup', 'coupe'), ('avo', 'coupe'), ('cabrio', 'coupe'), ('porras', 'porras'), ('sedan', 'porras')):
        if k in b: return v
    if L < 3950: return 'pikku'
    return 'maasturi' if H > 1590 else 'viistopera'

VARIT = (('valko', 'valkoinen'), ('valkoinen', 'valkoinen'), ('must', 'musta'), ('hope', 'hopea'), ('harma', 'harmaa'), ('sini', 'sininen'), ('puna', 'punainen'), ('vihre', 'vihrea'), ('ruske', 'ruskea'), ('pronssi', 'ruskea'), ('beige', 'beige'), ('kulta', 'beige'), ('kelta', 'keltainen'), ('orans', 'oranssi'), ('viole', 'violetti'), ('lila', 'violetti'), ('turk', 'sininen'))
def vari(v): return next((k for a, k in VARIT if a in str(v or '').lower()), 'harmaa')

def main():
    kaikki = {}
    for n in range(1, 16):
        sivu, yht = hae(n); uudet = {k: v for k, v in sivu.items() if k not in kaikki}
        print('sivu', n, 'uusia', len(uudet), '/', yht)
        if not uudet: break
        kaikki.update(uudet); time.sleep(1.5)
    if '-v' in sys.argv: print(json.dumps(next(iter(kaikki.values())), ensure_ascii=False, indent=1)); print({k: sorted({str(c.get(k)) for c in kaikki.values()}) for k in ('body_type', 'color', 'fuel', 'fuel_type', 'drive', 'transmission', 'vehicle_type')})
    autot = []
    for i, c in kaikki.items():
        hinta = num(c.get('price')); mm = lambda k, a, b: (lambda v: round(v / 1000, 3) if v and a <= v <= b else None)(num(c.get(k)))
        a = dict(id=i, merkki=c.get('make'), malli=c.get('model'), versio=(c.get('type') or '').strip()[:60], vuosi=c.get('year_model'), km=c.get('mileage'), hinta=int(hinta) if hinta else None, kw=round(num(c.get('power_kw')) or 0) or None,
                 kayttovoima=c.get('fuel_type') or c.get('fuel'), vaihteisto=c.get('transmission'), neliveto='neli' in str(c.get('drive')).lower(), kori=kori(c), vari=vari(c.get('color')),
                 L=mm('length', 2500, 7000), W=mm('width', 1400, 2300), H=mm('height', 1000, 3000), url='https://saka.fi/fi/vaihtoauto/' + str(c.get('slug')).lower())
        autot.append({k: v for k, v in a.items() if v not in (None, False, '')})
    if yht and len(autot) < yht * .8: sys.exit(f'Saatiin vain {len(autot)} / {yht} autoa, vanhaa listaa ei korvata.')
    if len(autot) < 5: sys.exit(f'Löytyi vain {len(autot)} autoa, vanhaa listaa ei korvata.')
    autot.sort(key=lambda a: (a['merkki'], a['malli'], a.get('hinta', 0)))
    ULOS.write_text(json.dumps(dict(paivitetty=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), lahde='saka.fi', autot=autot), ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n{'), encoding='utf-8')
    print('autoja', len(autot))
if __name__ == '__main__': main()
