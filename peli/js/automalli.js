// Rakentaa auton 3D-mallin korityypin, värin ja mittojen perusteella. Keula osoittaa +z-suuntaan.
import * as THREE from '../lib/three.module.min.js';

// [pituus, leveys, korkeus, akseliväli, maavara, konepelti (osuus), tuulilasin yläreuna, katon takareuna, takalasin alareuna, vyölinja, rengas]
export const KORIT = {
  viistopera: [4.25, 1.79, 1.46, 2.62, .15, .26, .43, .86, .955, .92, .32],
  porras: [4.70, 1.83, 1.44, 2.80, .14, .27, .43, .71, .87, .92, .33],
  farmari: [4.70, 1.83, 1.47, 2.80, .15, .27, .43, .90, .97, .93, .33],
  maasturi: [4.50, 1.85, 1.65, 2.70, .20, .25, .41, .88, .965, 1.06, .36],
  coupe: [4.65, 1.85, 1.38, 2.77, .13, .30, .46, .70, .92, .90, .34],
  tila: [4.55, 1.83, 1.62, 2.75, .16, .19, .37, .92, .985, 1.0, .33],
  pikku: [3.75, 1.67, 1.49, 2.42, .15, .21, .39, .87, .965, .93, .29],
  paku: [5.00, 1.95, 1.95, 3.20, .18, .16, .32, .965, .99, 1.12, .34],
  lava: [5.30, 1.87, 1.79, 3.15, .22, .25, .38, .58, .625, 1.14, .39]
};
export const VARIT = { valkoinen: '#eceeee', musta: '#15171a', harmaa: '#6d7277', hopea: '#b3b8bc', sininen: '#1f4a86', punainen: '#a5191c', vihrea: '#33513d', ruskea: '#5a4334', beige: '#c0b294', keltainen: '#e8b90c', oranssi: '#d65a14', violetti: '#4c3560' };

let jaettu;
function J() {
  if (jaettu) return jaettu;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64);
  g.fillStyle = '#1a1b1d'; g.beginPath(); g.arc(0, 0, 64, 0, 7); g.fill(); g.fillStyle = '#c3c7cb'; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.arc(0, 0, 53, 0, 7, true); g.fill();
  for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * Math.PI * .4); g.beginPath(); g.moveTo(-9, 0); g.lineTo(-12, -56); g.lineTo(-4, -56); g.lineTo(0, -16); g.lineTo(4, -56); g.lineTo(12, -56); g.lineTo(9, 0); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.fillStyle = '#55585c'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill();
  const vanne = new THREE.CanvasTexture(c); vanne.colorSpace = THREE.SRGBColorSpace;
  const k = document.createElement('canvas'); k.width = 256; k.height = 56; const q = k.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, 256, 56); q.fillStyle = '#0a4ea2'; q.fillRect(0, 0, 26, 56); q.fillStyle = '#111'; q.font = '700 46px Arial'; q.textAlign = 'center'; q.fillText('NUM-31', 142, 45);
  const kilpi = new THREE.CanvasTexture(k); kilpi.colorSpace = THREE.SRGBColorSpace;
  return jaettu = {
    lasi: new THREE.MeshStandardMaterial({ color: '#10161b', roughness: .06, metalness: .55, envMapIntensity: 1.3 }), kumi: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .9 }), muovi: new THREE.MeshStandardMaterial({ color: '#1c1e20', roughness: .6 }),
    vanne: new THREE.MeshStandardMaterial({ map: vanne, roughness: .35, metalness: .5 }), kromi: new THREE.MeshStandardMaterial({ color: '#c9cdd1', roughness: .25, metalness: .9 }), kilpi: new THREE.MeshStandardMaterial({ map: kilpi, roughness: .5 }),
    etu: new THREE.MeshStandardMaterial({ color: '#f4f8ff', emissive: '#dfe9ff', emissiveIntensity: .7, roughness: .15 }), taka: new THREE.MeshStandardMaterial({ color: '#8d0f12', emissive: '#c00d10', emissiveIntensity: .35, roughness: .2 })
  };
}
const lerp = (a, b, t) => a + (b - a) * t, sm = t => t * t * (3 - 2 * t);
// Interpoloi [x,y]-pisteet pehmeästi
const kayra = p => x => { for (let i = 0; i < p.length - 1; i++) if (x <= p[i + 1][0]) return lerp(p[i][1], p[i + 1][1], sm(Math.max(0, (x - p[i][0]) / (p[i + 1][0] - p[i][0])))); return p[p.length - 1][1]; };

// Korityypin perusmuoto venytettynä auton todellisiin mittoihin (ilmoituksesta, metreinä)
export function mitat(a) { const k = [...(KORIT[a.kori] || KORIT.viistopera)], [L, W, H] = k; if (a.L) { k[3] *= a.L / L; k[0] = a.L; } if (a.W) k[1] = Math.min(a.W, 2.02); if (a.H) { const s = Math.max(.85, Math.min(1.25, a.H / H)); k[2] = H * s; k[9] *= 1 + (s - 1) * .7; } return k; }
export function teeAuto(auto) {
  const m = J(), G = new THREE.Group(), kori = new THREE.Group(); G.add(kori);
  const [L, W, H, WB, cl, u0, u1, u2, u3, belt, R] = mitat(auto), hw = W / 2;
  const maali = new THREE.MeshPhysicalMaterial({ color: VARIT[auto.vari] || auto.vari || '#888', roughness: .38, metalness: auto.vari === 'valkoinen' ? .05 : .45, clearcoat: 1, clearcoatRoughness: .08 });
  const Z = u => L / 2 - u * L; // u: 0 keula, 1 perä
  const lava = auto.kori === 'lava', paku = auto.kori === 'paku', porras = auto.kori === 'porras' || auto.kori === 'coupe';
  const by = kayra([[0, belt * .74], [.03, belt * .84], [u0, belt * .985], [u0 + .1, belt], [u3, belt * 1.03], [.965, belt * (porras ? 1.0 : 1.02)], [1, belt * .9]]);
  const bw = kayra([[0, .80], [.035, .93], [.14, 1], [.86, 1], [.965, .94], [1, .86]]), pohja = kayra([[0, cl + .1], [.05, cl + .02], [.95, cl + .04], [1, cl + .16]]);
  // alakori: poikkileikkaukset pituussuunnassa
  const st = [0, .012, .035, .07, .12, .18, u0, .33, .42, .52, .62, .72, .8, .87, .93, .965, .988, 1], pos = [], idx = [], prof = [[.80, 0], [.95, .1], [.985, .3], [1, .52], [.985, .76], [.955, .92], [.90, .985], [.55, 1.02], [0, 1.035]], n = prof.length * 2 - 1;
  for (const u of st) { const y0 = pohja(u), y1 = by(u), w = hw * bw(u); for (let i = 0; i < n; i++) { const s = i < prof.length ? 1 : -1, q = prof[s > 0 ? i : n - 1 - i]; pos.push(s * q[0] * w, y0 + (y1 - y0) * q[1], Z(u)); } }
  for (let a = 0; a < st.length - 1; a++) for (let i = 0; i < n - 1; i++) { const k = a * n + i, d = k + n; idx.push(k, d, k + 1, k + 1, d, d + 1); }
  for (const [a, f] of [[0, 1], [st.length - 1, -1]]) { const c = pos.length / 3; pos.push(0, (pohja(st[a]) + by(st[a])) / 2, Z(st[a]) + f * .035); for (let i = 0; i < n; i++) { const k = a * n + i, j = a * n + (i + 1) % n; f > 0 ? idx.push(c, k, j) : idx.push(c, j, k); } }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ag.setIndex(idx); ag.computeVertexNormals();
  const lisaa = (g, mat, x = 0, y = 0, z = 0, varjo = true) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = varjo; kori.add(o); return o; }; lisaa(ag, maali);
  // ohjaamo: neljä kulmaprofiilia, lasit sivuille ja maalattu katto
  const bA = by(u0) - .03, yB = u => by(u) - .02, kat = u => { const t = (u - u1) / (u2 - u1); return H - .05 * Math.pow(Math.abs(t * 2 - 1), 2.2) - (porras ? .05 * t : .03 * t); }, wt = hw * (paku ? .86 : auto.kori === 'maasturi' ? .77 : .74), wb = hw * .925;
  const quad = (a, b, c, d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; };
  const N = 10, kp = []; for (let i = 0; i <= N; i++) { const u = lerp(u1, u2, i / N); kp.push([u, kat(u)]); }
  const nauha = (rivit, mat) => { const p = [], x = [], c = rivit[0].length; for (const r of rivit) for (const q of r) p.push(...q); for (let a = 0; a < rivit.length - 1; a++) for (let i = 0; i < c - 1; i++) { const k = a * c + i, d = k + c; x.push(k, d, k + 1, k + 1, d, d + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(x); g.computeVertexNormals(); return lisaa(g, mat); };
  const SS = [1, .94, .7, .35, 0, -.35, -.7, -.94, -1], kv = s => .035 - .08 * s ** 6; nauha(kp.map(([u, y]) => SS.map(s => [s * wt, y + kv(s), Z(u)])), maali); // katto
  const e0 = kat(u1), t0 = kat(u2); // tuulilasi ja takalasi
  nauha([SS.map(s => [s * wb * .97, bA - .02, Z(u0) - s * s * .12]), SS.map(s => [s * wt, e0 + kv(s), Z(u1)])], m.lasi);
  nauha([SS.map(s => [s * wt, t0 + kv(s), Z(u2)]), SS.map(s => [s * wb * .95, yB(u3) - .02, Z(u3) + s * s * .06])], paku ? maali : m.lasi);
  const ypr = u => u < u1 ? lerp(bA, e0 - .045, (u - u0) / (u1 - u0)) : u > u2 ? lerp(t0 - .045, yB(u3), (u - u2) / (u3 - u2)) : kat(u) - .045, us = []; for (let i = 0; i <= 14; i++) us.push(lerp(u0 + .012, u3 - .004, i / 14));
  for (const s of [1, -1]) {
    const W2 = (u, f) => { const y = lerp(yB(u) - .03, ypr(u), f), t = Math.max(0, Math.min(1, (y - belt) / (H - belt))); return [s * lerp(wb, wt, t) * (1 + .02 * Math.sin(t * Math.PI)), y, Z(u)]; };
    const rv = f => us.map(u => W2(u, f)), a = [rv(0), rv(.5), rv(1)]; nauha(s > 0 ? [a[2], a[1], a[0]] : a, m.lasi);
    // pilarit
    const pil = (p, q, w, mat) => { const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), g = new THREE.BoxGeometry(.05, A.distanceTo(B) + .02, w), o = lisaa(g, mat); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); };
    pil([s * wb * .955, bA, Z(u0) - .12], [s * wt * .985, e0 - .03, Z(u1) - .02], .07, maali); pil([s * wb * .95, yB(u3), Z(u3) + .07], [s * wt * .985, t0 - .03, Z(u2) + .02], porras ? .16 : .13, maali);
    const ub = lava ? .47 : lerp(u1, u2, porras ? .36 : .34); if (auto.kori !== 'coupe') pil(W2(ub, 0), W2(ub, 1), .09, m.muovi); if (!lava && !paku && !porras) pil(W2(lerp(u1, u2, .78), 0), W2(lerp(u1, u2, .78), 1), .1, auto.kori === 'pikku' ? maali : m.muovi);
    if (paku) { const d = [], e = []; for (let i = 0; i <= 6; i++) { const u = lerp(u1 + .15, u3, i / 6), a = W2(u, 0), b = W2(u, .99); a[0] += s * .012; b[0] += s * .012; d.push(a); e.push(b); } nauha(s > 0 ? [e, d] : [d, e], maali); }
    lisaa(new THREE.BoxGeometry(.2, .12, .1), maali, s * (wb + .1), belt + .1, Z(u0 + (u1 - u0) * .42));
    // kahvat, oven saumat, helma
    for (const u of [lerp(u1, u2, .24), ...(auto.kori === 'coupe' || lava ? [] : [lerp(u1, u2, .62)])]) lisaa(new THREE.BoxGeometry(.03, .025, .17), m.muovi, s * (hw * .985), belt * .83, Z(u), false);
    lisaa(new THREE.BoxGeometry(.05, .09, WB - R * 2.3), m.muovi, s * hw * .955, cl + .07, 0, false);
    // valot kiertävät korin kulman ympäri
    const px = f => { for (let i = 1; i < prof.length; i++) if (f <= prof[i][1]) return lerp(prof[i - 1][0], prof[i][0], (f - prof[i - 1][1]) / (prof[i][1] - prof[i - 1][1])); return 0; };
    const pinta = (u, f, k = 1) => { const y0 = pohja(u), x = hw * bw(u) * px(f), e = u < .5 ? 1 : -1; return [s * (x * k + (k === 1 ? .008 : 0)), y0 + (by(u) - y0) * f, Z(u) + (u === 0 || u === 1 ? e * (.035 * (1 - k) + .008) : 0)]; };
    const valo = (us, f0, f1, k, mat) => { const a = [], b = []; for (const [u, q] of [[us[0], k], [us[0], (1 + k) / 2], ...us.map(u => [u, 1])]) { a.push(pinta(u, f1, q)); b.push(pinta(u, f0 + (q < 1 ? .03 : 0), q)); } nauha((s > 0) === (us[0] === 0) ? [a, b] : [b, a], mat).castShadow = false; };
    valo([0, .012, .035, .075], .64, .84, .52, m.etu); valo([1, .988, .965, .945], paku ? .45 : .62, paku ? .86 : .84, paku ? .8 : .45, G.takamat || (G.takamat = m.taka.clone()));
  }
  lisaa(new THREE.BoxGeometry(hw * .95, .13, .06), m.muovi, 0, belt * .60, L / 2 - .005, false); lisaa(new THREE.BoxGeometry(hw * 1.35, .11, .06), m.muovi, 0, cl + .16, L / 2 - .02, false); lisaa(new THREE.BoxGeometry(.13, .08, .05), m.kromi, 0, belt * .7, L / 2 + .01, false);
  lisaa(new THREE.BoxGeometry(.5, .11, .02), m.kilpi, 0, belt * .47, L / 2 + .05, false); const pk = lisaa(new THREE.BoxGeometry(.5, .11, .02), m.kilpi, 0, belt * .62, -L / 2 - .045, false); pk.rotation.y = Math.PI; lisaa(new THREE.BoxGeometry(hw * 1.5, .14, .06), m.muovi, 0, cl + .2, -L / 2 + .01, false);
  if (lava) { lisaa(new THREE.BoxGeometry(W * .8, .06, L * .32), m.muovi, 0, by(.8) + .03, Z(.81)); }
  if (auto.kori === 'farmari' || auto.kori === 'maasturi') for (const s of [1, -1]) lisaa(new THREE.BoxGeometry(.035, .035, L * .34), m.kromi, s * wt * .88, H + .025, Z(.63), false);
  // pyörät
  const pg = new THREE.CylinderGeometry(R, R, .22, 24).rotateZ(Math.PI / 2), vg = new THREE.CircleGeometry(R * .72, 24), ag2 = new THREE.CircleGeometry(R * 1.13, 24), lk = new THREE.TorusGeometry(R * 1.16, .05, 6, 22, Math.PI); G.pyorat = [];
  for (const [i, z] of [WB / 2 + .02, -WB / 2].entries()) for (const s of [1, -1]) {
    const a = lisaa(ag2, m.muovi, s * (hw * .985 + .004), R + .02, z, false); a.rotation.y = s * Math.PI / 2; const l = lisaa(lk, maali, s * hw * .972, R + .02, z, false); l.rotation.y = Math.PI / 2;
    const o = new THREE.Group(), p = new THREE.Group(); o.position.set(s * (hw - .105), R, z); const t = new THREE.Mesh(pg, m.kumi); t.castShadow = true; p.add(t); const v = new THREE.Mesh(vg, m.vanne); v.position.x = s * .113; v.rotation.y = s * Math.PI / 2; p.add(v); o.add(p); G.add(o); G.pyorat.push({ o, p, etu: i === 0 });
  }
  tiivista(kori);
  G.kori = kori; G.mitat = { L, W, H, WB, R }; return G;
}

// Ajo-ominaisuudet ilmoituksen tiedoista
export function ominaisuudet(a) {
  const [L, W, H, WB] = mitat(a), sahko = /sähkö/i.test(a.kayttovoima) && !/hybridi/i.test(a.kayttovoima), hyb = /hybridi/i.test(a.kayttovoima), suur = { viistopera: 1330, porras: 1530, farmari: 1600, maasturi: 1620, coupe: 1580, tila: 1640, pikku: 1040, paku: 1950, lava: 2150 }[a.kori] || 1400;
  const massa = suur * (L / (KORIT[a.kori] || KORIT.viistopera)[0]) + (sahko ? 260 : hyb ? 130 : 0) + (a.neliveto ? 70 : 0) + 80, P = (a.kw || 85) * 1000, cda = (a.kori === 'paku' ? .36 : a.kori === 'maasturi' || a.kori === 'lava' ? .335 : .29) * W * H * .84;
  let vmax = Math.cbrt(P * .86 / (.5 * 1.2 * cda)) * .97; vmax = Math.min(vmax, (sahko ? 180 : 250) / 3.6);
  const pito = a.neliveto ? .92 : .62; let v = 0, t = 0; while (v < 27.78 && t < 40) { v += Math.min(P * .8 / massa / Math.max(v, 3), pito * 9.81 * (sahko ? .95 : .8)) * .02 - (.6 * cda * v * v / massa + .12) * .02; t += .02; }
  return { massa, P, cda, vmax, pito, WB, sahko, sata: t };
}

// Yhdistää korin osat materiaaleittain, jotta auto piirtyy muutamalla kutsulla
function tiivista(k) {
  const M = new Map(); for (const o of [...k.children]) { o.updateMatrix(); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); if (!M.has(o.material)) M.set(o.material, []); M.get(o.material).push(g); k.remove(o); }
  for (const [m, l] of M) { const g = new THREE.BufferGeometry(); for (const [a, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const N = l.reduce((s, q) => s + q.attributes.position.count, 0), d = new Float32Array(N * n); let i = 0; for (const q of l) { if (q.attributes[a]) d.set(q.attributes[a].array, i); i += q.attributes.position.count * n; } g.setAttribute(a, new THREE.BufferAttribute(d, n)); } const o = new THREE.Mesh(g, m); o.castShadow = true; k.add(o); }
}
