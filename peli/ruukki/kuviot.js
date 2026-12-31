// Pintojen kuviot lasketaan ladattaessa: väri, pinnan muoto (normaalikartta) ja karheus. Kaikki toistuvat saumatta.
import * as THREE from '../lib/three.module.min.js';
import { U } from '../js/efektit.js';

const N = 512, sat = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296);
const raja = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, peh = (a, b, v) => { const t = raja((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// Toistuva kohinakenttä: n ruutua leveä, okt oktaavia
function kentta(n, okt, siemen) {
  const F = new Float32Array(N * N), r = sat(siemen); let su = 0; for (let o = 0, a = 1; o < okt && n << o <= N; o++, a *= .5) { const m = n << o, c = N / m, H = Float32Array.from({ length: m * m }, r), P = Float32Array.from({ length: c }, (_, t) => { const f = t / c; return f * f * (3 - 2 * f); }); su += a;
    for (let y = 0; y < N; y++) { const v = y / c | 0, r0 = v * m, r1 = (v + 1) % m * m, fy = P[y % c]; for (let x = 0; x < N; x++) { const u = x / c | 0, w = (u + 1) % m, fx = P[x % c]; F[y * N + x] += a * ((H[r0 + u] * (1 - fx) + H[r0 + w] * fx) * (1 - fy) + (H[r1 + u] * (1 - fx) + H[r1 + w] * fx) * fy); } } }
  for (let i = 0; i < F.length; i++) F[i] /= su; return F;
}
const tekstuuri = (d, srgb, an) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

// f(x, y, i, o) täyttää o = [korkeus, r, g, b, karheus]; värit 0-255, muut 0-1
function kuvio(f, voima, an) {
  const V = new Uint8Array(N * N * 4), K = new Uint8Array(N * N * 4), M = new Uint8Array(N * N * 4), H = new Float32Array(N * N), o = [0, 0, 0, 0, 0];
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { f(x, y, i, o); H[i] = o[0]; const q = i * 4; V[q] = raja(o[1], 0, 255); V[q + 1] = raja(o[2], 0, 255); V[q + 2] = raja(o[3], 0, 255); V[q + 3] = raja(o[0]) * 255; K[q + 1] = raja(o[4]) * 255; K[q + 3] = 255; }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * voima, dy = (H[(y + 1) % N * N + x] - H[(y + N - 1) % N * N + x]) * voima, l = 1 / Math.hypot(dx, dy, 1), q = i * 4; M[q] = (-dx * l * .5 + .5) * 255; M[q + 1] = (-dy * l * .5 + .5) * 255; M[q + 2] = (l * .5 + .5) * 255; M[q + 3] = 255; }
  return { map: tekstuuri(V, true, an), normalMap: tekstuuri(M, false, an), roughnessMap: tekstuuri(K, false, Math.min(an, 2)) };
}

export function* teeKuviot(an = 8) {
  const suuri = kentta(4, 5, 11), keski = kentta(16, 4, 23), pieni = kentta(64, 3, 37), rae = kentta(256, 1, 51), O = {}; yield;
  // Tiili: 24 kerrosta ja 8 tiiltä 2 metrin ruudussa, limitettynä. Jokaisella tiilellä on oma sävy.
  { const RK = 24, S = 8, h = N / RK, w = N / S, r = sat(5), sav = Array.from({ length: RK * S * 2 }, () => [r(), r(), r()]);
    O.tiili = kuvio((x, y, i, o) => { const k = y / h | 0, X = (x + (k & 1 ? w / 2 : 0) + (pieni[i] - .5) * 3) % N, t = X / w | 0, fx = X - t * w, fy = y - k * h + (pieni[(i + 77) % (N * N)] - .5) * 3, e = Math.min(fx, w - fx, (fy) * 1, (h - fy) * 1), s = sav[(k * S + t) % sav.length], m = peh(1, 2.6, e); const tumma = s[0] < .14 ? .62 : 1, v = (.78 + s[1] * .4) * tumma * (.86 + keski[i] * .28); const L = 165 + rae[i] * 40 - suuri[i] * 40;
      o[0] = m * (.62 + s[2] * .14 + pieni[i] * .22) + (1 - m) * (.28 + rae[i] * .08); o[1] = (1 - m) * L + m * (146 * v + s[2] * 20); o[2] = (1 - m) * L * .96 + m * (82 * v + s[2] * 10); o[3] = (1 - m) * L * .89 + m * (66 * v + rae[i] * 8); o[4] = .84 + rae[i] * .12; }, 5, an); } yield;
  O.betoni = kuvio((x, y, i, o) => { const c = (suuri[i] - .5) * 50 + (keski[i] - .5) * 34 + (rae[i] - .5) * 16, huok = peh(.7, .78, pieni[i]) * .5, hal = 1 - peh(0, .012, Math.abs(suuri[i] - .5)); o[0] = .6 + (pieni[i] - .5) * .2 - huok * .5 - hal * .35; const v = 158 + c - huok * 40 - hal * 46; o[1] = v; o[2] = v * .985; o[3] = v * .95; o[4] = .82 + keski[i] * .16; }, 3, an); yield;
  O.asfaltti = kuvio((x, y, i, o) => { const kivi = peh(.5, .66, pieni[i]), hiekka = rae[i], v = 84 + kivi * 17 + (hiekka - .5) * 26 + (suuri[i] - .5) * 24; o[0] = .35 + kivi * .45 + (hiekka - .5) * .24; o[1] = v; o[2] = v * .99; o[3] = v * 1.0; o[4] = .92 - kivi * .14; }, 3.4, an); yield;
  { const K = new Float32Array(N * N), r = sat(71); for (let n = 0; n < 9000; n++) { let x = r() * N, y = r() * N; const a = r() * 6.28, l = 9 + r() * 20, v = .35 + r() * .65; let dx = Math.cos(a), dy = Math.sin(a); for (let k = 0; k < l; k++) { const q = ((y | 0) + N) % N * N + ((x | 0) + N) % N, h = v * (.3 + .7 * k / l); if (h > K[q]) K[q] = h; x += dx; y += dy; dx += (r() - .5) * .12; x = (x + N) % N; y = (y + N) % N; } }
    O.nurmi = kuvio((x, y, i, o) => { const h = K[i], c = suuri[i], v = .42 + h * .75; o[0] = h * .8 + keski[i] * .2; o[1] = (74 + c * 46) * v + 12; o[2] = (100 + c * 18) * v + 12; o[3] = (36 + c * 10) * v + 6; o[4] = .9; }, 3, an); } yield;
  { const r = sat(91), P = Array.from({ length: 5200 }, () => [r() * N, r() * N, 2.5 + r() * r() * 6, r()]), D = new Float32Array(N * N), W = new Float32Array(N * N); for (const [px, py, s, v] of P) for (let y = -s | 0; y <= s; y++) for (let x = -s | 0; x <= s; x++) { const d = 1 - Math.hypot(x, y) / s; if (d <= 0) continue; const q = ((py + y | 0) + N) % N * N + ((px + x | 0) + N) % N, h = Math.sqrt(d) * (.55 + s / 26); if (h > D[q]) { D[q] = h; W[q] = v; } }
    O.sora = kuvio((x, y, i, o) => { const h = D[i], v = .66 + h * .3 + (rae[i] - .5) * .14, s = W[i]; o[0] = h; o[1] = (150 + s * 40) * v; o[2] = (138 + s * 34) * v; o[3] = (120 + s * 30) * v; o[4] = .92; }, 5, an); } yield;
  // Aaltopelti ja maalattu teräs ovat valkoisia: väri tulee kärjistä
  O.pelti = kuvio((x, y, i, o) => { const a = .5 + .5 * Math.sin(x / N * Math.PI * 2 * 16), s = raja((a - .5) * 2.6 + .5), lika = peh(.4, .8, keski[i] * .3 + suuri[i] * .7), v = 220 - lika * 52 + (rae[i] - .5) * 12; o[0] = s * .8; o[1] = v; o[2] = v * (1 - lika * .08); o[3] = v * (1 - lika * .16); o[4] = .44 + lika * .4; }, 9, an); yield;
  O.maali = kuvio((x, y, i, o) => { const ru = peh(.6, .7, suuri[i] * .62 + keski[i] * .24 + pieni[i] * .14) * .42, n = 1 - peh(0, .02, Math.abs(keski[(i + 9000) % (N * N)] - .5)) * 1, v = 222 + (rae[i] - .5) * 14 - n * 12; o[0] = .7 - ru * .35 + pieni[i] * .06; o[1] = v * (1 - ru) + (118 + rae[i] * 40) * ru; o[2] = v * (1 - ru) + (62 + rae[i] * 20) * ru; o[3] = v * (1 - ru) + (34 + rae[i] * 10) * ru; o[4] = .42 + ru * .5 + pieni[i] * .1; }, 2.6, an); yield;
  { const r = sat(17), L = Array.from({ length: 6 }, () => [r(), r() * N | 0]); O.puu = kuvio((x, y, i, o) => { const w = N / 6, k = x / w | 0, fx = x - k * w, e = Math.min(fx, w - fx), m = peh(1, 4, e), yy = (y + L[k][1]) % N, sy = keski[((yy >> 3) + 64) % N * N + (x * 3) % N] * .6 + rae[(yy >> 2) % N * N + x] * .4, v = (.72 + L[k][0] * .3) * (.72 + sy * .5) * (.35 + .65 * m); o[0] = m * .7 + sy * .25; o[1] = 176 * v; o[2] = 134 * v; o[3] = 88 * v; o[4] = .8; }, 3, an); } yield;
  O.huopa = kuvio((x, y, i, o) => { const s = Math.min(x % 256, 256 - x % 256), v = 66 + (rae[i] - .5) * 34 + (suuri[i] - .5) * 40 - (s < 3 ? 26 : 0); o[0] = .5 + rae[i] * .3 + (s < 9 ? .2 : 0); o[1] = v; o[2] = v; o[3] = v * 1.03; o[4] = .94; }, 2, an);
  // Teollisuusikkuna: 4 x 6 ruutua teräspuitteissa. Osa ruuduista on likaisia, muutama rikki.
  { const r = sat(29), P = Array.from({ length: 24 }, () => [r(), r(), r()]); O.ikkuna = kuvio((x, y, i, o) => { const w = N / 4, h = N / 6, a = x / w | 0, b = y / h | 0, fx = x - a * w, fy = y - b * h, e = Math.min(fx, w - fx, fy, h - fy), p = P[b * 4 + a], kehys = 1 - peh(8, 10, e), lika = p[0] * .5 + peh(.4, .9, keski[i]) * .5 + (1 - peh(8, 30, e)) * .4, rikki = p[1] < .1 && Math.hypot(fx - w * (.3 + p[2] * .4), fy - h * .5) < h * (.24 + .14 * pieni[i]) ? 1 : 0;
      o[0] = kehys * .8 + (p[2] - .5) * .05 * (fx / w); const gl = 26 + lika * 74; o[1] = kehys * 66 + (1 - kehys) * (rikki ? 6 : gl * .92); o[2] = kehys * 72 + (1 - kehys) * (rikki ? 7 : gl); o[3] = kehys * 70 + (1 - kehys) * (rikki ? 8 : gl * .98); o[4] = kehys * .6 + (1 - kehys) * (rikki ? 1 : .06 + lika * .42); }, 5, an); }
  return O;
}

// --- maanpinta: väri tulee yleiskuvasta, ja lähellä siihen sekoitetaan asfaltin, nurmen ja soran kuviot peitekartan mukaan ---
export function maaMateriaali(K, peite, rajat) { // rajat = [x0, z0, 1 / leveys, 1 / syvyys]
  const m = new THREE.MeshStandardMaterial({ roughness: 1, map: peite.vari }), u = { kPeite: { value: peite.maski }, kRajat: { value: new THREE.Vector4(...rajat) }, asf: { value: K.asfaltti.map }, nur: { value: K.nurmi.map }, sor: { value: K.sora.map }, asfN: { value: K.asfaltti.normalMap }, nurN: { value: K.nurmi.normalMap }, sorN: { value: K.sora.normalMap }, koh: U.koh };
  m.customProgramCacheKey = () => 'ruukki-maa'; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp;uniform sampler2D kPeite,asf,nur,sor,asfN,nurN,sorN,koh;uniform vec4 kRajat;vec3 gN;float gR;`).replace('#include <map_fragment>', `
      {vec2 u=(vWp.xz-kRajat.xy)*kRajat.zw;vec3 yl=texture2D(map,vec2(u.x,1.-u.y)).rgb;vec4 p=texture2D(kPeite,vec2(u.x,1.-u.y));vec2 q=vWp.xz;float iso=texture2D(koh,q*.0011).r,kes=texture2D(koh,q*.011).r;
      vec4 a=texture2D(asf,q*.55),n=texture2D(nur,q*.42),s=texture2D(sor,q*.6);float r=(kes-.5)*.5;vec3 w=vec3(p.r+a.a*.22,p.g+n.a*.34+r,p.b+s.a*.4+r*.6)*step(.02,p.rgb);w=max(w-max(w.r,max(w.g,w.b))+.16,0.);w/=w.r+w.g+w.b+1e-4;
      vec3 c=a.rgb*w.r+n.rgb*w.g+s.rgb*w.b,ka=vec3(.115)*w.r+vec3(.077,.093,.018)*w.g+vec3(.25,.21,.165)*w.b;c=yl*c/max(ka,.012);
      float hal=(1.-smoothstep(0.,.016,abs(texture2D(koh,q*.0075+.3).r-.5)))*w.r*smoothstep(.45,.62,iso);c*=(.72+.56*iso)*(.82+.36*kes)*(1.-.5*hal);diffuseColor.rgb*=c;
      vec3 na=texture2D(asfN,q*.55).xyz*2.-1.,nn=texture2D(nurN,q*.42).xyz*2.-1.,ns=texture2D(sorN,q*.6).xyz*2.-1.;gN=na*w.r*.7+nn*w.g+ns*w.b*1.1;gR=.86*w.r+.95*w.g+.92*w.b-.3*w.r*smoothstep(.56,.7,kes)*smoothstep(.5,.62,iso);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gN.x,0.,gN.y,0.)).xyz);');
  }; return m;
}
export { N as KOKO, sat, raja, peh };
