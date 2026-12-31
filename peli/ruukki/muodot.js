// Robottien ja aseiden kappaleet: viistetyt särmiöt, lieriöt ja niiden yhdistäminen yhdeksi verkoksi kärkiväreillä
import * as THREE from '../lib/three.module.min.js';
export function sarma(w, h, d, b = Math.min(w, h, d) * .14) { // särmiö, jonka reunat on viistetty
  const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -(d / 2 - b));
}
export const lier = (r, l, n = 14, r2 = r) => new THREE.CylinderGeometry(r2, r, l, n), putkiZ = (r, l, n = 14, r2 = r) => new THREE.CylinderGeometry(r2, r, l, n).rotateX(-Math.PI / 2), kapseli = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), pallo = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), rengas = (r, t, n = 18, k = 6.2832) => new THREE.TorusGeometry(r, t, 6, n, k);
const E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), Y = new THREE.Vector3(), P = new THREE.Vector3();
// osat: [geometria, väri, x, y, z, rx, ry, rz]
export function yhdista(osat) {
  const p = [], n = [], c = [], v = new THREE.Color(); for (let [g, vari, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of osat) { if (g.index) g = g.toNonIndexed(); M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), Y.set(1, 1, 1)); g = g.clone().applyMatrix4(M); v.set(vari); for (const a of g.attributes.position.array) p.push(a); for (const a of g.attributes.normal.array) n.push(a); for (let i = 0; i < g.attributes.position.count; i++) c.push(v.r, v.g, v.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
