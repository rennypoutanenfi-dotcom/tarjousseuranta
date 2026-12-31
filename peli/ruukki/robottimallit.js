// Robottien ulkonäkö ja liikkeet. Jokainen robotti on muutama nivelletty osa, ja osat lentävät irti sen hajotessa.
import * as THREE from '../lib/three.module.min.js';
import { sarma, lier, putkiZ, pallo, rengas, yhdista } from './muodot.js';

const TER = '#3a3f42', TUM = '#1d2022', KIR = '#8f979b', VAL = '#ece8dc', KEL = '#d99a1c', ORA = '#c9541f', PUN = '#a92c1f', SIN = '#2d6a78', KUP = '#9a5f36';
const H = Math.PI / 2, raaja = (r1, r2, l, v, n = 10) => [[lier(r2, l, n, r1), v, 0, -l / 2, 0], [pallo(r1 * 1.35, 10, 8), TUM]];
let G; // geometriat tehdään kerran
function geometriat() {
  const saha = (() => { const s = new THREE.Shape(), n = 22; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + .75) / n * 6.2832; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * .33, Math.sin(a) * .33); s.lineTo(Math.cos(b) * .27, Math.sin(b) * .27); } return new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: false }).translate(0, 0, -.006).rotateY(H); })();
  return {
    juoksija: {
      runko: yhdista([[sarma(.4, .3, .58), TER, 0, 0, 0, -.12], [sarma(.44, .12, .46), KEL, 0, .17, -.02, -.12], [sarma(.12, .1, .5), TUM, 0, .25, -.05, -.12], [sarma(.3, .2, .2), TUM, 0, .22, .3], [rengas(.1, .022), KIR, 0, .23, .405], [lier(.09, .34), KUP, .27, .02, -.1, H], [lier(.09, .34), KUP, -.27, .02, -.1, H], [sarma(.05, .05, .5), KIR, .1, -.14, .3, .2], [sarma(.05, .05, .5), KIR, -.1, -.14, .3, .2], [lier(.07, .26, 12), KIR, 0, -.19, .52, 0, 0, H], [sarma(.16, .16, .18), TUM, 0, 0, -.36]]),
      saha: yhdista([[saha, '#c3cacd'], [lier(.06, .05), TUM, 0, 0, 0, 0, 0, H]]), silma: pallo(.075).translate(0, .23, .4),
      reisi: yhdista([...raaja(.065, .05, .42, KEL), [sarma(.1, .26, .12), TER, 0, -.2, .02]]), saari: yhdista([...raaja(.045, .03, .5, KIR), [sarma(.13, .05, .26), TUM, 0, -.49, .05], [sarma(.06, .2, .06), KEL, 0, -.2, 0]])
    },
    ampuja: {
      runko: yhdista([[sarma(.36, .2, .26), TUM, 0, -.32, 0], [lier(.12, .16), KIR, 0, -.22, 0], [sarma(.56, .46, .34), TER, 0, .06, 0], [sarma(.5, .36, .1), VAL, 0, .1, .17, -.08], [sarma(.2, .07, .06), SIN, 0, .02, .225, -.08], [sarma(.22, .05, .03), TUM, 0, .2, .215, -.08], [pallo(.14), VAL, .36, .2, 0], [pallo(.14), VAL, -.36, .2, 0], [lier(.09, .42), SIN, .11, .08, -.24], [lier(.09, .42), SIN, -.11, .08, -.24], [lier(.03, .1), KIR, .11, .33, -.24], [lier(.03, .1), KIR, -.11, .33, -.24], [lier(.07, .14), TUM, 0, .33, 0]]),
      paa: yhdista([[sarma(.27, .26, .29), VAL, 0, .12, 0], [sarma(.24, .1, .06), TUM, 0, .13, .135], [lier(.012, .18), KIR, .1, .32, -.06], [sarma(.05, .12, .14), SIN, .15, .12, 0], [sarma(.05, .12, .14), SIN, -.15, .12, 0]]), silma: sarma(.17, .045, .03, .008).translate(0, .13, .165),
      kasi: yhdista([...raaja(.055, .045, .3, TER), [pallo(.065, 10, 8), TUM, 0, -.31, 0], [lier(.045, .28, 10, .055), VAL, 0, -.33, .14, H], [sarma(.09, .1, .1), TUM, 0, -.33, .32]]),
      ase: yhdista([...raaja(.055, .045, .3, TER), [pallo(.065, 10, 8), TUM, 0, -.31, 0], [sarma(.13, .15, .42), TER, 0, -.33, .16], [putkiZ(.035, .36), KIR, 0, -.31, .52], [putkiZ(.055, .08), TUM, 0, -.31, .7], [lier(.05, .13), KUP, .09, -.3, .1], [sarma(.05, .05, .34), SIN, 0, -.24, .14]]),
      reisi: yhdista([...raaja(.075, .06, .42, TER), [sarma(.14, .28, .1), VAL, 0, -.2, .05]]), saari: yhdista([...raaja(.06, .045, .44, KIR), [sarma(.12, .28, .09), VAL, 0, -.2, .045], [sarma(.15, .07, .32), TUM, 0, -.46, .05]])
    },
    kopteri: {
      runko: yhdista([[pallo(.3, 16, 10).scale(1, .62, 1.05), PUN], [rengas(.29, .035, 22).rotateX(H), TUM], [sarma(.18, .1, .3), TUM, 0, .16, -.03], [rengas(.12, .025), KIR, 0, -.03, .29], [putkiZ(.03, .34), KIR, 0, -.2, .2], [sarma(.1, .1, .2), TUM, 0, -.19, 0], ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].flatMap(([a, b]) => [[sarma(.05, .035, .34), TER, a * .28, .06, b * .28, 0, a * b * .785], [rengas(.22, .018, 20).rotateX(H), KIR, a * .42, .1, b * .42], [lier(.04, .1), TUM, a * .42, .08, b * .42]])]),
      silma: pallo(.1).translate(0, -.03, .25), lapa: yhdista([[sarma(.4, .008, .045, .002), '#30363a'], [sarma(.045, .008, .4, .002), '#30363a']])
    },
    jarkale: {
      runko: yhdista([[lier(.8, 1.15, 22, .68), TER, 0, .1, 0], [lier(.84, .14, 22), KUP, 0, -.42, 0], [lier(.72, .14, 22), KUP, 0, .62, 0], [pallo(.68, 20, 10).scale(1, .55, 1), TUM, 0, .68, 0], [rengas(.42, .08, 22), KIR, 0, -.05, .74], [lier(.5, .4, 18, .62), TUM, 0, -.68, 0], [sarma(.62, .52, .72), ORA, .98, .5, 0], [sarma(.62, .52, .72), ORA, -.98, .5, 0], [lier(.1, .9), KIR, .32, 1.1, -.42], [lier(.1, .7), KIR, -.32, 1.0, -.42], [lier(.13, .1), TUM, .32, 1.55, -.42], [lier(.13, .1), TUM, -.32, 1.35, -.42], [sarma(.5, .24, .3), ORA, 0, .92, .42], ...Array.from({ length: 16 }, (_, i) => [pallo(.035, 6, 4), KIR, Math.sin(i / 16 * 6.283) * .82, -.42, Math.cos(i / 16 * 6.283) * .82])]),
      silma: yhdista([[pallo(.34, 16, 10).scale(1, 1, .5), '#fff', 0, -.05, .66], [pallo(.06, 8, 6), '#fff', .12, .93, .56], [pallo(.06, 8, 6), '#fff', -.12, .93, .56]]),
      kasi: yhdista([[pallo(.22), TUM], [lier(.15, .7, 12, .19), TER, 0, -.4, 0], [pallo(.2), TUM, 0, -.8, 0], [sarma(.5, .62, .5), KIR, 0, -1.2, .06], [sarma(.56, .12, .56), ORA, 0, -1.02, .06], [sarma(.56, .12, .56), ORA, 0, -1.4, .06]]),
      ase: yhdista([[pallo(.22), TUM], [lier(.15, .7, 12, .19), TER, 0, -.4, 0], [pallo(.2), TUM, 0, -.8, 0], [putkiZ(.24, .9, 16), TER, 0, -.9, .3], [putkiZ(.29, .16, 16), ORA, 0, -.9, .74], [putkiZ(.2, .02, 16), '#ff7a1e', 0, -.9, .81]]),
      reisi: yhdista([[pallo(.26), TUM], [sarma(.36, .62, .42), TER, 0, -.32, 0]]), saari: yhdista([[pallo(.2), TUM], [sarma(.34, .56, .4), ORA, 0, -.32, 0], [sarma(.52, .18, .78), TUM, 0, -.62, .08]])
    }
  };
}
const SILMA = { rauha: new THREE.Color(3.2, 1.1, .2), uhka: new THREE.Color(7, .5, .2), kopteri: new THREE.Color(3.4, .7, .3) };
const perus = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .45 });

export class RobottiKuva {
  constructor(r, kevyt) {
    G ||= geometriat(); const g = G[r.laji], o = this.o = new THREE.Group(); this.r = r; this.mat = perus.clone(); this.sm = new THREE.MeshBasicMaterial({ color: SILMA.rauha.clone() }); this.osat = {}; const m = (geo, vanh, x = 0, y = 0, z = 0, mat = this.mat) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.castShadow = mat === this.mat && (!kevyt || geo === g.runko); q.receiveShadow = true; vanh.add(q); return q; }, O = this.osat;
    const jalat = (y, w, l1) => { for (const s of [1, -1]) { const a = m(g.reisi, o, s * w, y, 0), b = m(g.saari, a, 0, -l1, 0); O['j' + s] = a; O['s' + s] = b; } };
    if (r.laji === 'juoksija') { O.runko = m(g.runko, o, 0, .93, 0); O.saha = m(g.saha, O.runko, 0, -.19, .52); m(g.silma, O.runko, 0, 0, 0, this.sm); jalat(.86, .19, .4); }
    else if (r.laji === 'ampuja') { O.runko = m(g.runko, o, 0, 1.24, 0); O.paa = m(g.paa, O.runko, 0, .38, 0); m(g.silma, O.paa, 0, 0, 0, this.sm); O.kasi = m(g.kasi, O.runko, -.38, .2, 0); O.ase = m(g.ase, O.runko, .38, .2, 0); jalat(.9, .14, .42); }
    else if (r.laji === 'kopteri') { O.runko = m(g.runko, o, 0, .25, 0); m(g.silma, O.runko, 0, 0, 0, this.sm); this.sm.color.copy(SILMA.kopteri); O.lavat = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => { const l = m(g.lapa, O.runko, a * .42, .13, b * .42); l.castShadow = false; return l; }); }
    else { O.runko = m(g.runko, o, 0, 1.9, 0); m(g.silma, O.runko, 0, 0, 0, this.sm); O.kasi = m(g.kasi, O.runko, -1.02, .45, 0); O.ase = m(g.ase, O.runko, 1.02, .45, 0); jalat(1.36, .4, .62); }
    this.v = 0; this.t = r.nro * 1.7; this.k = 0;
  }
  paivita(dt, aika) {
    const r = this.r, o = this.o, O = this.osat; this.t += dt; this.v += ((r.nopeus || 0) - this.v) * Math.min(1, dt * 8); o.position.set(r.x, r.y, r.z); o.rotation.y = r.yaw; const vo = r.valahdys; this.mat.emissive.setRGB(vo * .9, vo * .5, vo * .25); const uhka = r.tila === 'tahtaa' || r.tila === 'sarja' || r.tila === 'isku' || r.tila === 'kyyry' || r.tila === 'heitto' || r.tila === 'tomaytys'; this.sm.color.lerp(uhka ? SILMA.uhka : SILMA.rauha, Math.min(1, dt * 14)); if (uhka) this.sm.color.multiplyScalar(1 + .12 * Math.sin(aika * 40));
    if (r.tila === 'tulo') o.scale.setScalar(Math.min(1, 1.05 - r.tt * .5)); else o.scale.setScalar(1);
    const sw = (a, b, vauhti, l) => { const w = r.kulku / l * Math.PI, m = Math.min(1, this.v / vauhti); for (const s of [1, -1]) { const f = Math.sin(w + (s > 0 ? 0 : Math.PI)), n = Math.cos(w + (s > 0 ? 0 : Math.PI)); O['j' + s].rotation.x = -f * a * m; O['s' + s].rotation.x = Math.max(0, n) * b * m; } return [Math.abs(Math.sin(w)) * m, m]; };
    if (r.laji === 'juoksija') { const [b, m] = sw(.85, 1.1, 5, 1.15); for (const s of [1, -1]) { O['j' + s].rotation.x -= .55; O['s' + s].rotation.x += .95; } const ky = r.tila === 'kyyry' ? 1 : 0; this.k += (ky - this.k) * Math.min(1, dt * 12); O.runko.position.y = .9 + b * .07 - this.k * .28; O.runko.rotation.x = .08 + m * .16 - this.k * .3 + (r.tila === 'loikka' ? -.4 : 0) + (r.tila === 'isku' ? .35 * Math.sin((.32 - r.tt) * 9) : 0); O.runko.rotation.z = Math.sin(r.kulku / 1.15 * Math.PI) * .06; O.saha.rotation.x += dt * 34; }
    else if (r.laji === 'ampuja') { const [b] = sw(.62, .9, 3, 1.05); O.runko.position.y = 1.22 + b * .04; O.runko.rotation.y = Math.sin(r.kulku / 1.05 * Math.PI) * .07; const aim = uhka || r.nakyy ? 1 : 0; this.k += (aim - this.k) * Math.min(1, dt * 7); O.ase.rotation.x = -.25 - this.k * .06 + (r.pot || 0) * -.3; r.pot = Math.max(0, (r.pot || 0) - dt * 8); O.kasi.rotation.x = -.35 - this.k * .4 + Math.sin(r.kulku / 1.05 * Math.PI) * .3 * (1 - this.k); O.paa.rotation.y = Math.sin(this.t * .9) * .25 * (1 - this.k); }
    else if (r.laji === 'kopteri') { const c = Math.cos(r.yaw), s = Math.sin(r.yaw), f = r.vx * s + r.vz * c, k = r.vx * c - r.vz * s; O.runko.rotation.x += (f * .07 - O.runko.rotation.x) * Math.min(1, dt * 6); O.runko.rotation.z += (-k * .07 - O.runko.rotation.z) * Math.min(1, dt * 6); O.lavat.forEach((l, i) => { l.rotation.y += dt * (i & 1 ? 47 : -47); }); }
    else { const [b] = sw(.5, .6, 2, 1.6); O.runko.position.y = 1.86 + b * .09; O.runko.rotation.z = Math.sin(r.kulku / 1.6 * Math.PI) * .06; const lyo = r.tila === 'tomaytys' ? Math.min(1, (.85 - r.tt) * 1.8) : 0, he = r.tila === 'heitto' ? 1 : 0; this.k += ((lyo || he) - this.k) * Math.min(1, dt * 9); O.kasi.rotation.x = -.15 - (lyo ? this.k * 2.4 : 0) + Math.sin(r.kulku / 1.6 * Math.PI) * .3; O.ase.rotation.x = -.35 - this.k * (he ? .9 : 2); O.runko.rotation.x = lyo ? -this.k * .2 : he ? -this.k * .15 : .05; }
  }
  hajoa(S, dx, dz, romut) { // osat irtoavat ja sinkoutuvat
    const v = new THREE.Vector3(); this.o.updateMatrixWorld(true); const l = []; this.o.traverse(m => { if (m.isMesh) l.push(m); }); for (const m of l) { m.matrixWorld.decompose(m.position, m.quaternion, m.scale); v.copy(m.position).sub(this.o.position); const k = this.r.laji === 'jarkale' ? 1.6 : 1; romut.push({ m, vx: dx * 3 + (Math.random() - .5) * 5 * k + v.x * 2, vy: 2 + Math.random() * 4 * k, vz: dz * 3 + (Math.random() - .5) * 5 * k + v.z * 2, wx: (Math.random() - .5) * 12, wy: (Math.random() - .5) * 9, ika: 0, lepo: false }); } for (const m of l) S.add(m); S.remove(this.o); this.mat.emissive.setRGB(0, 0, 0); this.sm.color.setRGB(.05, .03, .02); this.mat.color.setScalar(.55);
  }
}
