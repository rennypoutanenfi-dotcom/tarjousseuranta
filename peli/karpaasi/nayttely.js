// Kaikki, mikä Nummelassa seisoo pelaajan takia: omat autot, myytävät autot, huutokaupan kohteet, talli, asiakkaat, myyjät ja väki.
import * as THREE from '../lib/three.module.min.js'; import { pysakoity, hintalappu, asetaMaahan } from './kalusto.js'; import { Hahmo, ulkonako } from './hahmot.js'; import { RUUDUT, OMARUUDUT, HUUTORUUDUT, HUUTOLAVA, TALLIRUUDUT, OMA, HUUTO, OVET } from './paikat.js'; import { PITKATUKAT } from './ihmistiedot.js'; import { eur } from './talous.js';
const NAKYY = 230, IHMISET = 90;
export class Nayttely {
  constructor(p) { this.p = p; this.S = p.S; this.m = p.m; this.autot = new Map(); this.vaki = new Map(); this.lahtevat = []; this.lava = -1; this.R = {}; this.merkit = this.renkaat(); this.t = 0; }
  renkaat() { // keltaiset renkaat maassa osoittavat paikat, joissa voi tehdä jotain
    const g = new THREE.RingGeometry(1.05, 1.35, 40).rotateX(-Math.PI / 2), m = new THREE.MeshBasicMaterial({ color: '#ffc814', transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -30 }), l = {}; for (const k in OVET) { const o = l[k] = new THREE.Mesh(g, m), q = OVET[k]; o.position.set(q.x, this.m.alla(q.x, q.z, 1e3, {}).y + .06, q.z); this.S.add(o); } return l;
  }
  // Missä auto seisoo juuri nyt? Ruutu pysyy samana, kunnes auto lähtee.
  paikka(a) { const T = this.p.T; if (a.sij) return a.sij; if (a.tila === 'talli') { const i = T.s.autot.filter(q => q.tila === 'talli').indexOf(a); return TALLIRUUDUT[i] || null; } if (a.liike) return null; if (a.tila === 'oma') return OMARUUDUT[T.s.autot.filter(q => q.tila === 'oma' && !q.sij && !q.liike).indexOf(a)] || null; if (a.tila === 'paja') return null; if (a.ruutu == null) { const v = new Set(T.s.autot.map(q => q.tila === 'varasto' && !q.liike ? q.ruutu : null)), jar = [6, 8, 4, 10, 2, 12, 0, 14, 7, 9, 5, 11, 3, 13, 1, 15, 16, 17, 18, 19, 20, 21]; a.ruutu = jar.find(i => !v.has(i)) ?? null; } return RUUDUT[a.ruutu] || null; }
  // Pyydetty tilanne: avain → {auto, paikka, lappu}
  halutut() {
    const { T, pihat, ajettava } = this.p, l = new Map(), { x, z } = this.p.missa(), lah = q => q && Math.hypot(q.x - x, q.z - z) < NAKYY; for (const a of T.s.autot) { if (a.tila !== 'varasto') a.ruutu = null; if (a === ajettava) continue; const q = this.paikka(a); if (lah(q)) l.set('a' + a.id, { auto: a, q, lappu: a.tila === 'varasto' && a.pyynti ? eur(a.pyynti) : '', oma: true }); }
    for (const i of T.s.ilmot) { const q = pihat[i.paikka]; if (i.auto !== ajettava && lah(q)) l.set('a' + i.auto.id, { auto: i.auto, q, lappu: eur(i.tarj ?? i.pyynti), pohja: '#fff', ilmo: i }); }
    T.s.huuto.L.forEach((k, i) => { if (k.tila !== 'odottaa' && i !== this.lava) return; const q = i === this.lava ? HUUTOLAVA : HUUTORUUDUT[i]; if (k.tila !== 'sinulle' && lah(q)) l.set('h' + T.s.huuto.p + '_' + i, { auto: k.auto, q, lappu: '', huuto: i }); }); return l;
  }
  avain(a) { return [a.vari, Math.round(a.puhdas * 5), a.osat.length].join(); }
  paivitaAutot(enint = 2) { // uusia autoja rakennetaan vain pari kerrallaan, ettei kuva nykäise
    const H = this.halutut(); for (const [k, o] of this.autot) { const h = H.get(k); if (!h || o.av !== this.avain(h.auto)) this.poista(k); else if (o.q !== h.q) { o.q = h.q; this.siirra(o); } } for (const [k, h] of H) { let o = this.autot.get(k); if (!o) { if (enint-- <= 0) continue; const g = pysakoity(h.auto); o = { g, q: h.q, av: this.avain(h.auto), lappu: null }; this.S.add(g); this.autot.set(k, o); this.siirra(o); } Object.assign(o, { auto: h.auto, oma: h.oma, ilmo: h.ilmo, huuto: h.huuto }); if (o.lappu !== h.lappu) { o.lappu = h.lappu; hintalappu(o.g, h.lappu, h.pohja); } }
    this.p.kavely.esteet = [...this.autot.values()].map(o => ({ x: o.q.x, z: o.q.z, yaw: o.q.yaw, L: o.g.mitat.L, W: o.g.mitat.W })); return [...H.keys()].every(k => this.autot.has(k));
  }
  siirra(o) { this.irti(o); asetaMaahan(o.g, this.m, o.q); if (o.g.lappu && o.q !== HUUTOLAVA) o.g.lappu.rotation.z = 0; o.R = {}; for (const s of [1.4, 0, -1.4]) { const x = o.q.x + Math.sin(o.q.yaw) * s, z = o.q.z + Math.cos(o.q.yaw) * s; this.m.lisaaRunko(o.R, x, z, .85); const l = this.m.rungot.get(Math.floor(x / 25) * 8192 + Math.floor(z / 25)); l[l.length - 1].auto = true; } }
  irti(o) { if (!o.R) return; for (const k of o.R.solut || []) { const l = this.m.rungot.get(k); if (l) { const j = l.filter(r => r.R !== o.R); l.length = 0; l.push(...j); } } o.R = null; }
  poista(k) { const o = this.autot.get(k); if (!o) return; this.irti(o); hintalappu(o.g, ''); o.g.maali.dispose(); o.g.removeFromParent(); this.autot.delete(k); }
  hae(id) { return [...this.autot.values()].find(o => o.auto.id === id); }
  // --- ihmiset ---
  ihmisia() {
    const { T, pihat } = this.p, l = new Map(), { x, z } = this.p.missa(), lah = q => q && Math.hypot(q.x - x, q.z - z) < IHMISET; T.s.asiakkaat.forEach((c, n) => { const a = T.auto(c.auto), q = a && this.paikka(a), koti = OMA.piste(-6 + n * 2, -21); let s = koti; if (q && OMA.sis(q.x, q.z).u > -40 && Math.hypot(q.x - OVET.toimisto.x, q.z - OVET.toimisto.z) < 70) { const p = T.s.asiakkaat.filter(d => d.auto === c.auto).indexOf(c), e = 1.75 + p * .75, w = p & 1 ? -1 : 1; s = { x: q.x + Math.cos(q.yaw) * e * w + Math.sin(q.yaw) * .5, z: q.z - Math.sin(q.yaw) * e * w + Math.cos(q.yaw) * .5, katso: q }; } if (lah(s)) l.set('c' + c.id, { ulk: c.ulk, nimi: c.nimi, s, c, tulo: T.s.t - c.tuli < 3 }); });
    for (const i of T.s.ilmot) { const q = pihat[i.paikka]; if (lah(q)) l.set('i' + i.id, { ulk: i.ulk, nimi: i.nimi, s: { x: q.mx, z: q.mz, katso: { x: q.tx, z: q.tz } }, ilmo: i }); }
    T.s.vaki.filter(v => v.li === 0 && v.rooli === 'myyja').slice(0, 4).forEach((v, n) => { const s = OMA.piste(-8 - n * 2.2, -23.4 + (n & 1) * .7); if (T.klo >= 510 && T.klo < 1100 && lah(s)) l.set('v' + v.id, { ulk: v.ulk, nimi: v.nimi, s: { ...s, katso: OMA.piste(-8 - n * 2.2, 0) }, vaki: v }); });
    if (T.s.huuto.L.some(k => k.tila === 'odottaa') || this.lava >= 0) for (let n = 0; n < 5; n++) { const s = n ? HUUTO.piste(-6.6 + (n & 1) * .9, -8.6 + n * 1.7) : HUUTO.piste(-12.6, .6); if (lah(s)) l.set('h' + n, { ulk: 9100 + n + T.s.huuto.p * 5, s: { ...s, katso: n ? HUUTOLAVA : HUUTO.piste(-6, 1) }, meklari: !n }); } return l;
  }
  paivitaVaki(enint = 1) {
    const H = this.ihmisia(); for (const [k, o] of this.vaki) if (!H.has(k)) { this.vaki.delete(k); if (o.c && Math.hypot(o.x - this.p.missa().x, o.z - this.p.missa().z) < IHMISET && this.lahtevat.length < 3) { o.kohde = OMA.piste(-34, 17); o.t = 14; this.lahtevat.push(o); } else o.h.vapauta(); }
    for (const [k, i] of H) { let o = this.vaki.get(k); if (!o) { if (enint-- <= 0) continue; const h = new Hahmo(ulkonako(i.ulk, i.nimi ? PITKATUKAT.has(i.nimi.split(' ')[0]) : undefined)), a = i.tulo ? OMA.piste(-30 + i.ulk % 3 * 1.3, 14 - i.ulk % 4 * 1.1) : i.s; this.S.add(h.g); o = { h, x: a.x, z: a.z, yaw: i.s.katso ? Math.atan2(i.s.katso.x - i.s.x, i.s.katso.z - i.s.z) : OMA.kulma(Math.PI / 2), v: 0 }; this.vaki.set(k, o); } o.s = i.s; o.c = i.c; o.ilmo = i.ilmo; o.tyontekija = i.vaki; o.meklari = i.meklari; }
  }
  // Ihmiset kävelevät paikalleen, kääntyvät pelaajaa kohti ja puhuvat neuvottelussa
  liiku(o, dt, k) {
    const dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz), me = this.p.missa(), e = Math.hypot(me.x - o.x, me.z - o.z); let tav = 0, suu = o.yaw; if (d > .35) { tav = Math.min(1.5, d * 1.6 + .3); suu = Math.atan2(dx, dz); } else if (e < 6 && !this.p.ajettava) suu = Math.atan2(me.x - o.x, me.z - o.z); else if (k.katso) suu = Math.atan2(k.katso.x - o.x, k.katso.z - o.z);
    const ero = Math.atan2(Math.sin(suu - o.yaw), Math.cos(suu - o.yaw)); o.yaw += ero * Math.min(1, dt * 4.5); if (tav) { const f = Math.min(d, tav * dt) / d; [o.x, o.z] = this.p.kavely.esta(o.x + dx * f, o.z + dz * f, this.m.maa(o.x, o.z)); } o.v = tav; const y = this.m.alla(o.x, o.z, 1e3, this.q ||= {}).y; o.h.aseta(o.x, y, o.z, o.yaw); o.y = y; o.h.g.visible = !this.puhuja || o === this.puhuja || Math.hypot(o.x - this.puhuja.x, o.z - this.puhuja.z) > 1.8; o.h.paivita(dt, tav, o === this.puhuja ? 'puhu' : o.meklari && this.lava >= 0 ? 'puhu' : o.ilmo || o.tyontekija ? 'katso' : 'seiso');
  }
  paivita(dt) { this.t += dt; if (this.t > .3) { this.t = 0; this.paivitaAutot(1); this.paivitaVaki(1); } for (const o of this.vaki.values()) this.liiku(o, dt, o.s); this.lahtevat = this.lahtevat.filter(o => { this.liiku(o, dt, o.kohde); o.t -= dt; if (o.t > 0 && Math.hypot(o.x - o.kohde.x, o.z - o.kohde.z) > .5) return true; o.h.vapauta(); return false; }); }
  tyhjenna() { for (const k of [...this.autot.keys()]) this.poista(k); for (const o of [...this.vaki.values(), ...this.lahtevat]) o.h.vapauta(); this.vaki.clear(); this.lahtevat = []; this.lava = -1; }
  kaikki() { for (let i = 0; i < 40 && !this.paivitaAutot(9); i++); this.paivitaVaki(20); }
}
