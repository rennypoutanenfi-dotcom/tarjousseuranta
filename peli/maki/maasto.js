// Mäkikarpaasin radat: korkeuskäyrä, kolikot ja bensakanisterit. Sama rata on aina samanlainen, joten ennätykset ovat vertailukelpoisia.
import { siemen } from '../yhteinen/apu.js';
const DX = .4, X0 = 60, pehmea = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const sattuma = (s, i) => { let t = Math.imul(i ^ s * 7919, 0x9E3779B1); t = Math.imul(t ^ t >>> 15, 0x85EBCA6B); t = Math.imul(t ^ t >>> 13, 0xC2B2AE35); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
// Pehmeä kohina välillä −1…1
export const kohina = (s, x) => { const i = Math.floor(x), f = x - i, a = sattuma(s, i) * 2 - 1, b = sattuma(s, i + 1) * 2 - 1; return a + (b - a) * f * f * f * (f * (6 * f - 15) + 10); };
// Muoto: kohinakerrokset [aallonpituus m, korkeus m, kasvu kilometrillä]
export const RADAT = [
  { id: 'harju', nimi: 'Nummenharju', hinta: 0, s: 11, g: 10.5, pito: 1, kuvaus: 'Pehmeitä mäkiä mäntymetsässä', kerrokset: [[150, 9, 4], [44, 4.6, 4.4], [16, 1.55, 2.2], [6, .1, .28]], raha: 1, bensa: 1 },
  { id: 'monttu', nimi: 'Soramonttu', hinta: 4500, s: 29, g: 10.5, pito: .9, kuvaus: 'Penkereitä ja töyssyjä', kerrokset: [[120, 8, 3], [36, 3, 3.6], [13, .9, 1.7], [4.5, .1, .22]], porras: 2.2, raha: 1.35, bensa: .85 },
  { id: 'tunturi', nimi: 'Talvitunturi', hinta: 14000, s: 43, g: 10.5, pito: .58, kuvaus: 'Liukasta lunta, pitkiä nousuja', kerrokset: [[190, 15, 5], [54, 4.6, 4.6], [19, 1.2, 1.8], [7, .07, .2]], raha: 1.8, bensa: 1 },
  { id: 'kuu', nimi: 'Kuu', hinta: 30000, s: 71, g: 3.6, pito: .8, kuvaus: 'Kevyt painovoima, kraattereita', kerrokset: [[130, 7, 4], [42, 3, 3.4], [15, .7, 1.6], [6, .05, .16]], kraatteri: true, raha: 2.4, bensa: .62 }
];
export const TASOT = [100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5000, 6500, 8000, 10000];
export const palkkio = i => 80 + i * 70 + i * i * 25;

export class Maasto {
  constructor(r) { this.r = r; this.h = []; this.tav = []; this.lohko = 0; this.bx = 85; }
  laske(x) {
    const { r } = this, k = 1.25 * (1 - Math.exp(-Math.max(0, x) / 1000)), m = pehmea(12, 70, x); let y = 0; for (const [l, a, n] of r.kerrokset) y += kohina(r.s + l | 0, x / l) * (a + n * k); y -= r.kerrokset.reduce((t, [l, a]) => t + kohina(r.s + l | 0, 0) * a, 0);
    if (r.porras) { const p = r.porras, q = y / p, i = Math.floor(q), f = q - i; y = (i + pehmea(.2, .8, f) * .3 + f * .7) * p; }
    if (r.kraatteri) { const l = 62, i = Math.floor(x / l), c = (i + .3 + sattuma(r.s, i) * .4) * l, R = 7 + sattuma(r.s + 5, i) * 7, d = Math.abs(x - c) / R; if (d < 1.5) y += (d < 1 ? -(1 - d * d) * R * .3 : 0) + Math.max(0, 1 - Math.abs(d - 1) * 2.2) * R * .1; }
    return y * m + (x < -7 ? (-7 - x) ** 2 * .35 : 0);
  }
  p(i) { return this.h[i] ??= this.laske(i * DX - X0); }
  y(x) { const q = Math.max(0, (x + X0) / DX), i = Math.floor(q); return this.p(i) + (this.p(i + 1) - this.p(i)) * (q - i); }
  kalt(x, d = .6) { return Math.atan2(this.y(x + d) - this.y(x - d), 2 * d); }
  // Ympyrän (x, y, r) syvin osuma maahan: {s: syvyys, nx, ny}
  osuma(x, y, r, o) {
    const a = Math.max(0, Math.floor((x - r + X0) / DX)), b = Math.floor((x + r + X0) / DX); let paras = 1e9, nx = 0, ny = 1; for (let i = a; i <= b; i++) { const ax = i * DX - X0, ay = this.p(i), by = this.p(i + 1), ex = DX, ey = by - ay, l2 = ex * ex + ey * ey, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l2)), dx = x - ax - ex * t, dy = y - ay - ey * t, d = Math.hypot(dx, dy); if (d < paras) { paras = d; if (d > 1e-6 && t > 0 && t < 1 || d < 1e-6) { const l = Math.sqrt(l2); nx = -ey / l; ny = ex / l; } else { nx = dx / d; ny = dy / d; } } }
    const alla = y < this.y(x); if (alla && ny < 0) { nx = -nx; ny = -ny; } o.s = alla ? r + paras : r - paras; o.nx = nx; o.ny = ny; return o.s > 0;
  }
  // Tavarat radalla pisteeseen x asti: {t: 'k' | 'b', x, y, a: arvo}
  tavarat(x) {
    const { r } = this, n0 = this.tav.length; while (this.lohko * 32 < x + 60) { const i = this.lohko++, a = 24 + i * 32, q = siemen(r.s * 1000 + i), n = 4 + Math.floor(q() * 5), x0 = a + q() * 14, kaari = q() < .42, kork = .9 + q() * .5, arvo = a > 2400 && q() < .5 ? 100 : a > 600 && q() < .3 + a / 8000 ? 25 : 5; for (let j = 0; j < n; j++) { const X = x0 + j * 1.15, v = n > 1 ? j / (n - 1) * 2 - 1 : 0; this.tav.push({ t: 'k', x: X, y: (kaari ? Math.max(this.y(X), (this.y(x0) + this.y(x0 + n * 1.15)) / 2) + kork + (1 - v * v) * 1.5 : this.y(X) + kork), a: arvo }); } }
    while (this.bx < x + 60) { this.tav.push({ t: 'b', x: this.bx, y: this.y(this.bx) + .75 }); this.bx += (190 + this.bx * .6) * r.bensa; } if (this.tav.length > n0) this.tav.sort((a, b) => a.x - b.x); return this.tav;
  }
}
