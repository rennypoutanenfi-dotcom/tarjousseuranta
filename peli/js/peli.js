import * as THREE from '../lib/three.module.min.js';
import { Maailma } from './maailma.js';
import { teeAuto, VARIT } from './automalli.js';
import { Ajo, AUTO, VAUHTI } from './ajo.js';
import { Pisteet, arvio } from './pisteet.js';
import { Ohjaimet } from './ohjaimet.js';
import { Kamera, KAMERAT, teeOhjaamo } from './kamerat.js';
import { Liikenne } from './liikenne.js';
import { Aani } from './aani.js';
import { Kuvaputki, Taivas } from './efektit.js';

const $ = s => document.querySelector(s), kosk = matchMedia('(pointer:coarse)').matches; if (kosk) document.body.classList.add('kosk');
const muisti = { hae(k, o) { try { return JSON.parse(localStorage.getItem('nummela.' + k)) ?? o; } catch { return o; } }, pane(k, v) { try { localStorage.setItem('nummela.' + k, JSON.stringify(v)); } catch { } } };
const eur = v => v ? v.toLocaleString('fi-FI') + ' €' : '', luku = v => v.toLocaleString('fi-FI');
const edisty = (f, t) => { $('#palkki i').style.width = f * 100 + '%'; if (t) $('#ltxt').textContent = t; };

// --- näyttämö ---
const R = new THREE.WebGLRenderer({ canvas: $('#k'), antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const S = new THREE.Scene(), K = new THREE.PerspectiveCamera(62, 1, .25, 9000), aur = new THREE.DirectionalLight('#fff1da', 3), hemi = new THREE.HemisphereLight('#cfe3f7', '#7d7a55', 1.1);
aur.castShadow = true; aur.shadow.mapSize.set(kosk ? 1024 : 2048, kosk ? 1024 : 2048); { const c = aur.shadow.camera, d = kosk ? 45 : 85; c.left = c.bottom = -d; c.right = c.top = d; c.near = 1; c.far = 500; aur.shadow.bias = -.0006; aur.shadow.normalBias = .06; } S.add(aur, aur.target, hemi); S.fog = new THREE.Fog('#c4d6e4', 350, 2600);
const taivas = new Taivas(R, kosk), valoS = [1, -1].map(() => { const l = new THREE.SpotLight('#fff3d6', 300, 95, .5, .6, 1.3); S.add(l, l.target); return l; }); const suunta = new THREE.Vector3(); let yo = false, maailma;
let valotus = 1; function valaise(y) {
  yo = y; for (const l of valoS) l.visible = y; suunta.set(y ? .35 : -.62, y ? .7 : .47, y ? -.4 : .56).normalize(); S.fog.color.set(y ? '#0b111d' : '#b9cfdf'); aur.color.set(y ? '#9db4e0' : '#ffe9c8'); aur.intensity = y ? .5 : 3.6; hemi.intensity = y ? .25 : .85; valotus = y ? 1.25 : .84; S.environmentIntensity = y ? 1.1 : .8;
  [S.background, S.environment] = taivas.laske(suunta, y); if (maailma) maailma.mAukko.emissiveIntensity = y ? .9 : 0;
}
// Piirron portaat [laatutaso, tarkkuus]: tarkkaile() laskee porrasta, kunnes kuvataajuus riittää, ja muistaa sen seuraavaan kertaan
const PORTAAT = kosk ? [[0, 1], [0, .8], [0, .65], [0, .5]] : [[2, 1], [2, .8], [1, .8], [1, .65], [0, .65], [0, .5]];
let porras = Math.min(PORTAAT.length - 1, Math.max(0, muisti.hae('porras', 0) - 1)), putki;
const koko = () => {
  R.setPixelRatio(Math.max(.6, Math.min(devicePixelRatio, kosk ? 1.5 : 2) * PORTAAT[porras][1])); R.setSize(innerWidth, innerHeight, false);
  K.aspect = innerWidth / innerHeight; K.updateProjectionMatrix(); putki?.aseta(PORTAAT[porras][0]);
};
const asetaPorras = n => { porras = n; koko(); };
const mittari = { ajat: [], alku: 0, ennen: 0, turhia: 0, valmis: false };
function tarkkaile(t, vali) { // vali = ms edellisestä kuvasta
  const m = mittari; if (m.valmis) return; if (vali > 250) { m.ajat.length = 0; m.alku = t; return; } // välilehti oli piilossa tai jotain latautui
  m.ajat.push(vali); if (t - m.alku < 1500 || m.ajat.length < 12) return;
  const nyt = m.ajat.sort((a, b) => a - b)[m.ajat.length >> 1]; m.ajat.length = 0; m.alku = t;
  if (m.ennen) m.turhia = nyt > m.ennen * .9 ? m.turhia + 1 : 0;
  if (m.turhia > 1) { m.valmis = true; asetaPorras(porras - 2); } // kevennys ei auta (esim. virransäästö rajaa 30 kuvaan): palautetaan tarkkuus
  else if (nyt > 21 && porras < PORTAAT.length - 1) { m.ennen = nyt; asetaPorras(porras + 1); } else { m.ennen = 0; m.turhia = 0; }
  if (muisti.hae('porras', 0) !== porras) muisti.pane('porras', porras);
}
addEventListener('resize', () => { koko(); mk.leveys = $('#minik').clientWidth; }); koko(); valaise(false); putki = new Kuvaputki(R, aur, PORTAAT[porras][0]); putki.liike = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1;

// --- tila ---
let autot, valittu, pelaaja, ajo, liikenne, tila = 'lataus', kam = 0, kisa = null, paikka, nayte = [], loydetyt = new Set(muisti.hae('paikat', [])); const aani = new Aani(), pisteet = new Pisteet(); let kamera, ohjaamo, pakit, sy;
const KISA = { aika: 120, vali: 75, sivu: 6, sade: 6.5 }; // kisa ajetaan lentokentän pisimmällä kiitoradalla: portit vuorotellen radan reunoilla
const portti = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, fog: false }), a = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 14, 32, 1, true), m), b = new THREE.Mesh(new THREE.TorusGeometry(4.5, .22, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd21f', fog: false })); a.position.y = 7; b.position.y = .3; portti.add(a, b); portti.visible = false; S.add(portti); }

// Ulkokuoren vaihto: ajettavuus on kaikissa autoissa sama
function vaihdaMalli(a) {
  const g = teeAuto(a); if (pelaaja) S.remove(pelaaja); pelaaja = g; S.add(g); ohjaamo = teeOhjaamo(g.mitat, VARIT[a.vari] || '#777'); g.add(ohjaamo);
  pakit = new THREE.Group(); const pm = new THREE.MeshBasicMaterial({ color: '#fff' }); for (const s of [1, -1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.13, .06, .03), pm); o.position.set(s * g.mitat.W * .27, g.mitat.H * .44, -g.mitat.L / 2 - .035); pakit.add(o); } pakit.visible = false; g.add(pakit);
}
const nimi = a => `${a.merkki} ${a.malli}`;
function valitse(a) {
  valittu = a; muisti.pane('auto', a.id); vaihdaMalli(a); $('#kNimi').textContent = nimi(a);
  $('#kAla').textContent = [a.versio, a.vuosi, a.km != null && luku(a.km) + ' km', a.kayttovoima, a.vaihteisto, a.neliveto && 'neliveto'].filter(Boolean).join(', ') + ' '; if (a.url) { const l = document.createElement('a'); l.href = a.url; l.target = '_blank'; l.rel = 'noopener'; l.textContent = 'Avaa myynti-ilmoitus'; $('#kAla').append(l); }
  ennatykset();
  document.querySelectorAll('.auto').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === a.id));
}
function ennatykset() { const k = muisti.hae('kisaennatys', null), p = muisti.hae('driftiparas', 0); $('#mitat').replaceChildren(...[['Hinta', eur(valittu.hinta) || 'ei tiedossa'], ['Paras drifti', p ? luku(p) + ' p' : 'ei vielä'], ['Kisan ennätys', k ? luku(k.p) + ' p' : 'ei vielä']].map(([t, d]) => { const e = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = t; y.textContent = d; e.append(x, y); return e; })); }
function listaa(q = '') {
  q = q.trim().toLowerCase(); const l = autot.filter(a => `${nimi(a)} ${a.versio || ''}`.toLowerCase().includes(q)); $('#autot').replaceChildren(...l.map(a => { const b = document.createElement('button'), i = document.createElement('i'), d = document.createElement('div'), n = document.createElement('b'), s = document.createElement('small'), h = document.createElement('span'); b.className = 'auto'; b.dataset.id = a.id; b.setAttribute('aria-pressed', valittu === a); i.style.background = VARIT[a.vari] || a.vari || '#888'; n.textContent = nimi(a); s.textContent = [a.versio, a.vuosi, a.km != null && luku(a.km) + ' km'].filter(Boolean).join(', '); h.textContent = eur(a.hinta); d.append(n, s); b.append(i, d, h); b.onclick = () => valitse(a); return b; }));
  if (!l.length) $('#autot').textContent = 'Tällä haulla ei löytynyt autoja.';
}
function viesti(t, p = '', ms = 2600) { const v = $('#viesti'); v.textContent = t; if (p) { const s = document.createElement('small'); s.textContent = p; v.append(s); } v.classList.add('nay'); clearTimeout(viesti.t); viesti.t = setTimeout(() => v.classList.remove('nay'), ms); }
let vihjeet; const vihje = t => { if ($('#vihje').textContent !== t) $('#vihje').textContent = t; $('#vihje').hidden = !t; };

// --- kisa: kaksi minuuttia, portit kiitoradalla edestakaisin ---
const aika = t => `${Math.floor(t / 60)}.${String(Math.floor(t % 60)).padStart(2, '0')},${Math.floor(t * 10 % 10)}`;
function kentta() { // kiitoradan alku, suunta (aurinko selän takana) ja porttien paikat
  if (kentta.k) return kentta.k; const r = maailma.kiitoradat.reduce((a, b) => b.w > a.w ? b : a), q = r.p, n = q.length, p = [q[n - 2], q[n - 1], ...q.slice(2, -2), q[0], q[1]], L = Math.hypot(p[n - 2] - p[0], p[n - 1] - p[1]), dx = (p[n - 2] - p[0]) / L, dz = (p[n - 1] - p[1]) / L, piste = (s, o) => { const x = p[0] + dx * s - dz * o, z = p[1] + dz * s + dx * o; return { x, z, y: maailma.alla(x, z, 1e3, {}).y }; };
  const P = []; for (let s = 130, i = 0; s < L - 70; s += KISA.vali, i++) P.push(piste(s, i & 1 ? -KISA.sivu : KISA.sivu)); return kentta.k = { ...piste(45, 0), yaw: Math.atan2(dx, dz), portit: P };
}
function siirry(p) { ajo.aseta(p.x, p.z, p.yaw, p.y + 1); kamera?.nollaa(p.yaw); }
let naytos = 0; // näytettävä kokonaispistemäärä nousee liukuen
function aloitaKisa() { const k = kentta(); siirry(k); pisteet.alusta(); naytos = 0; kisa = { t: KISA.aika, laht: 3.2, i: 0, d: 1, osuma: 0 }; for (const c of liikenne.l) c.elossa = c.g.visible = false; seuraava(); viesti('Driftikisa', 'Drifta porttien läpi puolelta toiselle. Aikaa on 2 minuuttia', 3000); }
function seuraava() { const p = kentta().portit[kisa.i]; portti.position.set(p.x, p.y, p.z); portti.visible = true; kisa.p = p; }
function ohita() { const n = kentta().portit.length; if (kisa.i + kisa.d < 0 || kisa.i + kisa.d >= n) kisa.d = -kisa.d; else kisa.i += kisa.d; seuraava(); }
function lopetaKisa(valmis) {
  if (valmis) { tapahtuma(pisteet.pankkiin(), true); const p = pisteet.yht, e = muisti.hae('kisaennatys', null), en = p > (e?.p || 0); if (en) muisti.pane('kisaennatys', { p, a: nimi(valittu) }); viesti(luku(p) + ' pistettä', (en ? 'Uusi ennätys. ' : `Ennätys ${luku(e?.p || 0)}, ${e?.a || ''}. `) + `Portteja ${kisa.osuma}. Uusi yritys tauolta`, 8000); aani.piippi(1040, .6); }
  kisa = null; portti.visible = false;
}
function tapahtuma(e, hiljaa) {
  if (!e) return; if (e.t !== 'vaihto' && e.p > muisti.hae('driftiparas', 0)) muisti.pane('driftiparas', e.p); if (e.t === 'pankki') { if (!hiljaa && e.p >= 200) { viesti(arvio(e.p), '+' + luku(e.p) + ' pistettä', 1800); aani.piippi(e.p >= 4000 ? 1320 : 880, .22); } }
  else if (e.t === 'katkesi') { if (e.p >= 200) viesti(e.pyora ? 'Pyörähdys' : 'Osuma', 'Puolet pisteistä jäi: +' + luku(e.p), 1800); } else if (e.t === 'vaihto') aani.piippi(660, .08);
}

// --- tilat ---
function halliin() { tila = 'halli'; aani.hiljaa(); tapahtuma(pisteet.pankkiin(), true); lopetaKisa(false); $('#hud').hidden = $('#tauko').hidden = true; $('#halli').hidden = false; ajo.aseta(paikka.x, paikka.z, paikka.yaw, paikka.y); ennatykset(); vihjeet = 0; }
function ajoon(k) { tila = 'ajo'; aani.alusta(); $('#halli').hidden = true; $('#hud').hidden = false; mk.leveys = $('#minik').clientWidth; siirry(paikka); pisteet.alusta(); naytos = 0; if (k) aloitaKisa(); else { lopetaKisa(false); viesti(nimi(valittu), kosk ? 'Vastaohjaa ajoissa. Liu\'uta kaasusormea alas, niin kaasu kevenee' : 'Hallitse luisua kaasulla ja vastaohjauksella', 4000); } document.activeElement?.blur(); }
function tauko(p) { if (p && tila === 'ajo') { tila = 'tauko'; aani.hiljaa(); const kaukana = kisa || Math.hypot(ajo.x - kentta().x, ajo.z - kentta().z) > 1500; $('#tPaikka').textContent = kisa || !kaukana ? 'Siirry kaupunkiin' : 'Siirry lentokentälle'; $('#tauko').hidden = false; $('#tJatka').focus(); } else if (!p && tila === 'tauko') { tila = 'ajo'; $('#tauko').hidden = true; document.activeElement?.blur(); } }
function isoKartta() {
  const e = $('#iso'); if (!e.hidden) { e.hidden = true; return; } e.hidden = false; const c = e.firstElementChild, g = c.getContext('2d'), s = c.width / (maailma.x1 - maailma.x0), X = x => (x - maailma.x0) * s, Z = z => (z - maailma.z0) * s; g.drawImage(maailma.kartta, 0, 0, c.width, c.height);
  if (kisa) { g.fillStyle = '#ffd21f'; for (const p of kentta().portit) { g.beginPath(); g.arc(X(p.x), Z(p.z), 3, 0, 7); g.fill(); } }
  g.font = '800 17px Overpass, Arial'; g.textAlign = 'center'; const v = []; for (const k of maailma.kyltit) { const x = X(k.x), z = Z(k.z), lo = loydetyt.has(k.t); g.fillStyle = lo ? k.b : '#0008'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, z, k.t === 'SAKA' ? 9 : 5, 0, 7); g.fill(); g.stroke(); const t = lo || k.t === 'SAKA' ? k.t : '?', w = g.measureText(t).width; if (v.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 + 4 && Math.abs(q[1] - z) < 18)) continue; v.push([x, z, w]); g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(t, x, z - 11); g.fillStyle = '#0a2240'; g.fillText(t, x, z - 11); }
  g.save(); g.translate(X(ajo.x), Z(ajo.z)); g.rotate(Math.PI - ajo.yaw); nuoli(g, 13); g.restore();
}
function nuoli(g, r) { g.beginPath(); g.moveTo(0, -r * 1.3); g.lineTo(r, r); g.lineTo(0, r * .5); g.lineTo(-r, r); g.closePath(); g.fillStyle = '#d5202a'; g.fill(); g.lineWidth = r * .25; g.strokeStyle = '#fff'; g.stroke(); }
// Minikartta: tiet piirretään valmiiksi kuvaksi auton ympäriltä, ja joka kuvassa selain vain kääntää kuvaa. Uusi kuva syntyy taustalla paloissa.
const mk = { r: 520, s: kosk ? .8 : 1.15, x: 1e9, z: 1e9, tyo: null, leveys: 0, kerros: $('#mkerros'), kuvat: [...document.querySelectorAll('#mkerros canvas')], pisteet: [] }; for (const c of mk.kuvat) c.width = c.height = 2 * mk.r * mk.s;
function* piirraTiet(x, z) {
  const m = maailma, { r: R, s } = mk, c = mk.kuvat[1], g = c.getContext('2d', { alpha: false }), k = m.kskaala, lahella = q => q.bb[0] < x + R && q.bb[2] > x - R && q.bb[1] < z + R && q.bb[3] > z - R; let n = 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#87964f'; g.fillRect(0, 0, c.width, c.height); g.setTransform(s, 0, 0, s, (R - x) * s, (R - z) * s); g.drawImage(m.kartta, m.x0, m.z0, m.kartta.width / k, m.kartta.height / k); g.lineCap = 'round'; yield;
  const viiva = (q, w, v) => { g.strokeStyle = v; g.lineWidth = w; g.beginPath(); m.polku(g, q.p); g.stroke(); return ++n % 8 === 0; };
  for (const q of m.kiitoradat) if (lahella(q) && viiva(q, q.w, '#dfe3e6')) yield; for (const q of m.tiet) if (q.c <= 6 && lahella(q) && viiva(q, q.w * (q.c < 3 ? 1.35 : 1.1), '#fff')) yield;
  yield; mk.kuvat.reverse(); mk.kuvat[0].style.visibility = 'visible'; mk.kuvat[1].style.visibility = 'hidden'; mk.x = x; mk.z = z;
}
function minikartta() {
  const { r: R, s, leveys: W } = mk, matka = Math.hypot(ajo.x - mk.x, ajo.z - mk.z); if (!mk.tyo && matka > 60) mk.tyo = piirraTiet(ajo.x, ajo.z); // yksi pala kuvaa kohti
  while (mk.tyo) { if (mk.tyo.next().done) mk.tyo = null; if (matka < 300) break; }
  const X = x => (x - mk.x + R) * s, Z = z => (z - mk.z + R) * s, k = W / 380 * (1.15 - Math.min(.45, Math.abs(ajo.vf) / 90)) / s, c = -Math.cos(nk.yaw) * k, q = -Math.sin(nk.yaw) * k, x = X(nk.x), z = Z(nk.z);
  mk.kerros.style.transform = `matrix(${c},${q},${-q},${c},${W * .5 - c * x + q * z},${W * .62 - q * x - c * z})`;
  let n = 0; const piste = (px, pz, l) => { const e = mk.pisteet[n] ||= mk.kerros.appendChild(document.createElement('i')); n++; if (e.className !== l) e.className = l; e.style.transform = `translate(${X(px)}px,${Z(pz)}px)`; };
  if (kisa) piste(kisa.p.x, kisa.p.z, 'portti'); for (const a of liikenne.l) if (a.elossa) piste(a.x, a.z, 'auto'); for (; n < mk.pisteet.length; n++) if (mk.pisteet[n].className) mk.pisteet[n].className = '';
}

// --- syöte ---
const ohjain = new Ohjaimet(muisti, { ajossa: () => tila === 'ajo', viesti: (a, b, c) => viesti(a, b, c) }), nap = ohjain.nap; sy = ohjain.sy;
function vaihdaKamera() { kam = (kam + 1) % KAMERAT.length; kamera.nollaa(ajo.yaw); muisti.pane('kamera', kam); viesti('', KAMERAT[kam]); }
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName) || e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('#iso').hidden) isoKartta(); else tauko(tila === 'ajo'); }
  if (tila !== 'ajo') return; if (e.code === 'KeyC') vaihdaKamera(); if (e.code === 'KeyM') isoKartta(); if (e.code === 'KeyR') palauta(); if (e.code === 'KeyH') aani.torvi(true); if (e.code === 'KeyN') valaise(!yo); if (e.code === 'KeyB') vaihdaNaytteeseen();
});
addEventListener('keyup', e => { if (e.code === 'KeyH') aani.torvi(false); }); addEventListener('blur', () => { aani.torvi(false); tauko(true); });
$('#bPal').onclick = e => { e.currentTarget.blur(); palauta(); };
addEventListener('contextmenu', e => e.preventDefault());
$('#bAja').onclick = () => { ajoon(false); ohjain.pyydaKallistus(); }; $('#bKisa').onclick = () => { ajoon(true); ohjain.pyydaKallistus(); }; $('#bKam').onclick = e => { e.currentTarget.blur(); vaihdaKamera(); }; $('#bKar').onclick = isoKartta; $('#iso').onclick = isoKartta; $('#bTau').onclick = () => tauko(true); $('#tJatka').onclick = () => { tauko(false); ohjain.pyydaKallistus(); }; $('#tHalli').onclick = halliin; $('#tKisa').onclick = () => { tauko(false); aloitaKisa(); }; $('#tPaikka').onclick = () => { const k = $('#tPaikka').textContent.includes('lento'); tauko(false); tapahtuma(pisteet.pankkiin(), true); lopetaKisa(false); siirry(k ? kentta() : paikka); }; $('#tOhjaus').onclick = () => { ohjain.vaihdaTapa(); ohjausT(); }; $('#tAani').onclick = e => { e.target.textContent = aani.vaimenna() ? 'Äänet päällä' : 'Äänet pois'; }; $('#haku').oninput = e => listaa(e.target.value);
const ohjausT = () => { $('#tOhjaus').textContent = 'Ohjaus: ' + (ohjain.tapa === 'kallistus' ? 'kallistus' : 'nuolet'); }; $('#tOhjaus').hidden = !kosk; ohjausT();
function palauta() { const t = maailma.lahinTie(ajo.x, ajo.z, 6, 900); if (!t) return; let y = t.yaw; if (Math.cos(y - ajo.yaw) < 0) y += Math.PI; const o = t.r.ow ? 0 : maailma.puoli(t.r, t.s) / 2; ajo.aseta(t.x - Math.cos(y) * o, t.z + Math.sin(y) * o, y, t.y + .5); kamera?.nollaa(y); }
function vaihdaNaytteeseen() { const n = lahiNayte(); if (!n || kisa) return; const v = valittu; valitse(n.auto); S.remove(n.g); n.auto = v; n.g = asetaNayte(v, n); viesti(nimi(valittu), eur(valittu.hinta)); }
const lahiNayte = () => { let b = null; for (const n of nayte) { const d = Math.hypot(n.x - ajo.x, n.z - ajo.z); if (d < 6.5 && (!b || d < b.d)) { b = n; n.d = d; } } return b; };
function asetaNayte(a, p) { const g = teeAuto(a), m = maailma, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); g.position.set(p.x, m.maa(p.x, p.z) + .05, p.z); g.rotation.set(-Math.atan((m.maa(p.x + fx, p.z + fz) - m.maa(p.x - fx, p.z - fz)) / 2), p.yaw, 0, 'YXZ'); S.add(g); return g; }

function piha() { // aloituspaikka ja näyteautot Sakan pihaan
  const m = maailma, k = m.kyltit.find(q => q.t === 'SAKA'), T = m.talot.filter(t => Math.hypot(t.bb[0] - k.x, t.bb[1] - k.z) < 160), sis = (x, z) => T.some(t => { let c = false; const p = t.p, n = p.length; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; });
  const nx = Math.sin(k.a), nz = Math.cos(k.a), tx = nz, tz = -nx, pai = [], P = m.alueet.filter(a => a.t === 'park'), park = (x, z) => P.some(a => { const p = a.r[0], n = p.length; let c = false; if (x < a.bb[0] || x > a.bb[2] || z < a.bb[1] || z > a.bb[3]) return c; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; });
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
  const fx = Math.sin(ajo.yaw), fz = Math.cos(ajo.yaw), v = Math.hypot(ajo.vf, ajo.vl), m = pelaaja.mitat, asf = ajo.pinta === 'asfaltti'; pm.material.uniforms.c.value.set(asf ? '#d5d7d9' : '#c0b08a'); let muuttui = false;
  ajo.p.forEach((p, i) => {
    const L = i < 2 ? m.WB / 2 : -m.WB / 2, s = (i & 1 ? 1 : -1) * ajo.o.raide / 2, x = ajo.x + fx * L - fz * s, z = ajo.z + fz * L + fx * s, tie = p.pinta === 'asfaltti', maara = !p.maassa ? 0 : tie ? Math.max(0, Math.min(1, (p.teho - 7000) / 40000)) : Math.min(1, v * .02 + p.teho / 30000) * (v > 3 || p.teho > 1500 ? 1 : 0);
    savuT[i] += dt * maara * (kosk ? 28 : 60); while (savuT[i] > 1) { savuT[i]--; const q = poly.i++ % PN; poly.t[q] = .55 + maara * .45; poly.p.set([x + (Math.random() - .5) * .2, p.g + .2, z + (Math.random() - .5) * .2], q * 3); poly.v.set([ajo.vx * .22 + (Math.random() - .5), .6 + Math.random() * .9, ajo.vz * .22 + (Math.random() - .5)], q * 3); }
    const tumma = tie && p.maassa ? Math.max(0, Math.min(.62, (p.teho - 2500) / 42000)) : 0; if (tumma > .03) { const q = [x, p.g + .085, z, tumma], e = jv[i]; if (!e) jv[i] = q; else { const dx = x - e[0], dz = z - e[2], l = Math.hypot(dx, dz); if (l > .3) { if (l < 4) { const n = ji++ % JN, w = .095, ax = -dz / l * w, az = dx / l * w; jp.set([e[0] + ax, e[1], e[2] + az, e[0] - ax, e[1], e[2] - az, x + ax, q[1], z + az, x - ax, q[1], z - az], n * 12); jc.set([.02, .02, .02, e[3], .02, .02, .02, e[3], .02, .02, .02, tumma, .02, .02, .02, tumma], n * 16); jg.attributes.position.addUpdateRange(n * 12, 12); jg.attributes.color.addUpdateRange(n * 16, 16); muuttui = true; } jv[i] = q; } } } else jv[i] = null;
  });
  if (muuttui) jg.attributes.position.needsUpdate = jg.attributes.color.needsUpdate = true;
  let savua = false; for (let i = 0; i < PN; i++) if (poly.t[i] > 0) { savua = true; poly.t[i] = Math.max(0, poly.t[i] - dt * .95); for (let k = 0; k < 3; k++) poly.p[i * 3 + k] += poly.v[i * 3 + k] * dt; } pm.visible = savua; if (savua) pg.attributes.position.needsUpdate = pg.attributes.t.needsUpdate = true;
}

let ed = 0, kert = 0, katuT = 0, hudT = 0;
// HUDiin kirjoitetaan vain muuttunut arvo, koska jokainen kirjoitus teettää selaimella uuden asettelun
const naytossa = {}, nayta = (id, v, f = (e, q) => { e.textContent = q; }, avain = id) => { if (naytossa[avain] !== v) { naytossa[avain] = v; f($(id), v); } };
const piilossa = (id, v) => nayta(id, v, (e, q) => { e.hidden = q; }, id + ' hidden'), skaala = (id, v) => nayta(id, v.toFixed(3), (e, q) => { e.style.transform = `scaleX(${q})`; }), luokka = (id, l, v) => nayta(id, v, (e, q) => e.classList.toggle(l, q), id + l);
// Pistenäyttö: ketjun pisteet, kerroin, luisukulma ja palkki, joka näyttää, kuinka kauan ketju odottaa seuraavaa luisua
let vanhaKerroin = 0; function pistenaytto(dt) {
  const p = pisteet, on = p.ketju > 20, k = Math.round(Math.abs(ajo.kulma)); piilossa('#drifti', !on);
  if (on) { nayta('#ketju', luku(Math.round(p.ketju))); nayta('#kulma', p.paalla ? k + '°' : ''); luokka('#kulma', 'vaara', k > 50); skaala('#vara i', p.vara); }
  if (p.kerroin !== vanhaKerroin) { const b = $('#kerroin'); b.textContent = '×' + p.kerroin; if (p.kerroin > vanhaKerroin) { b.classList.remove('pomppu'); void b.offsetWidth; b.classList.add('pomppu'); } vanhaKerroin = p.kerroin; }
  naytos += (p.yht - naytos) * Math.min(1, dt * 6); if (p.yht - naytos < 1) naytos = p.yht; nayta('#summa', (kisa ? aika(Math.max(0, kisa.t)) + ' · ' : '') + luku(Math.round(naytos)) + ' p'); luokka('#summa', 'kiire', !!kisa && kisa.t < 10);
}
function hud(dt) {
  ohjain.paivita(); hudT += dt; if (hudT < .045) return; dt = hudT; hudT = 0; const v = Math.hypot(ajo.vf, ajo.vl) * 3.6; // numerot 20 kertaa sekunnissa
  nayta('#mittari b', Math.round(v)); skaala('#kierros i', Math.min(1, ajo.w / AUTO.puna)); luokka('#kierros i', 'raja', ajo.w > AUTO.puna * .93); nayta('#vaihde', ajo.vaihde < 0 ? 'R' : String(ajo.vaihde)); pistenaytto(dt); katuT -= dt; if (katuT > 0) return; katuT = .2;
  const t = ajo.a.et < 3 ? ajo.a.tie : null; piilossa('#katu', !t?.n); if (t?.n) nayta('#katu', t.n); piilossa('#raj', !t || t.c > 5); if (t) { nayta('#raj', t.v); luokka('#raj', 'yli', v > t.v + 5); }
  for (const k of maailma.kyltit) if (!loydetyt.has(k.t) && Math.hypot(k.x - ajo.x, k.z - ajo.z) < 55) { loydetyt.add(k.t); muisti.pane('paikat', [...loydetyt]); if (!kisa) { viesti(k.t, `Paikka löytyi, ${loydetyt.size} / ${maailma.kyltit.length}`); aani.piippi(880, .25); } }
  const n = !kisa && lahiNayte(); vihjeet += .2; vihje(n && v < 15 ? `Paina B ja vaihda autoksi ${nimi(n.auto)}` : vihjeet < 14 ? 'Kaasu ja ohjaus tai käsijarru (välilyönti) irrottavat perän. Täysi kaasu kasvattaa kulmaa: nosta kaasua tai vastaohjaa, ennen kuin auto pyörähtää.' : '');
}
// heijastustaso: lähin järvi
function heijastustaso() { let b = null; for (const j of maailma.jarvet) { const d = Math.hypot(Math.max(j.bb[0] - K.position.x, 0, K.position.x - j.bb[2]), Math.max(j.bb[1] - K.position.z, 0, K.position.z - j.bb[3])); if (d < (j.iso ? 160 : 40) && K.position.y - j.y < 30 && (!b || d < b.d)) b = { d, y: j.y }; } return b && b.y; }
putki.piilo = [pm, jm]; function piirra(dt) { putki.render(S, K, { dt, taso: heijastustaso(), auto: pelaaja, valot: valoS, yo, valotus, suunta }); }
function kuva(t) {
  requestAnimationFrame(kuva); const vali = t - ed, dt = Math.min(.05, vali / 1000 || .016); ed = t; askella(dt); piirra(dt); if (tila !== 'tauko') tarkkaile(t, vali);
}
// Varjokartta seuraa autoa kokonaisin pikselein auringon suunnassa, jotta varjojen reunat eivät väreile ajossa
const vx = new THREE.Vector3(), vy = new THREE.Vector3(), vk = new THREE.Vector3();
function varjot() {
  const c = aur.shadow.camera, p = (c.right - c.left) / aur.shadow.mapSize.x, kohdista = a => vk.addScaledVector(a, Math.round(vk.dot(a) / p) * p - vk.dot(a)); vx.set(0, 1, 0).cross(suunta).normalize(); vy.crossVectors(suunta, vx); vk.set(nk.x, nk.y, nk.z); kohdista(vx); kohdista(vy);
  aur.target.position.copy(vk); aur.position.copy(vk).addScaledVector(suunta, 220);
}
function askella(dt) {
  if (!ajo) return;
  if (tila === 'ajo') {
    ohjain.lue();
    if (kisa && kisa.laht > 0) { const a = Math.ceil(kisa.laht); kisa.laht -= dt; if (Math.ceil(kisa.laht) !== a) aani.piippi(kisa.laht > 0 ? 520 : 1040, kisa.laht > 0 ? .15 : .5); sy.kaasu = sy.jarru = 0; } else if (kisa) kisa.t -= dt;
    kert += dt; while (kert > 1 / 120) { talteen(); ajo.askel(1 / 120, sy); kert -= 1 / 120; } if (!kisa) liikenne.paivita(dt, ajo); tapahtuma(pisteet.paivita(dt, ajo)); ajo.pyorahti = false;
    if (ajo.isku > 1) { aani.pamaus(ajo.isku); kamera.tarina = Math.min(1.2, ajo.isku * .09); } ajo.isku = 0; if (ajo.tarina) { kamera.tarina = Math.max(kamera.tarina, ajo.tarina * .6); aani.pamaus(ajo.tarina * 6); ajo.tarina = 0; } if (ajo.raja) { ajo.raja = false; viesti('Kartan raja', 'Nummela jää tälle puolelle'); }
    if (kisa) { // portti lasketaan, kun auto on sen kohdalla luisussa; ohi ajettu portti jää väliin
      const p = kisa.p, k = kentta(), e = ((ajo.x - p.x) * Math.sin(k.yaw) + (ajo.z - p.z) * Math.cos(k.yaw)) * kisa.d; if (Math.hypot(ajo.x - p.x, ajo.z - p.z) < KISA.sade && pisteet.paalla) { kisa.osuma++; const n = pisteet.portti(); viesti('Portti', '+' + luku(n), 900); aani.piippi(1180, .15); ohita(); } else if (e > KISA.sade) ohita(); if (kisa.t <= 0) lopetaKisa(true); }
    aani.paivita(ajo); tehosteet(dt); hud(dt);
  }
  valilasku(); if (tila === 'ajo') minikartta(); asento(dt); kuvaa(dt); varjot(); if (yo) valoS.forEach((l, i) => { const s = i ? .6 : -.6, fx = Math.sin(nk.yaw), fz = Math.cos(nk.yaw); l.position.set(nk.x + fx * 2.1 - fz * s, nk.y + .75, nk.z + fz * 2.1 + fx * s); l.target.position.set(nk.x + fx * 25 - fz * s * 3, nk.y - .6, nk.z + fz * 25 + fx * s * 3); });
  maailma.paivita(ajo.x + ajo.vx * 3, ajo.z + ajo.vz * 3);
}

(async () => {
  try {
    const [kr, ar] = await Promise.all([fetch('kartta.json'), fetch('autot.json')]); if (!kr.ok || !ar.ok) throw new Error('tiedostoa ei löytynyt'); edisty(.2, 'Avataan Nummelan karttaa'); const inv = await ar.json(), d = await kr.json(); autot = inv.autot; edisty(.35, 'Rakennetaan teitä ja taloja'); await document.fonts?.load('900 40px Overpass').catch(() => { }); await new Promise(r => setTimeout(r, 30));
    maailma = new Maailma(d, S, { kevyt: kosk }); piha(); valittu = autot.find(a => a.id === muisti.hae('auto')) || autot[0]; ajo = new Ajo(maailma); kamera = new Kamera(K, maailma); kam = Math.min(KAMERAT.length - 1, muisti.hae('kamera', 0)); ajo.aseta(paikka.x, paikka.z, paikka.yaw, paikka.y); liikenne = new Liikenne(maailma, S, autot, kosk ? 8 : 16);
    const pv = inv.paivitetty ? new Date(inv.paivitetty).toLocaleDateString('fi-FI') : null; $('#varasto').textContent = inv.lahde === 'saka.fi' ? `Saka Nummelan ${autot.length} myyntiautoa${pv ? ', päivitetty ' + pv : ''}. Vain näillä pääsee ajamaan. Kaikki ajavat samalla tavalla, joten valitse ulkonäön perusteella.` : `Esimerkkilista: ${autot.length} Saka Nummelan ilmoituksissa ollutta autoa.`;
    $('#tiedot').innerHTML = 'Epävirallinen harrastepeli. Kartta: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMapin tekijät</a>, <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>. Korkeudet: Terrain Tiles, Maanmittauslaitos ym.';
    listaa(); valitse(valittu); while (!maailma.paivita(ajo.x, ajo.z, 40, 300)) { edisty(.9 - .5 * maailma.jono / (maailma.jono + 4)); await new Promise(r => setTimeout(r)); }
    edisty(.95, 'Viimeistellään kuvaa'); R.setRenderTarget(putki.A); await R.compileAsync(S, K); R.setRenderTarget(null); // varjostimet valmiiksi, ettei ensimmäinen luisu tai portti nykäise
    halliin(); requestAnimationFrame(kuva); setTimeout(() => $('#lataus').classList.add('pois'), 150);
    window.peli = { // testejä varten
      ohjain, nap, kamera, nk, pisteet, maailma, liikenne, putki, nayte, paikka, S, K, R, valitse, piirra, asetaPorras, tarkkaile, mittari, askella, valaise, kentta, siirry, aloitaKisa,
      get ajo() { return ajo; }, get pelaaja() { return pelaaja; }, get kisa() { return kisa; }, get tila() { return tila; }, get porras() { return porras; }, set kam(v) { kam = v; }
    };
  } catch (e) { console.error(e); $('#ltxt').textContent = 'Peli ei auennut: ' + e.message + '. Lataa sivu uudelleen.'; }
})();
