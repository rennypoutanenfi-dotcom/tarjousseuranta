// Klondike-pasianssin säännöt. Kortti on luku 0–51: maa = k & 3 (pata, hertta, risti, ruutu), arvo = k >> 2 (0 = ässä, 12 = kuningas).
import { siemen, sekoita } from '../yhteinen/apu.js';
export const MAAT = ['pata', 'hertta', 'risti', 'ruutu'], ARVOT = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], NIMET = ['ässä', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jätkä', 'rouva', 'kuningas'];
export const maa = k => k & 3, arvo = k => k >> 2, puna = k => k & 1, nimi = k => `${MAAT[maa(k)][0].toUpperCase()}${MAAT[maa(k)].slice(1)}${arvo(k) > 0 && arvo(k) < 10 ? ' ' : ''}${NIMET[arvo(k)]}`;
// Tila: p = seitsemän pinoa, n = montako pinon korttia on nurin, t = pakka ja käännetyt samassa jonossa, w = montako niistä on käännetty, f = maapinojen korkeudet
export function jaa(s) { const k = sekoita([...Array(52).keys()], siemen(s)), p = []; for (let i = 0; i < 7; i++) p.push(k.splice(0, i + 1)); return { p, n: [0, 1, 2, 3, 4, 5, 6], t: k, w: 0, f: [0, 0, 0, 0] }; }
export const kopio = S => ({ p: S.p.map(x => x.slice()), n: S.n.slice(), t: S.t.slice(), w: S.w, f: S.f.slice() });
export const voitto = S => S.f.every(x => x === 13);
export const pinoon = (p, k) => p.length ? arvo(p[p.length - 1]) === arvo(k) + 1 && puna(p[p.length - 1]) !== puna(k) : arvo(k) === 12;
// Siirto: {a: 'k'} kääntää pakasta; {a: 'w' | 't0'–'t6' | 'f0'–'f3', m: montako, b: 'f' | 't0'–'t6'}
export function voi(S, s) {
  if (s.a === 'k') return S.t.length > 0; const i = +s.a[1], m = s.m || 1; let k; if (s.a === 'w') k = S.w ? S.t[S.w - 1] : -1; else if (s.a[0] === 'f') k = S.f[i] ? S.f[i] - 1 << 2 | i : -1; else k = m <= S.p[i].length - S.n[i] ? S.p[i][S.p[i].length - m] : -1;
  if (k == null || k < 0 || (m > 1 && s.a[0] !== 't')) return false; return s.b === 'f' ? m === 1 && s.a[0] !== 'f' && S.f[maa(k)] === arvo(k) : s.b !== s.a && pinoon(S.p[+s.b[1]], k);
}
// Tekee siirron tilaan S. Palauttaa true, jos pinosta kääntyi uusi kortti.
export function tee(S, s, kerralla = 1) {
  if (s.a === 'k') { S.w = S.w >= S.t.length ? 0 : Math.min(S.t.length, S.w + kerralla); return false; } const i = +s.a[1]; let l, kaantyi = false;
  if (s.a === 'w') l = S.t.splice(--S.w, 1); else if (s.a[0] === 'f') l = [--S.f[i] << 2 | i]; else { l = S.p[i].splice(-(s.m || 1)); if (S.n[i] && S.n[i] === S.p[i].length) { S.n[i]--; kaantyi = true; } }
  if (s.b === 'f') S.f[maa(l[0])]++; else S.p[+s.b[1]].push(...l); return kaantyi;
}
// Mitkä pakan paikat saa päällimmäiseksi kääntämällä (vähiten kääntöjä ensin)
export function pakasta(S, kerralla) { const n = S.t.length, l = new Set(); if (!n) return []; for (let w = S.w; w < n; w = Math.min(n, w + kerralla)) if (w) l.add(w); l.add(n); for (let w = kerralla; w < n; w += kerralla) l.add(w); return [...l]; }
// Kaikki kortit näkyvissä, joten loput voi viedä maapinoihin automaattisesti
export const selva = (S, kerralla) => S.n.every(x => !x) && (kerralla === 1 || S.t.length < 2) && !voitto(S);
// Seuraava automaattinen siirto loppukeräyksessä
export function keraa(S) { for (const a of ['w', 't0', 't1', 't2', 't3', 't4', 't5', 't6']) { const s = { a, m: 1, b: 'f' }; if (voi(S, s)) return s; } return S.t.length ? { a: 'k' } : null; }
// Napautetun kortin paras kohde: ensin maapino, sitten pino, johon kortti sopii, ja viimeisenä tyhjä sarake
export function kohde(S, a, m = 1) { if (m === 1 && voi(S, { a, m, b: 'f' })) return 'f'; const l = S.p.map((_, i) => 't' + i).filter(b => voi(S, { a, m, b })); const koko = a[0] === 't' && m === S.p[+a[1]].length; return l.find(b => S.p[+b[1]].length) || (koko ? null : l[0]) || null; }
