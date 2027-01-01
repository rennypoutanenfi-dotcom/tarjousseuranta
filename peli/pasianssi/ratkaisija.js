// Pasianssin ratkaisija: syvyyshaku, joka tuntee kaikki kortit. Sillä on valittu ratkeavat jaot, ja samalla haetaan pelin vihjeet.
import { arvo, maa, puna, kopio, tee, voi, pakasta, voitto, pinoon } from './logiikka.js';
const avain = (S, k) => S.f.join() + '|' + S.p.map((p, i) => p.length ? S.n[i] + String.fromCharCode(...p.map(c => c + 65)) : '').sort().join('/') + '|' + S.t.length + (k > 1 ? ',' + S.w : '');
// Siirrot hyödyllisyysjärjestyksessä. Pakan kortti annetaan yhtenä siirtona: q = monesko käännetty kortti.
export function siirrot(S, kerralla, takaisin = true) {
  const l = [], P = S.p, tyhja = P.findIndex(p => !p.length), q = pakasta(S, kerralla), kuningas = q.some(w => arvo(S.t[w - 1]) === 12) || P.some((p, i) => S.n[i] && arvo(p[S.n[i]]) === 12), lisaa = (j, s) => l.push([j, s]), sopii = (k, i) => P[i].length ? pinoon(P[i], k) : i === tyhja && arvo(k) === 12;
  for (let i = 0; i < 7; i++) {
    const p = P[i]; if (!p.length) continue; const y = p[p.length - 1], auki = p.length - S.n[i], a = 't' + i, [v1, v2] = puna(y) ? [0, 2] : [1, 3];
    if (S.f[maa(y)] === arvo(y)) { const varma = Math.min(S.f[v1], S.f[v2]) >= arvo(y); if (varma) return [{ a, m: 1, b: 'f' }]; lisaa(auki === 1 && S.n[i] ? 1 : 3, { a, m: 1, b: 'f' }); }
    for (let m = auki; m > 0; m--) { const k = p[p.length - m], koko = m === auki; if (koko && !S.n[i] && (arvo(k) === 12 || !kuningas)) continue; if (!koko) { const alla = p[p.length - m - 1]; if (S.f[maa(alla)] !== arvo(alla)) continue; } for (let j = 0; j < 7; j++) if (j !== i && sopii(k, j)) lisaa(koko ? S.n[i] ? 2 - S.n[i] / 10 : 4 : 3.5, { a, m, b: 't' + j }); }
  }
  q.forEach((w, n) => { const k = S.t[w - 1]; if (S.f[maa(k)] === arvo(k)) lisaa(2.5 + n / 100, { a: 'w', q: w, b: 'f' }); for (let j = 0; j < 7; j++) if (sopii(k, j)) lisaa((arvo(k) === 12 ? 4 : 5) + n / 100, { a: 'w', q: w, b: 't' + j }); });
  if (takaisin) for (let m = 0; m < 4; m++) if (S.f[m] > 1) { const k = S.f[m] - 1 << 2 | m; for (let j = 0; j < 7; j++) if (P[j].length && pinoon(P[j], k)) lisaa(9, { a: 'f' + m, m: 1, b: 't' + j }); }
  return l.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
// Palauttaa {polku} (siirrot voittoon), {umpi: true} (ei ratkea) tai {} (haku jäi kesken)
export function ratkaise(S0, kerralla, raja = 30000, aika = Infinity) {
  const nahty = new Set([avain(S0, kerralla)]), polku = [], loppu = performance.now() + aika; let n = 0, kesken = false;
  const hae = S => { if (voitto(S)) return true; if (kesken || ++n > raja || (n & 255) === 0 && performance.now() > loppu) { kesken = true; return false; } for (const s of siirrot(S, kerralla)) { const U = kopio(S); if (s.q) U.w = s.q; tee(U, s, kerralla); const k = avain(U, kerralla); if (nahty.has(k)) continue; nahty.add(k); polku.push(s); if (hae(U)) return true; polku.pop(); if (kesken) return false; } return false; };
  return hae(kopio(S0)) ? { polku, n } : kesken ? { n } : { umpi: true, n };
}
// Vihjeiden haku. Kolmen kortin säännöillä löytynyt polku käy aina myös yhden kortin peliin, joten sitä kokeillaan, jos oma haku jää kesken.
export function etsi(S, kerralla, raja = 20000, aika = 260) { const r = ratkaise(S, kerralla, raja, aika); if (r.polku || r.umpi || kerralla > 1) return r; const q = ratkaise({ ...kopio(S), w: 0 }, 3, raja, aika); return q.polku ? q : r; }
// Purkaa pakan yhdistetyt siirrot käännöiksi, jolloin polun voi toistaa pelin omilla säännöillä
export function auki(S0, polku, kerralla) { const S = kopio(S0), l = [], aja = s => { if (!voi(S, s)) throw new Error('laiton siirto ' + JSON.stringify(s)); tee(S, s, kerralla); l.push(s); }; for (const { q, ...s } of polku) { for (let n = 0; q && S.w !== q; n++) { if (n > 60) throw new Error('pakka ei käänny'); aja({ a: 'k' }); } aja(s); } return { l, S }; }
