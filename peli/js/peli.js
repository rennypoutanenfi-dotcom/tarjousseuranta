import * as THREE from '../lib/three.module.min.js';
import { Maailma } from './maailma.js';
import { teeAuto, ominaisuudet, VARIT } from './automalli.js';
import { Ajo, VAUHTI } from './ajo.js';
import { Liikenne } from './liikenne.js';
import { Aani } from './aani.js';

const $ = s => document.querySelector(s), kosk = matchMedia('(pointer:coarse)').matches; if (kosk) document.body.classList.add('kosk');
const muisti = { hae(k, o) { try { return JSON.parse(localStorage.getItem('nummela.' + k)) ?? o; } catch { return o; } }, pane(k, v) { try { localStorage.setItem('nummela.' + k, JSON.stringify(v)); } catch { } } };
const eur = v => v ? v.toLocaleString('fi-FI') + ' €' : '', luku = v => v.toLocaleString('fi-FI');
const edisty = (f, t) => { $('#palkki i').style.width = f * 100 + '%'; if (t) $('#ltxt').textContent = t; };

// --- näyttämö ---
const R = new THREE.WebGLRenderer({ canvas: $('#k'), antialias: true, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(devicePixelRatio, kosk ? 1.5 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping;
const S = new THREE.Scene(), K = new THREE.PerspectiveCamera(62, 1, .25, 9000), aur = new THREE.DirectionalLight('#fff1da', 3), hemi = new THREE.HemisphereLight('#cfe3f7', '#7d7a55', 1.1);
aur.castShadow = true; aur.shadow.mapSize.set(kosk ? 1024 : 2048, kosk ? 1024 : 2048); { const c = aur.shadow.camera, d = kosk ? 45 : 85; c.left = c.bottom = -d; c.right = c.top = d; c.near = 1; c.far = 500; aur.shadow.bias = -.0006; aur.shadow.normalBias = .06; } S.add(aur, aur.target, hemi); S.fog = new THREE.Fog('#c4d6e4', 350, 2600);
const taivas = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new THREE.Vector3() }, sv: { value: new THREE.Color() }, yo: { value: 0 } },
  vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 v;uniform vec3 a,b,s,sv;uniform float yo;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 d=normalize(v);float y=max(d.y,0.);vec3 c=mix(b,a,pow(y,.5));float g=max(dot(d,s),0.);c+=sv*(pow(g,900.)*4.+pow(g,9.)*.22);if(d.y>.015){vec2 p=d.xz/(d.y+.12)*1.5;float q=n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*9.)*.08;c=mix(c,mix(vec3(1.),vec3(.12,.14,.2),yo),smoothstep(.53,.8,q)*.75*smoothstep(.015,.16,d.y));if(yo>.5)c+=step(.9975,h(floor(d.xz/(d.y+.3)*260.)))*.7*smoothstep(.1,.4,d.y);}gl_FragColor=vec4(c,1.);#include <tonemapping_fragment>
#include <colorspace_fragment>
}`.replace('gl_FragColor=vec4(c,1.);#', 'gl_FragColor=vec4(c,1.);\n#') })); taivas.frustumCulled = false; S.add(taivas);
const PM = new THREE.PMREMGenerator(R), valoS = [1, -1].map(() => { const l = new THREE.SpotLight('#fff3d6', 0, 95, .5, .6, 1.3); S.add(l, l.target); return l; }); const suunta = new THREE.Vector3(); let yo = false, maailma;
function valaise(y) {
  yo = y; const u = taivas.material.uniforms; suunta.set(y ? .35 : -.55, y ? .7 : .62, y ? -.4 : .52).normalize(); u.s.value.copy(suunta); u.yo.value = y ? 1 : 0;
  u.a.value.set(y ? '#0a1530' : '#2f73bd'); u.b.value.set(y ? '#2a3550' : '#c3d9ea'); u.sv.value.set(y ? '#59688c' : '#ffe3b0'); S.fog.color.set(y ? '#1c2538' : '#c0d4e3'); aur.color.set(y ? '#9db4e0' : '#fff0d8'); aur.intensity = y ? .55 : 3.1; hemi.intensity = y ? .5 : 1.15; R.toneMappingExposure = y ? 1.05 : .86; S.environmentIntensity = y ? .5 : .55;
  const e = new THREE.Scene(), t = taivas.clone(); t.scale.setScalar(.01); const m = new THREE.Mesh(new THREE.CircleGeometry(80, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: y ? '#10141a' : '#6d7050' })); m.position.y = -2; e.add(t, m); if (S.environment) S.environment.dispose(); S.environment = PM.fromScene(e, 0, .1, 200).texture;
  if (maailma) maailma.mAukko.emissiveIntensity = y ? .9 : 0;
}
const koko = () => { R.setSize(innerWidth, innerHeight, false); K.aspect = innerWidth / innerHeight; K.updateProjectionMatrix(); }; addEventListener('resize', koko); koko(); valaise(false);

// --- tila ---
let autot, valittu, pelaaja, ajo, liikenne, tila = 'lataus', kam = 0, lenkki = null, saka, paikka, nayte = [], loydetyt = new Set(muisti.hae('paikat', [])), kelloon = 0; const aani = new Aani(), nap = {}, sy = { kaasu: 0, jarru: 0, ohj: 0, kasi: false };
const LENKKI = ['ABC', 'PRISMA', 'K-CITYMARKET', 'VIHDIN KUNTA', 'KIRJASTO', 'VIHDIN LUKIO', 'PUUILO', 'SAKA'];
const portti = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false, fog: false }), a = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 60, 32, 1, true), m), b = new THREE.Mesh(new THREE.TorusGeometry(7, .25, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd21f', fog: false })); a.position.y = 30; b.position.y = .4; portti.add(a, b); portti.visible = false; S.add(portti); }

function vaihdaMalli(a) { const g = teeAuto(a); if (pelaaja) S.remove(pelaaja); pelaaja = g; S.add(g); if (ajo) ajo.vaihda(a); }
const nimi = a => `${a.merkki} ${a.malli}`;
function valitse(a) {
  valittu = a; muisti.pane('auto', a.id); vaihdaMalli(a); const o = ominaisuudet(a); $('#kNimi').textContent = nimi(a);
  $('#kAla').textContent = [a.versio, a.vuosi, a.km != null && luku(a.km) + ' km', a.kayttovoima, a.vaihteisto, a.neliveto && 'neliveto'].filter(Boolean).join(', ') + ' '; if (a.url) { const l = document.createElement('a'); l.href = a.url; l.target = '_blank'; l.rel = 'noopener'; l.textContent = 'Avaa myynti-ilmoitus'; $('#kAla').append(l); }
  $('#mitat').replaceChildren(...[['Hinta', eur(a.hinta) || 'ei tiedossa'], ['Teho', a.kw ? `${a.kw} kW, ${Math.round(a.kw * 1.36)} hv` : 'arvio 85 kW'], ['0–100 km/h', o.sata.toFixed(1).replace('.', ',') + ' s'], ['Huippu pelissä', Math.round(o.vmax * 3.6) + ' km/h']].map(([t, d]) => { const e = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = t; y.textContent = d; e.append(x, y); return e; }));
  document.querySelectorAll('.auto').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === a.id));
}
function listaa(q = '') {
  q = q.trim().toLowerCase(); const l = autot.filter(a => `${nimi(a)} ${a.versio || ''}`.toLowerCase().includes(q)); $('#autot').replaceChildren(...l.map(a => { const b = document.createElement('button'), i = document.createElement('i'), d = document.createElement('div'), n = document.createElement('b'), s = document.createElement('small'), h = document.createElement('span'); b.className = 'auto'; b.dataset.id = a.id; b.setAttribute('aria-pressed', valittu === a); i.style.background = VARIT[a.vari] || a.vari || '#888'; n.textContent = nimi(a); s.textContent = [a.versio, a.vuosi, a.km != null && luku(a.km) + ' km'].filter(Boolean).join(', '); h.textContent = eur(a.hinta); d.append(n, s); b.append(i, d, h); b.onclick = () => valitse(a); return b; }));
  if (!l.length) $('#autot').textContent = 'Tällä haulla ei löytynyt autoja.';
}
function viesti(t, p = '', ms = 2600) { const v = $('#viesti'); v.textContent = t; if (p) { const s = document.createElement('small'); s.textContent = p; v.append(s); } v.classList.add('nay'); clearTimeout(viesti.t); viesti.t = setTimeout(() => v.classList.remove('nay'), ms); }
let vihjeet; const vihje = t => { if ($('#vihje').textContent !== t) $('#vihje').textContent = t; $('#vihje').hidden = !t; };

// --- lenkki ---
function pisteLahella(n) { const p = maailma.poi[n], t = maailma.lahinTie(p[0], p[1], 6, 300); return t; }
function aloitaLenkki() { ajo.aseta(paikka.x, paikka.z, paikka.yaw, paikka.y); lenkki = { i: -1, t: 0, laht: 3.2, tie: [] }; seuraava(); lenkki.t = 0; viesti('Koeajo alkaa', 'Aja keltaiset portit läpi ja palauta auto Sakalle', 3000); }
function seuraava() { lenkki.i++; if (lenkki.i >= LENKKI.length) { const t = lenkki.t, k = 'aika.' + valittu.id, e = muisti.hae(k, null), k2 = muisti.hae('ennatys', null); if (!e || t < e) muisti.pane(k, t); const en = !k2 || t < k2.t; if (en) muisti.pane('ennatys', { t, a: nimi(valittu) }); viesti('Koeajo valmis: ' + aika(t), en ? 'Uusi ennätys kaikista autoista' : `Ennätys ${aika(k2.t)}, ${k2.a}`, 7000); lenkki = null; portti.visible = false; $('#tehtava').hidden = true; return; } const n = LENKKI[lenkki.i], p = pisteLahella(n); lenkki.n = n; lenkki.p = p; portti.position.set(p.x, p.y, p.z); portti.visible = true; lenkki.rt = 0; }
const aika = t => `${Math.floor(t / 60)}.${String(Math.floor(t % 60)).padStart(2, '0')},${Math.floor(t * 10 % 10)}`;

// --- tilat ---
function halliin() { tila = 'halli'; aani.hiljaa(); $('#hud').hidden = $('#tauko').hidden = true; $('#halli').hidden = false; lenkki = null; portti.visible = false; $('#tehtava').hidden = true; ajo.aseta(paikka.x, paikka.z, paikka.yaw, paikka.y); vihjeet = 0; }
function ajoon(l) { tila = 'ajo'; aani.alusta(); $('#halli').hidden = true; $('#hud').hidden = false; ajo.aseta(paikka.x, paikka.z, paikka.yaw, paikka.y); kv.set(0, 0, 0); if (l) aloitaLenkki(); else viesti(nimi(valittu), 'Nummela on vapaa, aja minne haluat'); document.activeElement?.blur(); }
function tauko(p) { if (p && tila === 'ajo') { tila = 'tauko'; aani.hiljaa(); $('#tauko').hidden = false; $('#tJatka').focus(); } else if (!p && tila === 'tauko') { tila = 'ajo'; $('#tauko').hidden = true; document.activeElement?.blur(); } }
function isoKartta() {
  const e = $('#iso'); if (!e.hidden) { e.hidden = true; return; } e.hidden = false; const c = e.firstElementChild, g = c.getContext('2d'), s = c.width / (maailma.x1 - maailma.x0), X = x => (x - maailma.x0) * s, Z = z => (z - maailma.z0) * s; g.drawImage(maailma.kartta, 0, 0, c.width, c.height);
  if (lenkki?.tie?.length) { g.strokeStyle = '#ffd21f'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < lenkki.tie.length; i += 2) g.lineTo(X(lenkki.tie[i]), Z(lenkki.tie[i + 1])); g.stroke(); }
  g.font = '800 17px Overpass, Arial'; g.textAlign = 'center'; const v = []; for (const k of maailma.kyltit) { const x = X(k.x), z = Z(k.z), lo = loydetyt.has(k.t); g.fillStyle = lo ? k.b : '#0008'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, z, k.t === 'SAKA' ? 9 : 5, 0, 7); g.fill(); g.stroke(); const t = lo || k.t === 'SAKA' ? k.t : '?', w = g.measureText(t).width; if (v.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 + 4 && Math.abs(q[1] - z) < 18)) continue; v.push([x, z, w]); g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(t, x, z - 11); g.fillStyle = '#0a2240'; g.fillText(t, x, z - 11); }
  g.save(); g.translate(X(ajo.x), Z(ajo.z)); g.rotate(Math.PI - ajo.yaw); nuoli(g, 13); g.restore();
}
function nuoli(g, r) { g.beginPath(); g.moveTo(0, -r * 1.3); g.lineTo(r, r); g.lineTo(0, r * .5); g.lineTo(-r, r); g.closePath(); g.fillStyle = '#d5202a'; g.fill(); g.lineWidth = r * .25; g.strokeStyle = '#fff'; g.stroke(); }
const mg = $('#minik').getContext('2d');
function minikartta() {
  const m = maailma, W = 380, z = 1.15 - Math.min(.45, Math.abs(ajo.vf) / 90); mg.setTransform(1, 0, 0, 1, 0, 0); mg.fillStyle = '#87964f'; mg.fillRect(0, 0, W, W); mg.translate(W / 2, W * .62); mg.rotate(ajo.yaw - Math.PI); mg.scale(z, z); mg.translate(-ajo.x, -ajo.z); const s = m.kskaala; mg.drawImage(m.kartta, m.x0, m.z0, m.kartta.width / s, m.kartta.height / s);
  mg.lineCap = 'round'; mg.strokeStyle = '#fff'; for (const r of m.tiet) { if (r.c > 6 || r.bb[0] > ajo.x + 330 || r.bb[2] < ajo.x - 330 || r.bb[1] > ajo.z + 330 || r.bb[3] < ajo.z - 330) continue; mg.lineWidth = r.w * (r.c < 3 ? 1.35 : 1.1); mg.beginPath(); m.polku(mg, r.p); mg.stroke(); }
  if (lenkki?.tie?.length) { mg.strokeStyle = '#1d6fe0'; mg.lineWidth = 9; mg.lineJoin = 'round'; mg.beginPath(); m.polku(mg, lenkki.tie); mg.stroke(); } if (lenkki) { mg.fillStyle = '#ffd21f'; mg.beginPath(); mg.arc(lenkki.p.x, lenkki.p.z, 13, 0, 7); mg.fill(); }
  mg.fillStyle = '#0b4a9b'; for (const c of liikenne.l) if (c.elossa) { mg.beginPath(); mg.arc(c.x, c.z, 4.5, 0, 7); mg.fill(); } mg.setTransform(1, 0, 0, 1, W / 2, W * .62); nuoli(mg, 13);
}

// --- syöte ---
const NAP = { KeyW: 'k', ArrowUp: 'k', KeyS: 'j', ArrowDown: 'j', KeyA: 'v', ArrowLeft: 'v', KeyD: 'o', ArrowRight: 'o', Space: 'h' };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const n = NAP[e.code]; if (n && tila === 'ajo') { nap[n] = 1; e.preventDefault(); } if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('#iso').hidden) isoKartta(); else tauko(tila === 'ajo'); }
  if (tila !== 'ajo') return; if (e.code === 'KeyC') kam = (kam + 1) % 3; if (e.code === 'KeyM') isoKartta(); if (e.code === 'KeyR') palauta(); if (e.code === 'KeyH') aani.torvi(true); if (e.code === 'KeyN') valaise(!yo); if (e.code === 'KeyE') vaihdaNaytteeseen();
});
addEventListener('keyup', e => { const n = NAP[e.code]; if (n) nap[n] = 0; if (e.code === 'KeyH') aani.torvi(false); }); addEventListener('blur', () => { for (const k in nap) nap[k] = 0; aani.torvi(false); tauko(true); });
for (const [id, k] of [['vas', 'v'], ['oik', 'o'], ['kaa', 'k'], ['jar', 'j'], ['kas', 'h']]) { const b = $('#' + id), f = v => e => { e.preventDefault(); nap[k] = v; b.classList.toggle('p', !!v); }; b.addEventListener('pointerdown', f(1)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, f(0)); }
addEventListener('contextmenu', e => e.preventDefault());
$('#bAja').onclick = () => ajoon(false); $('#bLenkki').onclick = () => ajoon(true); $('#bKam').onclick = () => { kam = (kam + 1) % 3; }; $('#bKar').onclick = isoKartta; $('#iso').onclick = isoKartta; $('#bTau').onclick = () => tauko(true); $('#tJatka').onclick = () => tauko(false); $('#tHalli').onclick = halliin; $('#tLenkki').onclick = () => { tauko(false); aloitaLenkki(); }; $('#tAani').onclick = e => { e.target.textContent = aani.vaimenna() ? 'Äänet päällä' : 'Äänet pois'; }; $('#haku').oninput = e => listaa(e.target.value);
function palauta() { const t = maailma.lahinTie(ajo.x, ajo.z, 6, 900); if (!t) return; let y = t.yaw; if (Math.cos(y - ajo.yaw) < 0) y += Math.PI; const o = t.r.ow ? 0 : t.r.w / 4; ajo.aseta(t.x - Math.cos(y) * o, t.z + Math.sin(y) * o, y, t.y + .5); }
function vaihdaNaytteeseen() { const n = lahiNayte(); if (!n || lenkki) return; const v = valittu; valitse(n.auto); S.remove(n.g); n.auto = v; n.g = asetaNayte(v, n); ajo.o = ominaisuudet(valittu); viesti(nimi(valittu), eur(valittu.hinta)); }
const lahiNayte = () => { let b = null; for (const n of nayte) { const d = Math.hypot(n.x - ajo.x, n.z - ajo.z); if (d < 6.5 && (!b || d < b.d)) { b = n; n.d = d; } } return b; };
function asetaNayte(a, p) { const g = teeAuto(a), m = maailma, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); g.position.set(p.x, m.maa(p.x, p.z) + .05, p.z); g.rotation.set(-Math.atan((m.maa(p.x + fx, p.z + fz) - m.maa(p.x - fx, p.z - fz)) / 2), p.yaw, 0, 'YXZ'); S.add(g); return g; }

function piha() { // aloituspaikka ja näyteautot Sakan pihaan
  const m = maailma, k = m.kyltit.find(q => q.t === 'SAKA'), T = m.talot.filter(t => Math.hypot(t.bb[0] - k.x, t.bb[1] - k.z) < 160), sis = (x, z) => T.some(t => { let c = false; const p = t.p, n = p.length; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; });
  const nx = Math.sin(k.a), nz = Math.cos(k.a), tx = nz, tz = -nx, pai = [], P = m.alueet.filter(a => a.t === 'park'), park = (x, z) => P.some(a => { const p = a.r[0], n = p.length; let c = false; if (x < a.bb[0] || x > a.bb[2] || z < a.bb[1] || z > a.bb[3]) return c; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }); saka = k;
  for (let s = 0; s > -75; s -= 2.7) for (const sg of [1, -1]) for (let d = 12; d < 45; d += .5) { const x = k.x + nx * s + tx * d * sg, z = k.z + nz * s + tz * d * sg, kul = [[1, 2.4], [1, -2.4], [-1, 2.4], [-1, -2.4]].every(([a, b]) => { const X = x + nx * a + tx * b, Z = z + nz * a + tz * b; return park(X, Z) && !sis(X, Z) && m.alla(X, Z, 1e3, {}).et > .2; }); if (kul) { pai.push({ x, z, yaw: Math.atan2(-tx * sg, -tz * sg) }); break; } }
  const e = [k, ...m.lisakyltit].sort((a, b) => Math.sin(a.a) - Math.sin(b.a))[0], t = m.lahinTie(e.x + Math.sin(e.a) * 8, e.z + Math.cos(e.a) * 8, 7); paikka = { x: t.x, z: t.z, yaw: t.yaw, y: t.y + 1 };
  const N = Math.min(kosk ? 8 : 16, autot.length); for (let i = 0; i < Math.min(N, pai.length); i++) { const a = autot[(i * 5 + 2) % autot.length], p = pai[Math.floor(i * pai.length / Math.min(N, pai.length))]; const n = { ...p, auto: a }; n.g = asetaNayte(a, n); nayte.push(n); for (const o of [1.3, 0, -1.3]) m.lisaaRunko({}, p.x + Math.sin(p.yaw) * o, p.z + Math.cos(p.yaw) * o, .8); }
}

// --- kuva ---
const kp = new THREE.Vector3(), kv = new THREE.Vector3(), kt = new THREE.Vector3(); let kyaw = 0, orbit = .7, tarina = 0;
function kamera(dt) {
  const fx = Math.sin(ajo.yaw), fz = Math.cos(ajo.yaw), v = Math.abs(ajo.vf), m = pelaaja.mitat;
  if (tila === 'halli' || tila === 'lataus') { orbit += dt * .12; const lev = innerWidth > 820, r = lev ? 7.2 : 8.6, y = ajo.y + 1.9; K.position.set(ajo.x + Math.sin(ajo.yaw + orbit) * r, Math.max(y, maailma.maa(ajo.x + Math.sin(ajo.yaw + orbit) * r, ajo.z + Math.cos(ajo.yaw + orbit) * r) + .8), ajo.z + Math.cos(ajo.yaw + orbit) * r); K.lookAt(ajo.x, ajo.y + (lev ? .35 : -.9), ajo.z); K.fov = 46; const w = innerWidth, h = innerHeight; if (lev) K.setViewOffset(w, h, -200, 0, w, h); else K.setViewOffset(w, h, 0, h * .16, w, h); kyaw = ajo.yaw; return; }
  if (K.view?.enabled) K.clearViewOffset(); tarina *= Math.exp(-dt * 6);
  if (kam === 2) { K.position.set(ajo.x + fx * .35, ajo.y + m.H * .86 + ajo.vy * 0, ajo.z + fz * .35); kt.set(ajo.x + fx * 20, ajo.y + m.H * .86 - Math.tan(ajo.kall) * 20, ajo.z + fz * 20); K.position.y += .25; }
  else {
    let suu = ajo.yaw; if (v > 4 && ajo.vf > 0) suu = Math.atan2(ajo.vx, ajo.vz) * 1; let d = suu - kyaw; d = Math.atan2(Math.sin(d), Math.cos(d)); kyaw += d * Math.min(1, dt * (2.6 + v * .09)); const r = (kam ? 8.6 : 5.9) + v * .03, h = (kam ? 3.6 : 2.15); const x = ajo.x - Math.sin(kyaw) * r, z = ajo.z - Math.cos(kyaw) * r; kv.y += (ajo.y - kv.y) * (kv.y ? Math.min(1, dt * 9) : 1); K.position.set(x, Math.max(kv.y + h, maailma.maa(x, z) + .9), z); kt.set(ajo.x + fx * 2.2, ajo.y + 1.15, ajo.z + fz * 2.2);
  }
  if (tarina > .02) { K.position.x += (Math.random() - .5) * tarina * .3; K.position.y += (Math.random() - .5) * tarina * .3; } K.lookAt(kt); const f = 60 + Math.min(20, v * .36); if (Math.abs(K.fov - f) > .05) { K.fov += (f - K.fov) * Math.min(1, dt * 3); K.updateProjectionMatrix(); }
}
function asento(dt) {
  const g = pelaaja, m = maailma, fx = Math.sin(ajo.yaw), fz = Math.cos(ajo.yaw), e = g.mitat.WB / 2, t = g.mitat.W * .42, H = (a, b) => m.alla(ajo.x + fx * a - fz * b, ajo.z + fz * a + fx * b, ajo.y + .5, {}).y; let kall = 0, keik = 0; if (!ajo.ilmassa) { kall = Math.atan((H(e, 0) - H(-e, 0)) / (2 * e)); keik = Math.atan((H(0, t) - H(0, -t)) / (2 * t)); }
  const q = Math.min(1, dt * 14); ajo.kall += (-Math.max(-.6, Math.min(.6, kall)) - ajo.kall) * q; ajo.keik += (Math.max(-.5, Math.min(.5, keik)) - ajo.keik) * q; g.position.set(ajo.x, ajo.y + .055, ajo.z); g.rotation.set(ajo.kall, ajo.yaw, -ajo.keik, 'YXZ');
  g.kori.rotation.x = -Math.max(-9, Math.min(6, ajo.ax || 0)) * .0055; g.kori.rotation.z = Math.max(-10, Math.min(10, ajo.ay || 0)) * -.0058; for (const w of g.pyorat) { w.p.rotation.x += ajo.vf * dt / g.mitat.R * (sy.kasi && !w.etu ? .1 : 1); if (w.etu) w.o.rotation.y = -ajo.ohj; }
  g.takamat.emissiveIntensity = (sy.jarru > 0 && tila === 'ajo') ? 3 : yo ? 1 : .35;
}
// rengasjäljet ja pöly
const PN = 160, poly = { p: new Float32Array(PN * 3), v: new Float32Array(PN * 3), t: new Float32Array(PN), i: 0 }, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(poly.p, 3)); pg.setAttribute('t', new THREE.BufferAttribute(poly.t, 1)); poly.p.fill(-999);
const pm = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color('#cbbd9d') } }, vertexShader: 'attribute float t;varying float a;void main(){a=t;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=(1.6-t)*420./max(1.,-p.z);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,smoothstep(.5,.1,d)*a*.32);}' })); pm.frustumCulled = false; S.add(pm);
const JN = 700, jp = new Float32Array(JN * 12).fill(-999), jg = new THREE.BufferGeometry(); jg.setAttribute('position', new THREE.BufferAttribute(jp, 3)); { const x = []; for (let i = 0; i < JN; i++) x.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); jg.setIndex(x); } const jm = new THREE.Mesh(jg, new THREE.MeshBasicMaterial({ color: '#111', transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20 })); jm.frustumCulled = false; S.add(jm); let ji = 0, jv = null;
function tehosteet(dt) {
  const fx = Math.sin(ajo.yaw), fz = Math.cos(ajo.yaw), v = Math.abs(ajo.vf), m = pelaaja.mitat; pm.material.uniforms.c.value.set(ajo.pinta === 'asfaltti' ? '#d5d7d9' : '#c0b08a'); const n = ajo.ilmassa ? 0 : ajo.pinta !== 'asfaltti' && v > 4 ? 1 : ajo.luisto > .45 ? 1 : 0;
  if (n) for (const s of [1, -1]) { const i = poly.i++ % PN; poly.t[i] = 1; poly.p.set([ajo.x - fx * m.WB / 2 - fz * s * m.W * .42, ajo.y + .2, ajo.z - fz * m.WB / 2 + fx * s * m.W * .42], i * 3); poly.v.set([ajo.vx * .25 + (Math.random() - .5), .7 + Math.random(), ajo.vz * .25 + (Math.random() - .5)], i * 3); }
  for (let i = 0; i < PN; i++) if (poly.t[i] > 0) { poly.t[i] = Math.max(0, poly.t[i] - dt * 1.3); for (let k = 0; k < 3; k++) poly.p[i * 3 + k] += poly.v[i * 3 + k] * dt; } pg.attributes.position.needsUpdate = pg.attributes.t.needsUpdate = true;
  if (ajo.luisto > .35 && !ajo.ilmassa && ajo.pinta === 'asfaltti') { const q = [1, -1].map(s => { const x = ajo.x - fx * m.WB / 2 - fz * s * m.W * .42, z = ajo.z - fz * m.WB / 2 + fx * s * m.W * .42; return [x, ajo.y + .085, z]; }); if (jv && Math.hypot(jv[0][0] - q[0][0], jv[0][2] - q[0][2]) > .35) { if (Math.hypot(jv[0][0] - q[0][0], jv[0][2] - q[0][2]) < 4) for (const s of [0, 1]) { const i = ji++ % JN, a = jv[s], b = q[s], w = .1; jp.set([a[0] - fz * w, a[1], a[2] + fx * w, a[0] + fz * w, a[1], a[2] - fx * w, b[0] - fz * w, b[1], b[2] + fx * w, b[0] + fz * w, b[1], b[2] - fx * w], i * 12); } jg.attributes.position.needsUpdate = true; jv = q; } else if (!jv) jv = q; } else jv = null;
}

let ed = 0, kert = 0, katuT = 0, hidas = 0;
function hud(dt) {
  const v = Math.abs(ajo.vf) * 3.6; $('#mittari b').textContent = Math.round(v); $('#kierros i').style.width = (ajo.o.sahko ? Math.min(100, ajo.kaasu * 100) : Math.min(100, (aani.rpm || 0) / 62)) + '%'; katuT -= dt; if (katuT > 0) return; katuT = .2;
  const t = ajo.a.et < 3 ? ajo.a.tie : null, r = $('#raj'); $('#katu').hidden = !t?.n; if (t?.n) $('#katu').textContent = t.n; r.hidden = !t || t.c > 5; if (t) { r.textContent = t.v; r.style.transform = v > t.v + 5 ? 'scale(1.18)' : ''; }
  for (const k of maailma.kyltit) if (!loydetyt.has(k.t) && Math.hypot(k.x - ajo.x, k.z - ajo.z) < 55) { loydetyt.add(k.t); muisti.pane('paikat', [...loydetyt]); if (!lenkki) { viesti(k.t, `Paikka löytyi, ${loydetyt.size} / ${maailma.kyltit.length}`); aani.piippi(880, .25); } }
  if (lenkki) { const d = Math.hypot(lenkki.p.x - ajo.x, lenkki.p.z - ajo.z), e = $('#tehtava'); e.hidden = false; const b = document.createElement('big'); b.textContent = aika(lenkki.t); e.replaceChildren(b, `${lenkki.i + 1} / ${LENKKI.length}  ${lenkki.n}, ${d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m'}`); }
  const n = !lenkki && lahiNayte(); vihjeet += .2; vihje(n && v < 15 ? `Paina E ja vaihda autoksi ${nimi(n.auto)}` : vihjeet < 14 ? 'W A S D tai nuolet ajavat, välilyönti on käsijarru. C vaihtaa kameraa, M avaa kartan.' : '');
}
function kuva(t) {
  requestAnimationFrame(kuva); const dt = Math.min(.05, (t - ed) / 1000 || .016); ed = t; askella(dt); R.render(S, K);
  if (tila === 'ajo') { hidas = hidas * .97 + dt * .03; if (hidas > .034 && R.getPixelRatio() > .8 && t - kelloon > 4000) { kelloon = t; R.setPixelRatio(Math.max(.8, R.getPixelRatio() * .8)); koko(); } }
}
function askella(dt) {
  if (!ajo) return;
  if (tila === 'ajo') {
    sy.kaasu = nap.k ? 1 : 0; sy.jarru = nap.j ? 1 : 0; sy.ohj = (nap.o ? 1 : 0) - (nap.v ? 1 : 0); sy.kasi = !!nap.h; const gp = navigator.getGamepads?.()[0]; if (gp) { const x = gp.axes[0]; if (Math.abs(x) > .12) sy.ohj = x; sy.kaasu = Math.max(sy.kaasu, gp.buttons[7]?.value || 0); sy.jarru = Math.max(sy.jarru, gp.buttons[6]?.value || 0); sy.kasi ||= gp.buttons[0]?.pressed; }
    if (lenkki && lenkki.laht > 0) { const a = Math.ceil(lenkki.laht); lenkki.laht -= dt; if (Math.ceil(lenkki.laht) !== a) aani.piippi(lenkki.laht > 0 ? 520 : 1040, lenkki.laht > 0 ? .15 : .5); sy.kaasu = sy.jarru = 0; } else if (lenkki) lenkki.t += dt;
    kert += dt; while (kert > 1 / 120) { ajo.askel(1 / 120, sy); kert -= 1 / 120; } liikenne.paivita(dt, ajo);
    if (ajo.isku > 1) { aani.pamaus(ajo.isku); tarina = Math.min(1.2, ajo.isku * .09); } ajo.isku = 0; if (ajo.tarina) { tarina = Math.max(tarina, ajo.tarina * .6); aani.pamaus(ajo.tarina * 6); ajo.tarina = 0; } if (ajo.raja) { ajo.raja = false; viesti('Kartan raja', 'Nummela jää tälle puolelle'); }
    if (lenkki) { lenkki.rt -= dt; if (lenkki.rt <= 0) { lenkki.rt = 2.5; lenkki.tie = maailma.reitti(ajo.x, ajo.z, lenkki.p.x, lenkki.p.z); } if (Math.hypot(lenkki.p.x - ajo.x, lenkki.p.z - ajo.z) < 9) { aani.piippi(1320, .3); seuraava(); } }
    aani.paivita(ajo); tehosteet(dt); hud(dt); minikartta();
  }
  asento(dt); kamera(dt); taivas.position.copy(K.position); const c = Math.round(ajo.x / 4) * 4, d = Math.round(ajo.z / 4) * 4; aur.target.position.set(c, ajo.y, d); aur.position.copy(aur.target.position).addScaledVector(suunta, 220);
  valoS.forEach((l, i) => { l.intensity = yo ? 520 : 0; const s = i ? .6 : -.6, fx = Math.sin(ajo.yaw), fz = Math.cos(ajo.yaw); l.position.set(ajo.x + fx * 2.1 - fz * s, ajo.y + .75, ajo.z + fz * 2.1 + fx * s); l.target.position.set(ajo.x + fx * 25 - fz * s * 3, ajo.y - .6, ajo.z + fz * 25 + fx * s * 3); }); maailma.paivita(ajo.x + ajo.vx * 3, ajo.z + ajo.vz * 3, 1);
}

(async () => {
  try {
    const [kr, ar] = await Promise.all([fetch('kartta.json'), fetch('autot.json')]); if (!kr.ok || !ar.ok) throw new Error('tiedostoa ei löytynyt'); edisty(.2, 'Avataan Nummelan karttaa'); const inv = await ar.json(), d = await kr.json(); autot = inv.autot; edisty(.35, 'Rakennetaan teitä ja taloja'); await document.fonts?.load('900 40px Overpass').catch(() => { }); await new Promise(r => setTimeout(r, 30));
    maailma = new Maailma(d, S, { kevyt: kosk }); piha(); valittu = autot.find(a => a.id === muisti.hae('auto')) || autot[0]; ajo = new Ajo(maailma, valittu); ajo.aseta(paikka.x, paikka.z, paikka.yaw, paikka.y); liikenne = new Liikenne(maailma, S, autot, kosk ? 8 : 16);
    const pv = inv.paivitetty ? new Date(inv.paivitetty).toLocaleDateString('fi-FI') : null; $('#varasto').textContent = inv.lahde === 'saka.fi' ? `Saka Nummelan ${autot.length} myyntiautoa${pv ? ', päivitetty ' + pv : ''}. Vain näillä pääsee ajamaan.` : `Esimerkkilista: ${autot.length} Saka Nummelan ilmoituksissa ollutta autoa.`;
    $('#tiedot').innerHTML = 'Epävirallinen harrastepeli. Kartta: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMapin tekijät</a>, <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>. Korkeudet: Terrain Tiles, Maanmittauslaitos ym.';
    listaa(); valitse(valittu); for (let i = 0; i < 80; i++) { const n = maailma.paivita(ajo.x, ajo.z, 1); edisty(.4 + .6 * i / (i + maailma.jono + 1)); await new Promise(r => setTimeout(r)); if (n) break; }
    halliin(); requestAnimationFrame(kuva); setTimeout(() => $('#lataus').classList.add('pois'), 150);
    window.peli = { get ajo() { return ajo; }, maailma, liikenne, nap, askella, ajoon, valaise, R, S, K, THREE, get lenkki() { return lenkki; }, get tila() { return tila; }, set kam(v) { kam = v; }, nayte, paikka };
  } catch (e) { console.error(e); $('#ltxt').textContent = 'Peli ei auennut: ' + e.message + '. Lataa sivu uudelleen.'; }
})();
