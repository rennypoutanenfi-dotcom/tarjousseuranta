import * as THREE from '../lib/three.module.min.js';
import { Maailma } from './maailma.js';
import { teeAuto, VARIT } from './automalli.js';
import { Ajo, VAUHTI, mittaa } from './ajo.js';
import { viritys, SAADOT, SAADOT0, SARJAT } from './viritys.js';
import { Ohjaimet } from './ohjaimet.js';
import { Kamera, KAMERAT, teeOhjaamo } from './kamerat.js';
import { Liikenne } from './liikenne.js';
import { Aani } from './aani.js';
import { Kuvaputki, Taivas, TASOT, U } from './efektit.js';

const $ = s => document.querySelector(s), kosk = matchMedia('(pointer:coarse)').matches; if (kosk) document.body.classList.add('kosk');
const muisti = { hae(k, o) { try { return JSON.parse(localStorage.getItem('nummela.' + k)) ?? o; } catch { return o; } }, pane(k, v) { try { localStorage.setItem('nummela.' + k, JSON.stringify(v)); } catch { } } };
const eur = v => v ? v.toLocaleString('fi-FI') + ' €' : '', luku = v => v.toLocaleString('fi-FI');
const edisty = (f, t) => { $('#palkki i').style.width = f * 100 + '%'; if (t) $('#ltxt').textContent = t; };

// --- näyttämö ---
const R = new THREE.WebGLRenderer({ canvas: $('#k'), antialias: false, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(devicePixelRatio, kosk ? 1.5 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const S = new THREE.Scene(), K = new THREE.PerspectiveCamera(62, 1, .25, 9000), aur = new THREE.DirectionalLight('#fff1da', 3), hemi = new THREE.HemisphereLight('#cfe3f7', '#7d7a55', 1.1);
aur.castShadow = true; aur.shadow.mapSize.set(kosk ? 1024 : 2048, kosk ? 1024 : 2048); { const c = aur.shadow.camera, d = kosk ? 45 : 85; c.left = c.bottom = -d; c.right = c.top = d; c.near = 1; c.far = 500; aur.shadow.bias = -.0006; aur.shadow.normalBias = .06; } S.add(aur, aur.target, hemi); S.fog = new THREE.Fog('#c4d6e4', 350, 2600);
const taivas = new Taivas(R, kosk), valoS = [1, -1].map(() => { const l = new THREE.SpotLight('#fff3d6', 0, 95, .5, .6, 1.3); S.add(l, l.target); return l; }); const suunta = new THREE.Vector3(); let yo = false, maailma;
let valotus = 1; function valaise(y) {
  yo = y; suunta.set(y ? .35 : -.62, y ? .7 : .47, y ? -.4 : .56).normalize(); S.fog.color.set(y ? '#0b111d' : '#b9cfdf'); aur.color.set(y ? '#9db4e0' : '#ffe9c8'); aur.intensity = y ? .5 : 3.6; hemi.intensity = y ? .25 : .85; valotus = y ? 1.25 : .84; S.environmentIntensity = y ? 1.1 : .8;
  [S.background, S.environment] = taivas.laske(suunta, y); if (maailma) maailma.mAukko.emissiveIntensity = y ? .9 : 0;
}
let laatu = muisti.hae('laatu', kosk ? 0 : 2), laatuOma = muisti.hae('laatu', null) != null, putki;
function asetaLaatu(t) { laatu = t; putki.aseta(t); $('#tLaatu').textContent = 'Grafiikka: ' + TASOT[t].nimi; }
const koko = () => { R.setSize(innerWidth, innerHeight, false); K.aspect = innerWidth / innerHeight; K.updateProjectionMatrix(); putki?.koko(); }; addEventListener('resize', koko); koko(); valaise(false); putki = new Kuvaputki(R, aur, laatu); asetaLaatu(laatu); putki.liike = muisti.hae('liike', matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1);

// --- tila ---
let autot, valittu, pelaaja, ajo, liikenne, tila = 'lataus', kam = 0, lenkki = null, saka, paikka, nayte = [], loydetyt = new Set(muisti.hae('paikat', [])), kelloon = 0; const aani = new Aani(), sarjat = muisti.hae('sarjat', {}), viritykset = muisti.hae('saadot', {}); let kamera, ohjaamo, pakit, sy;
const LENKKI = ['ABC', 'PRISMA', 'K-CITYMARKET', 'VIHDIN KUNTA', 'KIRJASTO', 'VIHDIN LUKIO', 'PUUILO', 'SAKA'];
const portti = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false, fog: false }), a = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 60, 32, 1, true), m), b = new THREE.Mesh(new THREE.TorusGeometry(7, .25, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd21f', fog: false })); a.position.y = 30; b.position.y = .4; portti.add(a, b); portti.visible = false; S.add(portti); }

const sarjaOf = a => SARJAT[sarjat[a.id]] ? sarjat[a.id] : 'vakio';
function vaihdaMalli(a) {
  const g = teeAuto(a); if (pelaaja) S.remove(pelaaja); pelaaja = g; S.add(g); { const v = { ...viritykset[a.id] }; for (const k in SAADOT0) SAADOT[k] = Number.isFinite(v[k]) ? v[k] : SAADOT0[k]; } ohjain?.saatoPaivita(); ohjaamo = teeOhjaamo(g.mitat, VARIT[a.vari] || '#777'); g.add(ohjaamo);
  pakit = new THREE.Group(); const pm = new THREE.MeshBasicMaterial({ color: '#fff' }); for (const s of [1, -1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.13, .06, .03), pm); o.position.set(s * g.mitat.W * .27, g.mitat.H * .44, -g.mitat.L / 2 - .035); pakit.add(o); } pakit.visible = false; g.add(pakit); if (ajo) { ajo.sarja = sarjaOf(a); ajo.vaihda(a); }
}
const nimi = a => `${a.merkki} ${a.malli}`;
function valitse(a) {
  valittu = a; muisti.pane('auto', a.id); vaihdaMalli(a); const o = mittaa(a, sarjaOf(a)); $('#kNimi').textContent = nimi(a);
  $('#kAla').textContent = [a.versio, a.vuosi, a.km != null && luku(a.km) + ' km', a.kayttovoima, a.vaihteisto, a.neliveto && 'neliveto'].filter(Boolean).join(', ') + ' '; if (a.url) { const l = document.createElement('a'); l.href = a.url; l.target = '_blank'; l.rel = 'noopener'; l.textContent = 'Avaa myynti-ilmoitus'; $('#kAla').append(l); }
  $('#mitat').replaceChildren(...[['Hinta', eur(a.hinta) || 'ei tiedossa'], ['Teho', `${Math.round(o.o.kw)} kW, ${Math.round(o.o.kw * 1.36)} hv`], ['Luonne', o.o.luonne], ['0–100 km/h', o.sata.toFixed(1).replace('.', ',') + ' s'], ['Huippu pelissä', Math.round(o.vmax * 3.6) + ' km/h']].map(([t, d]) => { const e = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = t; y.textContent = d; e.append(x, y); return e; }));
  $('#sarja').replaceChildren(...Object.entries(SARJAT).map(([k, s]) => { const b = document.createElement('button'); b.textContent = s.nimi; b.setAttribute('aria-pressed', sarjaOf(a) === k); b.onclick = () => { sarjat[a.id] = k; muisti.pane('sarjat', sarjat); valitse(a); }; return b; }));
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
function ajoon(l) { tila = 'ajo'; aani.alusta(); $('#halli').hidden = true; $('#hud').hidden = false; ajo.aseta(paikka.x, paikka.z, paikka.yaw, paikka.y); kamera.nollaa(ajo.yaw); if (l) aloitaLenkki(); else viesti(nimi(valittu), 'Nummela on vapaa, aja minne haluat'); document.activeElement?.blur(); }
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
const ohjain = new Ohjaimet(muisti, {
  ajossa: () => tila === 'ajo', ajo: () => ajo, viesti: (a, b) => viesti(a, b), muuttui: A => { U.marka.value = A.keli === 'kuiva' ? 1 : 1.9; }, saadotMuuttui: () => { if (!ajo) return; ajo.o = viritys(valittu, ajo.sarja); const o = {}; for (const k in SAADOT) if (SAADOT[k] !== SAADOT0[k]) o[k] = SAADOT[k]; viritykset[valittu.id] = o; muisti.pane('saadot', viritykset); }
}), nap = ohjain.nap; sy = ohjain.sy;
function vaihdaKamera() { kam = (kam + 1) % KAMERAT.length; kamera.nollaa(ajo.yaw); muisti.pane('kamera', kam); viesti('', KAMERAT[kam]); }
function asetukset(p) { $('#asetukset').hidden = !p; $('#tauko').hidden = p; }
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('#asetukset').hidden) asetukset(false); else if (!$('#iso').hidden) isoKartta(); else tauko(tila === 'ajo'); }
  if (tila !== 'ajo') return; if (e.code === 'KeyC') vaihdaKamera(); if (e.code === 'KeyM') isoKartta(); if (e.code === 'KeyR') palauta(); if (e.code === 'KeyH') aani.torvi(true); if (e.code === 'KeyN') valaise(!yo); if (e.code === 'KeyB') vaihdaNaytteeseen();
});
addEventListener('keyup', e => { if (e.code === 'KeyH') aani.torvi(false); }); addEventListener('blur', () => { aani.torvi(false); tauko(true); });
$('#tAset').onclick = () => asetukset(true); $('#aSulje').onclick = () => asetukset(false); $('#asetukset').addEventListener('sulje', () => tauko(false)); $('#bPal').onclick = e => { e.currentTarget.blur(); palauta(); };
addEventListener('contextmenu', e => e.preventDefault());
$('#bAja').onclick = () => { ajoon(false); ohjain.pyydaKallistus(); }; $('#bLenkki').onclick = () => { ajoon(true); ohjain.pyydaKallistus(); }; $('#bKam').onclick = e => { e.currentTarget.blur(); vaihdaKamera(); }; $('#bKar').onclick = isoKartta; $('#iso').onclick = isoKartta; $('#bTau').onclick = () => tauko(true); $('#tJatka').onclick = () => { tauko(false); ohjain.pyydaKallistus(); }; $('#tHalli').onclick = halliin; $('#tLenkki').onclick = () => { tauko(false); aloitaLenkki(); }; $('#tAani').onclick = e => { e.target.textContent = aani.vaimenna() ? 'Äänet päällä' : 'Äänet pois'; }; $('#tLaatu').onclick = () => { laatuOma = true; asetaLaatu((laatu + 1) % 3); muisti.pane('laatu', laatu); }; $('#tLiike').onclick = () => { putki.liike = putki.liike ? 0 : 1; muisti.pane('liike', putki.liike); liikeT(); }; $('#haku').oninput = e => listaa(e.target.value);
const liikeT = () => { $('#tLiike').textContent = 'Liike-epäterävyys: ' + (putki.liike ? 'päällä' : 'pois'); }; liikeT();
function palauta() { const t = maailma.lahinTie(ajo.x, ajo.z, 6, 900); if (!t) return; let y = t.yaw; if (Math.cos(y - ajo.yaw) < 0) y += Math.PI; const o = t.r.ow ? 0 : t.r.w / 4; ajo.aseta(t.x - Math.cos(y) * o, t.z + Math.sin(y) * o, y, t.y + .5); kamera?.nollaa(y); }
function vaihdaNaytteeseen() { const n = lahiNayte(); if (!n || lenkki) return; const v = valittu; valitse(n.auto); S.remove(n.g); n.auto = v; n.g = asetaNayte(v, n); viesti(nimi(valittu), eur(valittu.hinta)); }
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
let orbit = .7; const nk = { x: 0, y: 0, z: 0, yaw: 0, kall: 0, keik: 0 }, ed0 = { ...nk };
const talteen = () => { for (const k in ed0) ed0[k] = ajo[k]; };
function valilasku() { const f = Math.min(1, kert * 120), hyp = Math.hypot(ajo.x - ed0.x, ajo.z - ed0.z) > 3 || tila !== 'ajo'; for (const k in nk) nk[k] = hyp ? ajo[k] : ed0[k] + (ajo[k] - ed0[k]) * f; }
function kuvaa(dt) {
  if (tila === 'halli' || tila === 'lataus') { pelaaja.kori.visible = true; ohjaamo.visible = false; orbit += dt * .12; const lev = innerWidth > 820, r = lev ? 7.2 : 8.6, y = ajo.y + 1.9; K.position.set(ajo.x + Math.sin(ajo.yaw + orbit) * r, Math.max(y, maailma.maa(ajo.x + Math.sin(ajo.yaw + orbit) * r, ajo.z + Math.cos(ajo.yaw + orbit) * r) + .8), ajo.z + Math.cos(ajo.yaw + orbit) * r); K.lookAt(ajo.x, ajo.y + (lev ? .35 : -.9), ajo.z); K.fov = 46; const w = innerWidth, h = innerHeight; if (lev) K.setViewOffset(w, h, -200, 0, w, h); else K.setViewOffset(w, h, 0, h * .16, w, h); kamera.nollaa(ajo.yaw); return; }
  if (K.view?.enabled) K.clearViewOffset(); kamera.paivita(dt, kam, nk, ajo, pelaaja, ohjaamo);
}
function asento(dt) { // korin asento ja pyörien paikat tulevat suoraan jousituksesta
  const g = pelaaja, R0 = g.mitat.R; g.position.set(nk.x, nk.y + .055 + Math.max(0, Math.sin(Math.abs(nk.keik)) - .25) * g.mitat.W * .55, nk.z); g.rotation.set(-nk.kall, nk.yaw, nk.keik, 'YXZ');
  g.pyorat.forEach((w, i) => { const p = ajo.p[i], t = p.g == null ? 0 : p.maassa ? Math.max(-.1, Math.min(.1, p.g - p.z)) : -.09; w.o.position.y += (R0 + t - w.o.position.y) * Math.min(1, dt * 25); if (tila === 'ajo') w.p.rotation.x += p.w * dt * VAUHTI; if (w.etu) w.o.rotation.y = -ajo.ohj; });
  const aj = tila === 'ajo'; g.takamat.emissiveIntensity = aj && ajo.jarru > .05 && ajo.vaihde >= 0 ? 3 : yo ? 1 : .35; pakit.visible = aj && ajo.vaihde < 0;
}
// rengasjäljet ja pöly
const PN = kosk ? 140 : 420, poly = { p: new Float32Array(PN * 3), v: new Float32Array(PN * 3), t: new Float32Array(PN), i: 0 }, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(poly.p, 3)); pg.setAttribute('t', new THREE.BufferAttribute(poly.t, 1)); poly.p.fill(-999);
const pm = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color('#cbbd9d') } }, vertexShader: 'attribute float t;varying float a;void main(){a=t;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=(1.6-t)*420./max(1.,-p.z);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,smoothstep(.5,.1,d)*a*.32);}' })); pm.frustumCulled = false; S.add(pm);
const JN = kosk ? 900 : 2600, jp = new Float32Array(JN * 12).fill(-999), jc = new Float32Array(JN * 16), jg = new THREE.BufferGeometry(); jg.setAttribute('position', new THREE.BufferAttribute(jp, 3).setUsage(THREE.DynamicDrawUsage)); jg.setAttribute('color', new THREE.BufferAttribute(jc, 4).setUsage(THREE.DynamicDrawUsage)); { const x = []; for (let i = 0; i < JN; i++) x.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); jg.setIndex(x); } const jm = new THREE.Mesh(jg, new THREE.MeshBasicMaterial({ color: '#fff', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20 })); jm.frustumCulled = false; S.add(jm); let ji = 0; const jv = [null, null, null, null], savuT = [0, 0, 0, 0];
function tehosteet(dt) { // savu ja jäljet syntyvät renkaan luistotehosta, eivät ohjausliikkeestä
  const fx = Math.sin(ajo.yaw), fz = Math.cos(ajo.yaw), v = Math.hypot(ajo.vf, ajo.vl), m = pelaaja.mitat, asf = ajo.pinta === 'asfaltti'; pm.material.uniforms.c.value.set(asf ? (ajo.asetus.keli === 'kuiva' ? '#d5d7d9' : '#aebac4') : '#c0b08a'); let muuttui = false;
  ajo.p.forEach((p, i) => {
    const L = i < 2 ? m.WB / 2 : -m.WB / 2, s = (i & 1 ? 1 : -1) * ajo.o.raide / 2, x = ajo.x + fx * L - fz * s, z = ajo.z + fz * L + fx * s, tie = p.pinta === 'asfaltti', maara = !p.maassa ? 0 : tie ? Math.max(0, Math.min(1, (p.teho - 9000) / 70000)) : Math.min(1, v * .02 + p.teho / 30000) * (v > 3 || p.teho > 1500 ? 1 : 0);
    savuT[i] += dt * maara * (kosk ? 28 : 60); while (savuT[i] > 1) { savuT[i]--; const q = poly.i++ % PN; poly.t[q] = .55 + maara * .45; poly.p.set([x + (Math.random() - .5) * .2, p.g + .2, z + (Math.random() - .5) * .2], q * 3); poly.v.set([ajo.vx * .22 + (Math.random() - .5), .6 + Math.random() * .9, ajo.vz * .22 + (Math.random() - .5)], q * 3); }
    const tumma = tie && p.maassa && ajo.asetus.keli === 'kuiva' ? Math.max(0, Math.min(.62, (p.teho - 2500) / 42000)) : 0; if (tumma > .03) { const q = [x, p.g + .085, z, tumma], e = jv[i]; if (!e) jv[i] = q; else { const dx = x - e[0], dz = z - e[2], l = Math.hypot(dx, dz); if (l > .3) { if (l < 4) { const n = ji++ % JN, w = .095, ax = -dz / l * w, az = dx / l * w; jp.set([e[0] + ax, e[1], e[2] + az, e[0] - ax, e[1], e[2] - az, x + ax, q[1], z + az, x - ax, q[1], z - az], n * 12); jc.set([.02, .02, .02, e[3], .02, .02, .02, e[3], .02, .02, .02, tumma, .02, .02, .02, tumma], n * 16); muuttui = true; } jv[i] = q; } } } else jv[i] = null;
  });
  if (muuttui) jg.attributes.position.needsUpdate = jg.attributes.color.needsUpdate = true;
  for (let i = 0; i < PN; i++) if (poly.t[i] > 0) { poly.t[i] = Math.max(0, poly.t[i] - dt * .95); for (let k = 0; k < 3; k++) poly.p[i * 3 + k] += poly.v[i * 3 + k] * dt; } pg.attributes.position.needsUpdate = pg.attributes.t.needsUpdate = true;
}

let ed = 0, kert = 0, katuT = 0, hidas = 0;
// Vaihteet: iso numero, kaikki vaihteet rivissä ja kehotus vaihtaa. Päivitetään vain, kun jokin muuttuu.
const vn = { lista: '', nyt: '', kehotus: '' };
function vaihdenaytto() {
  const o = ajo.o, v = ajo.vaihde, laat = ohjain.A.laatikko, n = o.sahko ? 1 : o.vaihteet.length, merkki = v < 0 ? 'R' : v === 0 ? 'N' : o.sahko ? 'D' : String(v), lista = n + (o.sahko ? 's' : '') + laat;
  if (lista !== vn.lista) { vn.lista = lista; vn.nyt = ''; $('#vlista').replaceChildren(...['R', 'N', ...(o.sahko ? ['D'] : Array.from({ length: n }, (_, i) => String(i + 1)))].map(t => Object.assign(document.createElement('i'), { textContent: t }))); $('#vlaat').textContent = o.sahko ? 'Sähkö' : { auto: 'Automaatti', kasi: 'Käsivaihteet', sekv: 'Sekventiaali' }[laat]; }
  if (merkki !== vn.nyt) { const b = $('#vaihde'); if (vn.nyt) { b.classList.remove('vaihtui'); void b.offsetWidth; b.classList.add('vaihtui'); } vn.nyt = merkki; b.textContent = merkki; for (const i of $('#vlista').children) i.classList.toggle('on', i.textContent === merkki); }
  const q = o.sahko || laat === 'auto' || v < 1 ? '' : v < n && ajo.w > o.moottori.puna * .9 ? 'ylos' : v > 1 && ajo.w < o.moottori.puna * .27 && ajo.kaasu > .3 ? 'alas' : ''; if (q !== vn.kehotus) { vn.kehotus = q; $('#vkeh').textContent = q === 'ylos' ? '▲ Isompi vaihde' : q === 'alas' ? '▼ Pienempi vaihde' : ''; $('#vkeh').className = q; }
}
function hud(dt) {
  const v = Math.hypot(ajo.vf, ajo.vl) * 3.6; $('#mittari b').textContent = Math.round(v); const ki = $('#kierros i'); ki.style.width = Math.min(100, ajo.o.sahko ? ajo.kaasu * 100 : ajo.w / ajo.o.moottori.puna * 100) + '%'; ki.style.background = !ajo.o.sahko && ajo.w > ajo.o.moottori.puna * .9 ? '#ff5340' : ''; vaihdenaytto(); $('#lABS').classList.toggle('on', ajo.absOn); $('#lTCS').classList.toggle('on', ajo.tcsOn); $('#lESC').classList.toggle('on', ajo.escOn); ohjain.naytaMittarit(dt); ohjain.paivitaRatti(dt); katuT -= dt; if (katuT > 0) return; katuT = .2;
  const t = ajo.a.et < 3 ? ajo.a.tie : null, r = $('#raj'); $('#katu').hidden = !t?.n; if (t?.n) $('#katu').textContent = t.n; r.hidden = !t || t.c > 5; if (t) { r.textContent = t.v; r.style.transform = v > t.v + 5 ? 'scale(1.18)' : ''; }
  for (const k of maailma.kyltit) if (!loydetyt.has(k.t) && Math.hypot(k.x - ajo.x, k.z - ajo.z) < 55) { loydetyt.add(k.t); muisti.pane('paikat', [...loydetyt]); if (!lenkki) { viesti(k.t, `Paikka löytyi, ${loydetyt.size} / ${maailma.kyltit.length}`); aani.piippi(880, .25); } }
  if (lenkki) { const d = Math.hypot(lenkki.p.x - ajo.x, lenkki.p.z - ajo.z), e = $('#tehtava'); e.hidden = false; const b = document.createElement('big'); b.textContent = aika(lenkki.t); e.replaceChildren(b, `${lenkki.i + 1} / ${LENKKI.length}  ${lenkki.n}, ${d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m'}`); }
  const n = !lenkki && lahiNayte(); vihjeet += .2; vihje(n && v < 15 ? `Paina B ja vaihda autoksi ${nimi(n.auto)}` : vihjeet < 14 ? 'W A S D tai nuolet ajavat, välilyönti on käsijarru. 1, 2 ja 3 vaihtavat ajotilaa, C kameraa, M avaa kartan.' : '');
}
// heijastustaso: lähellä oleva järvi tai märkä tie auton alla
function heijastustaso() { let b = null; for (const j of maailma.jarvet) { const d = Math.hypot(Math.max(j.bb[0] - K.position.x, 0, K.position.x - j.bb[2]), Math.max(j.bb[1] - K.position.z, 0, K.position.z - j.bb[3])); if (d < (j.iso ? 160 : 40) && K.position.y - j.y < 30 && (!b || d < b.d)) b = { d, y: j.y }; } const tiella = ajo.pinta === 'asfaltti'; return b && (!tiella || b.d < 5 && Math.abs(b.y - ajo.y) < 1.2) ? b.y : U.marka.value > 1 ? ajo.y + .07 : null; }
function piirra(dt) { putki.piilo = [pm, jm]; putki.render(S, K, { dt, taso: heijastustaso(), auto: pelaaja, valot: valoS, yo, valotus, suunta }); }
function kuva(t) {
  requestAnimationFrame(kuva); const dt = Math.min(.05, (t - ed) / 1000 || .016); ed = t; askella(dt); piirra(dt);
  if (tila === 'ajo') { hidas = hidas * .97 + dt * .03; if (hidas > .034 && R.getPixelRatio() > .8 && t - kelloon > 4000) { kelloon = t; if (!laatuOma && laatu > 0) asetaLaatu(laatu - 1); else R.setPixelRatio(Math.max(.8, R.getPixelRatio() * .8)); koko(); } }
}
function askella(dt) {
  if (!ajo) return;
  if (tila === 'ajo') {
    ohjain.lue();
    if (lenkki && lenkki.laht > 0) { const a = Math.ceil(lenkki.laht); lenkki.laht -= dt; if (Math.ceil(lenkki.laht) !== a) aani.piippi(lenkki.laht > 0 ? 520 : 1040, lenkki.laht > 0 ? .15 : .5); sy.kaasu = sy.jarru = 0; } else if (lenkki) lenkki.t += dt;
    kert += dt; while (kert > 1 / 120) { talteen(); ajo.askel(1 / 120, sy); kert -= 1 / 120; } if (ajo.kaatunut > 2.2) { viesti('Auto kaatui', 'Nostetaan takaisin tielle'); palauta(); } liikenne.paivita(dt, ajo);
    if (ajo.isku > 1) { aani.pamaus(ajo.isku); kamera.tarina = Math.min(1.2, ajo.isku * .09); } ajo.isku = 0; if (ajo.tarina) { kamera.tarina = Math.max(kamera.tarina, ajo.tarina * .6); aani.pamaus(ajo.tarina * 6); ajo.tarina = 0; } if (ajo.raja) { ajo.raja = false; viesti('Kartan raja', 'Nummela jää tälle puolelle'); }
    if (lenkki) { lenkki.rt -= dt; if (lenkki.rt <= 0) { lenkki.rt = 2.5; lenkki.tie = maailma.reitti(ajo.x, ajo.z, lenkki.p.x, lenkki.p.z); } if (Math.hypot(lenkki.p.x - ajo.x, lenkki.p.z - ajo.z) < 9) { aani.piippi(1320, .3); seuraava(); } }
    aani.paivita(ajo); tehosteet(dt); hud(dt); minikartta();
  }
  valilasku(); asento(dt); kuvaa(dt); const c = Math.round(ajo.x / 4) * 4, d = Math.round(ajo.z / 4) * 4; aur.target.position.set(c, ajo.y, d); aur.position.copy(aur.target.position).addScaledVector(suunta, 220);
  valoS.forEach((l, i) => { l.intensity = yo ? 300 : 0; const s = i ? .6 : -.6, fx = Math.sin(ajo.yaw), fz = Math.cos(ajo.yaw); l.position.set(ajo.x + fx * 2.1 - fz * s, ajo.y + .75, ajo.z + fz * 2.1 + fx * s); l.target.position.set(ajo.x + fx * 25 - fz * s * 3, ajo.y - .6, ajo.z + fz * 25 + fx * s * 3); }); maailma.paivita(ajo.x + ajo.vx * 3, ajo.z + ajo.vz * 3, 1);
}

(async () => {
  try {
    const [kr, ar] = await Promise.all([fetch('kartta.json'), fetch('autot.json')]); if (!kr.ok || !ar.ok) throw new Error('tiedostoa ei löytynyt'); edisty(.2, 'Avataan Nummelan karttaa'); const inv = await ar.json(), d = await kr.json(); autot = inv.autot; edisty(.35, 'Rakennetaan teitä ja taloja'); await document.fonts?.load('900 40px Overpass').catch(() => { }); await new Promise(r => setTimeout(r, 30));
    maailma = new Maailma(d, S, { kevyt: kosk }); piha(); valittu = autot.find(a => a.id === muisti.hae('auto')) || autot[0]; ajo = new Ajo(maailma, valittu); kamera = new Kamera(K, maailma); kam = Math.min(KAMERAT.length - 1, muisti.hae('kamera', 0)); ohjain.sovella(); ajo.aseta(paikka.x, paikka.z, paikka.yaw, paikka.y); liikenne = new Liikenne(maailma, S, autot, kosk ? 8 : 16);
    const pv = inv.paivitetty ? new Date(inv.paivitetty).toLocaleDateString('fi-FI') : null; $('#varasto').textContent = inv.lahde === 'saka.fi' ? `Saka Nummelan ${autot.length} myyntiautoa${pv ? ', päivitetty ' + pv : ''}. Vain näillä pääsee ajamaan.` : `Esimerkkilista: ${autot.length} Saka Nummelan ilmoituksissa ollutta autoa.`;
    $('#tiedot').innerHTML = 'Epävirallinen harrastepeli. Kartta: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMapin tekijät</a>, <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>. Korkeudet: Terrain Tiles, Maanmittauslaitos ym.';
    listaa(); valitse(valittu); for (let i = 0; i < 80; i++) { const n = maailma.paivita(ajo.x, ajo.z, 1); edisty(.4 + .6 * i / (i + maailma.jono + 1)); await new Promise(r => setTimeout(r)); if (n) break; }
    halliin(); requestAnimationFrame(kuva); setTimeout(() => $('#lataus').classList.add('pois'), 150);
    window.peli = { ohjain, kamera, nk, valitse, get autot() { return autot; }, get pelaaja() { return pelaaja; }, piirra, putki, U, asetaLaatu, get ajo() { return ajo; }, maailma, liikenne, nap, askella, ajoon, valaise, R, S, K, THREE, get lenkki() { return lenkki; }, get tila() { return tila; }, set kam(v) { kam = v; }, nayte, paikka };
  } catch (e) { console.error(e); $('#ltxt').textContent = 'Peli ei auennut: ' + e.message + '. Lataa sivu uudelleen.'; }
})();
