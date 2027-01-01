// Mäkikarpaasi: talli, ajon kulku, ohjaimet, mittarit ja tallennus
import { $, luo, muisti, ikkuna, rauhallinen } from '../yhteinen/apu.js';
import { RADAT, TASOT } from './maasto.js';
import { AUTOT, VIRITYKSET, KATTO, hinta } from './kalusto.js';
import { Ajo } from './ajo.js';
import { askel, DT } from './fysiikka.js';
import { Kuva } from './piirto.js';
import { aanet, herata, hiljaa, soita, moottori } from './aani.js';
const euro = n => `${Math.round(n).toLocaleString('fi-FI')}\u00a0€`, m = muisti('maki'), tyhja = { rahat: 0, autot: { avo: [0, 0, 0, 0] }, radat: { harju: 0 }, auto: 'avo', rata: 'harju', aani: true, ohje: 0, ajot: 0 };
const T = { ...tyhja, ...m.hae('tila', {}) }, talleta = () => m.pane('tila', T), K = new Kuva($('#kuva')), rauha = rauhallinen();
let ajo, vaihe = 'talli', tauko = false, maksettu = 0, kolikkoraha = 0, kaasu = 0, jarru = 0, loppuT = 0, ed = 0, mitta = '', vahissa = false, ohjeT = 0, heti = true, talliTila = null;
const auto = () => AUTOT.find(a => a.id === T.auto) || AUTOT[0], rata = () => RADAT.find(r => r.id === T.rata) || RADAT[0], taso0 = [0, 0, 0, 0];

// ---- Talli
const uusiAjo = () => { ajo = new Ajo(auto(), T.autot[T.auto] || taso0, rata()); K.aseta(rata(), ajo.M); K.ed = null; };
// Vapaa tila paneelin ja yläpalkin välissä; ajoneuvo asettuu sen keskelle
function mittaa() { const p = $('#talli').getBoundingClientRect(), W = innerWidth, H = innerHeight, vaaka = W > H, w = vaaka ? p.left : W, y0 = vaaka ? 50 : 62, h = (vaaka ? H : p.top) - y0; talliTila = { talli: true, s: Math.min(w / (vaaka ? 7.4 : 6.6), h / 3.4), ax: w * (vaaka ? .55 : .53) / W, ay: (y0 + h * (vaaka ? .68 : .74)) / H }; }
const paras = f => Math.max(...AUTOT.map(f)), ARVOT = [['Voima', a => a.voima / a.m], ['Nopeus', a => a.vmax], ['Pito', a => a.pito], ['Tankki', a => a.tankki]];
function talli(pudota) {
  const a = auto(), r = rata(), v = T.autot[a.id], oma = r.id in T.radat; $('#kassa').textContent = euro(T.rahat); $('#vAuto h2').textContent = a.nimi; $('#vAuto p').textContent = a.kuvaus; $('#vRata h2').textContent = r.nimi; $('#vRata p').textContent = T.radat[r.id] > 0 ? `Pisin ajo ${Math.floor(T.radat[r.id])} m` : r.kuvaus;
  $('#virit').replaceChildren(...v ? VIRITYKSET.map((q, i) => { const n = v[i], h = hinta(a, n), t = n >= KATTO; return luo('button', { class: t || h > T.rahat ? 'ei' : '', 'aria-label': `${q.nimi}, ${q.teksti}, taso ${n}/${KATTO}, ${t ? 'täynnä' : euro(h)}`, onclick: () => virita(i) }, q.nimi, luo('span', {}, t ? 'Täynnä' : euro(h)), luo('i', { style: `--n:${n / KATTO}` })); }) : ARVOT.map(([nimi, f]) => luo('div', {}, nimi, luo('span', {}), luo('i', { style: `--n:${(f(a) / paras(f)).toFixed(3)}` }))));
  const b = $('#bAja'), mika = !v ? a : !oma ? r : null, puute = mika ? mika.hinta - T.rahat : 0; b.setAttribute('aria-disabled', puute > 0); b.classList.toggle('osto', !!mika && puute <= 0); b.textContent = !mika ? 'Aja' : puute > 0 ? `${mika.nimi} maksaa ${euro(mika.hinta)}` : `Osta ${mika === a ? 'ajoneuvo' : 'rata'} ${euro(mika.hinta)}`; uusiAjo(); if (pudota) { ajo.q.y += .5; ajo.q.vy = -1; }
}
function virita(i) { const v = T.autot[T.auto], h = hinta(auto(), v[i]); if (v[i] >= KATTO || h > T.rahat) { soita('ei'); return; } T.rahat -= h; v[i]++; talleta(); soita('osto'); talli(); const e = $('#virit').children[i]; e.classList.add('uusi'); e.focus({ preventScroll: true }); }
function vaihda(mika, n) { const l = mika === 'auto' ? AUTOT : RADAT, i = l.findIndex(x => x.id === T[mika]); T[mika] = l[(i + n + l.length) % l.length].id; talleta(); soita('nappi'); talli(mika === 'auto'); }
function paaNappi() { const a = auto(), r = rata(), mika = !T.autot[a.id] ? a : !(r.id in T.radat) ? r : null; if (!mika) { aloita(); return; } if (mika.hinta > T.rahat) { soita('ei'); return; } T.rahat -= mika.hinta; if (mika === a) T.autot[a.id] = [0, 0, 0, 0]; else T.radat[r.id] = 0; talleta(); soita('osto'); talli(mika === a); }

// ---- Ajo
function nayta(v) { vaihe = v; const a = v !== 'talli'; $('#talli').hidden = $('#yla').hidden = a; $('#ajo').hidden = !a; }
function aloita() { uusiAjo(); maksettu = kolikkoraha = kaasu = jarru = loppuT = 0; painettu.clear(); tauko = vahissa = false; mitta = ''; nayta('ajo'); ohje(T.ohje ? '' : 'Pidä kaasu pohjassa ja aja niin pitkälle kuin pääset', 60); T.ajot++; mittarit(); }
function ohje(s, t = 0) { const e = $('#ohje'); e.hidden = !s; e.textContent = s; ohjeT = t; }
// Maksaa kertyneen rahan ja kirjaa matkan. Voi kutsua monta kertaa, sama raha maksetaan vain kerran.
function tilita() { if (!ajo || vaihe === 'talli') return false; const e = T.radat[ajo.rata.id] || 0, uusiE = ajo.matka > e; T.rahat += ajo.raha - maksettu; maksettu = ajo.raha; if (uusiE) T.radat[ajo.rata.id] = Math.round(ajo.matka * 10) / 10; talleta(); return uusiE; }
function mittarit() {
  const j = ajo, d = Math.floor(j.matka), s = TASOT[j.taso], x = `${d}|${j.raha}`; if (x !== mitta) { mitta = x; $('#matka b').textContent = `${d} m`; $('#matka span').textContent = s ? `/ ${s} m` : ''; $('#keratty').textContent = euro(j.raha); }
  $('#bensa').style.setProperty('--b', j.q.bensa.toFixed(3)); const v = j.q.bensa < .22; if (v !== vahissa) { vahissa = v; $('#bensa').classList.toggle('vahissa', v); if (v) soita('vahissa'); }
}
const alas = () => { $('#kaasu').classList.toggle('alas', kaasu > 0); $('#jarru').classList.toggle('alas', jarru > 0); };
function tapahtumat() {
  const q = ajo.q; for (const t of ajo.tap) { if (t.t === 'kolikko') { kolikkoraha += t.a; soita('kolikko'); for (let i = 0; i < 4; i++) K.hiukkanen(t.x, t.y, Math.random() * 4 - 2, 1 + Math.random() * 2, .35, .06, t.a > 99 ? '#ff6a45' : t.a > 5 ? '#eef2f8' : '#ffe071', .2); } else if (t.t === 'bensa') { soita('bensa'); K.teksti(t.x, t.y, 'Tankki täynnä', '#ff8a6b'); } else if (t.t === 'bonus') { soita('bonus'); K.teksti(q.x, q.y, `${t.nimi} +${euro(t.r)}`); } else if (t.v > 1) { soita('tomays', t.v); if (!rauha && t.v > 5) K.kam.tar = Math.min(9, t.v * .7); for (let i = 0; i < Math.min(14, t.v * 2); i++) K.hiukkanen(q.x + Math.random() * 3 - 1.5, ajo.M.y(q.x) + .1, q.vx * .4 + Math.random() * 5 - 2.5, 1 + Math.random() * 2, .55, .12, K.m.pinta[1], 2, 5); } } ajo.tap.length = 0;
}
function lopeta() {
  const q = ajo.q, kol = ajo.loppu !== 'bensa'; loppuT = kol ? 1.5 : .7; kaasu = jarru = 0; painettu.clear(); alas(); ohje(''); soita(kol ? 'kolari' : 'loppu'); if (kol) { if (!rauha) K.kam.tar = 14; const hx = q.x + ajo.A.paa[0] * Math.cos(q.a) - ajo.A.paa[1] * Math.sin(q.a), hy = q.y + ajo.A.paa[0] * Math.sin(q.a) + ajo.A.paa[1] * Math.cos(q.a); for (let i = 0; i < 16; i++) K.hiukkanen(hx, hy, Math.random() * 7 - 3.5, 1 + Math.random() * 4, .8, .1, i & 1 ? K.m.pinta[1] : '#fffdf7', 1.6, 8); K.teksti(hx, hy, 'Kops!', '#fffdf7'); }
}
function tulos() {
  const j = ajo, u = tilita(), s = TASOT[j.taso], d = Math.floor(j.matka), rivi = (a, b, c) => [luo('dt', { class: c }, a), luo('dd', { class: c }, b)]; vaihe = 'tulos'; $('#rOts').textContent = j.loppu === 'bensa' ? 'Bensa loppui' : 'Kypärä kolahti'; $('#tMatka').textContent = `${d} m`; $('#tUusi').hidden = !u || T.ajot < 2; $('#tVihje').textContent = s ? `Seuraava taso on ${s} metrissä, matkaa jäi ${Math.max(1, s - d)} m.` : 'Ajoit kaikki tasot läpi.'; $('#tRivit').replaceChildren(...rivi('Kolikot', euro(kolikkoraha)), ...rivi('Tasot ja temput', euro(j.raha - kolikkoraha)), ...rivi('Kassassa', euro(T.rahat), 'yht')); auki.tulos(); $('#bUud').focus({ preventScroll: true });
}
function talliin() { tilita(); nayta('talli'); tauko = false; $('#dTulos').close(); $('#dTauko').close(); moottori(null); talli(); mittaa(); }
function keskeyta() { if (vaihe !== 'ajo' || tauko || loppuT) return; tauko = true; kaasu = jarru = 0; painettu.clear(); alas(); moottori(null); auki.tauko(); }

// ---- Silmukka
function kierros(t) {
  if (!K.k.isConnected) { moottori(null); return; } requestAnimationFrame(kierros); const dt = Math.min(.05, (t - ed) / 1000 || 0); ed = t; if (!tauko) edista(dt); K.piirra(ajo);
}
function edista(dt) {
  const q = ajo.q; if (vaihe === 'talli') { for (let u = dt; u > 0; u -= DT) askel(q, 0, 0); q.bensa = 1; q.vx *= .98; K.elo(ajo, dt, { ...talliTila, heti }); heti = false; return; }
  if (vaihe === 'ajo' && !loppuT) { ajo.eteen(dt, kaasu, jarru); tapahtumat(); mittarit(); if (ohjeT > 0 && (ohjeT -= dt) <= 0) ohje(''); if (!T.ohje && ajo.matka > 12) { T.ohje = 1; ohje(''); } if (T.ohje === 1 && !q.maassa && q.ilma > .18 && ohjeT <= 0) { T.ohje = 2; ohje('Ilmassa kaasu nostaa nokkaa, jarru laskee sitä', 5); } if (ajo.loppu) lopeta(); }
  else { const h = rauha ? 1 : .4; for (let u = dt * (ajo.loppu === 'bensa' ? 1 : h); u > 0; u -= DT) askel(q, 0, 0); if (vaihe === 'ajo' && (loppuT -= dt) <= 0) { loppuT = 1e-9; tulos(); } }
  const kulku = Math.max(0, ...q.p.map(p => p.u)) / ajo.A.vmax; moottori(vaihe === 'tulos' || q.bensa <= 0 || loppuT ? null : Math.min(1, kulku * .85 + kaasu * .15), kaasu, ajo.A.id === 'traktori' ? .68 : ajo.A.id === 'monkija' ? 1.5 : ajo.A.id === 'kiituri' ? 1.25 : 1); K.elo(ajo, dt * (loppuT && ajo.loppu === 'kolari' && !rauha ? .5 : 1), { kaasu });
}

// ---- Ohjaimet
const auki = { tauko: ikkuna($('#dTauko'), () => { if (vaihe === 'ajo') tauko = false; }), tulos: ikkuna($('#dTulos'), () => { if (vaihe === 'tulos') talliin(); }) }, painettu = new Map();
const paivita = () => { const l = [...painettu.values()]; kaasu = l.includes('kaasu') && vaihe === 'ajo' && !loppuT ? 1 : 0; jarru = l.includes('jarru') && vaihe === 'ajo' && !loppuT ? 1 : 0; alas(); }, nappain = { ArrowRight: 'kaasu', KeyD: 'kaasu', ArrowUp: 'kaasu', KeyW: 'kaasu', ArrowLeft: 'jarru', KeyA: 'jarru', ArrowDown: 'jarru', KeyS: 'jarru' };
for (const id of ['kaasu', 'jarru']) { const e = $('#' + id), pois = x => { painettu.delete(x.pointerId); paivita(); }; e.addEventListener('pointerdown', x => { x.preventDefault(); herata(); try { e.setPointerCapture(x.pointerId); } catch { /* vanha selain */ } painettu.set(x.pointerId, id); paivita(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(t, pois); e.addEventListener('contextmenu', x => x.preventDefault()); }
addEventListener('keydown', e => { const n = nappain[e.code]; if (!K.k.isConnected) return; if (vaihe === 'ajo' && !tauko) { if (n) { e.preventDefault(); herata(); painettu.set(e.code, n); paivita(); } else if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); keskeyta(); } } else if (vaihe === 'talli' && !e.ctrlKey && !e.metaKey) { if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { e.preventDefault(); vaihda('auto', e.code === 'ArrowRight' ? 1 : -1); } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); vaihda('rata', e.code === 'ArrowDown' ? 1 : -1); } else if (e.code === 'Enter' && e.target === document.body) paaNappi(); } });
addEventListener('keyup', e => { if (painettu.delete(e.code)) paivita(); });
// Talli: vaakapyyhkäisy maiseman päällä vaihtaa ajoneuvoa
{ let x0 = null; K.k.addEventListener('pointerdown', e => { x0 = e.clientX; }); K.k.addEventListener('pointerup', e => { const d = x0 == null ? 0 : e.clientX - x0; x0 = null; if (vaihe === 'talli' && Math.abs(d) > 45) vaihda('auto', d < 0 ? 1 : -1); }); }
addEventListener('click', e => { if (e.target.closest?.('button')) herata(); }, true);
for (const [v, k] of [['#vAuto', 'auto'], ['#vRata', 'rata']]) { const [a, b] = document.querySelectorAll(v + ' button'); a.onclick = () => vaihda(k, -1); b.onclick = () => vaihda(k, 1); }
const aaniNapit = () => { const s = `<svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9Z" fill="currentColor"/>${T.aani ? '<path d="M17 9c1.5 2 1.5 4 0 6M20 6c3 4 3 8 0 12"/>' : '<path d="m17 9 5 6m0-6-5 6"/>'}</svg>`; $('#bAani').innerHTML = s; $('#bAani').setAttribute('aria-label', T.aani ? 'Hiljennä äänet' : 'Laita äänet päälle'); $('#bAani2').textContent = T.aani ? 'Äänet pois' : 'Äänet päälle'; aanet(T.aani); };
$('#bAani').onclick = $('#bAani2').onclick = () => { T.aani = !T.aani; talleta(); aaniNapit(); soita('nappi'); };
$('#bAja').onclick = paaNappi; $('#bTauko').onclick = keskeyta; $('#bJatka').onclick = () => $('#dTauko').close(); $('#bLopeta').onclick = talliin; $('#bTalli').onclick = talliin; $('#bUud').onclick = () => { vaihe = 'vaihto'; $('#dTulos').close(); aloita(); };
document.addEventListener('visibilitychange', () => { if (!K.k.isConnected) return; if (document.hidden) { if (vaihe !== 'talli') tilita(); keskeyta(); hiljaa(); } else ed = performance.now(); });
addEventListener('pagehide', () => { if (K.k.isConnected && vaihe !== 'talli') tilita(); });
new ResizeObserver(() => { if (K.k.isConnected) { K.koko(); mittaa(); if (vaihe === 'talli') heti = true; } }).observe(document.body);

aaniNapit(); talli(); mittaa(); document.fonts?.load?.('20px "Bowlby One"').catch(() => {}).then(() => { if (K.k.isConnected && K.rata) { K.koristeRata = null; K.aseta(K.rata, ajo.M); K.uudet?.(); } });
requestAnimationFrame(t => { ed = t; kierros(t); });
window.peli = { T, K, get ajo() { return ajo; }, get vaihe() { return vaihe; }, get tauko() { return tauko; }, ohjaa(k, j) { kaasu = k; jarru = j; alas(); }, edista, talli, tilita, talleta };
