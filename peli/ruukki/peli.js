// Ruukin robotit: näyttämö, silmukka, HUD ja valikot
import * as THREE from '../lib/three.module.min.js';
import { Kuvaputki, Taivas } from '../js/efektit.js';
import { Alue, ALKU, SYNNYT, VARUSTEET } from './alue.js';
import { Taistelu, ASEET } from './taistelu.js';
import { RobottiKuva } from './robottimallit.js';
import { AseKuva } from './asemallit.js';
import { Tehosteet } from './tehosteet.js';
import { Ohjaus } from './ohjaus.js';
import { Aani } from './aani.js';

const $ = s => document.querySelector(s), kosk = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('kosketus'), rauha = matchMedia('(prefers-reduced-motion:reduce)').matches; document.body.classList.toggle('kosk', kosk);
const muisti = { hae(k, o) { try { return JSON.parse(localStorage.getItem('ruukki.' + k)) ?? o; } catch { return o; } }, pane(k, v) { try { localStorage.setItem('ruukki.' + k, JSON.stringify(v)); } catch { } } };
const luku = v => Math.round(v).toLocaleString('fi-FI'), raja = (v, a, b) => v < a ? a : v > b ? b : v, edisty = (f, t) => { $('#palkki i').style.transform = `scaleX(${f})`; if (t) $('#ltxt').textContent = t; };

// --- näyttämö ---
const R = new THREE.WebGLRenderer({ canvas: $('#k'), antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const S = new THREE.Scene(), K = new THREE.PerspectiveCamera(70, 1, .05, 2600), aur = new THREE.DirectionalLight('#ffe4bd', 4.1), hemi = new THREE.HemisphereLight('#e6ecf2', '#a59a86', .42), suunta = new THREE.Vector3(-.55, .5, .45).normalize(), VS = kosk ? 34 : 52;
aur.castShadow = true; aur.shadow.mapSize.set(kosk ? 1024 : 2048, kosk ? 1024 : 2048); { const c = aur.shadow.camera; c.left = c.bottom = -VS; c.right = c.top = VS; c.near = 1; c.far = 320; aur.shadow.bias = -.0004; aur.shadow.normalBias = .05; } S.add(aur, aur.target, hemi, K); S.fog = new THREE.Fog('#c3d0da', 90, 900); S.environmentIntensity = 1.4;
const PORTAAT = kosk ? [[0, 1], [0, .8], [0, .65], [0, .5]] : [[2, 1], [2, .8], [1, .8], [1, .65], [0, .65], [0, .5]]; let porras = Math.min(PORTAAT.length - 1, Math.max(0, muisti.hae('porras', 0) - 1)), putki, pohjaFov = 70, zoom = 1;
const koko = () => { const w = innerWidth, h = innerHeight, a = w / h; R.setPixelRatio(Math.max(.6, Math.min(devicePixelRatio, kosk ? 1.5 : 2) * PORTAAT[porras][1])); R.setSize(w, h, false); K.aspect = a; pohjaFov = raja(2 * Math.atan(Math.tan(.80) / a) * 57.3, 52, 76); K.fov = pohjaFov; K.updateProjectionMatrix(); putki?.aseta(PORTAAT[porras][0]); };
const asetaPorras = n => { porras = n; koko(); }, mittari = { ajat: [], alku: 0, ennen: 0, turhia: 0, valmis: false };
function tarkkaile(t, vali) { // laskee laatua porras kerrallaan, kunnes kuvataajuus riittää
  const m = mittari; if (m.valmis) return; if (vali > 250) { m.ajat.length = 0; m.alku = t; return; } m.ajat.push(vali); if (t - m.alku < 1500 || m.ajat.length < 12) return; const nyt = m.ajat.sort((a, b) => a - b)[m.ajat.length >> 1]; m.ajat.length = 0; m.alku = t; if (m.ennen) m.turhia = nyt > m.ennen * .9 ? m.turhia + 1 : 0;
  if (m.turhia > 1) { m.valmis = true; asetaPorras(porras - 2); } else if (nyt > 21 && porras < PORTAAT.length - 1) { m.ennen = nyt; asetaPorras(porras + 1); } else { m.ennen = 0; m.turhia = 0; } if (muisti.hae('porras', 0) !== porras) muisti.pane('porras', porras);
}
addEventListener('resize', koko); koko(); putki = new Kuvaputki(R, aur, PORTAAT[porras][0]); putki.liike = 0;
const tyhja = new THREE.Object3D(); tyhja.mitat = { W: 0, H: 0, L: 0 }; const eiValo = new THREE.SpotLight();

// --- tila ---
let alue, T, ase, teh, ohj, tila = 'lataus', valotus = .74, silmaY = 0, kallistus = 0, kuolinT = 0, aika = 0, sisalla = null; const kuvat = new Map(), aani = new Aani(muisti.hae('aanet', true)), nayttely = [];
let herkkyys = muisti.hae('herkkyys', 1), autotuli = muisti.hae('autotuli', false); const asetukset = () => { $('#herk').value = herkkyys; $('#tAuto').textContent = 'Automaattituli: ' + (autotuli ? 'päällä' : 'pois'); $('#tAani').textContent = aani.paalla ? 'Äänet päällä' : 'Äänet pois'; $('#tAuto').hidden = !kosk; };

const nayta = n => { for (const id of ['alku', 'tauko', 'loppu']) $('#' + id).hidden = id !== n; $('#hud').hidden = tila !== 'peli' && tila !== 'kuolema'; };
function aloita() { aani.alusta(); for (const k of kuvat.values()) S.remove(k.o); kuvat.clear(); for (const n of nayttely) n.o.visible = false; teh.tyhjenna(); T.uusi(); silmaY = T.p.y; tila = 'peli'; kuolinT = 0; hud.viime = {}; nayta(null); ohj.aloita(); ase.o.visible = true; aani.piip(880); viesti('Valmistaudu', 'Robotit tulevat aidan yli', 2600); }
function tauko() { if (tila !== 'peli') return; tila = 'tauko'; ohj.lopeta(); aani.hiljaa(); nayta('tauko'); asetukset(); }
function jatka() { aani.alusta(); tila = 'peli'; nayta(null); ohj.aloita(); }
function valikkoon() { tila = 'valikko'; ohj.lopeta(); aani.hiljaa(); ase.o.visible = false; for (const k of kuvat.values()) S.remove(k.o); kuvat.clear(); teh.tyhjenna(); T.uusi(); for (const n of nayttely) n.o.visible = true; const e = muisti.hae('ennatys', null); $('#ennatys').textContent = e ? `Ennätyksesi: ${luku(e.p)} pistettä, aalto ${e.a}` : ''; nayta('alku'); asetukset(); }
function paatos() {
  tila = 'loppu'; ohj.lopeta(); aani.hiljaa(); const e = muisti.hae('ennatys', null), uusi = T.pisteet > 0 && (!e || T.pisteet > e.p); if (uusi) muisti.pane('ennatys', { p: T.pisteet, a: T.aalto }); $('#lOts').textContent = uusi ? 'Uusi ennätys' : 'Robotit voittivat'; $('#lPis').textContent = luku(T.pisteet); const m = T.aika / 60 | 0, s = String(Math.floor(T.aika % 60)).padStart(2, '0'); $('#lTie').innerHTML = [['Aalto', T.aalto], ['Tuhottuja', T.tapot], ['Osumatarkkuus', (T.laukauksia ? Math.round(T.osumia / T.laukauksia * 100) : 0) + ' %'], ['Aika', `${m}.${s}`], ...(e && !uusi ? [['Ennätys', luku(e.p)]] : [])].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); nayta('loppu');
}

// --- HUD: elementtejä muutetaan vain, kun arvo muuttuu ---
const H = {}; for (const id of ['hp', 'hpb', 'panos', 'vara', 'animi', 'aalto', 'jalj', 'pist', 'ketju', 'ketjub', 'tahtain', 'osuma', 'verho', 'viesti', 'mk', 'suunta', 'lat', 'saalis']) H[id] = $('#' + id); const hud = { viime: {} }, pane = (k, v, f) => { if (hud.viime[k] !== v) { hud.viime[k] = v; f(v); } }, txt = (e, v) => pane(e.id, v, q => { e.textContent = q; });
let viestiT = 0; const viesti = (a, b = '', ms = 1800) => { H.viesti.innerHTML = ''; H.viesti.append(a); if (b) { const s = document.createElement('small'); s.textContent = b; H.viesti.append(s); } H.viesti.classList.add('nay'); viestiT = ms / 1000; }, anim = (e, l, ms) => { e.classList.remove(l); void e.offsetWidth; e.classList.add(l); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove(l), ms); };
function saalis(a, b, heikko) { const d = document.createElement('div'); d.textContent = `+${luku(a)}`; if (b) { const s = document.createElement('span'); s.textContent = b; d.append(s); } if (heikko) d.className = 'h'; H.saalis.prepend(d); while (H.saalis.children.length > 4) H.saalis.lastChild.remove(); setTimeout(() => d.remove(), 1700); }
const mk = { s: 2, x0: -95, z0: -155, pisteet: [] };
function teeKartta() { const c = $('#mk canvas'), s = mk.s, W = c.width = 245 * s, Z = c.height = 285 * s; c.style.width = W + 'px'; const g = c.getContext('2d'), X = x => (x - mk.x0) * s, Y = z => (z - mk.z0) * s, polku = p => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(X(p[i]), Y(p[i + 1])); g.closePath(); }; g.fillStyle = '#3b4236'; g.fillRect(0, 0, W, Z); polku(alue.raja); g.fillStyle = '#7b7a74'; g.fill(); g.fillStyle = '#35525c'; for (const v of alue.d.vesi) { polku(v); g.fill(); } g.fillStyle = '#8d3f2b'; for (const t of alue.d.talot) { polku(t.p); g.fill(); } g.fillStyle = '#d3b9a4'; for (const [x0, x1, z0, z1] of [[-18, 20, -20, 34], [-18, 20, -72, -62], [70, 95, -42, 0]]) g.fillRect(X(x0), Y(z0), (x1 - x0) * s, (z1 - z0) * s); polku(alue.raja); g.strokeStyle = '#f3efe4'; g.lineWidth = 2; g.stroke(); for (let i = 0; i < 22; i++) { const e = document.createElement('i'); $('#mkk').append(e); mk.pisteet.push(e); } mk.k = $('#mkk'); }
function kartta() { const p = T.p, s = mk.s, w = H.mk.clientWidth / 2 || 60; mk.k.style.transform = `translate(${w}px,${w * 1.2}px) rotate(${p.yaw}rad) translate(${-(p.x - mk.x0) * s}px,${-(p.z - mk.z0) * s}px)`; const kaikki = T.jaljella <= 3; let i = 0; for (const r of T.robotit) { if (i > 15) break; if (!kaikki && !r.nakyy && Math.hypot(r.x - p.x, r.z - p.z) > 38) continue; const e = mk.pisteet[i++]; e.className = r.laji === 'jarkale' ? 'i' : 'r'; e.style.transform = `translate(${(r.x - mk.x0) * s}px,${(r.z - mk.z0) * s}px)`; } for (const v of T.varusteet) { if (i > 21) break; const e = mk.pisteet[i++]; e.className = v.laji === 'laukku' ? 'l' : 'p'; e.style.transform = `translate(${(v.x - mk.x0) * s}px,${(v.z - mk.z0) * s}px)`; } for (; i < 22; i++) if (mk.pisteet[i].className) mk.pisteet[i].className = ''; }
function paivitaHud(dt) {
  const p = T.p, A = T.aseet[T.ase], d = A.d; txt(H.hp, Math.ceil(p.hp)); pane('hpb', Math.round(p.hp), v => { H.hpb.style.transform = `scaleX(${v / 100})`; H.hpb.parentElement.classList.toggle('vahissa', v < 35); }); txt(H.panos, A.lippaassa); txt(H.vara, A.vara === Infinity ? '∞' : A.vara); txt(H.animi, d.nimi); pane('vah', A.lippaassa <= d.lipas * .25, v => H.panos.classList.toggle('vahissa', v)); txt(H.aalto, T.aalto ? 'Aalto ' + T.aalto : 'Alkaa'); txt(H.jalj, T.tauko > 0 ? `Seuraava ${Math.ceil(T.tauko)} s` : `${T.jaljella} jäljellä`); txt(H.pist, luku(T.pisteet)); pane('ket', T.ketju, v => { H.ketju.hidden = v < 2; if (v > 1) { H.ketju.firstElementChild.textContent = '×' + (1 + (v - 1) * .5).toLocaleString('fi-FI'); } }); if (T.ketju > 1) H.ketjub.style.transform = `scaleX(${(T.ketjuT / 4.5).toFixed(2)})`;
  const l = T.lataus > 0 ? 1 - T.lataus / d.lataus : 0; pane('lat', l ? Math.round(l * 40) : 0, v => { H.lat.hidden = !v; H.lat.firstElementChild.style.transform = `scaleX(${v / 40})`; }); const haje = ((d.haje + (d.hajeT - d.haje) * p.tahtays) * (d.haulit > 1 ? 1 : .55 + T.kuuma * 1.1 + Math.hypot(p.vx, p.vz) / 7.6 * (1 - p.tahtays) * 1.2 + (p.maassa ? 0 : 1.5))) * innerHeight / (2 * Math.tan(K.fov / 114.6)); pane('haje', Math.round(haje + 3), v => H.tahtain.style.setProperty('--g', v + 'px')); pane('tnay', p.tahtays > .6 && T.ase !== 2 || p.juoksu && p.tahtays < .1 ? 0 : 1, v => { H.tahtain.style.opacity = v; });
  const ku = p.osumasta < 1 ? 1 - p.osumasta : 0, v = Math.max(ku * .7, p.hp < 35 ? (1 - p.hp / 35) * .75 : 0); pane('verho', Math.round(v * 30), q => { H.verho.style.opacity = q / 30; }); if (viestiT > 0 && (viestiT -= dt) <= 0) H.viesti.classList.remove('nay'); kartta();
}

// --- pelin tapahtumat kuviksi ja ääniksi ---
const a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
function tapahtumat() {
  const p = T.p; for (const e of T.tapahtumat) switch (e.t) {
    case 'laukaus': { ase.laukaus(e.ase); aani.laukaus(e.ase); K.updateMatrixWorld(true); ase.suu(a3); teh.suuliekki(a3, K, [.22, .2, .42][e.ase]); ase.hylsy(b3); teh.hylsy(b3, K); e.osumat.forEach((o, i) => { if (!o.ohi) teh.osuma(o); if (i < 5) teh.juova(a3, b3.set(o.x, o.y, o.z)); if (i < 2 && !o.robotti && !o.ohi) aani.kilahdus(o.x, o.z, o.aine); }); teh.tarina = Math.min(1, teh.tarina + [.05, .08, .3][e.ase]); break; }
    case 'osuma': anim(H.osuma, e.heikko ? 'h' : 'o', 130); aani.osuma(e.heikko); break;
    case 'tuho': { const k = kuvat.get(e.r); if (k) { teh.hajoa(k, e.dx, e.dz); kuvat.delete(e.r); } anim(H.osuma, 't', 260); aani.osuma(true); aani.tuho(e.r.x, e.r.z, e.r.laji === 'jarkale'); saalis(e.n, e.heikko ? 'heikko kohta' : '', e.heikko); if (e.r.laji === 'jarkale') teh.tarina = 1; break; }
    case 'synty': { const k = new RobottiKuva(e.r, kosk); kuvat.set(e.r, k); S.add(k.o); for (let i = 0; i < 3; i++) teh.savuta(e.r.x, e.r.y + .5, e.r.z, .8); break; }
    case 'sattui': { aani.sattui(e.n); teh.tarina = Math.min(1, teh.tarina + e.n * .025); const s = Math.atan2(e.x - p.x, -(e.z - p.z)) + p.yaw; H.suunta.style.setProperty('--k', s + 'rad'); anim(H.suunta, 'nay', 900); break; }
    case 'robolaukaus': e.r.pot = 1; aani.robolaukaus(e.x, e.z, e.r.d.lento); teh.kip.uusi(e.x, e.y, e.z, 0, 0, 0, { T: .09, k0: .7, k1: .2, r: 5, gr: 1.6, b: .5, g: 0 }); break;
    case 'bolttiloppu': if (!e.pelaajaan) { for (let i = 0; i < 5; i++) teh.kip.uusi(e.x, e.y, e.z, (Math.random() - .5) * 5 + (e.nx || 0) * 2, Math.random() * 3, (Math.random() - .5) * 5 + (e.nz || 0) * 2, { T: .25, k0: .05, k1: .01, r: 5, gr: 1.6, b: .4, g: 9 }); } break;
    case 'rajahdys': { teh.rajahdys(e.x, e.y, e.z, e.sade, e.tomu); aani.rajahdys(e.x, e.z); teh.tarina = Math.min(1, teh.tarina + raja(1.4 - Math.hypot(e.x - p.x, e.z - p.z) / 14, 0, 1)); break; }
    case 'karjaisu': aani.karjaisu(e.r.x, e.r.z); break; case 'loikka': case 'heitto': aani.loikka(e.r.x, e.r.z); break; case 'lataa': aani.lataa(e.ase); break; case 'vaihto': aani.lataa(0); break; case 'tyhja': aani.piip(300, .1, .04); viesti('Lipas tyhjä', 'Vaihdetaan pistooliin', 900); break;
    case 'askel': aani.askel(e.juoksu, !!sisalla); break; case 'lasku': aani.lasku(e.v); break; case 'nouto': aani.nouto(); viesti(e.laji === 'laukku' ? 'Kunto +60' : 'Panoksia', '', 900); break; case 'tikitys': aani.piip(620); break;
    case 'aalto': viesti('Aalto ' + e.n, e.iso ? 'Järkäle on irti. Ammu hehkuvaan luukkuun.' : e.n === 1 ? 'Juoksijat tulevat lähelle, ampujat pitävät etäisyyttä' : e.n === 3 ? 'Kopterit lentävät esteiden yli' : '', 2600); aani.aalto(e.iso); break; case 'selvitty': viesti('Aalto selvitetty', `+${luku(e.b)} pistettä. Hae täydennystä kartan merkeistä.`, 3200); aani.selvitty(); break;
    case 'loppu': tila = 'kuolema'; kuolinT = 0; aani.loppu(); break;
  } T.tapahtumat.length = 0;
}

// --- silmukka ---
let edel = 0, nro = 0; const kulma = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function pelaa(dt) {
  const p = T.p, sy = ohj.lue(dt); let h = 1 - .42 * p.tahtays; if (kosk) { const k = T.kohde(.1); if (k) { h *= .62; if (performance.now() - ohj.kaytto < 400 || sy.tuli) { const ty = Math.atan2(-k.x, -k.z), tp = Math.asin(raja(k.y, -1, 1)), m = Math.min(1, dt * 2.4); sy.dyaw += kulma(ty, p.yaw) * m; sy.dpitch += (tp - p.pitch) * m; } } if (autotuli && T.kohde(.035)) { sy.tuli = T.aseet[T.ase].d.auto || Math.floor(aika * 9) % 2 === 0; } }
  p.yaw += sy.dyaw * h; p.pitch = raja(p.pitch + sy.dpitch * h, -1.5, 1.5); const n = Math.max(1, Math.ceil(dt / .021)); for (let i = 0; i < n; i++) { T.askel(dt / n, sy); sy.ase = null; sy.lataa = sy.hyppy = false; } return sy;
}
function kamera(dt, sy) {
  const p = T.p, t = tila === 'kuolema' ? Math.min(1, kuolinT * 1.6) : 0; silmaY += (p.y - silmaY) * (p.maassa && Math.abs(p.y - silmaY) < .7 ? Math.min(1, dt * 14) : 1); const v = Math.hypot(p.vx, p.vz), am = (rauha ? 0 : 1) * Math.min(1, v / 7) * (p.maassa ? 1 : 0) * (1 - p.tahtays * .8), b = ase.b, c = Math.cos(p.yaw), s = Math.sin(p.yaw), sivu = (p.vx * c - p.vz * s) / 7.6; kallistus += (-sivu * .014 * (rauha ? 0 : 1) - kallistus) * Math.min(1, dt * 8);
  const ta = teh.tarina * teh.tarina * (rauha ? .3 : 1), q = () => (Math.random() - .5) * ta; K.position.set(p.x + c * Math.sin(b) * .014 * am, silmaY + p.silma * (1 - t * .78) - Math.abs(Math.cos(b)) * .03 * am, p.z - s * Math.sin(b) * .014 * am); K.rotation.set(p.pitch + q() * .05, p.yaw + q() * .05, kallistus + q() * .06 + t * 1.1, 'YXZ'); const z = 1 + (ASEET[T.ase].zoom - 1) * p.tahtays + (p.juoksu ? .05 : 0); zoom += (z - zoom) * Math.min(1, dt * 12); K.fov = pohjaFov * zoom; K.updateProjectionMatrix();
  const y = T.silma(), [dx, dy, dz] = T.suunta(p.yaw, p.pitch), e = alue.t.sade(p.x, y, p.z, dx, dy, dz, 1.2); ase.paivita(dt, T, sy ? sy.dyaw : 0, sy ? sy.dpitch : 0, e ? e.t : 1.2);
}
function varjot(x, z, y, yaw) { // varjokartta seuraa katsetta ja liikkuu kokonaisin pikselein, jotta reunat eivät väreile
  const px = 2 * VS / aur.shadow.mapSize.x, tx = x - Math.sin(yaw) * VS * .55, tz = z - Math.cos(yaw) * VS * .55, r = b3.set(suunta.z, 0, -suunta.x).normalize(), u = a3.crossVectors(suunta, r).normalize(), a = tx * r.x + y * r.y + tz * r.z, b = tx * u.x + y * u.y + tz * u.z, da = Math.round(a / px) * px - a, db = Math.round(b / px) * px - b; aur.target.position.set(tx + r.x * da + u.x * db, y + r.y * da + u.y * db, tz + r.z * da + u.z * db); aur.position.copy(aur.target.position).addScaledVector(suunta, 150); aur.target.updateMatrixWorld();
}
function kuvaa(dt) { const s = alue.huone(K.position.x, K.position.z); sisalla = s; valotus += ((s ? 1.02 : .74) - valotus) * Math.min(1, dt * 2.2); varjot(K.position.x, K.position.z, K.position.y, K.rotation.y); if (kosk) { R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = nro % 2 === 0; } putki.render(S, K, { dt, taso: null, auto: tyhja, valot: [eiValo, eiValo], yo: false, valotus, suunta }); }
function ruutu(t) {
  requestAnimationFrame(ruutu); const vali = t - edel; edel = t; const dt = raja(vali / 1000, .001, .05); if (document.hidden) return; nro++; askella(dt); if (tila === 'peli') tarkkaile(t, vali);
}
function askella(dt) {
  if (tila === 'tauko' || tila === 'loppu') { if (nro % 6) return; kuvaa(dt); return; } aika += dt;
  if (tila === 'peli' || tila === 'kuolema') { let sy = null; if (tila === 'peli') sy = pelaa(dt); else { kuolinT += dt; T.askel(dt, { eteen: 0, sivu: 0 }); if (kuolinT > 2.1) { tapahtumat(); paatos(); return; } } const k = aani.k; k.x = T.p.x; k.z = T.p.z; k.yaw = T.p.yaw; for (const q of kuvat.values()) q.paivita(dt, aika); kamera(dt, sy); tapahtumat(); teh.paivita(dt, T, K, R.domElement.height); aani.paivita(T, !!sisalla); paivitaHud(dt); }
  else { const a = rauha ? .3 : Math.sin(aika * .16) * .5, pt = innerWidth < innerHeight; K.position.set(47.6 + a * 1.3, alue.maa(48, 27) + 1.18, 27.4); K.rotation.set(.045 + (pt ? .02 : 0), .02 + a * .16 + (pt ? .05 : .3), 0, 'YXZ'); K.fov = pohjaFov * (pt ? 1 : .86); K.updateProjectionMatrix(); for (const n of nayttely) { n.r.kulku = 0; n.r.y = n.r.y0 + (n.r.d.lento ? Math.sin(aika * 1.6) * .12 : 0); n.paivita(dt, aika); } teh.paivita(dt, T, K, R.domElement.height); }
  kuvaa(dt);
}

(async () => {
  try {
    edisty(.03, 'Haetaan ruukinalueen karttaa'); const v = await fetch('ruukki/alue.json'); if (!v.ok) throw new Error('karttaa ei löytynyt'); const d = await v.json(); await Promise.race([document.fonts?.load('700 40px "Big Shoulders Display"'), new Promise(r => setTimeout(r, 1500))]).catch(() => { });
    [S.background, S.environment] = new Taivas(R, kosk).laske(suunta, false); alue = new Alue(d, S, kosk); let t = performance.now(); for (const _ of alue.rakenna(edisty)) if (performance.now() - t > 30) { await new Promise(r => setTimeout(r)); t = performance.now(); } alue.ymparisto(S.environment);
    T = new Taistelu(alue.t, alue.raja, { synnyt: SYNNYT, alku: ALKU, varusteet: VARUSTEET }, { apu: kosk ? .05 : 0, maxElossa: kosk ? 11 : 15 }); ase = new AseKuva(K); teh = new Tehosteet(S, alue, kosk); teeKartta(); edisty(.88, 'Herätetään robotteja'); await new Promise(r => setTimeout(r));
    const mk2 = (laji, x, z, yaw, nro) => { const r = { nro, laji, d: { lento: laji === 'kopteri' }, x, z, y: 0, yaw, kulku: 0, tila: '', valahdys: 0, vx: 0, vz: 0, nopeus: 0, nakyy: laji !== 'kopteri', hp: 1, h: 1 }; r.y0 = r.y = alue.maa(x, z) + (laji === 'kopteri' ? 2.05 : 0); const k = new RobottiKuva(r, false); nayttely.push(k); S.add(k.o); }; mk2('ampuja', 46.1, 22.6, .35, 1); mk2('juoksija', 47.7, 23.7, .1, 2); mk2('kopteri', 48.7, 22.4, -.2, 3); mk2('jarkale', 43.6, 16.8, .4, 4);
    ohj = new Ohjaus({ hud: $('#hud'), sauva: $('#sauva'), napit: Object.fromEntries([...document.querySelectorAll('[data-n]')].map(e => [e.dataset.n, e])), tauko, herkkyys: () => herkkyys, kosketus: kosk, nykyinen: () => T.ase });
    $('#bAloita').onclick = $('#lUusi').onclick = aloita; $('#tJatka').onclick = jatka; $('#bTau').onclick = tauko; $('#tAlusta').onclick = aloita; $('#tLopeta').onclick = $('#lValikko').onclick = valikkoon; $('#tAani').onclick = () => { aani.alusta(); muisti.pane('aanet', aani.vaimenna()); asetukset(); }; $('#tAuto').onclick = () => { autotuli = !autotuli; muisti.pane('autotuli', autotuli); asetukset(); }; $('#herk').oninput = e => { herkkyys = +e.target.value; muisti.pane('herkkyys', herkkyys); }; document.addEventListener('visibilitychange', () => { if (document.hidden) tauko(); });
    // varjostimet valmiiksi, ettei ensimmäinen laukaus tai robotti nykäise
    edisty(.93, 'Viimeistellään kuvaa'); teh.suu.visible = teh.ren.visible = true; teh.kip.o.visible = teh.sav.o.visible = true; const e1 = new RobottiKuva({ nro: 0, laji: 'juoksija', x: 0, y: 0, z: 0 }, kosk); S.add(e1.o); R.setRenderTarget(putki.A); await R.compileAsync(S, K); R.setRenderTarget(null); S.remove(e1.o); teh.suu.visible = teh.ren.visible = false; valikkoon(); edisty(1); requestAnimationFrame(q => { edel = q; ruutu(q); }); setTimeout(() => $('#lataus').classList.add('pois'), 200);
    window.peli = { get T() { return T; }, get tila() { return tila; }, get porras() { return porras; }, alue, S, K, R, putki, ohj, teh, ase, aani, aloita, tauko, jatka, askella, asetaPorras, mittari, kuvat, viesti, get nro() { return nro; }, mk }; // testejä varten
  } catch (e) { console.error(e); $('#ltxt').textContent = 'Peli ei auennut: ' + e.message + '. Lataa sivu uudelleen.'; }
})();
