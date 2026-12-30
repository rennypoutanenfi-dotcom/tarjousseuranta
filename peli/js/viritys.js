// Autojen ajo-ominaisuudet datana. Teho, mitat, polttoaine ja nelivetotieto tulevat myynti-ilmoituksesta;
// kaikki muu (massa, painopiste, jouset, välitykset, renkaat) on ARVIO, jota saa säätää vapaasti.
import { KORIT, mitat } from './automalli.js';

// Kehittäjävalikon kertoimet: 1 = vakio (jarrub on lisä etupainoon)
export const SAADOT = { ohjnop: 1, palautus: 1, itse: 1, ohjvaim: 1, nopherk: 1, vastav: 1, kulma: 1, ohjherk: 1, acker: 1, pito: 1, pitoe: 1, pitot: 1, liuku: 1, jayk: 1, hitaus: 1, relaks: 1, lukko: 1, lukkoj: 1, esi: 1, vaanto: 1, kaasuvaste: 1, jarruvaste: 1, jarrub: 0, jousi: 1, vaim: 1, cg: 1, massa: 1, kam: 1, kamn: 1, kamk: 1, tasp: 0 };
export const SAADOT0 = { ...SAADOT };

export const KITKA = { asfaltti: { kuiva: 1, marka: .7, jaa: .17 }, sora: { kuiva: .58, marka: .5, jaa: .17 }, maa: { kuiva: .46, marka: .36, jaa: .15 } };
export const VIERINTA = { asfaltti: .012, sora: .03, maa: .075 };

// Luonteet. ff = etupaino, hz = jousitaajuus, arb = [etu, taka] vakaajat jousiin nähden, mu = renkaan pito, ap = [etu, taka] sivuluiston huippukulma (astetta),
// lsd = tasauspyörästön lukko (0 avoin, 1 lukittu), izk = hitausmomentin kerroin, lukko = pyörien suurin kääntökulma (astetta)
export const PROFIILIT = {
  kevytTakaveto: { nimi: 'Kevyt takaveto', ff: .50, hz: [1.75, 1.85], arb: [.9, .7], mu: 1.2, ap: [8, 7.6], lsd: .35, izk: .84, lukko: 42 },
  tehoTakaveto: { nimi: 'Tehokas takaveto', ff: .52, hz: [1.55, 1.65], arb: [.95, .6], mu: 1.15, ap: [8, 7.4], lsd: .3, izk: .92, lukko: 41 },
  perusTakaveto: { nimi: 'Takaveto', ff: .52, hz: [1.4, 1.5], arb: [.9, .5], mu: 1.1, ap: [8.4, 7.4], lsd: .08, izk: .94, lukko: 38 },
  nelivetoEtu: { nimi: 'Neliveto, etupainoinen', ff: .575, hz: [1.4, 1.5], arb: [.9, .6], mu: 1.12, ap: [8.4, 7.4], lsd: .1, izk: .97, lukko: 38, jako: .60, keski: 900 },
  nelivetoTaka: { nimi: 'Neliveto, takapainoinen', ff: .545, hz: [1.5, 1.6], arb: [.9, .6], mu: 1.15, ap: [8.2, 7.4], lsd: .15, izk: .96, lukko: 39, jako: .38, keski: 700 },
  etuveto: { nimi: 'Etuveto', ff: .61, hz: [1.4, 1.5], arb: [.7, .85], mu: 1.09, ap: [8.6, 7.4], lsd: .04, izk: .92, lukko: 38 },
  kuumaEtuveto: { nimi: 'Tehokas etuveto', ff: .605, hz: [1.65, 1.8], arb: [.7, 1.1], mu: 1.15, ap: [8.2, 7.4], lsd: .22, izk: .9, lukko: 38 },
  takamoottori: { nimi: 'Moottori takana', ff: .46, hz: [1.5, 1.75], arb: [1.1, .4], mu: 1.12, ap: [8.2, 7.0], lsd: .05, izk: .88, lukko: 43 },
  sahkoTeho: { nimi: 'Tehokas sähköauto', ff: .485, hz: [1.6, 1.7], arb: [.95, .65], mu: 1.17, ap: [8, 7.2], lsd: .1, izk: .9, lukko: 39 },
  katumaasturi: { nimi: 'Katumaasturi', ff: .565, hz: [1.25, 1.35], arb: [.6, .4], mu: 1.05, ap: [9, 7.8], lsd: .05, izk: 1.03, lukko: 38 },
  raskas: { nimi: 'Paku tai lava', ff: .56, hz: [1.2, 1.5], arb: [.45, .2], mu: .98, ap: [9.5, 8.4], lsd: .05, izk: 1.08, lukko: 38 }
};
// Virityssarjat, joilla minkä tahansa myyntiauton voi rakentaa toisenlaiseksi
export const SARJAT = {
  vakio: { nimi: 'Vakio' },
  sport: { nimi: 'Sport', massa: .95, cg: .93, jousi: 1.35, mu: 1.07, lsd: .3, teho: 1.12 },
  drift: { nimi: 'Drift', massa: .92, cg: .92, jousi: 1.5, mu: 1.0, lsd: .9, lsdj: .55, teho: 1.25, teho0: 290, lukko: 58, acker: .35, mut: .97, veto: 'taka', ff: .5, arb: [1, .55], hz: [1.8, 1.8] }
};
// Mallikohtaiset poikkeukset: [ehto merkistä ja mallista, muutokset]
const POIKKEUS = [
  [/C 43 AMG/, { hz: [1.75, 1.8], lsd: .3, mu: 1.19, jako: .33 }], [/BMW 435/, { mu: 1.18, lsd: .3 }], [/Tesla Model 3/, { mu: 1.16 }], [/EQS/, { ff: .48, izk: 1 }],
  [/Volvo V70|Volvo V90/, { hz: [1.25, 1.35] }], [/Audi A7|Audi A6/, { ff: .575 }], [/Honda e|BMW i3/, { izk: .82 }], [/Forester/, { ff: .56, jako: .5 }]
];

export function veto(a) {
  const n = `${a.merkki} ${a.malli}`, v = a.versio || ''; if (a.neliveto || /xdrive|quattro|4matic|awd|4x4|4motion/i.test(v)) return 'neli';
  if (/^(BMW|Tesla)/.test(n) || /ID\.\d|Enyaq|IONIQ [56]|Ioniq [56]|EV6|Honda e$|A6 e-tron|Polestar/.test(n)) return 'taka';
  if (/^Mercedes/.test(n) && !/ (A|B|EQB|EQA|CLA|GLA|Vito)$/.test(n)) return 'taka'; return 'etu';
}
export function luonne(a, v, sahko) {
  const kw = a.kw || 85, n = `${a.merkki} ${a.malli}`; if (a.kori === 'paku' || a.kori === 'lava') return 'raskas'; if (sahko && v === 'neli' && kw >= 230 || /Model 3/.test(n)) return 'sahkoTeho'; if (a.kori === 'maasturi' && v !== 'taka') return 'katumaasturi';
  if (sahko && v === 'taka' && (a.kori === 'viistopera' || a.kori === 'pikku')) return 'takamoottori'; if (v === 'neli') return /^(BMW|Mercedes|Polestar|Tesla|Hyundai|Kia)/.test(n) ? 'nelivetoTaka' : 'nelivetoEtu';
  if (v === 'taka') return a.kori === 'coupe' && kw > 200 ? 'kevytTakaveto' : kw >= 180 ? 'tehoTakaveto' : 'perusTakaveto'; return kw >= 140 ? 'kuumaEtuveto' : 'etuveto';
}
// Vääntökäyrät: [kierrokset, suhteellinen vääntö]
const MOOTTORIT = {
  turbo: { k: [[0, .3], [1000, .5], [1700, 1], [4600, 1], [5800, .84], [6600, .66]], puna: 6500, tyhja: 800, hitaus: .16, ahdin: .4 }, vapari: { k: [[0, .4], [1000, .62], [2500, .84], [4200, 1], [6000, .9], [6700, .74]], puna: 6600, tyhja: 780, hitaus: .13, ahdin: 0 },
  diesel: { k: [[0, .3], [1000, .5], [1600, 1], [2900, 1], [4000, .78], [4800, .5]], puna: 4700, tyhja: 780, hitaus: .23, ahdin: .5 }, hybridi: { k: [[0, .7], [900, .85], [1500, 1], [4600, 1], [5800, .84], [6600, .66]], puna: 6500, tyhja: 800, hitaus: .19, ahdin: .08 }
};
const tauluun = (k, x) => { if (x <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (x <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (x - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return k[k.length - 1][1]; };

export function viritys(a, sarja = 'vakio', S = SAADOT) {
  const [L, W, H, WB, , , , , , , Rr] = mitat(a), pv = a.kayttovoima || '', sahko = /sähkö/i.test(pv) && !/hybridi/i.test(pv), hyb = /hybridi/i.test(pv), X = SARJAT[sarja] || SARJAT.vakio, v = X.veto || veto(a), nimi = luonne(a, v, sahko), p = { ...PROFIILIT[nimi] };
  for (const [e, m] of POIKKEUS) if (e.test(`${a.merkki} ${a.malli}`)) Object.assign(p, m); for (const k of ['ff', 'arb', 'hz', 'lukko']) if (X[k]) p[k] = X[k]; if (X.lsd) p.lsd = Math.max(p.lsd, X.lsd);
  const perus = { viistopera: 1330, porras: 1530, farmari: 1600, maasturi: 1620, coupe: 1580, tila: 1640, pikku: 1040, paku: 1950, lava: 2150 }[a.kori] || 1400, kwP = (a.kw || 85) * (X.teho || 1), kw = Math.max(kwP, X.teho0 || 0);
  const m = (perus * (L / (KORIT[a.kori] || KORIT.viistopera)[0]) + (sahko ? 260 + Math.max(0, kwP - 150) * 1.1 : hyb ? 130 : 0) + (v === 'neli' ? 70 : 0) + 80) * (X.massa || 1) * S.massa;
  const h = ({ viistopera: .54, porras: .53, farmari: .55, maasturi: .66, coupe: .49, tila: .61, pikku: .53, paku: .8, lava: .75 }[a.kori] || .55) * (sahko ? .86 : 1) * (X.cg || 1) * S.cg, P = kw * 1000, tyyppi = sahko ? 'sahko' : hyb ? 'hybridi' : /diesel/i.test(pv) ? 'diesel' : /Valvematic|1,2 ISG|1,3|Kaasu/.test(a.versio || '') ? 'vapari' : 'turbo';
  const cda = (a.kori === 'paku' ? .36 : a.kori === 'maasturi' || a.kori === 'lava' ? .335 : sahko ? .25 : .29) * W * H * .84, G = 9.81; let vmax = Math.min(Math.cbrt(P * .88 / (.6 * cda)) * .97, (sahko ? (kw > 230 ? 225 : 180) : 250) / 3.6);
  const eta = v === 'neli' ? .88 : .91; let mo, vaihteet;
  if (sahko) { const vb = 15.5, puna = 1500, i = puna * Rr / (vmax * 1.06); mo = { sahko: true, P: P * S.vaanto, T: P * Rr / vb / i * S.vaanto, puna, tyhja: 0, hitaus: .035, ahdin: 0, regen: m * 1.5 * Rr / i }; vaihteet = [i]; }
  else {
    const M = MOOTTORIT[tyyppi]; let hu = 0; for (let r = 1000; r < M.puna; r += 50) hu = Math.max(hu, tauluun(M.k, r) * r * Math.PI / 30); const T = P / hu * S.vaanto, taulu = Float32Array.from({ length: 80 }, (_, i) => tauluun(M.k, i * 100) * T); mo = { taulu, T, puna: M.puna * Math.PI / 30, tyhja: M.tyhja * Math.PI / 30, hitaus: M.hitaus * (.7 + P / 5e5), ahdin: M.ahdin };
    const man = /manu/i.test(a.vaihteisto || ''), n = man ? 6 : kw > 130 ? 8 : 7, v1 = tyyppi === 'diesel' ? 11.8 : 14.6, v2 = Math.max(vmax * 1.05, 40); vaihteet = []; for (let i = 0; i < n; i++) vaihteet.push(mo.puna * Rr / (i === n - 1 ? v2 * 1.24 : v1 * Math.pow(v2 / v1, Math.pow(i / (n - 2), .88)))); mo.vaihtoaika = sarja !== 'vakio' ? .12 : man ? .28 : .15;
  }
  const mm = [m * p.ff / 2, m * (1 - p.ff) / 2], hz = p.hz.map(f => f * 1.14 * Math.sqrt((X.jousi || 1) * S.jousi)), k = [0, 1].map(i => (2 * Math.PI * hz[i]) ** 2 * mm[i]), jb = Math.min(.85, Math.max(.4, .5 + (p.ff - .5) + .11 + S.jarrub));
  const mu = (p.mu + .01) * (X.mu || 1);
  return {
    profiili: nimi, luonne: sarja === 'drift' ? 'Drift-rakennelma' : p.nimi, veto: v, sarja, sahko, tyyppi, kw, massa: m, P, cda, vmax, WB, L, W, H, R: Rr, raide: W - .21, h, a: WB * (1 - p.ff), b: WB * p.ff, ff: p.ff, Iz: m * WB * WB * p.ff * (1 - p.ff) * p.izk * 1.02 * S.hitaus, Ix: m * (.26 + h * h * .12), Iy: m * WB * WB * .26, k, c: [0, 1].map(i => 2 * .72 * S.vaim * Math.sqrt(k[i] * mm[i])), arb: [p.arb[0] * k[0], p.arb[1] * k[1]],
    mu, mue: [mu * S.pito * S.pitoe, mu * S.pito * (X.mut || 1.025) * S.pitot], acker: (X.acker ?? .7) * S.acker, liuku: Math.min(.97, (X.liuku || .85) * S.liuku), kp: sahko ? .11 : .12, ap: p.ap.map((q, i) => q * (i ? .82 : 1) * Math.PI / 180 / S.jayk), N0: m * G / 4, Iw: 1.05 + Rr * 1.1 + (a.kori === 'lava' ? .8 : 0), moottori: mo, vaihteet, manuaali: !sahko && /manu/i.test(a.vaihteisto || ''), eta, jako: v === 'etu' ? 1 : v === 'taka' ? 0 : p.jako ?? (sahko ? .42 : .5), keski: v === 'neli' && !sahko ? p.keski ?? 500 : 0, lsd: S.tasp === 1 ? 0 : S.tasp === 3 ? 1 : Math.min(S.tasp === 2 ? .95 : 1, (S.tasp === 2 ? Math.max(.4, p.lsd) : p.lsd) * S.lukko), lsdj: S.tasp === 1 ? 0 : Math.min(1, (X.lsdj ?? .6 * Math.max(S.tasp === 2 ? .4 : 0, p.lsd)) * S.lukkoj), esi: (S.tasp === 1 ? 10 : 25 + 90 * p.lsd) * S.esi,
    jarru: 1.7 * m * G * Rr, jb, lukko: Math.min(70, p.lukko * S.kulma) * Math.PI / 180, nosto: .04 * W * H
  };
}
