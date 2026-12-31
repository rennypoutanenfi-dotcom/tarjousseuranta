// Jalan liikkuminen: liike, esteet, seurantakamera ja sen syötteet (näppäimet, hiiren veto, kosketussauva)
import * as THREE from '../lib/three.module.min.js';
const rajaa = (v, a, b) => v < a ? a : v > b ? b : v, kulma = d => Math.atan2(Math.sin(d), Math.cos(d)), SADE = .36, kt = new THREE.Vector3(), $ = s => document.querySelector(s);
const NAP = { KeyW: 'e', ArrowUp: 'e', KeyS: 't', ArrowDown: 't', KeyA: 'v', ArrowLeft: 'v', KeyD: 'o', ArrowRight: 'o', ShiftLeft: 'j', ShiftRight: 'j' };
export class Kavely {
  constructor(m, kosk, paalla) { // paalla() = ohjataanko nyt kävelijää
    Object.assign(this, { m, kosk, paalla, x: 0, z: 0, y: 0, yaw: 0, v: 0, kyaw: 0, kp: .16, lyh: 1, nap: {}, sx: 0, sy: 0, sormet: new Map(), katsottu: -9, aika: 0, esteet: [] });
    addEventListener('keydown', e => { const n = NAP[e.code]; if (!n || !paalla() || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; this.nap[n] = 1; e.preventDefault(); }); addEventListener('keyup', e => { const n = NAP[e.code]; if (n) this.nap[n] = 0; }); addEventListener('blur', () => this.vapauta());
    const c = $('#k'); c.addEventListener('pointerdown', e => { if (!paalla()) return; e.preventDefault(); document.activeElement?.blur(); try { c.setPointerCapture(e.pointerId); } catch { } const s = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; s.sauva = kosk && e.clientX < innerWidth * .46 && ![...this.sormet.values()].some(q => q.sauva); this.sormet.set(e.pointerId, s); this.piirraSauva(); });
    c.addEventListener('pointermove', e => { const s = this.sormet.get(e.pointerId); if (!s) return; if (!s.sauva) { const h = kosk ? .0062 : .0046; this.kyaw = kulma(this.kyaw - (e.clientX - s.x) * h); this.kp = rajaa(this.kp + (e.clientY - s.y) * h * .7, -.35, 1.05); this.katsottu = this.aika; } s.x = e.clientX; s.y = e.clientY; if (s.sauva) { const R = 50; let dx = s.x - s.x0, dy = s.y - s.y0, l = Math.hypot(dx, dy); if (l > R * 1.5) { const k = 1 - R * 1.5 / l; s.x0 += dx * k; s.y0 += dy * k; dx = s.x - s.x0; dy = s.y - s.y0; l = R * 1.5; } const q = l < 7 ? 0 : 1 / Math.max(R, l); this.sx = dx * q; this.sy = dy * q; this.piirraSauva(); } });
    for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, e => { const s = this.sormet.get(e.pointerId); if (!s) return; this.sormet.delete(e.pointerId); if (s.sauva) this.sx = this.sy = 0; this.piirraSauva(); }); c.addEventListener('contextmenu', e => e.preventDefault());
  }
  piirraSauva() { const e = $('#sauva'), s = [...this.sormet.values()].find(q => q.sauva); e.classList.toggle('nay', !!s); if (s) { e.style.transform = `translate(${s.x0}px,${s.y0}px)`; e.firstElementChild.style.transform = `translate(${this.sx * 42}px,${this.sy * 42}px)`; } }
  vapauta() { this.nap = {}; this.sx = this.sy = 0; this.sormet.clear(); this.piirraSauva(); }
  aseta(x, z, yaw = 0, y = 1e3) { this.x = x; this.z = z; this.yaw = this.kyaw = yaw; this.v = 0; this.lyh = 1; this.y = this.m.alla(x, z, y, {}).y; this.ky = null; this.tyonna(); }
  // Mahtuuko kohtaan seisomaan?
  vapaa(x, z, y) { const o = this.esta(x, z, y); return Math.hypot(o[0] - x, o[1] - z) < .02; }
  // Työntö ulos seinistä, rungoista ja autoista. esteet = [{x,z,yaw,L,W}] suorakulmioita tai {x,z,r}
  esta(x, z, y) {
    const c = Math.floor(x / 25) * 8192 + Math.floor(z / 25); for (let k = 0; k < 2; k++) {
      for (const s of this.m.seinat.get(c) || []) { if (y > s.top - .3) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, t = rajaa(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz), 0, 1), qx = x - s.ax - dx * t, qz = z - s.az - dz * t, d = Math.hypot(qx, qz); if (d < SADE) { const w = qx * s.nx + qz * s.nz; if (d < .01 || w < -.02) { x += s.nx * (SADE - w); z += s.nz * (SADE - w); } else { x += qx / d * (SADE - d); z += qz / d * (SADE - d); } } }
      for (const r of this.m.rungot.get(c) || []) { if (r.auto) continue; const dx = x - r.x, dz = z - r.z, d = Math.hypot(dx, dz), R = r.r + SADE; if (d < R && d > .001) { x += dx / d * (R - d); z += dz / d * (R - d); } }
      for (const a of this.esteet) { const dx = x - a.x, dz = z - a.z; if (a.r) { const d = Math.hypot(dx, dz), R = a.r + SADE; if (d < R && d > .001) { x += dx / d * (R - d); z += dz / d * (R - d); } continue; } if (Math.abs(dx) + Math.abs(dz) > 8) continue; const s = Math.sin(a.yaw), q = Math.cos(a.yaw), u = dx * s + dz * q, v = dx * q - dz * s, U = a.L / 2 + SADE, V = a.W / 2 + SADE; if (Math.abs(u) < U && Math.abs(v) < V) { let nu = u, nv = v; if (U - Math.abs(u) < V - Math.abs(v)) nu = Math.sign(u || 1) * U; else nv = Math.sign(v || 1) * V; x = a.x + nu * s + nv * q; z = a.z + nu * q - nv * s; } }
    } return [x, z];
  }
  tyonna() { [this.x, this.z] = this.esta(this.x, this.z, this.y); }
  paivita(dt) {
    this.aika += dt; const n = this.nap, on = this.paalla(); let e = on ? (n.e ? 1 : 0) - (n.t ? 1 : 0) - this.sy : 0, s = on ? (n.o ? 1 : 0) - (n.v ? 1 : 0) + this.sx : 0; const g = on && navigator.getGamepads?.()[0]; if (g) { const a = g.axes, d = v => Math.abs(v) > .14 ? v : 0; s += d(a[0] || 0); e -= d(a[1] || 0); this.kyaw -= d(a[2] || 0) * dt * 2.6; this.kp = rajaa(this.kp + d(a[3] || 0) * dt * 1.6, -.35, 1.05); if (d(a[2] || 0)) this.katsottu = this.aika; }
    const l = Math.hypot(e, s), m = Math.min(1, l), tav = m * (this.kosk ? 5.6 : n.j ? 6.6 : 3.6); if (l > .05) { const suu = this.kyaw + Math.atan2(-s, e); this.yaw += kulma(suu - this.yaw) * Math.min(1, dt * 11); if (this.aika - this.katsottu > 1.1 && e > -.3) this.kyaw += kulma(suu - this.kyaw) * Math.min(1, dt * .9 * Math.abs(s) / l); } // kamera kääntyy hitaasti kulkusuuntaan
    this.v += (tav - this.v) * Math.min(1, dt * 9); if (this.v < .03) this.v = 0; const osia = Math.ceil(this.v * dt / .2) || 1; for (let i = 0; i < osia; i++) { const d = this.v * dt / osia, x = this.x + Math.sin(this.yaw) * d, z = this.z + Math.cos(this.yaw) * d, y = this.m.alla(x, z, this.y + .6, this.q ||= {}).y; if (y - this.y < .75) { this.x = x; this.z = z; } this.tyonna(); this.x = rajaa(this.x, this.m.x0 + 30, this.m.x1 - 30); this.z = rajaa(this.z, this.m.z0 + 30, this.m.z1 - 30); }
    const y = this.m.alla(this.x, this.z, this.y + .6, this.q ||= {}).y; this.y = y < this.y - .4 ? this.y - Math.min(this.y - y, dt * 7) : this.y + (y - this.y) * Math.min(1, dt * 14);
  }
  kuvaa(dt, K, vapaa) { // vapaa = Kamera.vapaa: seinä kameran ja kävelijän välissä lyhentää etäisyyttä
    const p = this.kp, pysty = K.aspect < .8, r = (pysty ? 4.4 : 3.7) + p * 1.3, cx = Math.sin(this.kyaw), cz = Math.cos(this.kyaw), sivu = pysty ? 0 : -.42, H = 1.62, tx = this.x - cz * -sivu, tz = this.z + cx * -sivu; this.ky = this.ky == null || Math.abs(this.ky - this.y) > 3 ? this.y : this.ky + (this.y - this.ky) * Math.min(1, dt * 10); const x = tx - cx * r * Math.cos(p), z = tz - cz * r * Math.cos(p), t = Math.max(.2, vapaa(this.x, this.z, x, z, this.y + 1.4) - .08); this.lyh = t < this.lyh ? t : this.lyh + (t - this.lyh) * Math.min(1, dt * 3);
    const f = this.lyh, X = this.x + (x - this.x) * f, Z = this.z + (z - this.z) * f; K.position.set(X, Math.max(this.ky + H + Math.sin(p) * r * f + (1 - f) * .75, this.m.maa(X, Z) + .35), Z); kt.set(tx + cx * 2, this.ky + H - Math.sin(p) * 2, tz + cz * 2); K.lookAt(kt); if (Math.abs(K.fov - 58) > .05) { K.fov += (58 - K.fov) * Math.min(1, dt * 5); K.updateProjectionMatrix(); }
  }
}
