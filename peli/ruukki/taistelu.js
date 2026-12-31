// Pelin säännöt: pelaaja, aseet, robotit, ammukset, aallot ja pisteet. Ei grafiikkaa eikä ääntä: ne lukevat tilan ja tapahtumat.
import { Navi } from './tormays.js';

const raja = (v, a, b) => v < a ? a : v > b ? b : v, lahesty = (v, k, m) => v < k ? Math.min(v + m, k) : Math.max(v - m, k);
export const ASEET = [
  { id: 'niitti', nimi: 'Niittikivääri', lipas: 32, vara: 160, maxVara: 256, vahinko: 20, vali: .098, haje: .016, hajeT: .0035, potku: .0085, lataus: 1.75, auto: true, haulit: 1, l0: 40, l1: 90, heikko: 2, zoom: .72 },
  { id: 'pultti', nimi: 'Pulttipistooli', lipas: 12, vara: Infinity, maxVara: Infinity, vahinko: 34, vali: .17, haje: .008, hajeT: .002, potku: .02, lataus: 1.15, auto: false, haulit: 1, l0: 25, l1: 60, heikko: 2.2, zoom: .8 },
  { id: 'hylsy', nimi: 'Haulikko', lipas: 6, vara: 30, maxVara: 48, vahinko: 14, vali: .8, haje: .052, hajeT: .036, potku: .05, lataus: 2.2, auto: false, haulit: 10, l0: 9, l1: 26, heikko: 1.4, zoom: .85 }
];
// osat: osumapallot [x, y, z, säde, vahinkokerroin] robotin omassa suunnassa (z eteen)
export const LAJIT = {
  juoksija: { hp: 55, r: .42, h: 1.35, v: 6.1, pist: 100, osat: [[0, .95, .05, .36, 1], [0, .5, 0, .3, .8], [0, 1.18, .3, .17, 2]] },
  ampuja: { hp: 90, r: .42, h: 1.95, v: 3.4, pist: 150, osat: [[0, 1.25, 0, .4, 1], [0, .85, 0, .32, 1], [0, .4, 0, .3, .8], [0, 1.76, .04, .2, 2]] },
  kopteri: { hp: 48, r: .5, h: .5, v: 6, pist: 150, lento: true, osat: [[0, .25, 0, .42, 1], [0, .2, .3, .17, 2]] },
  jarkale: { hp: 800, r: 1, h: 3.1, v: 2.1, pist: 1500, osat: [[0, 2.1, 0, .95, .8], [0, 1.2, 0, .8, .8], [.55, .5, 0, .5, .5], [-.55, .5, 0, .5, .5], [0, 1.75, .75, .42, 2.2]] }
};
const P = { r: .34, h: 1.76, kyykky: 1.15, silma: 1.62, silmaK: 1.0 };
export const aallonRobotit = n => { // aallon kokoonpano järjestyksessä
  const o = [], iso = n % 5 === 0 ? n / 5 : 0, m = Math.round((4 + n * 1.9) * (iso ? .6 : 1)); for (let i = 0; i < Math.min(m, 44); i++) { const k = i * .6180339 % 1; o.push(n >= 3 && k < Math.min(.3, .1 + n * .025) ? 'kopteri' : k > (n === 1 ? .62 : Math.max(.42, .66 - n * .03)) ? 'ampuja' : 'juoksija'); } for (let i = 0; i < iso; i++) o.splice(2 + i * 6, 0, 'jarkale'); return o;
};

export class Taistelu {
  constructor(tor, raja_, tiedot, o = {}) {
    this.t = tor; this.o = { apu: 0, maxElossa: 15, r: Math.random, ...o }; this.synnyt = tiedot.synnyt; this.alku = tiedot.alku; this.paikat = tiedot.varusteet; const a = this.alku; this.navi = new Navi(tor, raja_).karsi(a.x, a.z); this.naviI = new Navi(tor, raja_, 1.05).karsi(a.x, a.z); this.s = { x: 0, z: 0 }; this.uusi();
  }
  uusi() {
    const a = this.alku; this.p = { x: a.x, z: a.z, y: this.t.maa(a.x, a.z), vx: 0, vy: 0, vz: 0, r: P.r, h: P.h, maassa: true, yaw: a.yaw, pitch: 0, hp: 100, silma: P.silma, kyykky: 0, tahtays: 0, osumasta: 99, matka: 0, juoksu: false, elossa: true };
    this.ase = 0; this.aseet = ASEET.map(d => ({ d, lippaassa: d.lipas, vara: d.vara })); this.vaihto = 0; this.jaahy = 0; this.lataus = 0; this.kuuma = 0; this.potku = 0; this.liipaisin = false;
    this.robotit = []; this.ammukset = []; this.varusteet = []; this.tapahtumat = []; this.aalto = 0; this.jono = []; this.tauko = 4; this.syntyT = 0; this.pisteet = 0; this.ketju = 0; this.ketjuT = 0; this.tapot = 0; this.laukauksia = 0; this.osumia = 0; this.aika = 0; this.loppu = false; this.hiljaa = 0; this.naviT = this.naviIT = 0; this.navi.valmiiksi(a.x, a.z); this.naviI.valmiiksi(a.x, a.z); this.nro = 0;
  }
  tap(t, o) { this.tapahtumat.push({ t, ...o }); }
  silma() { const p = this.p; return p.y + p.silma; }
  get jaljella() { return this.jono.length + this.robotit.length; }

  askel(dt, sy) {
    if (this.loppu) { this.robotit.forEach(r => this.robotti(r, dt)); this.lenna(dt); return; } this.aika += dt; this.pelaaja(dt, sy); this.aseAskel(dt, sy); if ((this.naviT -= dt) <= 0 && this.navi.paivita(this.p.x, this.p.z)) this.naviT = .22; if ((this.naviIT -= dt) <= 0 && this.robotit.some(r => r.laji === 'jarkale') && this.naviI.paivita(this.p.x, this.p.z)) this.naviIT = .5;
    this.erota(dt); for (let i = this.robotit.length - 1; i >= 0; i--) { this.robotti(this.robotit[i], dt); if (this.robotit[i].hp <= 0) this.robotit.splice(i, 1); } this.lenna(dt); this.nouda(dt); this.aallot(dt); if (this.ketjuT > 0 && (this.ketjuT -= dt) <= 0) this.ketju = 0;
  }

  // --- pelaaja ---
  pelaaja(dt, sy) {
    const p = this.p, c = Math.cos(p.yaw), s = Math.sin(p.yaw); let f = sy.eteen, k = sy.sivu; const l = Math.hypot(f, k); if (l > 1) { f /= l; k /= l; }
    if (sy.kyykky) p.kyykky = Math.min(1, p.kyykky + dt * 7); else if (p.kyykky > 0) { const h = p.h; p.h = P.h; let tila = true; for (const b of this.t.lahella(p.x, p.z)) if (b.y0 > p.y + .5 && b.y0 < p.y + P.h && !b.verkko && this.t.etaisyys(b, p.x, p.z) < p.r) tila = false; if (tila) p.kyykky = Math.max(0, p.kyykky - dt * 7); else p.h = h; } p.h = P.h + (P.kyykky - P.h) * p.kyykky; p.silma = P.silma + (P.silmaK - P.silma) * p.kyykky;
    p.tahtays = lahesty(p.tahtays, sy.tahtaa && !this.lataus && this.vaihto < .1 ? 1 : 0, dt * 5.5); p.juoksu = !!sy.juoksu && f > .5 && p.tahtays < .3 && !p.kyykky && !this.lataus && l > .6; const v = (p.juoksu ? 7.6 : 5.1) * (1 - .42 * p.tahtays) * (1 - .5 * p.kyykky), tx = (-s * f + c * k) * v, tz = (-c * f - s * k) * v, a = (p.maassa ? l > .05 ? 48 : 40 : 11) * dt, ex = tx - p.vx, ez = tz - p.vz, e = Math.hypot(ex, ez), q = e > a ? a / e : 1; p.vx += ex * q; p.vz += ez * q;
    if (sy.hyppy && p.maassa && p.kyykky < .5) { p.vy = 6.1; p.maassa = false; this.tap('hyppy'); } const ilm = !p.maassa, ox = p.x, oz = p.z; this.t.liiku(p, dt); if (ilm && p.maassa) this.tap('lasku', { v: -(p.osuma || 0) });
    if (p.maassa) { p.matka += Math.hypot(p.x - ox, p.z - oz); if (p.matka > (p.juoksu ? 2.6 : 2)) { p.matka = 0; this.tap('askel', { juoksu: p.juoksu }); } } p.osumasta += dt; if (p.osumasta > 5 && p.hp < 100) p.hp = Math.min(100, p.hp + 11 * dt);
  }
  vahingoita(n, x, z) { const p = this.p; if (!p.elossa) return; p.hp -= n; p.osumasta = 0; this.tap('sattui', { n, x, z }); if (p.hp <= 0) { p.hp = 0; p.elossa = false; this.loppu = true; this.tap('loppu'); } }

  // --- aseet ---
  suunta(yaw, pitch) { const c = Math.cos(pitch); return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c]; }
  valitse(i) { if (i === this.ase || !this.aseet[i]) return; this.ase = i; this.vaihto = .42; this.lataus = 0; this.tap('vaihto', { ase: i }); }
  aseAskel(dt, sy) {
    const p = this.p, A = this.aseet[this.ase], d = A.d; if (sy.ase != null && sy.ase !== this.ase) { this.valitse(sy.ase); return; }
    this.vaihto = Math.max(0, this.vaihto - dt); this.jaahy = Math.max(0, this.jaahy - dt); this.kuuma = Math.max(0, this.kuuma - dt * 2.6); { const v = this.potku * Math.min(1, dt * 7); this.potku -= v; p.pitch = raja(p.pitch - v * .8, -1.5, 1.5); }
    if (this.lataus > 0 && (this.lataus -= dt) <= 0) { const n = Math.min(d.lipas - A.lippaassa, A.vara); A.lippaassa += n; A.vara -= n; this.lataus = 0; this.tap('ladattu'); }
    const paina = sy.tuli && !this.liipaisin; this.liipaisin = !!sy.tuli; if ((sy.lataa || (!A.lippaassa && (paina || d.auto && sy.tuli))) && !this.lataus && !this.vaihto && A.lippaassa < d.lipas && A.vara > 0) { this.lataus = d.lataus; this.tap('lataa', { ase: this.ase }); return; }
    if (!sy.tuli || this.jaahy > 0 || this.vaihto > .08 || this.lataus) return; if (!A.lippaassa) { if (paina || d.auto) { this.tap('tyhja'); this.valitse(1); } return; } if (!d.auto && !paina && !sy.sarja) return; this.laukaise(A);
  }
  laukaise(A) {
    const p = this.p, d = A.d, y = this.silma(), R = this.o.r, liike = Math.hypot(p.vx, p.vz) / 7.6; A.lippaassa--; this.jaahy = d.vali; this.laukauksia++; const h = (d.haje + (d.hajeT - d.haje) * p.tahtays) * (d.haulit > 1 ? 1 : (.55 + this.kuuma * 1.1 + liike * (1 - p.tahtays) * 1.2 + (p.maassa ? 0 : 1.5))); this.kuuma = Math.min(1, this.kuuma + d.vali * 1.7);
    let [bx, by, bz] = this.suunta(p.yaw, p.pitch); if (this.o.apu) { const k = this.kohde(this.o.apu); if (k) { const m = .75; bx += (k.x - bx) * m; by += (k.y - by) * m; bz += (k.z - bz) * m; const l = Math.hypot(bx, by, bz); bx /= l; by /= l; bz /= l; } }
    const osumat = []; let osui = false; for (let i = 0; i < d.haulit; i++) { const a = R() * 6.2832, q = Math.sqrt(R()) * h, ux = Math.hypot(bx, bz) || 1, rx = -bz / ux, rz = bx / ux, sx = -rz * by, sy = Math.hypot(bx, bz), sz = rx * by, c = Math.cos(a) * q, s = Math.sin(a) * q; let dx = bx + rx * c + sx * s, dy = by + sy * s, dz = bz + rz * c + sz * s; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      const S = this.t.sade(p.x, y, p.z, dx, dy, dz, 160), t = S ? S.t : 160, r = this.osuRobottiin(p.x, y, p.z, dx, dy, dz, t); if (r) { osui = true; const v = d.vahinko * (r.t < d.l0 ? 1 : 1 - .65 * raja((r.t - d.l0) / (d.l1 - d.l0), 0, 1)) * (r.k > 1 ? d.heikko * r.k / 2 : r.k); osumat.push({ x: p.x + dx * r.t, y: y + dy * r.t, z: p.z + dz * r.t, nx: -dx, ny: -dy, nz: -dz, robotti: r.r, heikko: r.k > 1 }); this.osu(r.r, v, dx, dz, r.k > 1); } else osumat.push(S ? { x: p.x + dx * t, y: y + dy * t, z: p.z + dz * t, nx: S.nx, ny: S.ny, nz: S.nz, aine: S.b ? S.b.aine : 'maa' } : { x: p.x + dx * 160, y: y + dy * 160, z: p.z + dz * 160, ohi: true }); }
    if (osui) this.osumia++; const k = d.potku * (1 - .35 * p.tahtays) * (1 - .25 * p.kyykky); this.potku += k; p.pitch = raja(p.pitch + k, -1.5, 1.5); p.yaw += (R() - .5) * k * .7; this.tap('laukaus', { ase: this.ase, osumat });
  }
  osuRobottiin(ox, oy, oz, dx, dy, dz, max) {
    let o = null, bt = max; for (const r of this.robotit) { if (r.hp <= 0) continue; const kx = r.x - ox, kz = r.z - oz, u = kx * dx + kz * dz + (r.y + r.h / 2 - oy) * dy; if (u < -2 || u > bt + 2) continue; const s = Math.sin(r.yaw), c = Math.cos(r.yaw); let oma = null; for (const [px, py, pz, R, k] of r.d.osat) { const x = r.x + px * c + pz * s - ox, y = r.y + py - oy, z = r.z - px * s + pz * c - oz, b = x * dx + y * dy + z * dz, q = x * x + y * y + z * z - b * b; if (b < 0 || q > R * R) continue; const t = b - Math.sqrt(R * R - q); if (t < 0 || t > bt + (k > 1 ? .5 : 0)) continue; if (!oma || k > oma.k && k > 1 || (oma.k <= 1 && t < oma.t)) oma = { r, t, k }; } if (oma && oma.t < bt) { o = oma; bt = oma.t; } } return o;
  }
  kohde(kulma) { // lähimpänä tähtäintä oleva näkyvä robotti: suunta heikkoon kohtaan tai runkoon
    const p = this.p, y = this.silma(), [dx, dy, dz] = this.suunta(p.yaw, p.pitch); let o = null, bk = Math.cos(kulma); for (const r of this.robotit) for (const i of [0, r.d.osat.length - 1]) { const [px, py, pz] = r.d.osat[i], s = Math.sin(r.yaw), c = Math.cos(r.yaw), x = r.x + px * c + pz * s - p.x, Y = r.y + py - y, z = r.z - px * s + pz * c - p.z, l = Math.hypot(x, Y, z), k = (x * dx + Y * dy + z * dz) / l; if (k > bk && l < 70 && this.t.nakee(p, y, { x: p.x + x, z: p.z + z }, y + Y)) { bk = k; o = { x: x / l, y: Y / l, z: z / l, r, l }; } } return o;
  }
  osu(r, v, dx, dz, heikko) {
    if (r.hp <= 0) return; r.hp -= v; r.valahdys = 1; r.hereilla = true; if (r.laji !== 'jarkale') { const k = Math.min(2.4, v * .05); r.vx += dx * k; r.vz += dz * k; if (v > r.max * .45 && r.tila !== 'horjuu') { r.tila = 'horjuu'; r.tt = .45; } } if (r.hp <= 0) this.tapa(r, heikko, dx, dz); else this.tap('osuma', { r, heikko, v });
  }
  tapa(r, heikko, dx = 0, dz = 0) {
    r.hp = 0; this.tapot++; this.ketju = Math.min(8, this.ketju + 1); this.ketjuT = 4.5; const k = 1 + (this.ketju - 1) * .5, n = Math.round(r.d.pist * (heikko ? 1.5 : 1) * k / 10) * 10; this.pisteet += n; this.hiljaa = 0; this.tap('tuho', { r, heikko, n, dx, dz, kerroin: k });
    if (r.laji === 'jarkale') for (let i = 0; i < 3; i++) this.pudota(i ? 'panokset' : 'laukku', r.x + (this.o.r() - .5) * 3, r.z + (this.o.r() - .5) * 3); else if (this.o.r() < (this.aseet[0].vara + this.aseet[2].vara * 3 < 90 ? .4 : .16)) this.pudota('panokset', r.x, r.z); else if (this.p.hp < 45 && this.o.r() < .25) this.pudota('laukku', r.x, r.z);
  }

  // --- robotit ---
  synnyta(laji, x, z) { const d = LAJIT[laji], k = 1 + Math.max(0, this.aalto - 1) * .045, r = { nro: ++this.nro, laji, d, x, z, y: this.t.lattia(x, z, this.t.maa(x, z) + .5, d.r) + (d.lento ? 3 : 0), vx: 0, vy: 0, vz: 0, r: d.r, h: d.h, yaw: 0, hp: d.hp * k, max: d.hp * k, tila: 'tulo', tt: .7, nakyy: false, nakoT: this.o.r() * .3, jaahy: 1 + this.o.r() * 1.5, sivu: this.o.r() < .5 ? -1 : 1, sivuT: 0, jumi: 0, kulku: this.o.r() * 6, valahdys: 0, sarja: 0, maassa: true, matkaT: 0 }; r.yaw = Math.atan2(this.p.x - x, this.p.z - z); this.robotit.push(r); this.tap('synty', { r }); return r; }
  erota(dt) { const l = this.robotit; for (let i = 0; i < l.length; i++) { for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (Math.abs(a.y - b.y) > 2) continue; const dx = b.x - a.x, dz = b.z - a.z, m = a.r + b.r + .25, q = dx * dx + dz * dz; if (q > m * m || q < 1e-6) continue; const e = Math.sqrt(q), k = (m - e) / e * 14 * dt, wa = b.r / (a.r + b.r); a.vx -= dx * k * wa * 3; a.vz -= dz * k * wa * 3; b.vx += dx * k * (1 - wa) * 3; b.vz += dz * k * (1 - wa) * 3; } const a = l[i], dx = a.x - this.p.x, dz = a.z - this.p.z, m = a.r + this.p.r + .15, e = Math.hypot(dx, dz); if (e < m && e > 1e-3 && Math.abs(a.y - this.p.y) < 1.6) { a.vx += dx / e * 20 * dt; a.vz += dz / e * 20 * dt; } } }
  robotti(r, dt) {
    const p = this.p, d = r.d, dx = p.x - r.x, dz = p.z - r.z, e = Math.hypot(dx, dz) || .01, S = this.s, R = this.o.r; r.valahdys = Math.max(0, r.valahdys - dt * 6); r.jaahy -= dt; if (r.tt > 0) r.tt -= dt;
    if ((r.nakoT -= dt) <= 0) { r.nakoT = .2 + R() * .12; const n = p.elossa && e < 55 && this.t.nakee(r, r.y + d.h * .8, p, p.y + p.h * .75); r.nakyi = n && r.nakyy; r.nakyy = n; }
    let tx = 0, tz = 0, v = d.v * (1 + Math.min(.25, this.aalto * .012)), kaanny = Math.atan2(dx, dz); const polku = () => { const nv = r.laji === 'jarkale' ? this.naviI : this.navi; if (nv.suunta(r.x, r.z, S)) { tx = S.x; tz = S.z; kaanny = Math.atan2(tx, tz); } else if (nv.matka(r.x, r.z) > 1e6) r.eksy = (r.eksy || 0) + dt; }, ampujia = () => this.robotit.reduce((n, q) => n + (q.tila === 'tahtaa' || q.tila === 'sarja' ? 1 : 0), 0) < 2 + this.aalto / 4;
    if ((r.sivuT -= dt) <= 0) { r.sivuT = 1 + R() * 1.6; r.sivu = R() < .5 ? -1 : 1; } const px = dx / e, pz = dz / e; const lyo = (m, n) => { if (e < m && Math.abs(p.y - r.y) < 1.7) this.vahingoita(n, r.x, r.z); };
    if (!p.elossa) { v *= .3; if (r.tila !== 'tulo') r.tila = 'jahti'; if (e > 5) polku(); }
    else if (r.tila === 'tulo' || r.tila === 'horjuu') { if (r.tt <= 0) r.tila = 'jahti'; }
    else if (r.laji === 'juoksija') {
      if (r.tila === 'isku') { v = 1.2; tx = px; tz = pz; if (r.tt <= 0) { lyo(2.2, 11); this.tap('isku', { r }); r.tila = 'jahti'; r.jaahy = .9; } }
      else if (r.tila === 'kyyry') { v = 0; if (r.tt <= 0) { r.vx = px * 10.5; r.vz = pz * 10.5; r.vy = 4.6; r.maassa = false; r.tila = 'loikka'; r.tt = .9; this.tap('loikka', { r }); } }
      else if (r.tila === 'loikka') { v = -1; if (e < 1.5) { lyo(1.8, 13); this.tap('isku', { r }); r.tila = 'jahti'; r.jaahy = 1.1; } else if (r.maassa || r.tt <= 0) { r.tila = 'jahti'; r.jaahy = .5; } }
      else if (e < 1.75 && r.jaahy <= 0 && Math.abs(p.y - r.y) < 1.7) { r.tila = 'isku'; r.tt = .32; } else if (r.nakyi && e > 4 && e < 7.5 && r.jaahy <= 0 && r.maassa && R() < dt * 1.3) { r.tila = 'kyyry'; r.tt = .38; } else if (e < 1.5) v = 0; else if (r.nakyi && e < 9 && Math.abs(p.y - r.y) < .7) { const w = Math.sin(this.aika * 3 + r.nro) * .35; tx = px - pz * w; tz = pz + px * w; if (r.jumi > .4) polku(); } else polku();
    } else if (r.laji === 'ampuja') {
      if (r.tila === 'tahtaa') { v = .8; tx = -pz * r.sivu; tz = px * r.sivu; if (r.tt <= 0) { r.tila = 'sarja'; r.sarja = 3; r.tt = 0; } }
      else if (r.tila === 'sarja') { v = 0; if (r.tt <= 0) { if (r.nakyy) this.ammu(r, 25, 7, .035 + .02 * Math.hypot(p.vx, p.vz) / 7); r.tt = .17; if (--r.sarja <= 0) { r.tila = 'jahti'; r.jaahy = 1.5 + R() * 1.4; } } }
      else if (r.nakyi && e < 27) { if (r.jaahy <= 0 && ampujia()) { r.tila = 'tahtaa'; r.tt = .55; this.tap('tahtaa', { r }); } const s = e < 8 ? -1 : e > 17 ? .8 : 0; tx = px * s - pz * r.sivu * .8; tz = pz * s + px * r.sivu * .8; v *= .72; if (r.jumi > .35) { r.sivu *= -1; r.jumi = 0; } } else polku();
    } else if (r.laji === 'kopteri') {
      if (r.nakyi && e < 24) { const s = e < 9 ? -.8 : e > 15 ? .8 : 0; tx = px * s - pz * r.sivu; tz = pz * s + px * r.sivu; v *= .65; if (r.jumi > .3) { r.sivu *= -1; r.jumi = 0; } if (r.tila === 'tahtaa') { if (r.tt <= 0) { if (r.nakyy) this.ammu(r, 23, 5, .04); r.tila = 'jahti'; r.jaahy = 1.1 + R() * .9; } } else if (r.jaahy <= 0 && ampujia()) { r.tila = 'tahtaa'; r.tt = .4; } } else { r.tila = 'jahti'; polku(); }
      const maa = this.t.lattia(r.x, r.z, r.y, .5), t = (r.nakyi ? 3.2 : 2.3) + Math.sin(this.aika * 1.7 + r.nro) * .3; r.vy += (raja((maa + t - r.y) * 3, -3, 3) - r.vy) * Math.min(1, dt * 4);
    } else { // järkäle
      if (r.tila === 'tomaytys') { v = 0; if (r.tt <= 0) { this.tap('rajahdys', { x: r.x + px * 1.4, y: r.y + .2, z: r.z + pz * 1.4, sade: 5.4, tomu: true }); if (e < 5.4 && p.y - r.y < 1) { this.vahingoita(28 * (1 - e / 9), r.x, r.z); p.vx += px * 7; p.vz += pz * 7; p.vy = 4; p.maassa = false; } r.tila = 'jahti'; r.jaahy = 1.6; } }
      else if (r.tila === 'heitto') { v = 0; if (r.tt <= 0) { const T = raja(e / 15, .7, 1.7), vy = (p.y + .3 - r.y - 2.6) / T + 6 * T; for (let i = -1; i <= 1; i++) { const w = i * .16, c = Math.cos(w), s = Math.sin(w), ax = dx + p.vx * T * .5, az = dz + p.vz * T * .5; this.ammukset.push({ x: r.x, y: r.y + 2.6, z: r.z, vx: (ax * c + az * s) / T, vy, vz: (az * c - ax * s) / T, g: 12, n: 22, sade: 3.2, ika: 0, kuona: true }); } this.tap('heitto', { r }); r.tila = 'jahti'; r.jaahy = 2.6 - Math.min(1, this.aalto * .04); } }
      else { if (e < 4.4 && r.jaahy <= 0) { r.tila = 'tomaytys'; r.tt = .85; this.tap('karjaisu', { r }); } else if (r.nakyi && e > 6 && e < 34 && r.jaahy <= 0) { r.tila = 'heitto'; r.tt = .7; this.tap('karjaisu', { r }); } if (e < 2.4) v = 0; else if (r.nakyi && e < 8) { tx = px; tz = pz; } else polku(); }
    }
    { const E = Math.atan2(Math.sin(kaanny - r.yaw), Math.cos(kaanny - r.yaw)), m = (r.laji === 'jarkale' ? 2 : 8) * dt; r.yaw += raja(E, -m, m); }
    if (v >= 0) { const l = Math.hypot(tx, tz) || 1, a = Math.min(1, dt * (d.lento ? 2.6 : r.laji === 'jarkale' ? 3 : 7)); r.vx += (tx / l * v * (tx || tz ? 1 : 0) - r.vx) * a; r.vz += (tz / l * v * (tx || tz ? 1 : 0) - r.vz) * a; } const ox = r.x, oz = r.z;
    if (d.lento) { const vy = r.vy; r.maassa = false; this.t.liiku(r, dt, 0); if (r.vy === 0) r.vy = vy * .2; } else this.t.liiku(r, dt); const m = Math.hypot(r.x - ox, r.z - oz); r.kulku += m; r.nopeus = m / dt; const halu = v > 0 && (tx || tz) ? v * dt : 0; r.jumi = halu && m < halu * .3 ? r.jumi + dt : Math.max(0, r.jumi - dt * 2);
    if (r.jumi > 1.6 || r.eksy > 3) { r.jumi = 0; r.eksy = 0; r.pakko = (r.pakko || 0) + 1; const q = (r.laji === 'jarkale' ? this.naviI : this.navi).lahinVapaa(r.x + (R() - .5) * 3, r.z + (R() - .5) * 3); if (r.pakko > 3 || q < 0) { const s = this.synty(); r.x = s[0]; r.z = s[1]; r.y = this.t.maa(s[0], s[1]) + (d.lento ? 3 : 0); r.pakko = 0; } else { r.x = this.navi.x0 + q % this.navi.W + .5; r.z = this.navi.z0 + (q / this.navi.W | 0) + .5; r.y = Math.max(r.y, this.t.maa(r.x, r.z)); } }
  }
  ammu(r, v, n, haje) { const p = this.p, s = Math.sin(r.yaw), c = Math.cos(r.yaw), lento = r.d.lento, ox = r.x + s * .6 + (lento ? 0 : -c * .32), oz = r.z + c * .6 + (lento ? 0 : s * .32), oy = r.y + (lento ? .1 : 1.28), R = this.o.r, e = Math.hypot(p.x - ox, p.z - oz), T = e / v * .55, h = () => (R() + R() - 1) * haje * e, x = p.x + p.vx * T + h() - ox, y = p.y + p.h * .68 + h() * .6 - oy, z = p.z + p.vz * T + h() - oz, l = Math.hypot(x, y, z); this.ammukset.push({ x: ox, y: oy, z: oz, vx: x / l * v, vy: y / l * v, vz: z / l * v, g: 0, n, sade: 0, ika: 0 }); this.tap('robolaukaus', { r, x: ox, y: oy, z: oz }); }
  lenna(dt) {
    const p = this.p; for (let i = this.ammukset.length - 1; i >= 0; i--) { const a = this.ammukset[i]; a.ika += dt; a.vy -= a.g * dt; const v = Math.hypot(a.vx, a.vy, a.vz), l = v * dt, dx = a.vx / v, dy = a.vy / v, dz = a.vz / v; let t = l, osui = false; const S = this.t.sade(a.x, a.y, a.z, dx, dy, dz, l); if (S) { t = S.t; osui = true; }
      if (p.elossa) { const kx = p.x - a.x, kz = p.z - a.z, u = raja(kx * dx + kz * dz, 0, t), qx = a.x + dx * u - p.x, qz = a.z + dz * u - p.z, qy = a.y + dy * u - p.y; if (qx * qx + qz * qz < (p.r + .1) ** 2 && qy > -.1 && qy < p.h + .08) { t = u; if (!a.sade) { this.vahingoita(a.n, a.x - a.vx, a.z - a.vz); this.ammukset.splice(i, 1); this.tap('bolttiloppu', { x: a.x + dx * u, y: a.y + dy * u, z: a.z + dz * u, pelaajaan: true }); continue; } osui = true; } }
      a.x += dx * t; a.y += dy * t; a.z += dz * t; if (!osui && a.ika < 5) continue; this.ammukset.splice(i, 1); if (a.sade) { this.tap('rajahdys', { x: a.x, y: a.y, z: a.z, sade: a.sade }); const e = Math.hypot(p.x - a.x, p.y + .8 - a.y, p.z - a.z); if (e < a.sade + .5) this.vahingoita(a.n * (1 - .7 * e / (a.sade + .5)), a.x, a.z); } else this.tap('bolttiloppu', { x: a.x, y: a.y, z: a.z, nx: S?.nx, ny: S?.ny, nz: S?.nz }); }
  }

  // --- varusteet ja aallot ---
  pudota(laji, x, z) { const q = this.navi.lahinVapaa(x, z); if (q >= 0 && !this.navi.vapaa[this.navi.ruutu(x, z)]) { x = this.navi.x0 + q % this.navi.W + .5; z = this.navi.z0 + (q / this.navi.W | 0) + .5; } this.varusteet.push({ laji, x, z, y: this.t.lattia(x, z, this.t.maa(x, z) + .4, .3), ika: 0 }); }
  nouda(dt) { const p = this.p; for (let i = this.varusteet.length - 1; i >= 0; i--) { const v = this.varusteet[i]; v.ika += dt; if (Math.hypot(v.x - p.x, v.z - p.z) > 1.25 || Math.abs(v.y - p.y) > 1.6) continue; if (v.laji === 'laukku') { if (p.hp > 99) continue; p.hp = Math.min(100, p.hp + 60); } else { let sai = false; for (const A of this.aseet) if (A.vara < A.d.maxVara) { A.vara = Math.min(A.d.maxVara, A.vara + A.d.lipas * 2); sai = true; } if (!sai) continue; } this.varusteet.splice(i, 1); this.tap('nouto', { laji: v.laji }); } }
  synty() { const p = this.p, R = this.o.r, l = this.synnyt.map(s => { const e = Math.hypot(s[0] - p.x, s[1] - p.z), n = this.t.nakee(p, this.silma(), { x: s[0], z: s[1] }, this.t.maa(...s) + 1.2); return [s, (e < 22 ? -200 : 0) + (n ? -45 : 0) - Math.abs(e - 48) + R() * 55]; }).sort((a, b) => b[1] - a[1]); return l[0][0]; }
  aallot(dt) {
    if (this.tauko > 0) { const e = Math.ceil(this.tauko); this.tauko -= dt; if (Math.ceil(this.tauko) !== e && this.tauko > 0 && this.tauko < 3) this.tap('tikitys'); if (this.tauko <= 0) { this.aalto++; this.jono = aallonRobotit(this.aalto); this.syntyT = 0; this.tap('aalto', { n: this.aalto, iso: this.jono.includes('jarkale') }); } return; }
    if (this.jono.length) { this.syntyT -= dt; if (this.syntyT <= 0 && this.robotit.length < Math.min(this.o.maxElossa, 6 + this.aalto)) { const s = this.synty(), R = this.o.r, q = this.navi.lahinVapaa(s[0] + (R() - .5) * 5, s[1] + (R() - .5) * 5); this.synnyta(this.jono.shift(), this.navi.x0 + q % this.navi.W + .5, this.navi.z0 + (q / this.navi.W | 0) + .5); this.syntyT = Math.max(.45, 1.5 - this.aalto * .08); } }
    else if (this.robotit.length) { if (this.robotit.length < 4 && (this.hiljaa += dt) > 30) { this.hiljaa = 12; const r = this.robotit.find(q => !q.nakyy && Math.hypot(q.x - this.p.x, q.z - this.p.z) > 18); if (r) { const s = this.synty(); r.x = s[0]; r.z = s[1]; r.y = this.t.maa(...s) + (r.d.lento ? 3 : 0); } } } // viimeiset eivät jää piiloon
    else { const b = 250 * this.aalto; this.pisteet += b; this.tauko = 9; this.tap('selvitty', { n: this.aalto, b }); for (let i = 0; i < 3; i++) { const [x, z] = this.paikat[(this.aalto * 2 + i * 3) % this.paikat.length]; if (this.varusteet.length < 9 && !this.varusteet.some(v => Math.hypot(v.x - x, v.z - z) < 2)) this.pudota(i === 1 ? 'laukku' : 'panokset', x, z); } }
  }
}
