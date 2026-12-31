// Aseet pelaajan käsissä: mallit ja liikkeet (tähtäys, rekyyli, lataus, juoksu, heilunta)
import * as THREE from '../lib/three.module.min.js';
import { sarma, lier, putkiZ, kapseli, pallo, rengas, yhdista } from './muodot.js';

const TER = '#4a5054', TUM = '#26292c', KIR = '#a9b1b4', KEL = '#d8971a', PUN = '#a32f20', NAH = '#8a5f38', TAK = '#3b5268', PUU = '#7b4a28', H = Math.PI / 2;
// Käsine ja hiha: kämmen origossa, hiha lähtee suuntaan (dx, dy, dz)
const kasi = (x, y, z, k, rz = 0) => [[kapseli(.028, .045), NAH, x, y, z, 0, 0, rz], ...[0, 1, 2, 3].map(i => [kapseli(.0105, .036), NAH, x - k * .026, y + .012, z - .03 + i * .021, 0, 0, H + k * .35]), [kapseli(.0115, .03), NAH, x + k * .02, y + .035, z - .012, 1.1, 0, k * .4], [kapseli(.034, .02), NAH, x + k * .012, y - .03, z + .05, 1.1]];
const hiha = (x, y, z, tx, ty, tz) => { const g = lier(.058, .36, 12, .043), d = new THREE.Vector3(tx, ty, tz).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d); g.translate(0, -.18, 0).applyQuaternion(q); return [[g, TAK, x, y, z], [rengas(.046, .009).rotateX(H).applyQuaternion(q), KEL, x + d.x * .03, y + d.y * .03, z + d.z * .03]]; };
const MALLIT = [
  { // niittikivääri: paineilmanaulaimesta tehty rynnäkköase
    metalli: () => [[sarma(.056, .078, .36), TER, 0, .05, -.1], [sarma(.03, .016, .34), TUM, 0, .096, -.12], [sarma(.054, .054, .2), KEL, 0, .045, -.36], [putkiZ(.021, .16), TER, 0, .055, -.52], ...[0, 1, 2, 3].map(i => [rengas(.0215, .003, 12), KIR, 0, .055, -.46 - i * .035]), [putkiZ(.011, .1), KIR, 0, .055, -.64], [putkiZ(.017, .045), TUM, 0, .055, -.68], [putkiZ(.021, .2), PUN, -.046, .045, -.1], [pallo(.021), PUN, -.046, .045, -.2], [putkiZ(.007, .14, 8), KIR, -.046, .075, -.24], [sarma(.026, .036, .17), KIR, 0, .05, .15], [sarma(.036, .08, .022), TUM, 0, .036, .235], [sarma(.004, .022, .2, .001), KEL, -.029, .06, -.06], [sarma(.004, .022, .2, .001), KEL, .029, .06, -.06], ...[0, 1, 2, 3].flatMap(i => [[lier(.0045, .062, 8).rotateZ(H), KIR, 0, .028, .05 - i * .07]]), ...[0, 1, 2, 3, 4, 5].map(i => [sarma(.034, .007, .009, .002), TUM, 0, .106, .02 - i * .045]), [sarma(.012, .03, .03), TUM, 0, .112, -.08], [rengas(.021, .0035, 20), TUM, 0, .14, -.085], [sarma(.05, .01, .04), KIR, 0, .117, -.085]],
    matta: () => [[sarma(.034, .11, .05), TUM, 0, -.035, .035, .32], [sarma(.02, .012, .07), TUM, 0, -.012, -.02], ...kasi(.006, -.035, .035, -1), ...hiha(.03, -.075, .1, .35, -.45, 1), ...kasi(-.006, .008, -.36, 1), ...hiha(-.045, -.03, -.3, -.5, -.75, .9)],
    lipas: () => [[sarma(.034, .15, .068), TUM, 0, -.075, 0, .12], [sarma(.036, .02, .07), KEL, 0, -.145, -.01, .12]], lipasP: [0, .02, -.17], piste: [0, .14, -.085], suu: [0, .055, -.72], hylsy: [.035, .06, -.1], lonkka: [.135, -.172, -.42]
  },
  { // pulttipistooli
    metalli: () => [[sarma(.036, .04, .2), KIR, 0, .058, -.06], [sarma(.032, .026, .15), TER, 0, .03, -.05], [putkiZ(.014, .05), TUM, 0, .058, -.18], [sarma(.006, .01, .01), KEL, 0, .083, -.15], [sarma(.006, .01, .008), TUM, .009, .083, .03], [sarma(.006, .01, .008), TUM, -.009, .083, .03], ...[0, 1, 2, 3].map(i => [sarma(.038, .03, .005, .001), TUM, 0, .06, .015 + i * .009])],
    matta: () => [[sarma(.032, .105, .045), PUU, 0, -.025, .015, .25], [sarma(.012, .01, .05), TUM, 0, .004, -.04], ...kasi(.006, -.02, .018, -1), ...hiha(.03, -.06, .085, .3, -.45, 1), ...kasi(-.016, -.045, -.005, 1, .3), ...hiha(-.05, -.085, .06, -.45, -.6, 1)],
    lipas: () => [[sarma(.022, .1, .034), TUM, 0, -.04, 0, .25]], lipasP: [0, -.025, .018], piste: [0, .09, -.15], suu: [0, .058, -.21], hylsy: [.025, .07, -.03], lonkka: [.13, -.155, -.4]
  },
  { // haulikko: putkiliikkeen pumppu
    metalli: () => [[sarma(.04, .06, .2), TER, 0, .048, -.05], [sarma(.044, .026, .12), KIR, 0, .045, -.06], [lier(.005, .046, 8).rotateZ(H), KEL, 0, .045, -.015], [lier(.005, .046, 8).rotateZ(H), KEL, 0, .045, -.105], [putkiZ(.0145, .52), TER, 0, .064, -.4], [putkiZ(.0135, .44), KIR, 0, .03, -.36], [rengas(.0155, .004, 14), KEL, 0, .03, -.57], [sarma(.012, .04, .014), TUM, 0, .047, -.55], [pallo(.0045, 8, 6), KEL, 0, .083, -.65], [sarma(.008, .008, .5), TUM, 0, .079, -.4], [sarma(.004, .024, .07), TUM, .024, .05, -.05]],
    matta: () => [[sarma(.036, .1, .05), PUU, 0, -.02, .055, .5], [sarma(.034, .06, .2), PUU, 0, .018, .17, -.12], [sarma(.036, .074, .02), TUM, 0, .004, .275, -.12], ...kasi(.006, -.025, .055, -1), ...hiha(.03, -.06, .12, .35, -.45, 1)],
    lipas: () => [[sarma(.05, .044, .16), PUU, 0, 0, 0], ...[0, 1, 2, 3, 4].map(i => [sarma(.052, .046, .006, .002), TUM, 0, 0, -.06 + i * .03]), ...kasi(-.004, -.03, 0, 1), ...hiha(-.045, -.065, .06, -.5, -.75, .9)], lipasP: [0, .03, -.38], pumppu: true, piste: [0, .086, -.4], suu: [0, .064, -.68], hylsy: [.035, .05, -.06], lonkka: [.13, -.165, -.4]
  }
];
const raja = (v, a, b) => v < a ? a : v > b ? b : v, peh = t => t * t * (3 - 2 * t);
export class AseKuva {
  constructor(K) {
    this.o = new THREE.Group(); K.add(this.o); this.mMet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .5 }); this.mMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .02 }); this.piste = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, .5, .2) });
    this.m = MALLIT.map((d, i) => { const g = new THREE.Group(), a = (l, mat) => { const m = new THREE.Mesh(yhdista(l), mat); m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; }; a(d.metalli(), this.mMet); a(d.matta(), this.mMat); const li = a(d.lipas(), this.mMat); li.position.set(...d.lipasP); if (!i) { const p = new THREE.Mesh(new THREE.CircleGeometry(.0013, 10), this.piste); p.position.set(0, .14, -.0845); p.renderOrder = 3; g.add(p); } g.visible = false; this.o.add(g); return { g, li, d }; });
    this.i = -1; this.sx = this.sy = 0; this.kick = 0; this.kr = 0; this.b = 0; this.ju = 0; this.seina = 0; this.nousu = 0; this.v = new THREE.Vector3();
  }
  laukaus(i) { this.kick = Math.min(1.4, this.kick + [.55, .8, 1.3][i]); this.kr = (Math.random() - .5) * .05; }
  paivita(dt, T, dyaw, dpitch, edessa) {
    const p = T.p, A = T.aseet[T.ase], d = A.d; if (this.i !== T.ase) { this.i = T.ase; this.nousu = 1; this.m.forEach((m, k) => { m.g.visible = k === T.ase; }); } const { g, li, d: D } = this.m[T.ase], t = peh(p.tahtays), v = Math.hypot(p.vx, p.vz), e = k => Math.min(1, dt * k);
    this.sx += (raja(dyaw * 1.6, -.09, .09) - this.sx) * e(9); this.sy += (raja(dpitch * 1.6, -.07, .07) - this.sy) * e(9); this.kick -= this.kick * e(13); this.ju += ((p.juoksu ? 1 : 0) - this.ju) * e(8); this.nousu = Math.max(0, this.nousu - dt * 2.6); this.seina += (raja(1 - (edessa - .35) / .6, 0, 1) - this.seina) * e(10); if (p.maassa) this.b += v * dt * (p.juoksu ? 1.9 : 2.3); this.lasku = (this.lasku || 0) * (1 - e(9));
    const am = Math.min(1, v / 6) * (1 - t * .85) * (p.maassa ? 1 : .2), bx = Math.sin(this.b) * .011 * am * (1 + this.ju), by = -Math.abs(Math.cos(this.b)) * .013 * am * (1 + this.ju), l = D.lonkka, j = this.ju, s = this.seina * (1 - t * .5), n = peh(this.nousu), aika = T.aika;
    let q = 0, lx = 0, ly = 0, lz = 0, la = 0; if (T.lataus > 0) { const f = 1 - T.lataus / d.lataus; q = peh(raja(f / .16, 0, 1)) * peh(raja((1 - f) / .16, 0, 1)); if (D.pumppu) { const w = f * 5 % 1; lz = Math.sin(w * Math.PI) * .09 * q; } else { la = peh(raja((f - .12) / .18, 0, 1)) * peh(raja((.78 - f) / .2, 0, 1)); ly = -la * .32; lx = -la * .05; lz = la * .03; } } if (D.pumppu && !T.lataus && T.jaahy > .08) { const w = raja((d.vali - T.jaahy - .16) / .42, 0, 1); lz = Math.sin(w * Math.PI) * .1; } li.position.set(D.lipasP[0] + lx, D.lipasP[1] + ly, D.lipasP[2] + lz); li.rotation.z = la * .5;
    const hx = Math.sin(aika * 1.3) * .0016, hy = Math.cos(aika * 1.7) * .0018; g.position.set(l[0] * (1 - t) + bx + this.sx * .35 * (1 - t * .6) + hx * (1 - t) - j * .05, l[1] * (1 - t) - D.piste[1] * t + by - this.sy * .3 * (1 - t * .7) + hy - q * .05 - n * .26 - s * .06 + (p.vy || 0) * -.004 - j * .03, (l[2] * (1 - t) - .24 * t) + this.kick * (.045 - .012 * t) + s * .16 + j * .04);
    g.rotation.set(this.kick * (.075 - .055 * t) - this.sy * .8 * (1 - t) - q * .28 - n * .7 + s * .55 + j * -.22, this.sx * .9 * (1 - t * .8) + j * .62 + q * .22, this.kr * this.kick + this.sx * .8 * (1 - t) + q * -.34 - j * .1 + bx * 1.5, 'YXZ');
  }
  suu(o) { const { g, d } = this.m[this.i]; return g.localToWorld(o.set(...d.suu)); }
  hylsy(o) { const { g, d } = this.m[this.i]; return g.localToWorld(o.set(...d.hylsy)); }
}
