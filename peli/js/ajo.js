// Ajofysiikka. Kiinteä aika-askel ja pelkkä data (ei grafiikkaa), jotta sama koodi kelpaa myöhemmin verkkopeliin.
import { ominaisuudet } from './automalli.js';
export const VAUHTI = 1.3; // maailma liikkuu 1,3-kertaisesti mittarilukemaan nähden
const G = 9.81, rajaa = (v, a, b) => Math.max(a, Math.min(b, v));

export class Ajo {
  constructor(maailma, auto) { this.m = maailma; this.vaihda(auto); this.x = this.z = this.y = this.yaw = 0; this.nolla(); }
  vaihda(auto) { this.auto = auto; this.o = ominaisuudet(auto); }
  nolla() { this.vx = this.vz = this.vy = this.r = this.ohj = this.kaasu = this.jarru = this.vf = this.vl = this.luisto = this.kall = this.keik = this.ax = 0; this.a = { tie: null, et: 99, pinta: 'maa' }; this.pinta = 'asfaltti'; this.ilmassa = false; }
  aseta(x, z, yaw, y) { this.x = x; this.z = z; this.yaw = yaw; this.nolla(); this.y = this.m.alla(x, z, y ?? 1e3, {}).y; }
  // s: {kaasu 0..1, jarru 0..1, ohj -1..1 (oikea +), kasi}
  askel(dt, s) {
    const o = this.o, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); let vf = this.vx * fx + this.vz * fz, vr = -this.vx * fz + this.vz * fx; // vr: vauhti oikealle
    const a = this.m.alla(this.x, this.z, this.y, this.a), pk = a.pinta === 'asfaltti' ? 1 : a.pinta === 'sora' ? .72 : .55, v = Math.abs(vf); this.pinta = a.pinta;
    this.kaasu += rajaa(s.kaasu - this.kaasu, -dt * 6, dt * 4); this.jarru += rajaa(s.jarru - this.jarru, -dt * 8, dt * 6);
    // renkaat kääntyvät niin paljon kuin pito kussakin vauhdissa riittää, joten täysi ohjaus on aina täysi pito
    const PITO = 14.5, om = Math.min(.72, Math.atan(1.12 * PITO * o.WB / Math.max(9, v * v))), tavoite = s.ohj * om, vasta = tavoite * this.ohj < 0 || !s.ohj, no = om * (vasta ? 9 : 5.2) * dt; this.ohj += rajaa(tavoite - this.ohj, -no, no);
    let F = 0; const M = o.massa, raja = o.pito * pk * G * (o.sahko ? .95 : .8);
    if (!this.ilmassa) {
      const per = this.jarru > .02 && vf < .8 && this.kaasu < .1;
      if (per) F = vf > -9 ? -3.2 * pk * this.jarru : 0;
      else { if (this.kaasu > 0) F += (vf < o.vmax ? Math.min(o.P * .84 / M / Math.max(v, 3), raja) : 0) * this.kaasu * (vf < -.5 ? 2 : 1); if (this.jarru > 0) F -= Math.sign(vf) * Math.min(9.4 * pk, v / dt) * this.jarru; }
      F -= Math.sign(vf) * Math.min(v / dt, .13 + (this.kaasu < .05 && !per ? .55 : 0) + (a.pinta === 'maa' ? 1.1 + v * .07 : 0) + (s.kasi ? 5 * pk : 0)); F -= .6 * o.cda * vf * v / M;
      const e = 2.2, mä = (this.m.alla(this.x + fx * e, this.z + fz * e, this.y + .6, {}).y - this.m.alla(this.x - fx * e, this.z - fz * e, this.y + .6, {}).y) / (2 * e); F -= rajaa(mä, -.5, .5) * G * .8;
      vf += F * dt; if (Math.abs(vf) < .06 && !s.kaasu && !s.jarru) vf = 0; this.ax += (F - this.ax) * Math.min(1, dt * 7);
      // ohjautuminen: kääntymisnopeutta rajoittaa sivupito
      const ay = PITO * pk * (s.kasi ? 1.45 : this.jarru > .1 ? .95 : this.kaasu < .1 ? 1.06 : 1), haluttu = vf / o.WB * Math.tan(this.ohj), rm = ay / Math.max(v, 1.5), tr = rajaa(haluttu, -rm, rm) * (s.kasi && v > 5 ? 1.35 : 1);
      this.r += (tr - this.r) * Math.min(1, dt * (s.kasi ? 5 : 13)); const sivu = (s.kasi ? 4.2 : PITO * VAUHTI * 1.3) * pk * (1 - .25 * (this.kaasu > .9 && v < 14 && o.P / M > 110 ? 1 : 0)), vv = vr; vr -= Math.sign(vr) * Math.min(Math.abs(vr), sivu * dt); this.luisto = Math.abs(vv) > 1.2 || (s.kasi && v > 4) || (this.jarru > .95 && v > 12 && s.jarru > .9) ? Math.min(1, .3 + Math.abs(vv) / 6) : 0;
    }
    this.vx = vf * fx - vr * fz; this.vz = vf * fz + vr * fx; this.yaw -= this.r * dt * VAUHTI;
    this.x += this.vx * dt * VAUHTI; this.z += this.vz * dt * VAUHTI; this.vf = vf; this.vl = vr; this.ay = this.r * vf;
    const mm = this.m; if (this.x < mm.x0 + 25 || this.x > mm.x1 - 25 || this.z < mm.z0 + 25 || this.z > mm.z1 - 25) { this.x = rajaa(this.x, mm.x0 + 25, mm.x1 - 25); this.z = rajaa(this.z, mm.z0 + 25, mm.z1 - 25); this.vx *= -.2; this.vz *= -.2; this.raja = true; }
    this.vy -= G * 1.5 * dt; this.y += this.vy * dt; const y = mm.alla(this.x, this.z, this.y, this.a).y;
    if (this.y <= y + .02) { const n = (y - this.y) / dt; if (this.vy < -4) this.tarina = Math.min(1, -this.vy / 12); this.y = y; this.vy = Math.max(0, Math.min(n, 5)) * .82; this.ilmassa = false; } else if (this.y - y < .22 && this.vy < 1.5) { this.y += (y - this.y) * .35; this.vy = Math.min(this.vy, 0); this.ilmassa = false; } else this.ilmassa = true;
    this.tormaa();
  }
  sysaa(nx, nz, syv, kimmo = .25) { // työntö esteestä ulos + nopeuden heijastus
    this.x += nx * syv; this.z += nz * syv; const vn = this.vx * nx + this.vz * nz; if (vn < 0) { this.vx -= nx * vn * (1 + kimmo); this.vz -= nz * vn * (1 + kimmo); this.vx *= .985; this.vz *= .985; this.isku = Math.max(this.isku || 0, -vn); }
  }
  tormaa() {
    const L = this.o.WB * .62;
    for (const k of [L, 0, -L]) {
      const R = .92, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), X = this.x + fx * k, Z = this.z + fz * k;
      const kaanna = (nx, nz) => { if (!k) return; const vn = -(this.vx * nx + this.vz * nz); if (vn > .5) this.r += rajaa((fx * nz - fz * nx) * Math.sign(k) * vn * .12, -1.2, 1.2) * -1; };
      for (const s of this.m.seinat.get(Math.floor(X / 25) * 8192 + Math.floor(Z / 25)) || []) {
        if (this.y > s.top) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, t = rajaa(((X - s.ax) * dx + (Z - s.az) * dz) / (dx * dx + dz * dz), 0, 1), qx = X - s.ax - dx * t, qz = Z - s.az - dz * t, d = Math.hypot(qx, qz);
        if (d < R) { const sis = qx * s.nx + qz * s.nz < 0 && t > 0 && t < 1; const nx = sis ? s.nx : qx / (d || 1), nz = sis ? s.nz : qz / (d || 1); kaanna(nx, nz); this.sysaa(nx, nz, sis ? R + d : R - d); return; }
      }
      for (let a = Math.floor((X - 2) / 25); a <= Math.floor((X + 2) / 25); a++) for (let b = Math.floor((Z - 2) / 25); b <= Math.floor((Z + 2) / 25); b++) for (const p of this.m.rungot.get(a * 8192 + b) || []) { const dx = X - p.x, dz = Z - p.z, d = Math.hypot(dx, dz); if (d < R * .9 + p.r && d > .001) { kaanna(dx / d, dz / d); this.sysaa(dx / d, dz / d, R * .9 + p.r - d, .1); return; } }
    }
  }
}
