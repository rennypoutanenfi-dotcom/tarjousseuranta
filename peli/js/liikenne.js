// Muu liikenne: Sakan autot ajelevat tieverkkoa oikeaa kaistaa.
import { teeAuto } from './automalli.js';
const V = 1.3;
export class Liikenne {
  constructor(m, scene, autot, n) { this.m = m; this.l = []; for (let i = 0; i < n; i++) { const a = autot[(i * 7 + 3) % autot.length], g = teeAuto(a); g.visible = false; scene.add(g); this.l.push({ g, a, elossa: false, x: 0, z: 0, y: 0, yaw: 0, v: 0, sx: 0, sz: 0 }); } }
  synny(c, px, pz, lahi) {
    const m = this.m; for (let y = 0; y < 14; y++) {
      const r = m.tiet[Math.random() * m.tiet.length | 0]; if (r.c > 4 || r.L < 30 || r.u) continue; const s = Math.random() * r.L, d = r.ow ? 1 : Math.random() < .5 ? 1 : -1; Object.assign(c, { r, s, d }); const p = this.kohta(c); const e = Math.hypot(p[0] - px, p[1] - pz);
      if (e > 520 || e < (lahi ? 70 : 230)) continue; if (this.l.some(o => o !== c && o.elossa && Math.hypot(o.x - p[0], o.z - p[1]) < 25)) continue;
      c.x = p[0]; c.z = p[1]; c.yaw = p[2]; c.y = m.alla(c.x, c.z, r.y ? p[3] : 1e3, {}).y; c.v = 6; c.sx = c.sz = 0; c.elossa = c.g.visible = true; return;
    }
  }
  kohta(c) { const r = c.r; let j = 0; const s = Math.max(0, Math.min(r.L, c.s)); while (j < r.s.length - 2 && r.s[j + 1] < s) j++; const f = (s - r.s[j]) / Math.max(.01, r.s[j + 1] - r.s[j]), p = r.p, dx = p[2 * j + 2] - p[2 * j], dz = p[2 * j + 3] - p[2 * j + 1], l = Math.hypot(dx, dz) || 1, o = (r.ow ? 0 : this.m.puoli(r, s) / 2) * c.d; return [p[2 * j] + dx * f - dz / l * o, p[2 * j + 1] + dz * f + dx / l * o, Math.atan2(dx * c.d, dz * c.d), r.y ? r.y[j] + (r.y[j + 1] - r.y[j]) * f : null]; }
  paivita(dt, ajo) {
    const m = this.m, kaikki = [ajo, ...this.l], q = this.q ||= {};
    for (const c of this.l) {
      const e = Math.hypot(c.x - ajo.x, c.z - ajo.z); if (!c.elossa || e > 640) { c.elossa = c.g.visible = false; if (Math.random() < .2) this.synny(c, ajo.x, ajo.z, !this.kerran); continue; }
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let tav = Math.min(c.r.v * .92, 82) / 3.6; const vara = 7 + c.v * 1.1;
      for (const o of kaikki) { if (o === c || (o.elossa === false)) continue; const dx = o.x - c.x, dz = o.z - c.z, p = dx * fx + dz * fz, q = Math.abs(dx * fz - dz * fx); if (p > 0 && p < vara + 6 && q < 1.9 && Math.abs((o.y || 0) - c.y) < 3) tav = Math.min(tav, Math.max(0, (p - 7) * .7)); }
      const loppu = c.d > 0 ? c.r.L - c.s : c.s; if (loppu < 22) tav = Math.min(tav, 6 + loppu * .3); c.v += Math.max(-7 * dt, Math.min(2.2 * dt, tav - c.v)); c.s += c.d * c.v * dt * V;
      if (c.s < 0 || c.s > c.r.L) { // liittymä: arvo jatko
        const k = c.d > 0 ? c.r.k[c.r.k.length - 1] : c.r.k[1], ed = c.yaw, vaih = []; for (const [ri, i] of m.solmut[k] || []) { const r = m.tiet[ri]; if (r.c > 4 || r.u) continue; const n = r.p.length / 2; for (const d of [1, -1]) { if ((d > 0 && i >= n - 1) || (d < 0 && (i < 1 || r.ow))) continue; if (ri === c.r.i) continue; const b = i + d; let u = Math.atan2(r.p[2 * b] - r.p[2 * i], r.p[2 * b + 1] - r.p[2 * i + 1]) - ed; u = Math.abs(Math.atan2(Math.sin(u), Math.cos(u))); if (u < 2.5) vaih.push([r, r.s[i], d, 1.4 - u * .5]); } }
        if (!vaih.length) { c.elossa = c.g.visible = false; continue; } let t = Math.random() * vaih.reduce((a, b) => a + b[3], 0), v = vaih[0]; for (const q of vaih) { t -= q[3]; if (t <= 0) { v = q; break; } } [c.r, c.s, c.d] = v;
      }
      const p = this.kohta(c), k = Math.min(1, dt * 5); c.sx *= 1 - dt * 1.5; c.sz *= 1 - dt * 1.5; c.x += (p[0] - c.x) * k + c.sx * dt; c.z += (p[1] - c.z) * k + c.sz * dt; let u = p[2] - c.yaw; u = Math.atan2(Math.sin(u), Math.cos(u)); c.yaw += u * Math.min(1, dt * 4.5);
      const y = m.alla(c.x, c.z, p[3] ?? c.y + 1, q).y; c.y += (y - c.y) * Math.min(1, dt * 12); c.g.position.set(c.x, c.y + .05, c.z); const h = (m.alla(c.x + fx, c.z + fz, c.y + .5, q).y - m.alla(c.x - fx, c.z - fz, c.y + .5, q).y) / 2; c.g.rotation.set(-Math.atan(Math.max(-.3, Math.min(.3, h))), c.yaw, 0, 'YXZ'); for (const w of c.g.pyorat) w.p.rotation.x += c.v * dt / c.g.mitat.R;
      // törmäys pelaajaan
      if (e < 6 && Math.abs(ajo.y - c.y) < 2) for (const a of [1.3, -1.3]) for (const b of [1.3, -1.3]) { const dx = ajo.x + Math.sin(ajo.yaw) * a - c.x - fx * b, dz = ajo.z + Math.cos(ajo.yaw) * a - c.z - fz * b, d = Math.hypot(dx, dz); if (d < 1.85 && d > .01) { const nx = dx / d, nz = dz / d, s = 1.85 - d, vn = (ajo.vx - fx * c.v) * nx + (ajo.vz - fz * c.v) * nz; ajo.x += nx * s * .6; ajo.z += nz * s * .6; c.x -= nx * s * .4; c.z -= nz * s * .4; if (vn < 0) { ajo.vx -= nx * vn * .6; ajo.vz -= nz * vn * .6; c.sx += nx * vn * .7; c.sz += nz * vn * .7; c.v *= .5; ajo.isku = Math.max(ajo.isku || 0, -vn * .7); } } }
    }
    this.kerran = true;
  }
}
