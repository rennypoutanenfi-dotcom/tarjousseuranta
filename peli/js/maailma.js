// Nummelan maailma: maasto, tiet, talot, puut ja kyltit ruuduittain (400 m) auton ympärille.
import * as THREE from '../lib/three.module.min.js';
import { sävytä } from './efektit.js';

const RUUTU = 400;
const VARI = { metsa: '#55653a', niitty: '#8f9a55', nurmi: '#79974a', piha: '#849657', pelto: '#b5a765', sora: '#a09684', asf: '#75757a', vesi: '#53788f',
  kentta: '#5f9b4c', hiekka: '#cdbd93', kallio: '#98948c', park: '#66676c' };
const has = s => { let x = Math.sin(s * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const has2 = (a, b) => has(a * 0.731 + b * 1.917);
function satunnais(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function pura(a, alku = 0, s = 0.1) { // delta-koodattu desimetrilista -> Float32Array [x,z,x,z...]
  const o = new Float32Array(a.length - alku); let x = 0, z = 0;
  for (let i = alku, j = 0; i < a.length; i += 2, j += 2) { x += a[i]; z += a[i + 1]; o[j] = x * s; o[j + 1] = z * s; }
  return o;
}
const rajat = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; };

// Teiden leveys pelissä tieluokittain (m): pääväylät, kadut, pihatiet, parkkipaikan käytävät, tonttiliittymät ja metsätiet. Kartassa ovat oikeat leveydet (wid), jotka ovat driftaamiseen ahtaita.
const LEVEYS = [15, 13, 12, 10, 10, 9, 8, 6, 4, 4.5], LV = 8, VIIVA = .7; // LV = leveystaulukon väli tien suunnassa, VIIVA = reunaviivan etäisyys reunasta
export class Maailma {
  constructor(d, scene, { kevyt = false } = {}) {
    this.scene = scene; this.kevyt = kevyt; this.sade = kevyt ? 620 : 950;
    this.cell = d.cell; this.x0 = d.x0; this.z0 = d.z0; this.w = d.w; this.h = d.h;
    this.x1 = d.x0 + (d.w - 1) * d.cell; this.z1 = d.z0 + (d.h - 1) * d.cell;
    const b = atob(d.g), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    this.g = new Uint16Array(u.buffer);
    this.kyltit = d.signs; this.lisakyltit = d.extra; this.valot = d.sig;
    this.tiet = d.roads.map((r, i) => {
      const p = pura(r.p), n = p.length / 2, s = new Float32Array(n);
      for (let j = 1; j < n; j++) s[j] = s[j - 1] + Math.hypot(p[2 * j] - p[2 * j - 2], p[2 * j + 1] - p[2 * j - 1]);
      return { i, c: r.c, w: LEVEYS[r.c], n: r.n || '', u: !!r.u, ow: !!r.w, v: r.v, p, s, L: s[n - 1], y: r.y && r.y.map(q => q / 100), b: r.b, k: r.k, bb: rajat(p) };
    });
    this.tasaaTiet();
    this.solmut = Array.from({ length: d.nn }, () => []);
    for (const r of this.tiet) for (let j = 0; j < r.k.length; j += 2) this.solmut[r.k[j + 1]].push([r.i, r.k[j]]);
    this.aste = this.solmut.map(l => { let a = 0; for (const [ri, i] of l) { const r = this.tiet[ri]; if (r.c < 8) a += (i > 0 ? 1 : 0) + (i < r.p.length / 2 - 1 ? 1 : 0); } return a; });
    // tiehakemisto
    this.th = new Map();
    for (const r of this.tiet) for (let j = 0; j < r.p.length / 2 - 1; j++) {
      const m = 19, a = Math.floor((Math.min(r.p[2 * j], r.p[2 * j + 2]) - m) / 50), b2 = Math.floor((Math.max(r.p[2 * j], r.p[2 * j + 2]) + m) / 50);
      const c = Math.floor((Math.min(r.p[2 * j + 1], r.p[2 * j + 3]) - m) / 50), e = Math.floor((Math.max(r.p[2 * j + 1], r.p[2 * j + 3]) + m) / 50);
      for (let x = a; x <= b2; x++) for (let z = c; z <= e; z++) { const k = x * 4096 + z; if (!this.th.has(k)) this.th.set(k, []); this.th.get(k).push(r, j); }
    }
    this.alueet = d.areas.map(a => { const r = a.r.map(q => pura(q)); return { t: a.t, r, bb: rajat(r[0]) }; });
    this.polut = d.paths.map(q => { const p = pura(q, 1); return { t: q[0], p, bb: rajat(p) }; });
    this.radat = d.rail.map(q => { const p = pura(q); return { p, bb: rajat(p) }; });
    this.kiitoradat = d.run.map(q => { const p = pura(q, 1); return { w: q[0], p, bb: rajat(p) }; });
    this.ojat = d.ditch.map(q => { const p = pura(q); return { p, bb: rajat(p) }; });
    this.talot = d.bld.map((q, i) => { const p = pura(q.p); return { i, t: q.t, h: q.h, p, o: q.o, bb: rajat(p) }; });
    this.leveydet(d.wid); this.wt = d.wt; this.mastot = d.tow; this.pylvaat = d.pole; this.pysakit = d.bus;
    // jaottelu ruutuihin
    this.ruudut = new Map(); this.nx = Math.ceil((this.x1 - this.x0) / RUUTU); this.nz = Math.ceil((this.z1 - this.z0) / RUUTU);
    const sis = l => { for (const q of l) for (let a = Math.max(0, this.rx(q.bb[0] - 12)); a <= Math.min(this.nx - 1, this.rx(q.bb[2] + 12)); a++) for (let c = Math.max(0, this.rz(q.bb[1] - 12)); c <= Math.min(this.nz - 1, this.rz(q.bb[3] + 12)); c++) this.ruutu(a, c)[l.nimi].push(q); };
    for (const k of ['alueet', 'polut', 'radat', 'kiitoradat', 'ojat', 'talot', 'tiet']) { this[k].nimi = k; sis(this[k]); }
    this.seinat = new Map(); this.rungot = new Map(); this.materiaalit(); this.kaukomaa();
  }
  // Puolileveys r.l LV metrin välein. Tie kapenee loivasti talon kohdalla, mutta ei koskaan oikeaa leveyttään (wid) kapeammaksi.
  leveydet(wid) {
    for (const r of this.tiet) r.l = new Float32Array(Math.floor(r.L / LV) + 2).fill(r.w / 2);
    for (const r of this.tiet) if (r.ow && r.c < 5) for (let i = 0, j = 0; i < r.l.length; i++) { // vastakkaiset ajoradat kohtaavat puolivälissä niin, että reunaviivat osuvat päällekkäin
      const s = Math.min(r.L, i * LV); while (j < r.s.length - 2 && r.s[j + 1] < s) j++; const p = r.p, f = (s - r.s[j]) / (r.s[j + 1] - r.s[j] || 1), dx = p[2 * j + 2] - p[2 * j], dz = p[2 * j + 3] - p[2 * j + 1], L = Math.hypot(dx, dz) || 1e-6;
      this.muutTiet(r, p[2 * j] + dx * f, p[2 * j + 1] + dz * f, (o, k, t, d, ex, ez) => { if (o.ow && o.c < 5 && (dx * ex + dz * ez) / L < -.8) r.l[i] = Math.min(r.l[i], Math.max(wid[r.c] / 2, d / 2 + VIIVA)); });
    }
    const vara = 1.2, raja = (r, i, d) => { if (i >= 0 && i < r.l.length) r.l[i] = Math.min(r.l[i], Math.max(wid[r.c] / 2, d - vara)); };
    for (const t of this.talot) {
      const [x0, z0, x1, z1] = t.bb, q = t.p, n = q.length, nahty = new Set();
      for (let a = Math.floor(x0 / 50); a <= Math.floor(x1 / 50); a++) for (let b = Math.floor(z0 / 50); b <= Math.floor(z1 / 50); b++) { const l = this.th.get(a * 4096 + b) || []; for (let e = 0; e < l.length; e += 2) {
        const r = l[e], j = l[e + 1], p = r.p, u = r.w / 2 + vara, ax = p[2 * j], az = p[2 * j + 1], bx = p[2 * j + 2], bz = p[2 * j + 3]; if (Math.min(ax, bx) - u > x1 || Math.max(ax, bx) + u < x0 || Math.min(az, bz) - u > z1 || Math.max(az, bz) + u < z0 || nahty.has(r.i * 4096 + j)) continue; nahty.add(r.i * 4096 + j);
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-6; for (let i = 0; i < n; i += 2) { // talon nurkat tien suuntaan ja tien mittauskohdat seinään
          const f = Math.max(0, Math.min(1, ((q[i] - ax) * dx + (q[i + 1] - az) * dz) / L / L)), d = Math.hypot(q[i] - ax - dx * f, q[i + 1] - az - dz * f), k = Math.floor((r.s[j] + f * L) / LV); if (d < u) { raja(r, k, d); raja(r, k + 1, d); }
          const o = (i + 2) % n, sx = q[o] - q[i], sz = q[o + 1] - q[i + 1], S2 = sx * sx + sz * sz || 1e-6; for (let h = Math.ceil(r.s[j] / LV); h * LV <= r.s[j + 1]; h++) { const v = (h * LV - r.s[j]) / L, x = ax + dx * v - q[i], z = az + dz * v - q[i + 1], w = Math.max(0, Math.min(1, (x * sx + z * sz) / S2)), m = Math.hypot(x - sx * w, z - sz * w); if (m < u) raja(r, h, m); }
        }
      } }
    }
    const loivenna = r => { const l = r.l; for (let i = 1; i < l.length; i++) l[i] = Math.min(l[i], l[i - 1] + 1); for (let i = l.length - 2; i >= 0; i--) l[i] = Math.min(l[i], l[i + 1] + 1); }; this.tiet.forEach(loivenna);
    for (let y = 0; y < 3; y++) for (const l of this.solmut) for (const [ri, i] of l) { const r = this.tiet[ri], k = Math.round(r.s[i] / LV); for (const [e, h] of l) { const o = this.tiet[e], v = o.l[Math.round(o.s[h] / LV)] + .01; if (o.c === r.c && r.l[k] > v) { r.l[k] = v; loivenna(r); } } } // sama katu jatkuu liittymän yli samanlevyisenä
  }
  muutTiet(r, x, z, f) { // muiden teiden pätkät pisteen lähellä: tie, pätkä, kohta pätkällä, etäisyys ja suunta
    const l = this.th.get(Math.floor(x / 50) * 4096 + Math.floor(z / 50)) || []; for (let q = 0; q < l.length; q += 2) { const o = l[q], k = l[q + 1], p = o.p; if (o === r) continue; const ax = p[2 * k], az = p[2 * k + 1], ex = p[2 * k + 2] - ax, ez = p[2 * k + 3] - az, E = ex * ex + ez * ez || 1e-6, t = ((x - ax) * ex + (z - az) * ez) / E; if (t < 0 || t > 1) continue; f(o, k, t, Math.hypot(x - ax - ex * t, z - az - ez * t), ex / Math.sqrt(E), ez / Math.sqrt(E)); }
  }
  toisella(r, [x, y, z]) { let on = false; this.muutTiet(r, x, z, (o, k, t, d) => { if (!on && o.c < 5 && d < this.puoli(o, o.s[k] + (o.s[k + 1] - o.s[k]) * t) - VIIVA - .3 && Math.abs((o.y ? o.y[k] + (o.y[k + 1] - o.y[k]) * t : this.maa(x, z)) - y) < 1.5) on = true; }); return on; } // onko piste toisen tien ajoradalla
  puoli(r, s) { const i = Math.max(0, Math.min(r.l.length - 1.001, s / LV)), k = Math.floor(i); return r.l[k] + (r.l[k + 1] - r.l[k]) * (i - k); } // tien puolileveys kohdassa s
  rx(x) { return Math.floor((x - this.x0) / RUUTU); } rz(z) { return Math.floor((z - this.z0) / RUUTU); }
  ruutu(a, b) { const k = a * 64 + b; let r = this.ruudut.get(k); if (!r) this.ruudut.set(k, r = { a, b, x: this.x0 + a * RUUTU, z: this.z0 + b * RUUTU, alueet: [], polut: [], radat: [], kiitoradat: [], ojat: [], talot: [], tiet: [], ryhma: null }); return r; }

  // --- korkeus ja alusta ---
  // Korkeusaineiston kohina (20-40 cm aaltoja noin 30 m välein) nostaisi pyörät ilmaan moottoritiellä. Teiden kohdalla maasto suodatetaan
  // kuten tienrakennuksessa: mäet säilyvät, lyhyet aallot poistuvat. Tehdään ennen rakentamista, joten kuva ja fysiikka käyttävät samaa pintaa.
  tasaaTiet() {
    const { w, h, cell } = this, g = Float32Array.from(this.g), raaka = this.g, pn = new Float32Array(w * h), R = 5, W = []; let su = 0; for (let k = -R; k <= R; k++) { W.push(Math.exp(-k * k / (2 * 1.7 * 1.7))); su += W[k + R]; }
    const t = new Float32Array(w * h), raj = (v, m) => v < 0 ? 0 : v > m ? m : v; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let q = 0; for (let k = -R; k <= R; k++) q += raaka[j * w + raj(i + k, w - 1)] * W[k + R]; t[j * w + i] = q / su; }
    for (const r of this.tiet) { if (r.c > 7) continue; const s = r.w / 2 + 16, u = s + 32, n = Math.ceil(u / cell); for (let j = 0; j < r.s.length - 1; j++) { const ax = r.p[2 * j], az = r.p[2 * j + 1], bx = r.p[2 * j + 2] - ax, bz = r.p[2 * j + 3] - az, L2 = bx * bx + bz * bz || 1e-6, i0 = Math.max(0, Math.floor((Math.min(ax, ax + bx) - this.x0) / cell) - n), i1 = Math.min(w - 1, Math.ceil((Math.max(ax, ax + bx) - this.x0) / cell) + n), k0 = Math.max(0, Math.floor((Math.min(az, az + bz) - this.z0) / cell) - n), k1 = Math.min(h - 1, Math.ceil((Math.max(az, az + bz) - this.z0) / cell) + n);
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const x = this.x0 + i * cell - ax, z = this.z0 + k * cell - az, q = Math.max(0, Math.min(1, (x * bx + z * bz) / L2)), d = Math.hypot(x - bx * q, z - bz * q); if (d < u) { const p = d < s ? 1 : 1 - (d - s) / (u - s), v = p * p * (3 - 2 * p); if (v > pn[k * w + i]) pn[k * w + i] = v; } } } }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = pn[j * w + i]; if (!p) continue; let q = 0; for (let k = -R; k <= R; k++) q += t[raj(j + k, h - 1) * w + i] * W[k + R]; g[j * w + i] += (q / su - g[j * w + i]) * p; }
    // Penkereet ja sillat seuraavat päidensä uutta korkeutta
    const ennen = this.tiet.map(r => r.y && [0, r.s.length - 1].map(j => this.maa(r.p[2 * j], r.p[2 * j + 1]))); this.g = g; this.tiet.forEach((r, q) => { if (!r.y) return; const [a, b] = [0, r.s.length - 1].map((j, e) => this.maa(r.p[2 * j], r.p[2 * j + 1]) - ennen[q][e]); r.y = r.y.map((y, j) => y + a + (b - a) * r.s[j] / (r.L || 1)); });
  }
  maa(x, z) {
    let fx = (x - this.x0) / this.cell, fz = (z - this.z0) / this.cell;
    fx = Math.max(0, Math.min(this.w - 1.001, fx)); fz = Math.max(0, Math.min(this.h - 1.001, fz));
    const i = Math.floor(fx), j = Math.floor(fz), g = this.g, w = this.w; fx -= i; fz -= j;
    const a = g[j * w + i], b = g[j * w + i + 1], c = g[(j + 1) * w + i], d = g[(j + 1) * w + i + 1];
    return (fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz)) / 100;
  }
  // Palauttaa {y, tie, pinta}: korkein taso, jolle auto korkeudelta y0 yltää
  alla(x, z, y0, out = {}) {
    const m = this.maa(x, z), l = this.th.get(Math.floor(x / 50) * 4096 + Math.floor(z / 50)); let h = m, tie = null, kansi = null, td = 1e9, silta = false, ph = -1e9, ps = false, pk = null;
    // Saman tien pätkät ovat hakemistossa peräkkäin. Korkeus luetaan vain tien lähimmästä pätkästä, koska viereisen pätkän pää tekisi rampista portaikon.
    if (l) for (let q = 0; q < l.length;) {
      const r = l[q], p = r.p; let bd = 1e9, j = 0, t = 0, yli = 0; for (; q < l.length && l[q] === r; q += 2) {
        const k = l[q + 1], ax = p[2 * k], az = p[2 * k + 1], dx = p[2 * k + 2] - ax, dz = p[2 * k + 3] - az, L2 = dx * dx + dz * dz || 1e-6, u = ((x - ax) * dx + (z - az) * dz) / L2, v = u < 0 ? 0 : u > 1 ? 1 : u, d = Math.hypot(x - ax - dx * v, z - az - dz * v);
        if (d < bd) { bd = d; j = k; t = v; yli = (k === 0 && u < 0) || (k === p.length / 2 - 2 && u > 1) ? Math.abs(u - v) * Math.sqrt(L2) : 0; }
      }
      const d = bd; if (d > r.w / 2 + 11) continue; const hw = this.puoli(r, r.s[j] + (r.s[j + 1] - r.s[j]) * t);
      if (r.y) {
        const dy = r.y[j] + (r.y[j + 1] - r.y[j]) * t; let c = -1e9; const br = r.b[j] && r.b[j + 1];
        if (d <= hw + .5) c = dy; else if (!br) c = dy - (d - hw - .5) / 1.7;
        if (dy > y0 + 1.6) { if (d <= hw) continue; } else if (c <= y0 + 1.6) { if (yli > .05 && d <= hw + .5) { if (c > ph) { ph = c; ps = br; pk = r; } } else if (c > h) { h = c; silta = br; kansi = r; } } // tien pään yli menevä osa kelpaa vain, jos mikään tie ei jatku siitä
      }
      const e = d - hw; if (e < td) { td = e; tie = r; }
    }
    if (ph > h && !kansi) { h = ph; silta = ps; kansi = pk; }
    if (silta) { tie = kansi; td = -1; } out.y = h; out.tie = tie; out.et = td; out.silta = silta; out.pinta = td < .6 ? (tie.u ? 'sora' : 'asfaltti') : 'maa'; return out;
  }
  // Parkkipaikat ja kiitoradat ovat asfalttia, vaikka niissä ei ole tietä. Haku 50 m ruuduista.
  paallyste(x, z) {
    if (!this.paal) { const H = this.paal = new Map(), lisaa = (o, [x0, z0, x1, z1], w) => { for (let a = Math.floor((x0 - w) / 50); a <= Math.floor((x1 + w) / 50); a++) for (let b = Math.floor((z0 - w) / 50); b <= Math.floor((z1 + w) / 50); b++) { const k = a * 4096 + b; if (!H.has(k)) H.set(k, []); H.get(k).push(o); } }; for (const a of this.alueet) if (a.t === 'park') lisaa({ p: a.r[0], w: 0 }, a.bb, 0); for (const r of this.kiitoradat) lisaa(r, r.bb, r.w / 2); }
    for (const { p, w } of this.paal.get(Math.floor(x / 50) * 4096 + Math.floor(z / 50)) || []) { const n = p.length; if (w) { for (let j = 0; j < n - 2; j += 2) { const dx = p[j + 2] - p[j], dz = p[j + 3] - p[j + 1], t = Math.max(0, Math.min(1, ((x - p[j]) * dx + (z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - p[j] - dx * t, z - p[j + 1] - dz * t) < w / 2) return true; } } else { let c = false; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; if (c) return true; } }
    return false;
  }
  lahinTie(x, z, maxc = 7, R = 260) {
    let best = null;
    for (const r of this.tiet) {
      if (r.c > maxc || r.bb[0] - R > x || r.bb[2] + R < x || r.bb[1] - R > z || r.bb[3] + R < z) continue;
      for (let j = 0; j < r.p.length / 2 - 1; j++) {
        const p = r.p, ax = p[2 * j], az = p[2 * j + 1], dx = p[2 * j + 2] - ax, dz = p[2 * j + 3] - az, L = Math.hypot(dx, dz) || 1e-6, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L / L));
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (!best || d < best.d) best = { d, r, j, s: r.s[j] + L * t, x: ax + dx * t, z: az + dz * t, yaw: Math.atan2(dx, dz), y: r.y ? r.y[j] + (r.y[j + 1] - r.y[j]) * t : this.maa(ax + dx * t, az + dz * t) };
      }
    }
    return best;
  }

  // --- materiaalit ---
  materiaalit() {
    const T = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
    this.T = T; const rnd = satunnais(7);
    const asf = T(128, 128, (g, w, h) => { g.fillStyle = '#dedede'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = 196 + rnd() * 52 | 0; g.fillStyle = `rgba(${v},${v},${v},.6)`; g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); } });
    // karheuskartat (vihreä kanava): kiiltävät ja mattapintaiset kohdat
    const karheus = (pohja, haje, f) => T(256, 256, (g, w, h) => { const im = g.createImageData(w, h), a = satunnais(pohja * 7 | 0), r = Float32Array.from({ length: w * h }, a), k = (x, y, s) => { const X = x / s, Y = y / s, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, n = w / s, q = (a, b) => r[((b % n + n) % n) * 256 + (a % n + n) % n]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.max(0, Math.min(255, pohja + (k(x, y, 32) * .5 + k(x, y, 8) * .3 + r[y * 256 + x] * .2 - .5) * haje)); im.data.set([v, v, v, 255], (y * w + x) * 4); } g.putImageData(im, 0, 0); f?.(g, w, h); }, false);
    const kAsf = karheus(225, 90), kSeina = karheus(215, 80, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.5)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 4, h); }), kKatto = karheus(180, 120, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.45)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 6); }); this.kMaa = karheus(240, 40);
    this.mTie = new THREE.MeshStandardMaterial({ map: asf, roughnessMap: kAsf, vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
    this.mViiva = new THREE.MeshStandardMaterial({ color: '#e9e9e4', roughness: .8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -14 });
    this.mPenger = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    const lauta = T(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = `rgba(0,0,0,${.03 + rnd() * .06})`; g.fillRect(x, 0, 16, h); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, 0, 1.5, h); } });
    this.mSeina = new THREE.MeshStandardMaterial({ map: lauta, roughnessMap: kSeina, vertexColors: true, roughness: 1 });
    const tiili = T(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y, w, 2.5); g.fillStyle = `rgba(0,0,0,${rnd() * .08})`; g.fillRect(0, y, w, 16); } });
    this.mKatto = new THREE.MeshStandardMaterial({ map: tiili, roughnessMap: kKatto, vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    // aukot: 4 ruutua: ikkuna, ovi, autotallin ovi, näyteikkuna
    const lasi = (g, x, y, w, h) => { const q = g.createLinearGradient(x, y, x + w * .4, y + h); q.addColorStop(0, '#8ea9bb'); q.addColorStop(.5, '#3c5061'); q.addColorStop(1, '#26333f'); g.fillStyle = q; g.fillRect(x, y, w, h); };
    const piirra = (g, valo) => {
      const L = valo ? (a, x, y, w, h) => { a.fillStyle = '#ffd890'; a.fillRect(x, y, w, h); } : lasi, k = valo ? '#000' : '#f3f1ea';
      g.fillStyle = k; g.fillRect(0, 0, 512, 128); L(g, 12, 12, 48, 104); L(g, 68, 12, 48, 104);
      g.fillStyle = valo ? '#000' : '#5a4636'; g.fillRect(138, 10, 108, 118); L(g, 160, 24, 64, 34);
      g.fillStyle = valo ? '#000' : '#dcdcd8'; g.fillRect(262, 6, 116, 122); if (!valo) { g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 28; y < 128; y += 22) g.fillRect(262, y, 116, 3); }
      g.fillStyle = valo ? '#000' : '#4a4d52'; g.fillRect(384, 0, 128, 128); L(g, 390, 6, 116, 116); g.fillStyle = valo ? '#000' : '#4a4d52'; g.fillRect(446, 0, 4, 128);
    };
    this.mAukko = new THREE.MeshStandardMaterial({ map: T(512, 128, g => piirra(g)), emissiveMap: T(512, 128, g => piirra(g, 1)), emissive: '#ffffff', emissiveIntensity: 0, roughness: .12, metalness: .25, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.mPuu = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
    sävytä(this.mTie, 'tie'); sävytä(this.mSeina, 'seina'); sävytä(this.mKatto, 'katto'); sävytä(this.mPuu, 'puu'); this.mVesi = sävytä(new THREE.MeshStandardMaterial({ color: '#1d3a44', roughness: .08, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 'vesi');
    this.puug = [this.kuusi(), this.manty(), this.koivu()];
    this.mPerus = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
    const lt = new THREE.CylinderGeometry(.07, .11, 8, 6).translate(0, 4, 0), arm = new THREE.BoxGeometry(.09, .09, 1.7).translate(0, 7.95, .8), pää = new THREE.BoxGeometry(.28, .12, .6).translate(0, 7.93, 1.7);
    this.lamppug = yhdista([[lt, '#8d9296'], [arm, '#8d9296'], [pää, '#d9dcdf']]);
  }
  kuusi() { const a = []; a.push([new THREE.CylinderGeometry(.14, .2, 1.6, 5).translate(0, .8, 0), '#5b4836']); for (const [r, h, y, c] of [[2.2, 4.6, 3.2, '#2f4a2c'], [1.65, 4.2, 5.8, '#365332'], [1.0, 3.8, 8.4, '#3f5e38']]) a.push([new THREE.ConeGeometry(r, h, 7, 1, true).translate(0, y, 0), c]); return yhdista(a); }
  manty() { return yhdista([[new THREE.CylinderGeometry(.13, .24, 8.2, 5, 1, true).translate(0, 4.1, 0), '#a06a45'], [new THREE.IcosahedronGeometry(2.1, 0).scale(1, .72, 1).translate(.2, 8.8, 0), '#4b683e'], [new THREE.IcosahedronGeometry(1.5, 0).scale(1, .7, 1).translate(-.5, 10.3, .3), '#557446']]); }
  koivu() { return yhdista([[new THREE.CylinderGeometry(.1, .17, 5, 5, 1, true).translate(0, 2.5, 0), '#e4e2da'], [new THREE.IcosahedronGeometry(2, 0).scale(.95, 1.45, .95).translate(0, 6.2, 0), '#7c9c45'], [new THREE.IcosahedronGeometry(1.4, 0).scale(1, 1.3, 1).translate(.5, 8.1, .3), '#8bab50']]); }

  // --- maan pinnan piirto ---
  polku(g, p, sulje) { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (sulje) g.closePath(); }
  viivat(g, l, leveys, vari, dash) { g.lineCap = dash ? 'butt' : 'round'; g.lineJoin = 'round'; g.lineWidth = leveys; g.strokeStyle = vari; g.setLineDash(dash || []); g.beginPath(); for (const q of l) this.polku(g, q.p); g.stroke(); g.setLineDash([]); }
  piirraMaa(g, R, karkea) {
    g.fillStyle = '#87964f'; g.fillRect(-1e4, -1e4, 2e4, 2e4);
    for (const a of R.alueet) {
      g.beginPath(); for (const r of a.r) this.polku(g, r, true);
      g.fillStyle = a.t === 'pelto' ? ['#b9aa66', '#a3a75a', '#93a457', '#c2b072'][Math.floor(has2(a.bb[0], a.bb[1]) * 4)] : a.t === 'vesi' && !karkea && (a.bb[2] - a.bb[0]) * (a.bb[3] - a.bb[1]) >= 2500 ? '#7c7a55' : VARI[a.t]; g.fill('evenodd');
      if (a.t === 'vesi') { g.strokeStyle = '#8a8f68'; g.lineWidth = 2; g.stroke(); }
      if (a.t === 'kentta' && !karkea) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = .4; g.stroke(); }
      if (a.t === 'park' && !karkea) { g.save(); g.clip('evenodd'); this.viivat(g, R.tiet.filter(t => t.c === 7), 17, 'rgba(255,255,255,.75)', [.2, 2.45]); this.viivat(g, R.tiet.filter(t => t.c === 7), 6.5, VARI.park); g.restore(); }
    }
    this.viivat(g, R.ojat, 1.6, '#5d7a80'); this.viivat(g, R.polut.filter(p => p.t), 1.7, '#a3946f'); this.viivat(g, R.polut.filter(p => !p.t), 3, '#7b7c80');
    for (const k of R.kiitoradat) { this.viivat(g, [k], k.w, '#6d6e72'); if (k.w > 7.5 && !karkea) this.viivat(g, [k], .5, '#e8e8e8', [14, 12]); }
    if (R.radat.length) { this.viivat(g, R.radat, 4.4, '#8b8177'); this.viivat(g, R.radat, 2.6, '#584c42', [.35, .55]); for (const [w, c] of [[1.75, '#6f5a4a'], [1.35, '#7a7067']]) this.viivat(g, R.radat, w, c); this.viivat(g, R.radat, 1.3, '#584c42', [.35, .55]); }
    for (const r of R.tiet) if (!r.y) this.reunus(g, r, r.u ? .8 : 1.8, r.u ? '#9b8c6e' : r.c > 5 ? '#77787a' : '#8f8a72');
    if (karkea) for (const r of R.tiet) this.viivat(g, [r], r.w, r.u ? '#a08f6e' : '#606166');
    else { g.fillStyle = 'rgba(30,30,20,.34)'; g.strokeStyle = 'rgba(30,30,20,.2)'; g.lineWidth = 1.6; g.beginPath(); for (const t of R.talot) this.polku(g, t.p, true); g.fill(); g.stroke(); }
  }
  reunus(g, r, lisa, vari) { // tien piennar seuraa kavennuksia
    if (r.l.every(l => l > r.w / 2 - .3)) { this.viivat(g, [r], r.w + lisa, vari); return; } g.strokeStyle = vari; g.lineCap = 'round'; const p = r.p;
    for (let j = 0; j < r.s.length - 1; j++) { const L = r.s[j + 1] - r.s[j], m = Math.max(1, Math.ceil(L / LV)); for (let q = 0; q < m; q++) { const a = q / m, b = (q + 1) / m; g.lineWidth = 2 * Math.min(this.puoli(r, r.s[j] + L * a), this.puoli(r, r.s[j] + L * b)) + lisa; g.beginPath(); g.moveTo(p[2 * j] + (p[2 * j + 2] - p[2 * j]) * a, p[2 * j + 1] + (p[2 * j + 3] - p[2 * j + 1]) * a); g.lineTo(p[2 * j] + (p[2 * j + 2] - p[2 * j]) * b, p[2 * j + 1] + (p[2 * j + 3] - p[2 * j + 1]) * b); g.stroke(); } }
  }
  kaukomaa() { // koko kartan karkea maasto ja yleiskartta
    const s = this.kevyt ? .28 : .4, c = document.createElement('canvas'); c.width = (this.x1 - this.x0) * s; c.height = (this.z1 - this.z0) * s; const g = c.getContext('2d');
    g.setTransform(s, 0, 0, s, -this.x0 * s, -this.z0 * s); this.piirraMaa(g, this, true); g.fillStyle = '#c9b8a6'; g.beginPath(); for (const t of this.talot) this.polku(g, t.p, true); g.fill();
    this.kartta = c; this.kskaala = s;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const st = 5, nx = Math.floor((this.w - 1) / st), nz = Math.floor((this.h - 1) / st), geo = new THREE.PlaneGeometry(1, 1, nx, nz), P = geo.attributes.position;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = this.x0 + i * st * this.cell, z = this.z0 + j * st * this.cell; let m = 1e9; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) m = Math.min(m, this.maa(x + a * 25, z + b * 25)); P.setXYZ(j * (nx + 1) + i, x, m - 2.5, z); geo.attributes.uv.setXY(j * (nx + 1) + i, i / nx, 1 - j / nz); }
    geo.computeVertexNormals(); this.scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 1 })));
    this.jarvet = []; for (const a of this.alueet) { const [x0, z0, x1, z1] = a.bb; if (a.t !== 'vesi' || (x1 - x0) * (z1 - z0) < 2500) continue; const v = q => { const o = []; for (let i = 0; i < q.length - 2; i += 2) o.push(new THREE.Vector2(q[i], q[i + 1])); return o; }, k = a.r.map(v); let f; try { f = THREE.ShapeUtils.triangulateShape(k[0], k.slice(1)); } catch { continue; } const p = k.flat(), h = f.map(([i, j, l]) => this.maa((p[i].x + p[j].x + p[l].x) / 3, (p[i].y + p[j].y + p[l].y) / 3)).sort((a, b) => a - b), y = h[h.length >> 1] + .12, g = new THREE.BufferGeometry(), P = [], N = []; for (const q of p) { P.push(q.x, y, q.y); N.push(0, 1, 0); } const I = []; for (const [i, j, l] of f) { const s = (p[j].x - p[i].x) * (p[l].y - p[i].y) - (p[j].y - p[i].y) * (p[l].x - p[i].x); s > 0 ? I.push(i, l, j) : I.push(i, j, l); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const m = new THREE.Mesh(g, this.mVesi); m.receiveShadow = true; this.scene.add(m); this.jarvet.push({ y, bb: a.bb, m, iso: (x1 - x0) * (z1 - z0) > 2e5 }); }
    const ulko = new THREE.Mesh(new THREE.CircleGeometry(14000, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#66783f', roughness: 1 })); ulko.position.y = 46; this.scene.add(ulko);
  }

  // --- ruudun rakentaminen ---
  // Ruutu syntyy pienissä paloissa, jotta ajo ei nyi: jokainen yield on kohta, jossa työ voi jäädä odottamaan seuraavaa kuvaa.
  // yield true = uusi kappale tuli näkyviin ja siirtyy näytönohjaimelle, joten loput jätetään seuraavaan kuvaan.
  *rakenna(R) {
    const G = R.ryhma = new THREE.Group(), add = (geo, mat, v = true, o = false) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = v; m.castShadow = o; m.matrixAutoUpdate = false; G.add(m); return m; }; G.matrixAutoUpdate = false; this.scene.add(G);
    // maasto
    const res = this.kevyt ? 512 : 1024, c = document.createElement('canvas'); c.width = c.height = res; const g = c.getContext('2d'), s = res / RUUTU;
    g.setTransform(s, 0, 0, s, -R.x * s, -R.z * s); this.piirraMaa(g, R); yield;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.kevyt ? 4 : 12;
    const n = RUUTU / this.cell, pos = [], uv = [], ix = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = R.x + i * this.cell, z = R.z + j * this.cell; pos.push(x, this.maa(x, z), z); uv.push(i / n, 1 - j / n); if (i < n && j < n) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; ix.push(a, d, b, b, d, e); } } yield;
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); mg.setIndex(ix);
    const no = new Float32Array(pos.length); for (let q = 0; q < pos.length; q += 3) { const x = pos[q], z = pos[q + 2], a = this.maa(x - 12, z) - this.maa(x + 12, z), b = this.maa(x, z - 12) - this.maa(x, z + 12), l = Math.hypot(a, 24, b); no[q] = a / l; no[q + 1] = 24 / l; no[q + 2] = b / l; } mg.setAttribute('normal', new THREE.BufferAttribute(no, 3));
    const mm = sävytä(new THREE.MeshStandardMaterial({ map: tex, roughnessMap: this.kMaa, roughness: 1 }), 'maa');
    add(mg, mm).userData.oma = tex; yield true;
    yield* this.tiegeo(R, add); yield* this.talogeo(R, add); yield* this.puut(R, G); yield* this.kalusteet(R, G, add);
  }
  pura(R) {
    this.scene.remove(R.ryhma); R.ryhma.traverse(o => { if (o.isMesh) { if (!o.userData.jaettu) o.geometry.dispose(); if (o.userData.oma) { o.userData.oma.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); } }); R.ryhma = null; if (this.tyo?.R === R) this.tyo = null;
    for (const k of R.solut || []) for (const m of [this.seinat, this.rungot]) { const q = m.get(k)?.filter(e => e.R !== R); if (q) q.length ? m.set(k, q) : m.delete(k); } R.solut = null;
  }

  *tiegeo(R, add) {
    const t = uusi(), v = uusi(), e = uusi(), C = new THREE.Color(), D = new THREE.Color(); const x1 = R.x + RUUTU, z1 = R.z + RUUTU;
    const sisalla = (x, z) => x >= R.x && x < x1 && z >= R.z && z < z1;
    for (const r of R.tiet) {
      const p = r.p, n = p.length / 2, off = .06 + (9 - r.c) * .005; C.set(r.u ? '#a3916f' : r.c < 3 ? '#77777a' : r.c === 7 || r.c === 6 ? '#858587' : '#7f7f81');
      const nor = []; for (let j = 0; j < n; j++) { const a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1); let dx = p[2 * b] - p[2 * a], dz = p[2 * b + 1] - p[2 * a + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let k = 1; if (j && j < n - 1) { const ex = p[2 * j + 2] - p[2 * j], ez = p[2 * j + 3] - p[2 * j + 1], m = Math.hypot(ex, ez) || 1; k = Math.min(1.6, 1 / Math.max(.5, (ex * dx + ez * dz) / m)); } nor.push(-dz * k, dx * k); }
      const kork = (j, f, x, z) => { const m = this.maa(x, z); return (r.y ? Math.max(m, r.y[j] + (r.y[Math.min(n - 1, j + 1)] - r.y[j]) * f) : m) + off; };
      const piste = (j, f, o) => { const k = Math.min(n - 1, j + 1), x = p[2 * j] + (p[2 * k] - p[2 * j]) * f + (nor[2 * j] + (nor[2 * k] - nor[2 * j]) * f) * o, z = p[2 * j + 1] + (p[2 * k + 1] - p[2 * j + 1]) * f + (nor[2 * j + 1] + (nor[2 * k + 1] - nor[2 * j + 1]) * f) * o; return [x, kork(j, f, x, z), z]; };
      // liittymien läheisyys viivojen katkaisuun
      const ka = []; for (let q = 0; q < r.k.length; q += 2) if (this.aste[r.k[q + 1]] > 2) ka.push(r.s[r.k[q]]);
      const vapaa = s => ka.every(a => Math.abs(a - s) > 11);
      const kaista = (B, j, f0, f1, o0, o1, e0, e1, nosto, col) => { const a = piste(j, f0, o0), b = piste(j, f0, o1), c = piste(j, f1, e0), d = piste(j, f1, e1); for (const q of [a, b, c, d]) q[1] += nosto; const i = B.p.length / 3; B.p.push(...a, ...b, ...c, ...d); for (const q of [a, b, c, d]) { B.u.push(q[0] / 2, q[2] / 2); B.n.push(0, 1, 0); if (col) B.c.push(col.r, col.g, col.b); } B.i.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); };
      for (let j = 0; j < n - 1; j++) {
        const L = r.s[j + 1] - r.s[j]; if (L < .01) continue; const m = Math.max(1, Math.ceil(L / 4.5));
        for (let q = 0; q < m; q++) {
          const f0 = q / m, f1 = (q + 1) / m, mx = p[2 * j] + (p[2 * j + 2] - p[2 * j]) * (f0 + f1) / 2, mz = p[2 * j + 1] + (p[2 * j + 3] - p[2 * j + 1]) * (f0 + f1) / 2; if (!sisalla(mx, mz)) continue;
          const s0 = r.s[j] + L * f0, s1 = r.s[j] + L * f1, h0 = this.puoli(r, s0), h1 = this.puoli(r, s1); kaista(t, j, f0, f1, -h0, 0, -h1, 0, 0, C); kaista(t, j, f0, f1, 0, h0, 0, h1, 0, C);
          if (r.c < 3 && !r.u && vapaa(s0) && vapaa(s1)) {
            const jj = r.c === 0 ? 12 : 9, d0 = s0 % jj, a = s0 - d0; for (const b of [a, a + jj]) { const q0 = Math.max(s0, b), q1 = Math.min(s1, b + 3); if (q1 > q0 + .05 && !r.ow) kaista(v, j, (q0 - r.s[j]) / L, (q1 - r.s[j]) / L, -.08, .08, -.08, .08, .012); }
            if (r.c < 2) for (const o of [-1, 1]) { const a = o * (h0 - VIIVA), b = o * (h1 - VIIVA); if (!this.toisella(r, piste(j, (f0 + f1) / 2, (a + b) / 2))) kaista(v, j, f0, f1, a - .07, a + .07, b - .07, b + .07, .012); }
          }
          if (r.y) for (const sg of [-1, 1]) { // penger tai sillan reuna
            const br = r.b[j] && r.b[j + 1], a = piste(j, f0, sg * h0), b = piste(j, f1, sg * h1), nx = nor[2 * j] * sg, nz = nor[2 * j + 1] * sg, i = e.p.length / 3; let A, B2;
            if (br) { A = [a[0], a[1] - 1, a[2]]; B2 = [b[0], b[1] - 1, b[2]]; D.set('#a7a7a2'); }
            else { const u = q => { const h = q[1] - this.maa(q[0], q[2]), o = Math.max(.2, h * 1.7); const x = q[0] + nx * o, z = q[2] + nz * o; return [x, Math.min(q[1], this.maa(x, z)) - .1, z]; }; A = u(a); B2 = u(b); D.set('#7d8c4a'); }
            e.p.push(...a, ...b, ...A, ...B2); e.i.push(...(sg > 0 ? [i, i + 2, i + 1, i + 2, i + 3, i + 1] : [i, i + 1, i + 2, i + 2, i + 1, i + 3])); for (let k = 0; k < 4; k++) { e.c.push(D.r, D.g, D.b); e.n.push(br ? nx : nx * .5, br ? 0 : .86, br ? nz : nz * .5); }
            if (br) { D.set('#c4c8cb'); for (const [h0, h1] of [[.5, .62], [.95, 1.1]]) { const k = e.p.length / 3; e.p.push(a[0], a[1] + h0, a[2], b[0], b[1] + h0, b[2], a[0], a[1] + h1, a[2], b[0], b[1] + h1, b[2]); e.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); for (let w = 0; w < 4; w++) { e.c.push(D.r, D.g, D.b); e.n.push(nx, 0, nz); } } }
            if (sg > 0) { const alku = r.b[j] && !r.b[j - 1] && q === 0, loppu = r.b[j + 1] && !r.b[j + 2] && q === m - 1; // maatuet ja kannen alapinta
              const quad = (w, x, y, z, col) => { const k = e.p.length / 3; e.p.push(...w, ...x, ...y, ...z); e.i.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); D.set(col); for (let h = 0; h < 4; h++) { e.c.push(D.r, D.g, D.b); e.n.push(0, .5, .8); } };
              const a2 = piste(j, f0, -h0), b2 = piste(j, f1, -h1), al = (q, y) => [q[0], y, q[2]];
              if (br) quad(al(a, a[1] - 1), al(a2, a2[1] - 1), al(b, b[1] - 1), al(b2, b2[1] - 1), '#77787a');
              if (br && alku) quad(a, a2, al(a, this.maa(a[0], a[2]) - 1), al(a2, this.maa(a2[0], a2[2]) - 1), '#9b9b96'); if (br && loppu) quad(b, b2, al(b, this.maa(b[0], b[2]) - 1), al(b2, this.maa(b2[0], b2[2]) - 1), '#9b9b96'); }
          }
        }
      }
      for (const j of [0, n - 1]) if (sisalla(p[2 * j], p[2 * j + 1])) { const i = t.p.length / 3, y = r.y ? r.y[j] : null, hw = this.puoli(r, r.s[j]); for (let q = 0; q <= 12; q++) { const a = (q - 1) / 11 * Math.PI * 2, x = p[2 * j] + (q ? Math.cos(a) * hw : 0), z = p[2 * j + 1] + (q ? Math.sin(a) * hw : 0), m = this.maa(x, z); t.p.push(x, (y == null ? m : Math.max(y, m)) + off - .004, z); t.u.push(x / 2, z / 2); t.n.push(0, 1, 0); t.c.push(C.r, C.g, C.b); if (q > 1) t.i.push(i, i + q, i + q - 1); } }
      yield;
    }
    if (t.i.length) { add(tee(t), this.mTie); yield true; } if (v.i.length) { add(tee(v), this.mViiva); yield true; } if (e.i.length) { add(tee(e), this.mPenger, true, true); yield true; }
  }

  *talogeo(R, add) {
    const S = uusi(), K = uusi(), A = uusi(), c = new THREE.Color();
    const seinat = ['#efe9dc', '#ece2c6', '#e2c37c', '#8d3b2d', '#b9b9b2', '#94a3aa', '#a8694d', '#68686a', '#bcc4a8', '#f3f0e8', '#d9b48a'], katot = ['#46474c', '#8b4a39', '#3a3b3f', '#6a4a3c', '#5c5e63'];
    for (const b of R.talot) {
      const p = b.p, n = p.length / 2; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[2 * i] / n; cz += p[2 * i + 1] / n; }
      if (this.rx(cx) !== R.a || this.rz(cz) !== R.b) continue;
      const h1 = has(b.i), h2 = has(b.i + .37), y = this.maa(cx, cz) + .15, top = y + b.h, ala = y - 2.5; let ar = 0; for (let i = 0; i < n; i++) { const k = (i + 1) % n; ar += p[2 * i] * p[2 * k + 1] - p[2 * k] * p[2 * i + 1]; } const suunta = ar > 0 ? 1 : -1; ar = Math.abs(ar) / 2;
      const sv = b.t === 0 || b.t === 3 ? seinat[Math.floor(h1 * seinat.length)] : b.t === 1 ? ['#e6dcc6', '#c98f6b', '#e9e5da', '#d7c39a', '#b5785a'][Math.floor(h1 * 5)] : b.t === 7 ? '#f4f4f2' : b.t === 4 ? ['#b06a4c', '#e5dfd0', '#c9a37c'][Math.floor(h1 * 3)] : ['#d7d9da', '#a9b0b5', '#e6e4dc', '#7f8a93', '#c2b9a4', '#8c979f'][Math.floor(h1 * 6)];
      const kv = b.t === 0 || b.t === 3 ? katot[Math.floor(h2 * katot.length)] : '#5a5c60';
      const quad = (B, a, b2, d, e, no, col, u) => { const i = B.p.length / 3; B.p.push(...a, ...b2, ...d, ...e); B.i.push(i, i + 1, i + 2, i, i + 2, i + 3); for (let k = 0; k < 4; k++) { B.n.push(...no); if (B !== A) B.c.push(col.r, col.g, col.b); } B.u.push(...u); };
      const gab = !!b.o, reuna = b.t === 0 || b.t === 3 ? 0 : .5; let pisin = 0, pi = 0;
      for (let i = 0; i < n; i++) { const k = (i + 1) % n, L = Math.hypot(p[2 * k] - p[2 * i], p[2 * k + 1] - p[2 * i + 1]); if (L > pisin) { pisin = L; pi = i; } }
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n; let ax = p[2 * i], az = p[2 * i + 1], bx = p[2 * k], bz = p[2 * k + 1]; if (suunta > 0) [ax, az, bx, bz] = [bx, bz, ax, az];
        const L = Math.hypot(bx - ax, bz - az); if (L < .3) continue; const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx; // ulkonormaali
        if (b.t !== 6) this.lisaaSeina(R, ax, az, bx, bz, nx, nz, top); c.set(sv);
        if (b.t !== 6) quad(S, [ax, ala, az], [bx, ala, bz], [bx, top + reuna, bz], [ax, top + reuna, az], [nx, 0, nz], c, [0, 0, L / 2, 0, L / 2, (top - ala) / 2, 0, (top - ala) / 2]);
        else { c.set('#d8d8d4'); quad(S, [ax, top - .7, az], [bx, top - .7, bz], [bx, top, bz], [ax, top, az], [nx, 0, nz], c, [0, 0, 1, 0, 1, .3, 0, .3]); }
        const ye = Math.max(y - 3, Math.min(y + 1.5, this.maa((ax + bx) / 2 + nx, (az + bz) / 2 + nz) + .1)), aukko = (o, w, y0, h, t) => { const e = .05, m = o - w / 2, q = o + w / 2, X = s => ax + tx * s + nx * e, Z = s => az + tz * s + nz * e, u0 = t / 4 + .004, u1 = (t + 1) / 4 - .004; quad(A, [X(m), y0, Z(m)], [X(q), y0, Z(q)], [X(q), y0 + h, Z(q)], [X(m), y0 + h, Z(m)], [nx, 0, nz], c, [u0, .01, u1, .01, u1, .99, u0, .99]); };
        if (b.t === 7) { c.set('#d81f2a'); const o = .06; quad(S, [ax + nx * o, top - 1.1, az + nz * o], [bx + nx * o, top - 1.1, bz + nz * o], [bx + nx * o, top + .55, bz + nz * o], [ax + nx * o, top + .55, az + nz * o], [nx, 0, nz], c, [0, 0, 0, 0, 0, 0, 0, 0]); for (let s = 2.2; s < L - 2; s += 4) aukko(s, 3.6, ye + .2, 3.2, 3); }
        else if (b.t === 0) { const m = Math.floor(L / 3.1), fl = Math.max(1, Math.floor(b.h / 2.9)); for (let f = 0; f < fl; f++) for (let q = 0; q < m; q++) { const o = (q + .5) * L / m; if (f === 0 && i === pi && q === (m >> 1)) aukko(o, 1.1, fl > 1 ? y : ye, 2.15, 1); else if (has2(b.i + q, i + f * 7) > .22) aukko(o, 1.35, (fl > 1 ? y : Math.min(ye, y + .8)) + .95 + f * 2.9, 1.25, 0); } }
        else if (b.t === 1 || b.t === 4) { const m = Math.floor(L / 3.2), fl = Math.max(1, Math.floor(b.h / 3)); for (let f = 0; f < fl; f++) for (let q = 0; q < m; q++) { const o = (q + .5) * L / m; if (b.t === 1 && f === 0 && q % 4 === 2) aukko(o, 1.5, y, 2.3, 1); else aukko(o, b.t === 1 && q % 3 === 1 ? 2.5 : 1.7, y + .9 + f * 3, 1.5, b.t === 1 && q % 3 === 1 ? 3 : 0); } }
        else if (b.t === 2) { const m = Math.floor(L / 6); for (let q = 0; q < m; q++) { const z = has2(b.i + q, i), o = (q + .5) * L / m; if (z < .25) aukko(o, 3.4, ye, 3.2, 2); else if (z < .7) aukko(o, 4.6, ye + .3, 2.6, 3); } }
        else if (b.t === 3 && i === pi && ar > 14) { const o = L / 2; aukko(o, Math.min(L - .6, L > 5 ? 4.8 : 2.5), y - .1, 2.1, 2); }
      }
      c.set(kv);
      if (gab) {
        const [ox, oz, hl, hw, an] = b.o, u = [Math.cos(an), Math.sin(an)], w = [-u[1], u[0]], ov = b.t === 3 ? .25 : .55, k = b.t === 3 ? .38 : .5, H = hw * k, P = (a, d, yy) => [ox + u[0] * a + w[0] * d, yy, oz + u[1] * a + w[1] * d], el = top - ov * k, rl = Math.hypot(hw + ov, H + ov * k), ny = hw / Math.hypot(hw, H), nn = H / Math.hypot(hw, H);
        for (const sg of [-1, 1]) { const i = K.p.length / 3; K.p.push(...P(-hl - ov, sg * (hw + ov), el), ...P(hl + ov, sg * (hw + ov), el), ...P(hl + ov, 0, top + H), ...P(-hl - ov, 0, top + H)); K.i.push(...(sg < 0 ? [i, i + 2, i + 1, i, i + 3, i + 2] : [i, i + 1, i + 2, i, i + 2, i + 3])); for (let q = 0; q < 4; q++) { K.n.push(w[0] * sg * nn, ny, w[1] * sg * nn); K.c.push(c.r, c.g, c.b); } const U = hl / 1.2; K.u.push(0, 0, U, 0, U, rl / 1.4, 0, rl / 1.4); }
        c.set(sv); for (const sg of [-1, 1]) { const i = S.p.length / 3; S.p.push(...P(sg * hl, -hw, top), ...P(sg * hl, hw, top), ...P(sg * hl, 0, top + H)); S.i.push(...(sg > 0 ? [i, i + 2, i + 1] : [i, i + 1, i + 2])); for (let q = 0; q < 3; q++) { S.n.push(u[0] * sg, 0, u[1] * sg); S.c.push(c.r, c.g, c.b); } S.u.push(0, 0, hw, 0, hw / 2, H / 2); }
      } else {
        const v = []; for (let i = 0; i < n; i++) v.push(new THREE.Vector2(p[2 * i], p[2 * i + 1])); let f = []; try { f = THREE.ShapeUtils.triangulateShape(v, []); } catch { }
        const i = K.p.length / 3; for (const q of v) { K.p.push(q.x, top + .02, q.y); K.n.push(0, 1, 0); K.c.push(c.r, c.g, c.b); K.u.push(q.x / 9, q.y / 9); } for (const [a, d, e] of f) K.i.push(i + a, i + e, i + d);
      }
      yield;
    }
    if (S.i.length) { add(tee(S), this.mSeina, true, true); yield true; } if (K.i.length) { add(tee(K), this.mKatto, true, true); yield true; } if (A.i.length) { add(tee(A), this.mAukko, true); yield true; }
  }
  lisaaSeina(R, ax, az, bx, bz, nx, nz, top) { for (let a = Math.floor((Math.min(ax, bx) - 2) / 25); a <= Math.floor((Math.max(ax, bx) + 2) / 25); a++) for (let b = Math.floor((Math.min(az, bz) - 2) / 25); b <= Math.floor((Math.max(az, bz) + 2) / 25); b++) { const k = a * 8192 + b; (R.solut ||= new Set()).add(k); if (!this.seinat.has(k)) this.seinat.set(k, []); this.seinat.get(k).push({ R, ax, az, bx, bz, nx, nz, top }); } }
  lisaaRunko(R, x, z, r) { const k = Math.floor(x / 25) * 8192 + Math.floor(z / 25); (R.solut ||= new Set()).add(k); if (!this.rungot.has(k)) this.rungot.set(k, []); this.rungot.get(k).push({ R, x, z, r }); }

  *puut(R, G) {
    const N = 200, s = N / RUUTU, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(s, 0, 0, s, -R.x * s, -R.z * s); g.fillStyle = '#000020'; g.fillRect(R.x, R.z, RUUTU, RUUTU);
    for (const a of R.alueet) { g.beginPath(); for (const r of a.r) this.polku(g, r, true); g.fillStyle = a.t === 'metsa' ? '#f00' : a.t === 'piha' ? '#0f0' : a.t === 'niitty' || a.t === 'nurmi' ? '#0000a0' : '#000'; g.fill('evenodd'); }
    for (const r of R.tiet) this.viivat(g, [r], r.w + (r.y ? 24 : r.c < 2 ? 14 : 5), '#000'); this.viivat(g, R.polut, 4, '#000'); this.viivat(g, R.radat, 13, '#000'); this.viivat(g, R.kiitoradat, 60, '#000');
    g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineWidth = 5; g.beginPath(); for (const t of R.talot) this.polku(g, t.p, true); g.fill(); g.stroke();
    for (const k of this.kyltit) { g.beginPath(); g.arc(k.x, k.z, 22, 0, 7); g.fill(); }
    yield; const D = g.getImageData(0, 0, N, N).data, v = this.kevyt ? 15 : 11.5, L = [[], [], []], m = Math.ceil(RUUTU / v), M = new THREE.Matrix4(), q = new THREE.Quaternion(), ylos = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < m; i++, yield) for (let j = 0; j < m; j++) {
      const e = R.a * 1000 + i, f = R.b * 1000 + j, x = R.x + (i + .1 + .8 * has2(e, f)) * v, z = R.z + (j + .1 + .8 * has2(f + 5.5, e)) * v; if (x >= R.x + RUUTU || z >= R.z + RUUTU) continue;
      const o = (Math.floor((z - R.z) * s) * N + Math.floor((x - R.x) * s)) * 4, d = has2(e * 1.7, f + 3.1), t = D[o] > 128 ? .9 : D[o + 1] > 128 ? .13 : D[o + 2] > 100 ? .05 : D[o + 2] > 10 ? .12 : 0; if (d > t) continue;
      const metsa = D[o] > 128, l = has2(e + 9, f * 1.3), laji = metsa ? (l < .42 ? 0 : l < .8 ? 1 : 2) : (l < .15 ? 0 : l < .35 ? 1 : 2), k = (metsa ? .95 : .7) + has2(f, e + 2) * .65; q.setFromAxisAngle(ylos, d * 40);
      L[laji].push(M.compose(new THREE.Vector3(x, this.maa(x, z) - .1, z), q, new THREE.Vector3(k, k * (1 + l * .35), k)).clone()); this.lisaaRunko(R, x, z, .3 * k);
    }
    for (const [i, l] of L.entries()) { if (!l.length) continue; const im = new THREE.InstancedMesh(this.puug[i], this.mPuu, l.length), col = new THREE.Color(); l.forEach((a, j) => { im.setMatrixAt(j, a); const h = .82 + has(j + i * 99) * .36; im.setColorAt(j, col.setRGB(h, h, h * .95)); }); im.castShadow = !this.kevyt; im.userData.jaettu = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false; G.add(im); yield true; }
  }

  *kalusteet(R, G, add) {
    const sis = (x, z) => this.rx(x) === R.a && this.rz(z) === R.b, osat = [], M = new THREE.Matrix4(), l = [];
    // katuvalot
    for (const r of R.tiet) { if (r.u || r.c > 4 || !(r.c < 3 || r.v <= 50)) continue; const vali = r.c === 0 ? 48 : r.c < 3 ? 38 : 45; let j = 0; for (let s = vali * .4; s < r.L; s += vali) { while (r.s[j + 1] < s) j++; if (r.b && (r.b[j] || r.b[j + 1])) continue; const f = (s - r.s[j]) / (r.s[j + 1] - r.s[j]), dx = r.p[2 * j + 2] - r.p[2 * j], dz = r.p[2 * j + 3] - r.p[2 * j + 1], L = Math.hypot(dx, dz) || 1, hw = this.puoli(r, s), o = hw + (hw < r.w / 2 - .5 ? .9 : 1.5), x = r.p[2 * j] + dx * f - dz / L * o, z = r.p[2 * j + 1] + dz * f + dx / L * o; if (!sis(x, z)) continue; const a = this.alla(x, z, r.y ? r.y[j] : 1e3); if (a.et < .8) continue; l.push(M.makeRotationY(Math.atan2(dz, -dx)).setPosition(x, a.y - .1, z).clone()); this.lisaaRunko(R, x, z, .15); } yield; }
    if (l.length) { const im = new THREE.InstancedMesh(this.lamppug, this.mPerus, l.length); l.forEach((a, i) => im.setMatrixAt(i, a)); im.userData.jaettu = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false; G.add(im); yield true; }
    // kaupankyltit
    for (const k of [...this.kyltit, ...this.lisakyltit]) if (sis(k.x, k.z)) {
      const h = Math.min(2.1, k.w / k.t.length * 1.5), w = Math.min(k.w, k.t.length * h * .72 + h), y = this.maa(k.x, k.z), t = this.T(1024, 160, (g, W, H) => { g.fillStyle = k.b; g.fillRect(0, 0, W, H); g.fillStyle = k.f; g.font = '900 118px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(k.t).width; g.save(); g.translate(W / 2, H / 2 + 8); g.scale(Math.min(W * .88 / m, 3), 1); g.fillText(k.t, 0, 0); g.restore(); });
      const Mt = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .35, roughness: .5 }), saka = k.t === 'SAKA', ms = add(new THREE.PlaneGeometry(1, 1).scale(saka ? 9 : w, saka ? 2.6 : h, 1), Mt); ms.userData.oma = t; ms.position.set(k.x + Math.sin(k.a) * .25, y + k.h + (saka ? 1.2 : -h * .35), k.z + Math.cos(k.a) * .25); ms.rotation.y = k.a; ms.updateMatrix(); if (saka) ms.material.side = THREE.DoubleSide; yield true;
    }
    // vesitornit, mastot, pylväät, pysäkit
    const L = (g, x, z, c, y = this.maa(x, z)) => osat.push([g.translate(x, y, z), c]);
    this.wt.forEach(([x, z, r], i) => { if (!sis(x, z)) return; const H = i ? 27 : 20; L(new THREE.CylinderGeometry(r * .5, r * .55, H, 20).translate(0, H / 2, 0), x, z, '#cfcac0'); L(new THREE.CylinderGeometry(r * 1.05, r * .5, 5, 24).translate(0, H, 0), x, z, '#d9d5cb'); L(new THREE.CylinderGeometry(r * 1.05, r * 1.05, 5, 24).translate(0, H + 5, 0), x, z, '#e3dfd6'); for (let a = 0; a < 6.3; a += .5) this.lisaaRunko(R, x + Math.cos(a) * r * .5, z + Math.sin(a) * r * .5, .8); });
    for (const [x, z, h, puu] of this.mastot) if (sis(x, z)) { L(new THREE.CylinderGeometry(.35, .8, h, 6).translate(0, h / 2, 0), x, z, puu ? '#7a6248' : '#c9ccd0'); for (let y = h * .25; !puu && y < h; y += h * .25) L(new THREE.CylinderGeometry(.75, .8, h * .1, 6).translate(0, y, 0), x, z, '#c8452f'); this.lisaaRunko(R, x, z, 1); }
    for (const [x, z] of this.pylvaat) if (sis(x, z)) { for (const s of [-3, 3]) { L(new THREE.CylinderGeometry(.15, .25, 19, 5).translate(s, 9.5, 0), x, z, '#8d9296'); this.lisaaRunko(R, x + s, z, .3); } L(new THREE.BoxGeometry(14, .4, .4).translate(0, 17, 0), x, z, '#8d9296'); }
    for (const [x, z] of this.pysakit) if (sis(x, z)) { const t = this.lahinTie(x, z, 6, 30); if (!t) continue; const o = Math.max(t.d, this.puoli(t.r, t.s) + 1.6), d = t.d || 1, X = t.x + (x - t.x) / d * o, Z = t.z + (z - t.z) / d * o; L(new THREE.CylinderGeometry(.05, .05, 2.9, 5).translate(0, 1.45, 0), X, Z, '#8d9296'); L(new THREE.BoxGeometry(.55, .7, .08).rotateY(t.yaw).translate(0, 2.7, 0), X, Z, '#f2c200'); }
    for (const [vx, vz] of this.valot) if (sis(vx, vz)) { let o = 5; while (o < 14 && this.alla(vx + o, vz + o, 1e3).et < .8) o++; const x = vx + o, z = vz + o; L(new THREE.CylinderGeometry(.08, .1, 4, 6).translate(0, 2, 0), x, z, '#707478'); L(new THREE.BoxGeometry(.4, 1.1, .4).translate(0, 3.9, 0), x, z, '#1d1f21'); L(new THREE.BoxGeometry(.28, .28, .44).translate(0, 3.55, 0), x, z, '#23d160'); }
    if (osat.length) add(yhdista(osat), this.mPerus, true, true);
  }

  // Lataa ja poistaa ruutuja pisteen ympäriltä enintään ms millisekuntia kerrallaan. Palauttaa true, kun säteen sisällä on kaikki valmista.
  paivita(x, z, ms = 3, sade = this.sade) {
    const alku = performance.now(), matka = R => Math.hypot(Math.max(R.x - x, 0, x - R.x - RUUTU), Math.max(R.z - z, 0, z - R.z - RUUTU));
    for (const R of this.ruudut.values()) if (R.ryhma && matka(R) > this.sade + 250) { this.pura(R); break; }
    for (; ;) {
      if (!this.tyo) {
        let lahin = null, ld = sade; this.jono = 0; for (const R of this.ruudut.values()) if (!R.ryhma) { const d = matka(R); if (d < sade) this.jono++; if (d < ld) { ld = d; lahin = R; } }
        if (!lahin) return true; this.tyo = { R: lahin, osat: this.rakenna(lahin) };
      }
      const kiire = matka(this.tyo.R) < 120, t = this.tyo.osat.next(); if (t.done) this.tyo = null; // auton vieressä puuttuva ruutu (siirtymisen jälkeen) rakennetaan nopeasti
      if ((t.value && !kiire && ms < 10) || performance.now() - alku > (kiire ? Math.max(ms, 24) : ms)) return false;
    }
  }
}
const uusi = () => ({ p: [], n: [], u: [], c: [], i: [] });
function tee(b) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); if (b.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); if (b.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); return g; }
export function yhdista(osat) { // [geometria, väri] -> yksi geometria kärkiväreillä
  const P = [], N = [], C = [], c = new THREE.Color(); for (let [g, v] of osat) { if (g.index) g = g.toNonIndexed(); c.set(v); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
