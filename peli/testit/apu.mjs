// Testien yhteiset apurit: tasainen rata ilman grafiikkaa
import fs from 'node:fs'; import { Ajo, AUTO, DR, VAUHTI } from '../js/ajo.js'; export { Ajo, AUTO, DR, VAUHTI };
export const autot = JSON.parse(fs.readFileSync(new URL('../autot.json', import.meta.url))).autot, DT = 1 / 120, D = 180 / Math.PI;
export const rata = (pinta = 'asfaltti') => ({ x0: -1e7, x1: 1e7, z0: -1e7, z1: 1e7, seinat: new Map(), rungot: new Map(), alla: (x, z, y, o = {}) => Object.assign(o, { y: 0, tie: null, et: -1, pinta }) });
export const vauhtiin = (a, v) => { a.vx = Math.sin(a.yaw) * v; a.vz = Math.cos(a.yaw) * v; a.vf = v; return a; }, driftissa = (v = 0, pinta) => { const a = new Ajo(rata(pinta)); a.aseta(0, 0, 0); return vauhtiin(a, v); };
export const S = o => ({ kaasu: 0, jarru: 0, ohj: 0, kasi: false, ...o });
