// Reitinhaku Nummelan tieverkossa (navigaattori ja kisaradat)
export class Reitit {
  constructor(m) { // kaaret solmusta solmuun: [toinen solmu, pituus, tie, alkupiste, loppupiste]
    this.m = m; this.k = m.solmut.map(() => []); for (const r of m.tiet) { if (r.c > 8) continue; for (let j = 0; j + 3 < r.k.length; j += 2) { const [i, a, n, b] = [r.k[j], r.k[j + 1], r.k[j + 2], r.k[j + 3]], L = r.s[n] - r.s[i]; this.k[a].push([b, L, r, i, n]); if (!r.ow) this.k[b].push([a, L, r, n, i]); } }
  }
  // Tien kohta ja sen vieressä olevat solmut
  paat(t) { const r = t.r, o = []; let a = null, b = null; for (let j = 0; j < r.k.length; j += 2) { if (r.s[r.k[j]] <= t.s + .01) a = j; if (r.s[r.k[j]] >= t.s - .01 && b === null) b = j; } if (a !== null) o.push({ n: r.k[a + 1], i: r.k[a], L: t.s - r.s[r.k[a]], d: -1 }); if (b !== null) o.push({ n: r.k[b + 1], i: r.k[b], L: r.s[r.k[b]] - t.s, d: 1 }); return o; }
  pisteet(r, i, j, ulos) { const d = i < j ? 1 : -1; for (let q = i; q !== j + d; q += d) { const x = r.p[2 * q], z = r.p[2 * q + 1], e = ulos[ulos.length - 1]; if (!e || Math.hypot(e[0] - x, e[1] - z) > .3) ulos.push([x, z, r.y ? r.y[q] : null, r]); } }
  // Lyhin reitti pisteestä toiseen. luokat = kuinka paljon pieniä teitä vältetään
  hae(x0, z0, x1, z1, { maxc = 8, vaista = .06, suunta = true } = {}) {
    const m = this.m, A = m.lahinTie(x0, z0, maxc, 400), B = m.lahinTie(x1, z1, maxc, 400); if (!A || !B) return null; const alku = [A.x, A.z, A.y, A.r], loppu = [B.x, B.z, B.y, B.r]; if (A.r === B.r && (!A.r.ow || !suunta || B.s >= A.s)) { const o = [alku], i = A.j + 1, j = B.j; if (B.s > A.s) { if (j >= i) this.pisteet(A.r, i, j, o); } else if (A.j >= B.j + 1) this.pisteet(A.r, A.j, B.j + 1, o); o.push(loppu); return o; }
    const D = new Map(), E = new Map(), keko = [], ylos = i => { while (i) { const p = i - 1 >> 1; if (keko[p][0] <= keko[i][0]) break; [keko[p], keko[i]] = [keko[i], keko[p]]; i = p; } }, pois = () => { const t = keko[0], v = keko.pop(); if (keko.length) { keko[0] = v; let i = 0; for (; ;) { let a = 2 * i + 1; if (a >= keko.length) break; if (a + 1 < keko.length && keko[a + 1][0] < keko[a][0]) a++; if (keko[a][0] >= keko[i][0]) break;[keko[a], keko[i]] = [keko[i], keko[a]]; i = a; } } return t; }, lisaa = (n, d, e) => { if (d < (D.get(n) ?? 1e18)) { D.set(n, d); E.set(n, e); keko.push([d, n]); ylos(keko.length - 1); } };
    for (const p of this.paat(A)) if (!(suunta && A.r.ow && p.d < 0)) lisaa(p.n, p.L, { alku: p }); const maali = new Map(this.paat(B).filter(p => !(suunta && B.r.ow && p.d > 0)).map(p => [p.n, p])); let paras = null;
    while (keko.length) { const [d, n] = pois(); if (d > D.get(n)) continue; if (paras && d > paras.d) break; const g = maali.get(n); if (g && (!paras || d + g.L < paras.d)) paras = { d: d + g.L, n, g }; for (const e of this.k[n]) if (e[2].c <= maxc) lisaa(e[0], d + e[1] * (1 + e[2].c * vaista), { n, e }); }
    if (!paras) return null; const ketju = []; let n = paras.n, e = E.get(n); while (!e.alku) { ketju.push(e.e); n = e.n; e = E.get(n); } const o = [alku], a = e.alku; this.pisteet(A.r, a.d > 0 ? A.j + 1 : A.j, a.i, o); for (const q of ketju.reverse()) this.pisteet(q[2], q[3], q[4], o); const g = paras.g; this.pisteet(B.r, g.i, g.d > 0 ? B.j + 1 : B.j, o); o.push(loppu); return o;
  }
  // Välipisteiden kautta kulkeva reitti, esim. kisarata
  kautta(l, o) { let t = []; for (let i = 0; i < l.length - 1; i++) { const r = this.hae(...l[i], ...l[i + 1], o); if (!r) return null; t = t.concat(t.length ? r.slice(1) : r); } return t; }
}
export const pituus = r => { let L = 0; for (let i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return L; };
// Tasavälinen ja pyöristetty rata: pisteet noin askel-välein
export function tasoita(r, askel = 6, kierros = false, kerrat = 5) {
  const p = [r[0]]; for (const q of r) { const e = p[p.length - 1]; if (Math.hypot(q[0] - e[0], q[1] - e[1]) > .5) p.push(q); } if (kierros) p.push(p[0]); const L = pituus(p), n = Math.max(2, Math.round(L / askel)), o = []; let i = 0, s = 0; for (let k = 0; k < (kierros ? n : n + 1); k++) { const t = L * k / n; let d; while (i < p.length - 2 && s + (d = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1])) < t) { s += d; i++; } d = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) || 1; const f = Math.min(1, (t - s) / d); o.push([p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f]); }
  for (let y = 0; y < kerrat; y++) { const v = o.map(q => [...q]); for (let k = 0; k < o.length; k++) { if (!kierros && (k === 0 || k === o.length - 1)) continue; const a = v[(k - 1 + o.length) % o.length], b = v[(k + 1) % o.length]; o[k] = [v[k][0] * .5 + (a[0] + b[0]) * .25, v[k][1] * .5 + (a[1] + b[1]) * .25]; } } return o;
}
