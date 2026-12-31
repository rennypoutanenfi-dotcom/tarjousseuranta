// Kisat: radat, vastustajat, sijoitus ja tulos. Ei grafiikkaa.
import { tasoita } from './reitti.js'; import { VAUHTI } from '../js/ajo.js';
const rajaa = (v, a, b) => v < a ? a : v > b ? b : v, kulma = d => Math.atan2(Math.sin(d), Math.cos(d));
// Auton tehopainosuhde (hv/tonni) ajomallin kertoimiksi. Erot on tasattu, jotta pikkuautollakin on hauska ajaa.
export function suorKertoimet(s) { const t = Math.pow(s.pw / 224, .62); return { teho: t, veto: rajaa(Math.pow(t, .55), .6, 1.22), vmax: rajaa(Math.pow(t, .36), .72, 1.22), pito: rajaa(.6 + s.pito * .4, .85, 1.22), jarru: s.jarru }; }
export const LUOKKARAHA = { D: 700, C: 1300, B: 2600, A: 5200, S: 10000 }, LUOKKAPW = { D: 95, C: 140, B: 205, A: 290, S: 400 };
export const KISAT = [
  { id: 'veto', nimi: 'Kiihdytys 400 m', paikka: 'kentta', teksti: 'Kaksi autoa, yksi suora. Lentokentän kiitorata.', vastus: 1, k: .7, veto: 400 },
  { id: 'kentta', nimi: 'Kenttärata', paikka: 'kentta', teksti: 'Kaksi kierrosta kiitoradalla ja rullausteillä.', vastus: 5, k: 1.2, kierros: 2 },
  { id: 'katu', nimi: 'Kuoppanummen katurata', paikka: 'keskusta', teksti: 'Kaksi kierrosta oman liikkeesi ympäri.', vastus: 5, k: 1.3, kierros: 2 },
  { id: 'maantie', nimi: 'Maantiesprintti', paikka: 'keskusta', teksti: 'Keskustasta pohjoiseen ilman paluuta.', vastus: 5, k: 1.5 }
];
export const palkinto = (k, luokka, sija) => Math.round(LUOKKARAHA[luokka] * k.k * ([1, .5, .25][sija - 1] || 0) / 10) * 10, maksu = (k, luokka) => Math.round(LUOKKARAHA[luokka] * k.k * .12 / 10) * 10;
// Radan pisteet kartalta. kohdat = [x,z] välipisteet tieverkossa
export const KATU = [[-57, -150], [112, -143], [185, -380], [250, -612], [70, -712], [-24, -638], [-50, -400], [-57, -150]], MAANTIE = [[128, 372], [-57, 120], [112, -143], [250, -612], [-24, -700], [-60, -1000], [-180, -1330], [180, -1900]];
export function rata(k, m, reitit) {
  if (k.veto) { const q = kiitorata(m); return tasoita([[q.x + q.dx * 30, q.z + q.dz * 30], [q.x + q.dx * (60 + k.veto), q.z + q.dz * (60 + k.veto)], [q.x + q.dx * (420 + k.veto), q.z + q.dz * (420 + k.veto)]], 6, false, 0); }
  if (k.id === 'kentta') return tasoita([[-1420, 137], [-1740, 507], [-2090, 916], [-2160, 998], [-2139, 1032], [-2118, 1038], [-2099, 1027], [-2087, 1015], [-1830, 696], [-1704, 539], [-1470, 260], [-1362, 121], [-1353, 104], [-1372, 84]], 6, true, 7);
  return tasoita(reitit.kautta(k.id === 'katu' ? KATU : MAANTIE, { maxc: 4, vaista: .1, suunta: false }), 6, !!k.kierros, 7);
}
export function kiitorata(m) { const r = m.kiitoradat.reduce((a, b) => b.w > a.w ? b : a), p = r.p, n = p.length, L = Math.hypot(p[n - 2] - p[0], p[n - 1] - p[1]); return { x: p[0], z: p[1], dx: (p[n - 2] - p[0]) / L, dz: (p[n - 1] - p[1]) / L, L, w: r.w }; }

export class Kisa {
  // o: {k: kisa, rata: pisteet, luokka, kert: pelaajan kertoimet, ahdas: radan puolileveys, r}
  constructor(o) {
    Object.assign(this, o); const P = this.rata, n = P.length; this.r ||= Math.random; this.kier = this.k.kierros || 1; this.silmukka = !!this.k.kierros; this.s = new Float64Array(n + 1); for (let i = 1; i <= n; i++) { const a = P[i - 1], b = P[i % n]; this.s[i] = this.s[i - 1] + (i === n && !this.silmukka ? 0 : Math.hypot(b[0] - a[0], b[1] - a[1])); } this.L = this.s[this.silmukka ? n : n - 1]; this.matka = this.k.veto ? this.k.veto : this.silmukka ? this.L * this.kier : this.L - 25; this.alku = this.silmukka ? 0 : 20;
    const kv = i => { const h = 3, a = P[(i - h + n) % n], b = P[i], c = P[(i + h) % n]; if (!this.silmukka && (i < h || i >= n - h)) return 0; const A = Math.hypot(b[0] - a[0], b[1] - a[1]), B = Math.hypot(c[0] - b[0], c[1] - b[1]), C = Math.hypot(c[0] - a[0], c[1] - a[1]), t = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); return 2 * t / (A * B * C || 1); }; this.kv = Array.from({ length: n }, (_, i) => kv(i));
    this.aika = 0; this.laht = 3.6; this.ohi = false; this.pel = { s: 0, i: 0, ed: 0, kierros: 0, off: 0 }; const pw = LUOKKAPW[this.luokka], taso = [1.03, .99, .95, .91, .87]; this.v = Array.from({ length: this.k.vastus }, (_, i) => { const kyky = (this.k.vastus === 1 ? .98 : taso[i]) * (.985 + .03 * this.r()), g = suorKertoimet({ pw: this.pwP ? this.pwP * .55 + pw * .45 : pw, pito: 1.02, jarru: 1 }); return { i, kyky, g, s: 0, v: 0, x: 0, z: 0, y: 0, yaw: 0, sx: 0, sz: 0, o: 0, valmis: 0, profiili: this.profiili(g, kyky), virhe: 3 + this.r() * 12, hid: 0 }; });
    const paikat = [...this.v.map(a => a), null], N = paikat.length; paikat.forEach((a, i) => { const s = this.k.veto ? 0 : (N - 1 - i) * 7, sivu = this.k.veto ? (i ? -2.4 : 2.4) : (i & 1 ? 1.9 : -1.9); if (a) { a.s = s + this.alku; a.o = a.kaista = sivu; Object.assign(a, this.kohta(a.s, a.o)); a.y = null; } else this.lahto = { ...this.kohta(s + this.alku, sivu), s: s + this.alku }; }); this.pel.s = this.lahto.s; this.pel.i = this.idx(this.lahto.s);
  }
  idx(s) { let a = 0, b = this.rata.length - 1; while (a < b) { const c = a + b + 1 >> 1; if (this.s[c] <= s) a = c; else b = c - 1; } return a; }
  kohta(s, o = 0) { const n = this.rata.length; if (this.silmukka) s = (s % this.L + this.L) % this.L; else s = rajaa(s, 0, this.L - .01); const i = this.idx(s), a = this.rata[i], b = this.rata[(i + 1) % n], d = this.s[i + 1] - this.s[i] || 1, f = (s - this.s[i]) / d, dx = (b[0] - a[0]) / d, dz = (b[1] - a[1]) / d; return { x: a[0] + (b[0] - a[0]) * f - dz * o, z: a[1] + (b[1] - a[1]) * f + dx * o, yaw: Math.atan2(dx, dz), i }; } // o > 0 = oikealla
  // Suurin nopeus radan joka kohdassa: kaarteen pito ja jarrutusmatka
  profiili(g, kyky) { const n = this.rata.length, v = this.kv.map(k => Math.min(58 * g.vmax, Math.sqrt(8.4 * g.pito * kyky * kyky / Math.max(k, 1e-4)))); for (let y = 0; y < 2; y++) for (let i = n - 1; i >= 0; i--) { if (!this.silmukka && i === n - 1) continue; const d = this.s[i + 1] - this.s[i], w = v[(i + 1) % n]; v[i] = Math.min(v[i], Math.sqrt(w * w + 2 * 7.2 * d)); } return v; }
  // ajo = pelaajan auto {x,z,yaw,vx,vz,y,isku}
  paivita(dt, ajo, maa) {
    if (this.laht > 0) { this.laht -= dt; if (this.laht > 0) { this.jarjesta(); return; } } this.aika += dt; const T = dt * VAUHTI; this.seuraa(dt, ajo);
    for (const a of this.v) {
      const p = this.kohta(a.s, a.o), raja = a.profiili[p.i]; a.virhe -= dt; if (a.virhe < 0) { a.virhe = 8 + this.r() * 16; a.hid = .5 + this.r() * .8; } if (a.hid > 0) a.hid -= dt; let tav = raja * (a.hid > 0 ? .86 : 1), vaist = null;
      const matkaP = this.pelMatka - (a.s - this.alku); tav *= 1 + rajaa(matkaP / 900, -.09, .07); // pelaaja kaukana edessä tai takana: ero tasoittuu vähän
      for (const b of [...this.v, ajo]) { if (b === a) continue; const dx = b.x - a.x, dz = b.z - a.z, fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), e = dx * fx + dz * fz, q = -dx * fz + dz * fx; const bv = b === ajo ? Math.hypot(b.vx, b.vz) : b.v; if (e > 0 && e < 9 + a.v * .5 && Math.abs(q) < 2.1) { if (e < 6.5) tav = Math.min(tav, bv * .97); vaist = q > 0 ? -1 : 1; } }
      a.kaista = rajaa(vaist ? a.kaista + vaist * dt * 5 : a.kaista + ((a.i & 1 ? 1.4 : -1.4) - a.kaista) * dt * .4, -this.ahdas, this.ahdas); a.o += rajaa(a.kaista - a.o, -3.2 * dt, 3.2 * dt); if (a.valmis) tav = Math.min(tav, 14);
      const kiiht = Math.min(8.6 * a.g.veto, 165 * a.g.teho / Math.max(1, a.v)) * a.kyky - .4 - .00065 * a.v * a.v; a.v += rajaa(tav - a.v, -9.5 * T, kiiht * T); a.v = Math.max(0, a.v); a.s += a.v * T; const q = this.kohta(a.s, a.o), k = Math.min(1, dt * 9); a.sx *= 1 - dt * 3; a.sz *= 1 - dt * 3; const ox = a.x, oz = a.z; a.x += (q.x - a.x) * k + a.sx * dt; a.z += (q.z - a.z) * k + a.sz * dt; const vk = Math.hypot(a.x - ox, a.z - oz) > .02 ? Math.atan2(a.x - ox, a.z - oz) : q.yaw; a.yaw += kulma((Math.abs(kulma(vk - q.yaw)) < .5 ? vk : q.yaw) - a.yaw) * Math.min(1, dt * 7); a.y = maa(a.x, a.z, a.y);
      const e = Math.hypot(a.x - ajo.x, a.z - ajo.z); if (e < 6) for (const n of [1.3, -1.3]) for (const u of [1.3, -1.3]) { const dx = ajo.x + Math.sin(ajo.yaw) * n - a.x - Math.sin(a.yaw) * u, dz = ajo.z + Math.cos(ajo.yaw) * n - a.z - Math.cos(a.yaw) * u, d = Math.hypot(dx, dz); if (d < 1.85 && d > .01) { const nx = dx / d, nz = dz / d, w = 1.85 - d, vn = (ajo.vx - Math.sin(a.yaw) * a.v) * nx + (ajo.vz - Math.cos(a.yaw) * a.v) * nz; ajo.x += nx * w * .5; ajo.z += nz * w * .5; a.x -= nx * w * .5; a.z -= nz * w * .5; if (vn < 0) { ajo.vx -= nx * vn * .55; ajo.vz -= nz * vn * .55; a.sx += nx * vn * .6; a.sz += nz * vn * .6; a.v *= .9; ajo.isku = Math.max(ajo.isku || 0, -vn * .7); } } }
      if (!a.valmis && a.s - this.alku >= this.matka) a.valmis = this.aika;
    }
    if (!this.pel.valmis && this.pelMatka >= this.matka) this.pel.valmis = this.aika; this.jarjesta();
  }
  // Pelaajan edistyminen: lähin radan piste edellisen läheltä, joten oikaisu ei hyppää eteenpäin
  seuraa(dt, ajo) {
    const p = this.pel, n = this.rata.length; let b = 1e9, bi = p.i; for (let d = -6; d <= 14; d++) { let i = p.i + d; if (this.silmukka) i = (i + n) % n; else if (i < 0 || i >= n) continue; const e = Math.hypot(this.rata[i][0] - ajo.x, this.rata[i][1] - ajo.z); if (e < b) { b = e; bi = i; } }
    p.et = b; if (b < 30) { if (this.silmukka && p.i > n * .8 && bi < n * .2) p.kierros++; else if (this.silmukka && p.i < n * .2 && bi > n * .8) p.kierros--; p.i = bi; const a = this.rata[bi], c = this.rata[(bi + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; p.s = this.s[bi] + rajaa(((ajo.x - a[0]) * (c[0] - a[0]) + (ajo.z - a[1]) * (c[1] - a[1])) / L, -L, L); p.off = 0; } else p.off += dt; const t = this.rata[p.i], u = this.rata[(p.i + 1) % n]; p.vaara = Math.cos(ajo.yaw - Math.atan2(u[0] - t[0], u[1] - t[1])) < -.4 && Math.hypot(ajo.vx, ajo.vz) > 5;
  }
  get pelMatka() { return this.pel.s - this.alku + this.pel.kierros * this.L; }
  jarjesta() { const p = this.pel, m = this.pelMatka; this.sija = 1 + this.v.filter(a => p.valmis ? a.valmis && a.valmis < p.valmis : a.valmis || a.s - this.alku > m).length; }
  get kierros() { return Math.min(this.kier, Math.max(1, this.pel.kierros + 1)); }
  palautus() { const q = this.kohta(this.pel.s, 0); return q; }
}
