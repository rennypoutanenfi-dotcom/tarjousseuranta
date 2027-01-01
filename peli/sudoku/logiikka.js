// Sudokun laskenta: ruudukon luonti, yksikäsitteisyys, vaikeusaste ja sanalliset vihjeet. Ei sivun osia, joten sama koodi toimii testeissä.
import { sekoita } from '../yhteinen/apu.js';
export const TASOT = [{ id: 'helppo', nimi: 'Helppo' }, { id: 'keski', nimi: 'Keskitaso' }, { id: 'vaikea', nimi: 'Vaikea' }, { id: 'mestari', nimi: 'Mestari' }];
const N9 = [...Array(9).keys()], rivi = i => i / 9 | 0, sar = i => i % 9, laat = i => (i / 27 | 0) * 3 + (i % 9 / 3 | 0);
// Yksiköt 0–8 rivit, 9–17 sarakkeet, 18–26 laatikot
export const YKSIKOT = [...N9.map(r => N9.map(s => r * 9 + s)), ...N9.map(s => N9.map(r => r * 9 + s)), ...N9.map(l => N9.map(n => (l / 3 | 0) * 27 + l % 3 * 3 + (n / 3 | 0) * 9 + n % 3))];
export const OMAT = [...Array(81).keys()].map(i => [rivi(i), 9 + sar(i), 18 + laat(i)]);
export const NAAPURIT = OMAT.map((o, i) => [...new Set(o.flatMap(y => YKSIKOT[y]))].filter(j => j !== i));
const KAIKKI = 511, maara = m => { let n = 0; for (; m; m &= m - 1) n++; return n; }, nro = m => 32 - Math.clz32(m), numerot = m => N9.filter(d => m >> d & 1).map(d => d + 1);

// Laskee ratkaisut (enintään raja) ja palauttaa viimeksi löydetyn
export function ratkaise(v0, raja = 2, r = null) {
  const v = [...v0], R = new Uint16Array(27); let n = 0, tulos = null; for (let i = 0; i < 81; i++) if (v[i]) { const b = 1 << v[i] - 1; for (const y of OMAT[i]) { if (R[y] & b) return { n: 0, tulos: null }; R[y] |= b; } }
  const hae = () => {
    let p = -1, pm = 0, pn = 10; for (let i = 0; i < 81; i++) if (!v[i]) { const o = OMAT[i], m = KAIKKI & ~(R[o[0]] | R[o[1]] | R[o[2]]), k = maara(m); if (k < pn) { p = i; pm = m; pn = k; if (k < 2) break; } }
    if (p < 0) { n++; tulos = [...v]; return n >= raja; } if (!pn) return false;
    const l = numerot(pm); if (r) sekoita(l, r); for (const d of l) { const b = 1 << d - 1; v[p] = d; for (const y of OMAT[p]) R[y] |= b; if (hae()) return true; v[p] = 0; for (const y of OMAT[p]) R[y] &= ~b; } return false;
  }; hae(); return { n, tulos };
}

export const ehdokkaat = v => Uint16Array.from({ length: 81 }, (_, i) => v[i] ? 0 : NAAPURIT[i].reduce((m, j) => v[j] ? m & ~(1 << v[j] - 1) : m, KAIKKI));
const missa = y => y < 9 ? `rivillä ${y + 1}` : y < 18 ? `sarakkeessa ${y - 8}` : 'korostetussa laatikossa', minka = y => y < 9 ? `rivin ${y + 1}` : y < 18 ? `sarakkeen ${y - 8}` : 'laatikon', Iso = s => s[0].toUpperCase() + s.slice(1), ja = l => l.length < 2 ? String(l[0]) : l.slice(0, -1).join(', ') + ' ja ' + l[l.length - 1];
const yhdistelmat = (l, n, a = 0) => n ? l.slice(a).flatMap((x, i) => yhdistelmat(l, n - 1, a + i + 1).map(q => [x, ...q])) : [[]];
const poistot = (k, l, m) => l.filter(i => k[i] & m).map(i => [i, k[i] & m]);

// Päättelyaskeleet helpoimmasta alkaen. Askel joko asettaa numeron (aseta) tai poistaa ehdokkaita (pois).
const PAATTELYT = [
  [1, function* (k) { for (const y of [...N9.map(i => i + 18), ...N9, ...N9.map(i => i + 9)]) for (let d = 0; d < 9; d++) { const b = 1 << d; let p = -1, n = 0; for (const i of YKSIKOT[y]) if (k[i] & b) { p = i; if (++n > 1) break; } if (n === 1) yield { aseta: [p, d + 1], alue: YKSIKOT[y], solut: [], teksti: `${Iso(missa(y))} numero ${d + 1} mahtuu enää yhteen ruutuun.` }; } }],
  [2, function* (k) { for (let i = 0; i < 81; i++) if (k[i] && !(k[i] & k[i] - 1)) yield { aseta: [i, nro(k[i])], alue: OMAT[i].flatMap(y => YKSIKOT[y]), solut: [], teksti: `Tähän ruutuun käy enää vain ${nro(k[i])}. Muut numerot on jo suljettu pois.` }; }],
  [3, function* (k) { for (let y = 0; y < 27; y++) for (let d = 0; d < 9; d++) { const s = YKSIKOT[y].filter(i => k[i] >> d & 1); if (s.length < 2 || s.length > 3) continue; for (const z of y > 17 ? [rivi(s[0]), 9 + sar(s[0])] : [18 + laat(s[0])]) { if (!s.every(i => OMAT[i].includes(z))) continue; const pois = poistot(k, YKSIKOT[z].filter(i => !s.includes(i)), 1 << d); if (pois.length) yield { pois, solut: s, alue: [...YKSIKOT[y], ...YKSIKOT[z]], teksti: y > 17 ? `Korostetussa laatikossa numeron ${d + 1} paikat ovat kaikki ${missa(z)}. Siksi ${d + 1} ei voi olla muualla ${z < 9 ? 'rivillä' : 'sarakkeessa'}.` : `${Iso(missa(y))} numeron ${d + 1} paikat ovat kaikki samassa laatikossa. Siksi ${d + 1} ei voi olla muualla laatikossa.` }; } } }],
  ...[[3, 2, 'kaksi', 'kahteen'], [4, 3, 'kolme', 'kolmeen']].map(([t, n, mont, moneen]) => [t, function* (k) {
    for (let y = 0; y < 27; y++) { const t = YKSIKOT[y].filter(i => k[i]); if (t.length <= n) continue;
      for (const s of yhdistelmat(t.filter(i => maara(k[i]) <= n), n)) { const m = s.reduce((a, i) => a | k[i], 0); if (maara(m) !== n) continue; const pois = poistot(k, t.filter(i => !s.includes(i)), m); if (pois.length) yield { pois, solut: s, alue: YKSIKOT[y], teksti: `Nämä ${mont} ruutua tarvitsevat numerot ${ja(numerot(m))} keskenään. Siksi ne voi poistaa muista ${minka(y)} ruuduista.` }; }
      const P = N9.map(d => YKSIKOT[y].filter(i => k[i] >> d & 1)); for (const l of yhdistelmat(N9.filter(d => P[d].length > 1 && P[d].length <= n), n)) { const s = [...new Set(l.flatMap(d => P[d]))]; if (s.length !== n) continue; const pois = poistot(k, s, KAIKKI & ~l.reduce((a, d) => a | 1 << d, 0)); if (pois.length) yield { pois, solut: s, alue: YKSIKOT[y], teksti: `${Iso(missa(y))} numerot ${ja(l.map(d => d + 1))} mahtuvat vain näihin ${moneen} ruutuun. Siksi muut numerot voi poistaa niistä.` }; } }
  }]),
  ...[[5, 2, 'X-siipi'], [6, 3, 'Miekkakala']].map(([t, n, nimi]) => [t, function* (k) {
    for (let d = 0; d < 9; d++) for (const ov of [0, 9]) { const muu = ov ? rivi : sar, P = N9.map(u => YKSIKOT[ov + u].filter(i => k[i] >> d & 1)); for (const l of yhdistelmat(N9.filter(u => P[u].length > 1 && P[u].length <= n), n)) { const s = l.flatMap(u => P[u]), c = [...new Set(s.map(muu))].sort(); if (c.length !== n) continue; const pois = poistot(k, c.flatMap(u => YKSIKOT[9 - ov + u]).filter(i => !s.includes(i)), 1 << d), A = ja(l.map(u => u + 1)), B = ja(c.map(u => u + 1)); if (pois.length) yield { pois, solut: s, alue: [...l.flatMap(u => YKSIKOT[ov + u]), ...c.flatMap(u => YKSIKOT[9 - ov + u])], teksti: `${nimi}: ${ov ? 'sarakkeissa' : 'riveillä'} ${A} numero ${d + 1} on mahdollinen vain ${ov ? 'riveillä' : 'sarakkeissa'} ${B}. Siksi ${d + 1} ei voi olla muualla ${ov ? 'näillä riveillä' : 'näissä sarakkeissa'}.` }; } }
  }]),
  [5, function* (k) { const P = [...Array(81).keys()].filter(i => maara(k[i]) === 2); for (const a of P) { const s = NAAPURIT[a].filter(i => maara(k[i]) === 2 && maara(k[i] & k[a]) === 1); for (const [b, c] of yhdistelmat(s, 2)) { const z = k[b] & k[c]; if (maara(z) !== 1 || z & k[a] || (k[b] | k[c]) !== (k[a] | z)) continue; const pois = poistot(k, NAAPURIT[b].filter(i => i !== a && NAAPURIT[c].includes(i)), z); if (pois.length) yield { pois, solut: [a, b, c], alue: [], teksti: `XY-siipi: oli keskimmäisessä ruudussa kumpi numero tahansa, toiseen reunimmaisista tulee ${nro(z)}. Siksi ${nro(z)} ei käy ruutuun, joka näkee molemmat.` }; } } }],
].sort((a, b) => a[0] - b[0]);

const sovella = (k, v, a) => { if (a.aseta) { const [i, d] = a.aseta; v[i] = d; k[i] = 0; for (const j of NAAPURIT[i]) k[j] &= ~(1 << d - 1); } else for (const [i, m] of a.pois) k[i] &= ~m; };
// Ratkaisee päättelemällä. Palauttaa vaikeimman tarvitun päättelyn tason tai 99, jos päättely ei riitä.
export function vaikeus(v0, katto = 99) { const v = [...v0], k = ehdokkaat(v); let t = 0, n = v.filter(x => !x).length; ulos: while (n) { for (const [l, f] of PAATTELYT) { if (l > katto) return 99; for (const a of f(k)) { sovella(k, v, a); if (a.aseta) n--; t = Math.max(t, l); continue ulos; } } return 99; } return t; }

// Vihje: lyhyin löydetty päättelyketju seuraavaan numeroon. Viimeinen askel asettaa numeron, edelliset poistavat vaihtoehtoja.
export function vihje(v0) {
  const k = ehdokkaat(v0), v = [...v0], ekat = (k, raja = 1e3) => { const l = []; for (const [t, f] of PAATTELYT) if (t > 2) for (const a of f(k)) { l.push(a); if (l.length >= raja) return l; } return l; }, numero = k => { for (const [t, f] of PAATTELYT) if (t < 3) for (const a of f(k)) return a; return null; }, jalkeen = (k, a) => { const q = k.slice(); sovella(q, v, a); return q; }, sama = (a, b) => a.teksti === b.teksti && a.solut.join() === b.solut.join();
  let q = k.slice(); const ketju = []; for (let n = 0; n < 60; n++) { const a = numero(q); if (a) { ketju.push(a); break; } const l = ekat(q); if (!l.length) return null; const s = l.find(a => numero(jalkeen(q, a))) || l[0]; ketju.push(s); q = jalkeen(q, s); }
  if (!ketju[ketju.length - 1]?.aseta) return null;
  // Karsitaan välivaiheet, joita ilman numero löytyy silti
  for (let i = ketju.length - 2; i >= 0; i--) { const l = ketju.filter((_, j) => j !== i); let q = k.slice(), hyva = true; for (const a of l.slice(0, -1)) { const b = ekat(q).find(b => sama(a, b)); if (!b) { hyva = false; break; } q = jalkeen(q, b); } const a = hyva && numero(q); if (a) { l[l.length - 1] = a; ketju.splice(0, ketju.length, ...l); } }
  return ketju;
}

// Yksi luontiyritys: täysi ruudukko, josta poistetaan numeroita symmetrisesti. Palauttaa null, jos taso ei osunut.
const ANNETTUJA = { helppo: 40, keski: 31, vaikea: 24, mestari: 22 }, SALLITTU = { helppo: [1, 1], keski: [1, 2], vaikea: [3, 3], mestari: [4, 6] };
export function yrita(taso, r) {
  const ratkaisu = ratkaise(Array(81).fill(0), 1, r).tulos, v = [...ratkaisu], [ala, yla] = SALLITTU[taso]; let n = 81;
  for (const i of sekoita([...Array(41).keys()], r)) { if (n <= ANNETTUJA[taso]) break; const j = 80 - i, a = v[i], b = v[j]; v[i] = v[j] = 0; if (yla < 3 ? vaikeus(v, yla) > yla : ratkaise(v).n !== 1) { v[i] = a; v[j] = b; } else n -= i === j ? 1 : 2; }
  if (yla < 3 && n > ANNETTUJA[taso] + 2) return null; const t = vaikeus(v, yla); return t >= ala && t <= yla ? { tehtava: v, ratkaisu, taso } : null;
}
export const PAIVAN_TASO = p => { const [v, k, d] = p.split('-').map(Number); return ['mestari', 'helppo', 'helppo', 'keski', 'keski', 'vaikea', 'vaikea'][new Date(v, k - 1, d, 12).getDay()]; };
export const PAIVAN_SIEMEN = p => Number(p.replaceAll('-', '')) * 31 + 7;
