// Testien yhteiset apurit: tasainen rata ilman grafiikkaa
import fs from 'node:fs'; import { Ajo, TILAT, VAUHTI } from '../js/ajo.js'; export { Ajo, TILAT, VAUHTI };
export const autot = JSON.parse(fs.readFileSync(new URL('../autot.json', import.meta.url))).autot; export const rata = (pinta = 'asfaltti') => ({ x0: -1e7, x1: 1e7, z0: -1e7, z1: 1e7, seinat: new Map(), rungot: new Map(), alla: (x, z, y, o = {}) => Object.assign(o, { y: 0, tie: null, et: -1, pinta }) });
export const hae = r => autot.find(a => r.test(`${a.merkki} ${a.malli} ${a.versio}`)); export const DT = 1 / 120, D = 180 / Math.PI;
// tarvittaessa keinotekoinen auto, jos valikoima on vaihtunut
export const vara = { bmw435: { id: 't1', merkki: 'BMW', malli: '435', versio: 'M Sport', kw: 225, kori: 'coupe', kayttovoima: 'Bensiini', vaihteisto: 'Manuaali', L: 4.64, W: 1.83, H: 1.38 } };
export const ajossa = (auto, tila = 'hybridi', v = 0, sarja = 'vakio') => { const a = new Ajo(rata(), auto); a.sarja = sarja; a.vaihda(auto); a.apu = { ...TILAT[tila] }; a.aseta(0, 0, 0); alkuun(a, v); return a; };
export const alkuun = (a, v) => { a.vz = a.vf = v; for (const p of a.p) p.w = v / a.o.R; if (!a.o.sahko && v > 3) { let g = a.o.vaihteet.length; while (g > 1 && v / a.o.R * a.o.vaihteet[g - 2] < a.o.moottori.puna * .85) g--; a.vaihde = g; a.w = v / a.o.R * a.o.vaihteet[g - 1]; } };
export const S = o => ({ kaasu: 0, jarru: 0, ohj: 0, kasi: false, ...o });
