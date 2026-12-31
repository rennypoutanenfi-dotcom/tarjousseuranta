// Törmäykset, luotien säteet ja reitinhaku. Ei grafiikkaa, joten sama koodi toimii testeissä.
// Kaikki esteet ovat pystysuuntaisia laatikoita, joita voi kääntää pystyakselin ympäri.
const RUUTU = 4, AVAIN = 4096, SIIRTO = 1000;
const raja = (v, a, b) => v < a ? a : v > b ? b : v;
export const ASKEL = .5; // näin korkealle noustaan hyppäämättä

export class Tormaus {
  constructor(maa) { this.maa = maa; this.l = []; this.h = new Map(); this.leima = 0; }
  // hx, hz = puolikkaat leveydet. o: aine (osumaefekti), verkko (luodit menevät läpi)
  lisaa(x, z, hx, hz, y0, y1, yaw = 0, o = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw), b = { x, z, hx, hz, y0, y1, c, s, leima: 0, aine: 'betoni', ...o }, X = Math.abs(hx * c) + Math.abs(hz * s) + .5, Z = Math.abs(hx * s) + Math.abs(hz * c) + .5; this.l.push(b);
    for (let i = Math.floor((x - X) / RUUTU); i <= Math.floor((x + X) / RUUTU); i++) for (let j = Math.floor((z - Z) / RUUTU); j <= Math.floor((z + Z) / RUUTU); j++) { const k = (i + SIIRTO) * AVAIN + j + SIIRTO; this.h.has(k) ? this.h.get(k).push(b) : this.h.set(k, [b]); }
    return b;
  }
  seina(ax, az, bx, bz, paks, y0, y1, o) { return this.lisaa((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) / 2, paks / 2, y0, y1, Math.atan2(-(bz - az), bx - ax), o); }
  lahella(x, z) { return this.h.get((Math.floor(x / RUUTU) + SIIRTO) * AVAIN + Math.floor(z / RUUTU) + SIIRTO) || TYHJA; }

  // Liikuttaa pystysylinteriä o = {x, y, z, vx, vy, vz, r, h}: seinät, portaat, katto ja putoaminen
  liiku(o, dt, g = 18) {
    const n = Math.max(1, Math.ceil(Math.hypot(o.vx, o.vz) * dt / (o.r * .6))), t = dt / n; for (let k = 0; k < n; k++) { o.x += o.vx * t; o.z += o.vz * t; this.tyonna(o); }
    const maa = this.lattia(o.x, o.z, o.y, o.r); o.vy -= g * dt; let y = o.y + o.vy * dt;
    if (o.vy > 0) for (const b of this.lahella(o.x, o.z)) if (b.y0 >= o.y + o.h - .05 && b.y0 < y + o.h && this.etaisyys(b, o.x, o.z) < o.r * .7) { y = b.y0 - o.h; o.vy = 0; }
    const ennen = o.maassa; if (y <= maa || (ennen && o.vy <= 0 && y - maa < ASKEL)) { o.osuma = o.vy; y = maa; o.vy = 0; o.maassa = true; } else o.maassa = false; o.y = y;
  }
  etaisyys(b, x, z) { const dx = x - b.x, dz = z - b.z, a = Math.abs(dx * b.c - dz * b.s) - b.hx, c = Math.abs(dx * b.s + dz * b.c) - b.hz; return Math.hypot(Math.max(a, 0), Math.max(c, 0)); }
  tyonna(o) {
    for (let k = 0; k < 2; k++) { let osui = false; for (const b of this.lahella(o.x, o.z)) {
      if (o.y + ASKEL >= b.y1 || o.y + o.h <= b.y0) continue; const dx = o.x - b.x, dz = o.z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, qx = raja(lx, -b.hx, b.hx), qz = raja(lz, -b.hz, b.hz); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), nx, nz; if (d >= o.r) continue;
      if (d > 1e-6) { nx = ex / d; nz = ez / d; } else { const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz); if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; d = -px; } else { nx = 0; nz = Math.sign(lz) || 1; d = -pz; } }
      const s = o.r - d, wx = nx * b.c + nz * b.s, wz = -nx * b.s + nz * b.c; o.x += wx * s; o.z += wz * s; const v = o.vx * wx + o.vz * wz; if (v < 0) { o.vx -= wx * v; o.vz -= wz * v; } osui = true;
    } if (!osui) break; }
  }
  lattia(x, z, y, r) { let m = this.maa(x, z); for (const b of this.lahella(x, z)) if (b.y1 <= y + ASKEL + .02 && b.y1 > m && !b.verkko && this.etaisyys(b, x, z) < r * .6) m = b.y1; return m; }

  // Lähin osuma säteelle: {t, nx, ny, nz, b} (b = null, kun osuma on maahan). Suunta on yksikkövektori.
  sade(ox, oy, oz, dx, dy, dz, max, naky = false) {
    let t = max, nx = 0, ny = 0, nz = 0, os; const lm = ++this.leima; let i = Math.floor(ox / RUUTU), j = Math.floor(oz / RUUTU); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ti = Math.abs(RUUTU / (dx || 1e-9)), tj = Math.abs(RUUTU / (dz || 1e-9)); let a = ((dx > 0 ? i + 1 : i) * RUUTU - ox) / (dx || 1e-9), c = ((dz > 0 ? j + 1 : j) * RUUTU - oz) / (dz || 1e-9), tt = 0; if (!dx) a = 1e9; if (!dz) c = 1e9;
    while (tt < t) {
      for (const b of this.h.get((i + SIIRTO) * AVAIN + j + SIIRTO) || TYHJA) { if (b.leima === lm || b.verkko) continue; b.leima = lm; const X = ox - b.x, Z = oz - b.z, px = X * b.c - Z * b.s, pz = X * b.s + Z * b.c, vx = dx * b.c - dz * b.s, vz = dx * b.s + dz * b.c; let t0 = 0, t1 = t, ak = -1, sg = 0, ok = true;
        for (let k = 0; k < 3; k++) { const p = k === 0 ? px : k === 1 ? oy : pz, v = k === 0 ? vx : k === 1 ? dy : vz, lo = k === 0 ? -b.hx : k === 1 ? b.y0 : -b.hz, hi = k === 0 ? b.hx : k === 1 ? b.y1 : b.hz; if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) { ok = false; break; } continue; } let u = (lo - p) / v, w = (hi - p) / v, s = -1; if (u > w) { [u, w] = [w, u]; s = 1; } if (u > t0) { t0 = u; ak = k; sg = s; } if (w < t1) t1 = w; if (t0 > t1) { ok = false; break; } }
        if (ok && ak >= 0 && t0 < t) { t = t0; os = b; const lx = ak === 0 ? sg : 0, lz = ak === 2 ? sg : 0; nx = lx * b.c + lz * b.s; nz = -lx * b.s + lz * b.c; ny = ak === 1 ? sg : 0; if (naky) return { t, b }; } }
      if (a < c) { tt = a; a += ti; i += si; } else { tt = c; c += tj; j += sj; } if (tt > 1e8) break;
    }
    if (!naky) { let u = 0, ed = oy - this.maa(ox, oz); while (ed > 0 && u < t) { const w = Math.min(t, u + Math.max(.6, ed * .8)), e = oy + dy * w - this.maa(ox + dx * w, oz + dz * w); if (e <= 0) { let lo = u, hi = w; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; oy + dy * m - this.maa(ox + dx * m, oz + dz * m) > 0 ? lo = m : hi = m; } t = hi; os = null; nx = nz = 0; ny = 1; return { t, nx, ny, nz, b: null }; } ed = e; u = w; if (u >= t) break; } }
    return os === undefined ? null : { t, nx, ny, nz, b: os };
  }
  nakee(a, ay, b, by) { const dx = b.x - a.x, dy = by - ay, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1; return !this.sade(a.x, ay, a.z, dx / L, dy / L, dz / L, L, true); }
}
const TYHJA = [];
export function sisalla(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }

// Reitinhaku metrin ruuduissa: etäisyyskenttä leviää pelaajasta, ja robotit laskeutuvat sitä pitkin
export class Navi {
  constructor(tor, raja_, sade = .55) {
    const p = raja_; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); }
    this.x0 = Math.floor(a); this.z0 = Math.floor(b); const W = this.W = Math.ceil(c) - this.x0 + 1, H = this.H = Math.ceil(d) - this.z0 + 1; this.vapaa = new Uint8Array(W * H); this.k = new Uint16Array(W * H).fill(65535); this.uusi = new Uint16Array(W * H);
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const x = this.x0 + i + .5, z = this.z0 + j + .5; if (!sisalla(p, x, z)) continue; const y = tor.maa(x, z); let ok = 1; for (const o of tor.lahella(x, z)) if (o.y1 > y + ASKEL && o.y0 < y + 1.9 && tor.etaisyys(o, x, z) < sade) { ok = 0; break; } this.vapaa[j * W + i] = ok; }
    this.tyo = null; this.jono = [];
  }
  ruutu(x, z) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); return i < 1 || j < 1 || i >= this.W - 1 || j >= this.H - 1 ? -1 : j * this.W + i; }
  lahinVapaa(x, z) { const W = this.W; let q = this.ruutu(raja(x, this.x0 + 1.5, this.x0 + W - 2.5), raja(z, this.z0 + 1.5, this.z0 + this.H - 2.5)); if (this.vapaa[q]) return q; for (let r = 1; r < 14; r++) { let b = -1, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const u = q + j * W + i; if (u > 0 && u < this.vapaa.length && this.vapaa[u]) { const d = i * i + j * j; if (d < bd) { bd = d; b = u; } } } if (b >= 0) return b; } return -1; }
  // Dialin algoritmi paloissa: hinta 5 suoraan, 7 vinoon (metri = 5)
  *laske(x, z, max = 360) {
    const { W, vapaa, uusi: K } = this, s = this.lahinVapaa(x, z); if (s < 0) return; K.fill(65535); K[s] = 0; let nyt = [s]; const B = Array.from({ length: 8 }, () => []); B[0] = nyt; let tyhjia = 0, n = 0;
    for (let c = 0; tyhjia < 8 && c < max * 5; c++) { const l = B[c & 7]; if (!l.length) { tyhjia++; continue; } tyhjia = 0; B[c & 7] = []; for (const q of l) { if (K[q] !== c) continue; const U = vapaa[q - W], D = vapaa[q + W], L = vapaa[q - 1], R = vapaa[q + 1]; const v = (u, h) => { if (c + h < K[u]) { K[u] = c + h; B[c + h & 7].push(u); } }; if (U) v(q - W, 5); if (D) v(q + W, 5); if (L) v(q - 1, 5); if (R) v(q + 1, 5); if (U && L && vapaa[q - W - 1]) v(q - W - 1, 7); if (U && R && vapaa[q - W + 1]) v(q - W + 1, 7); if (D && L && vapaa[q + W - 1]) v(q + W - 1, 7); if (D && R && vapaa[q + W + 1]) v(q + W + 1, 7); if (++n % 1500 === 0) yield; } }
    [this.k, this.uusi] = [this.uusi, this.k];
  }
  // Poistaa ruudut, joihin ei pääse pisteestä (x, z): suljetut hallit ja taskut esteiden välissä
  karsi(x, z) { this.valmiiksi(x, z); for (let i = 0; i < this.k.length; i++) if (this.k[i] === 65535) this.vapaa[i] = 0; return this; }
  paivita(x, z, ms = 1.2) { const t = performance.now(); if (!this.tyo) this.tyo = this.laske(x, z); do if (this.tyo.next().done) { this.tyo = null; return true; } while (performance.now() - t < ms); return false; }
  valmiiksi(x, z) { for (const _ of this.laske(x, z)); this.tyo = null; }
  matka(x, z) { const q = this.ruutu(x, z); return q < 0 || this.k[q] === 65535 ? Infinity : this.k[q] / 5; }
  // Kulkusuunta kohti pelaajaa: painotettu keskiarvo halvemmista naapureista, jotta liike on pehmeä
  suunta(x, z, o) {
    let q = this.ruutu(x, z); const W = this.W, K = this.k; o.x = o.z = 0; if (q < 0) return false; if (K[q] === 65535) { q = this.lahinVapaa(x, z); if (q < 0) return false; o.x = this.x0 + q % W + .5 - x; o.z = this.z0 + (q / W | 0) + .5 - z; const l = Math.hypot(o.x, o.z) || 1; o.x /= l; o.z /= l; return true; }
    let b = -1, bk = K[q]; for (const d of [-W, W, -1, 1, -W - 1, -W + 1, W - 1, W + 1]) { const u = q + d; if (K[u] >= bk) continue; if (Math.abs(d) > 1 && Math.abs(d) !== W) { const i = d > 0 ? W : -W, s = d - i; if (!this.vapaa[q + i] || !this.vapaa[q + s]) continue; } bk = K[u]; b = u; } if (b < 0) return false;
    // katsotaan toinen askel eteenpäin
    let b2 = b, k2 = K[b]; for (const d of [-W, W, -1, 1, -W - 1, -W + 1, W - 1, W + 1]) { const u = b + d; if (K[u] < k2) { k2 = K[u]; b2 = u; } } const tx = this.x0 + (b % W + b2 % W) / 2 + .5, tz = this.z0 + ((b / W | 0) + (b2 / W | 0)) / 2 + .5; o.x = tx - x; o.z = tz - z; const l = Math.hypot(o.x, o.z) || 1; o.x /= l; o.z /= l; return true;
  }
}
