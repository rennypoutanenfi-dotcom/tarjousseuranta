// Ruukin robotit -testien apurit: alue ilman grafiikkaa ja tekoälypelaaja
import fs from 'node:fs'; import * as THREE from '../lib/three.module.min.js'; import { Alue, ALKU, SYNNYT, VARUSTEET } from '../ruukki/alue.js'; import { Taistelu } from '../ruukki/taistelu.js'; import { Navi } from '../ruukki/tormays.js';
const g = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.min(w * h * 4, 1 << 20)) }) : k === 'canvas' ? { width: 1 } : () => ({ width: 1, addColorStop() { } })), set: (o, k, v) => (o[k] = v, true) }); globalThis.document = { createElement: () => ({ getContext: () => g }) };
export const alue = new Alue(JSON.parse(fs.readFileSync(new URL('../ruukki/alue.json', import.meta.url))), new THREE.Scene(), true); for (const _ of alue.rakenna(() => { }));
// Pelissä reitinhaku käyttää joka askeleella tietyn ajan. Testeissä se tekee saman määrän työtä koneen kuormasta riippumatta, jotta tulos on aina sama.
Navi.prototype.paivita = function (x, z) { this.tyo ||= this.laske(x, z); for (let i = 0; i < 4; i++) if (this.tyo.next().done) { this.tyo = null; return true; } return false; };
export const arpa = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296), DT = 1 / 60;
export const peli = (siemen = 1, o = {}) => new Taistelu(alue.t, alue.raja, { synnyt: SYNNYT, alku: ALKU, varusteet: VARUSTEET }, { r: arpa(siemen), ...o }), tyhja = () => ({ eteen: 0, sivu: 0 }); export { ALKU, SYNNYT, VARUSTEET, Navi, Taistelu };
// Botti: tähtäyksessä on viive, kääntönopeus ja virhe kuten ihmisellä. taito 0-1.
export class Botti {
  constructor(T, taito = .5, siemen = 3) { this.T = T; this.k = taito; this.r = arpa(siemen); this.navi = new Navi(alue.t, alue.raja).karsi(ALKU.x, ALKU.z); this.maali = null; this.naviT = 0; this.s = {}; this.virhe = [0, 0]; this.vt = 0; this.nahty = 0; this.sivu = 1; this.st = 0; }
  sy(dt) {
    const T = this.T, p = T.p, y = T.silma(), sy = { eteen: 0, sivu: 0 }; let k = null, ke = 1e9; for (const r of T.robotit) { const e = Math.hypot(r.x - p.x, r.z - p.z); if (e < ke && e < 60 && alue.t.nakee(p, y, r, r.y + r.h * .7)) { ke = e; k = r; } }
    if ((this.vt -= dt) <= 0) { this.vt = .35; const v = (.05 - .035 * this.k); this.virhe = [(this.r() + this.r() - 1) * v, (this.r() + this.r() - 1) * v * .7]; } if ((this.st -= dt) <= 0) { this.st = .7 + this.r() * 1.3; this.sivu = this.r() < .5 ? -1 : 1; }
    this.nahty = k ? this.nahty + dt : 0; let ty = p.yaw, tp = 0; const kohti = (x, z) => Math.atan2(-(x - p.x), -(z - p.z)), ero = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
    if (k && this.nahty > .35 - .2 * this.k) { ty = kohti(k.x, k.z) + this.virhe[0]; tp = Math.atan2(k.y + k.h * .62 - y, ke) + this.virhe[1]; } else if (!k) { // etsitään lähin varuste tai robotti
      if ((this.naviT -= dt) <= 0) { this.naviT = 1; const tar = T.aseet[0].vara < 60 || p.hp < 50 ? T.varusteet : [], l = [...(tar.length ? tar : T.robotit)].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); this.maali = l[0] || T.varusteet[0] || null; if (this.maali) this.navi.valmiiksi(this.maali.x, this.maali.z); }
      if (this.maali && Math.hypot(this.maali.x - p.x, this.maali.z - p.z) > (this.maali.laji && this.maali.d ? 14 : .6) && this.navi.suunta(p.x, p.z, this.s)) { ty = kohti(p.x + this.s.x, p.z + this.s.z); if (Math.abs(ero(ty, p.yaw)) < .8) sy.eteen = 1; if (T.robotit.length < 1) sy.juoksu = true; } }
    const v = (3 + 5 * this.k) * dt, a = ero(ty, p.yaw), b = tp - p.pitch; p.yaw += Math.max(-v, Math.min(v, a * Math.min(1, dt * 14))); p.pitch += Math.max(-v, Math.min(v, b * Math.min(1, dt * 14)));
    if (k) { const A = T.aseet; sy.ase = ke < 9 && A[2].lippaassa + A[2].vara > 0 ? 2 : A[0].lippaassa + A[0].vara > 0 ? 0 : 1; if (sy.ase === T.ase) sy.ase = null; sy.tuli = Math.abs(a) < .09 + 1 / ke && Math.abs(b) < .1 + 1 / ke; if (!T.aseet[T.ase].d.auto) sy.tuli = sy.tuli && Math.floor(T.aika / .12) % 2 === 0; sy.tahtaa = ke > 16; sy.sivu = this.sivu * .8; sy.eteen = ke < 8 ? -1 : 0; } else if (T.aseet[T.ase].lippaassa < T.aseet[T.ase].d.lipas * .5) sy.lataa = true; return sy;
  }
}
