// Pasianssin käyttöliittymä: korttien asettelu, raahaus ja napautus, vihjeet, äänet, tallennus ja voiton korttisade
import { $, luo, muisti, aika, rauhallinen, ikkuna } from '../yhteinen/apu.js';
import { jaa, kopio, voi, tee, voitto, selva, keraa, kohde, nimi, maa, pinoon, arvo } from './logiikka.js';
import { etsi, auki, siirrot } from './ratkaisija.js';
import { svg, piirra as kuvaksi, MAA } from './kortit.js';
import JAOT from './jaot.js';
const M = muisti('pasianssi'), A = { aanet: true, vasen: false, ...M.hae('asetukset', {}) }, VALINNAT = [['aanet', 'Äänet'], ['vasen', 'Pakka vasemmalla']], uusiT = () => ({ n: 0, v: 0, paras: 0, siirrot: 0, putki: 0, pisin: 0 }), S = M.hae('tilastot', {}), L = $('#poyta');
let T = null, polku = null, mitta = null, raahaus = null, keruu = 0, sade = 0, viestiT = 0; const his = [];

// --- kortit ja paikat sivulla ---
const suku = () => luo('div', { class: 'paikka' }), kuvio = d => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${d}"/></svg>`;
const MAAPAIKAT = ['pata', 'hertta', 'risti', 'ruutu'].map(m => { const e = suku(); e.innerHTML = kuvio(MAA[m]); return e; }), SARAKKEET = Array.from({ length: 7 }, suku), PAKKA = luo('button', { class: 'paikka', id: 'pakka', type: 'button', 'aria-label': 'Käännä pakasta', onclick: () => kaanna() }); PAKKA.innerHTML = kuvio('M80 30A36 36 0 1 0 86 56M82 10V32H60');
const K = Array.from({ length: 52 }, (_, c) => { const e = luo('div', { class: 'kortti nurin', role: 'button' }); e.innerHTML = svg(c).replace('<svg', '<svg class="kuva"') + svg(-1).replace('<svg', '<svg class="selka"'); e.c = c; return e; }); L.append(...MAAPAIKAT, ...SARAKKEET, PAKKA, ...K);

function mittaa() {
  const W = L.clientWidth, H = L.clientHeight, vaaka = H < 480 && W > H * 1.45, r = W < 600 ? 6 : 12; let w, x, x0;
  if (vaaka) { w = Math.min((W - 24) / 10.6, (H - 20) / 4 / 1.44 - 3, 84); const v = Math.max(w * 1.1, Math.min((W - 28 - w) / 8, w * 1.5)), a = (W - 8 * v - w) / 2; x0 = a; x = Array.from({ length: 7 }, (_, i) => a + (i + 1) * v); const o = A.vasen ? 0 : 8, m = A.vasen ? 8 : 0 ; mitta = { w, h: w * 1.44, x, y: 9, ala: H - 8, pakka: [a + o * v, 9], auki: [a + o * v, 9 + w * 1.44 + 10], viuhka: [0, w * .42], maat: [0, 1, 2, 3].map(i => [a + m * v, 9 + i * (w * 1.44 + 8)]) }; }
  else { w = Math.min((W - r * 2) / (7 + 6 * (W < 600 ? .1 : .16)), H / 5.6 / 1.44 * 1.15, 150); const v = Math.min(w * (W < 600 ? 1.1 : 1.22), w + 26); x0 = (W - 6 * v - w) / 2; x = Array.from({ length: 7 }, (_, i) => x0 + i * v); const y = W < 600 ? 10 : 20, o = A.vasen ? i => x[i] : i => x[6 - i]; mitta = { w, h: w * 1.44, x, y: y * 2 + w * 1.44, ala: H - 10, pakka: [o(0), y], auki: [A.vasen ? x[1] : x[4] + (v - w) / 2, y], viuhka: [w * .42, 0], maat: [0, 1, 2, 3].map(i => [A.vasen ? x[3 + i] : x[i], y]) }; }
  mitta.valit = vaaka ? [.16, .5] : W < 600 ? [.26, .62] : [.17, .46]; L.style.setProperty('--w', mitta.w + 'px'); const s = (e, [a, b]) => { e.style.transform = `translate(${a}px,${b}px)`; }; MAAPAIKAT.forEach((e, i) => s(e, mitta.maat[i])); SARAKKEET.forEach((e, i) => s(e, [mitta.x[i], mitta.y])); s(PAKKA, mitta.pakka);
}
// Kortin paikka: pinon tunnus, montako korttia lähtee mukaan, sijainti, järjestys ja onko nurin
function paikat() {
  const P = Array(52), G = T.S, m = mitta; G.t.forEach((c, i) => { if (i >= G.w) { const n = G.t.length - 1 - i; P[c] = { a: 'k', x: m.pakka[0] + Math.min(3, n / 6) * -.8, y: m.pakka[1] - Math.min(3, n / 6) * .8, z: 60 - (i - G.w), nurin: true, lattea: i > G.w }; } else { const j = Math.max(0, i - Math.max(0, G.w - 3)), n = Math.min(3, G.w); P[c] = { a: 'w', m: 1, x: m.auki[0] + m.viuhka[0] * (A.vasen || n === 3 ? j : j + 3 - n), y: m.auki[1] + m.viuhka[1] * j, z: 70 + i, lukossa: i !== G.w - 1, lattea: i < G.w - 3 }; } });
  G.f.forEach((n, i) => { for (let a = 0; a < n; a++) P[a << 2 | i] = { a: 'f' + i, m: 1, x: m.maat[i][0], y: m.maat[i][1], z: 10 + a, lukossa: a < n - 1, lattea: a < n - 2 }; });
  G.p.forEach((p, i) => { const n = G.n[i], o = p.length - n, tila = m.ala - m.y - m.h; let d = m.w * m.valit[0], e = m.w * m.valit[1]; const kok = n * d + Math.max(0, o - 1) * e; if (kok > tila) { const k = tila / kok; d = Math.max(3, d * k); e = Math.max(9, (tila - n * d) / Math.max(1, o - 1)); } let y = m.y; p.forEach((c, j) => { P[c] = { a: 't' + i, m: p.length - j, x: m.x[i], y, z: 100 + j, nurin: j < n }; y += j < n ? d : e; }); }); return P;
}
let P = [];
function asettele(viive = null) {
  const U = paikat(); for (const e of K) { const c = e.c, u = U[c], v = P[c], liikkui = !v || v.x !== u.x || v.y !== u.y; e.style.transitionDelay = viive ? viive(c) + 'ms' : ''; e.style.zIndex = u.z + (liikkui && v && v.a !== u.a ? 400 : 0); e.style.transform = `translate(${u.x}px,${u.y}px)`; if (v && v.nurin && !u.nurin) { e.classList.add('kaanto'); setTimeout(() => e.classList.remove('kaanto'), 240); } e.classList.toggle('nurin', !!u.nurin); e.classList.toggle('lattea', !!u.lattea); const k = !u.nurin && !u.lukossa; e.tabIndex = k ? 0 : -1; e.setAttribute('aria-label', u.nurin ? 'Kortti nurin' : nimi(c)); e.setAttribute('aria-hidden', String(!k)); }
  P = U; clearTimeout(asettele.t); asettele.t = setTimeout(() => { for (const e of K) e.style.zIndex = P[e.c].z; }, viive ? 900 : 230); $('#bKumoa').disabled = !his.length || T.valmis; $('#bVihje').disabled = T.valmis; $('#siirtoja').textContent = `${T.siirrot} ${T.siirrot === 1 ? 'siirto' : 'siirtoa'}`; $('#kello').textContent = aika(T.aika);
}
const tallenna = () => M.pane('tila', { ...T, his: his.slice(-120) });

// --- äänet: lyhyt kohahdus kortille ja kaksi säveltä maapinolle ---
let ac = null; function aani(t) {
  if (!A.aanet || navigator.userActivation && !navigator.userActivation.hasBeenActive) return; try { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); const n = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
    if (t === 'maa' || t === 'voitto') { (t === 'maa' ? [660, 990] : [523, 659, 784, 1047]).forEach((f, i) => { const o = ac.createOscillator(), h = ac.createGain(), a = n + i * (t === 'maa' ? .06 : .12); o.type = 'triangle'; o.frequency.value = f; h.gain.setValueAtTime(0, a); h.gain.linearRampToValueAtTime(.09, a + .01); h.gain.exponentialRampToValueAtTime(.001, a + .28); o.connect(h).connect(g); o.start(a); o.stop(a + .3); }); return; }
    const b = ac.createBuffer(1, ac.sampleRate * .07, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = t === 'ei' ? 300 : 1900; g.gain.value = .22; s.connect(f).connect(g); s.start(); } catch { /* ääni on lisä, peli jatkuu ilman */ }
}

// --- siirrot ---
function siirra(s, hiljaa) {
  if (T.valmis || !voi(T.S, s)) return false; his.push(kopio(T.S)); if (his.length > 500) his.shift(); if (!T.siirrot && !T.laskettu) { T.laskettu = true; const q = S[T.kerralla] ??= uusiT(); q.n++; M.pane('tilastot', S); } tee(T.S, s, T.kerralla); T.siirrot++; if (!hiljaa) viesti(); valotPois();
  // Vihjeen polku pysyy voimassa niin kauan kuin pelaaja kulkee sitä
  if (polku) { const e = polku.shift(); if (!e || e.a !== s.a || e.b !== s.b || (e.m || 1) !== (s.m || 1)) polku = null; }
  aani(s.b === 'f' ? 'maa' : 'kortti'); asettele(); tallenna(); if (voitto(T.S)) return voita(), true; if (!hiljaa) tilanne(); return true;
}
const kaanna = () => { if (!keruu) siirra({ a: 'k' }); };
function tilanne() { if (selva(T.S, T.kerralla)) return viesti('Kaikki kortit näkyvät.', [['Kerää loput', keraaLoput, 'kelta']]); if (!siirrot(T.S, T.kerralla, false).length) viesti('Siirrot loppuivat tästä.', [['Kumoa', kumoa, 'reuna'], ['Uusi peli', uusiPeli, 'kelta']]); }
function keraaLoput() { viesti(); clearInterval(keruu); keruu = setInterval(() => { const s = keraa(T.S); if (!s || !siirra(s, true) || T.valmis) { clearInterval(keruu); keruu = 0; } }, rauhallinen() ? 20 : 95); }
function kumoa() { if (!his.length || T.valmis || keruu) return; T.S = his.pop(); T.siirrot++; polku = null; viesti(); valotPois(); aani('kortti'); asettele(); tallenna(); tilanne(); }
function napautus(c) { const u = P[c]; if (keruu) return; if (u.a === 'k') return kaanna(); if (u.nurin || u.lukossa) return; const b = u.a[0] === 'f' ? null : kohde(T.S, u.a, u.m); if (b) siirra({ a: u.a, m: u.m, b }); else { aani('ei'); K[c].classList.add('ei'); setTimeout(() => K[c].classList.remove('ei'), 300); } }

// --- raahaus ---
L.addEventListener('pointerdown', e => { const k = e.target.closest('.kortti'); if (!k || raahaus || keruu || T.valmis || e.button) return; const u = P[k.c]; raahaus = { id: e.pointerId, c: k.c, x: e.clientX, y: e.clientY, u, l: u.a === 'k' || u.nurin || u.lukossa ? null : u.a[0] === 't' ? T.S.p[+u.a[1]].slice(-u.m) : [k.c], on: false, kohteet: [] }; try { L.setPointerCapture(e.pointerId); } catch { /* osoitin ehti jo poistua */ } });
L.addEventListener('pointermove', e => {
  const r = raahaus; if (!r || e.pointerId !== r.id || !r.l) return; const dx = e.clientX - r.x, dy = e.clientY - r.y; if (!r.on) { if (Math.hypot(dx, dy) < 7) return; r.on = true; valotPois(); r.kohteet = [...Array(7).keys()].map(i => 't' + i).concat('f').filter(b => voi(T.S, { a: r.u.a, m: r.u.m, b })).map(b => { const p = b === 'f' ? null : T.S.p[+b[1]], c = p?.[p.length - 1], e = b === 'f' ? MAAPAIKAT[maa(r.c)] : c == null ? SARAKKEET[+b[1]] : K[c], [x, y] = b === 'f' ? mitta.maat[maa(r.c)] : c == null ? [mitta.x[+b[1]], mitta.y] : [P[c].x, P[c].y], f = T.S.f[maa(r.c)]; return { b, x, y, e: b === 'f' && f ? K[f - 1 << 2 | maa(r.c)] : e }; }); r.l.forEach((c, i) => { K[c].classList.add('nostettu'); K[c].style.zIndex = 800 + i; }); }
  for (const c of r.l) K[c].style.transform = `translate(${P[c].x + dx}px,${P[c].y + dy}px)`; const paras = osuma(r, dx, dy); for (const q of r.kohteet) q.e.classList.toggle('kohde', q === paras);
});
function osuma(r, dx, dy) { const x = P[r.c].x + dx, y = P[r.c].y + dy, { w, h } = mitta; let p = null, ala = w * h * .08; for (const q of r.kohteet) { const o = Math.max(0, w - Math.abs(q.x - x)) * Math.max(0, h * (q.b[0] === 't' ? 1.25 : 1) - Math.abs(q.y - y)); if (o > ala) { ala = o; p = q; } } return p; }
const irti = peru => e => { const r = raahaus; if (!r || e.pointerId !== r.id) return; raahaus = null; for (const q of r.kohteet) q.e.classList.remove('kohde'); if (!r.on) { if (!peru && Math.hypot(e.clientX - r.x, e.clientY - r.y) < 12) napautus(r.c); return; } for (const c of r.l) K[c].classList.remove('nostettu'); const q = peru ? null : osuma(r, e.clientX - r.x, e.clientY - r.y); if (!q || !siirra({ a: r.u.a, m: r.u.m, b: q.b })) asettele(); };
L.addEventListener('pointerup', irti(false)); L.addEventListener('pointercancel', irti(true));
L.addEventListener('keydown', e => { const k = e.target.closest?.('.kortti'); if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); napautus(k.c); } });

// --- vihje ja viestit ---
function valotPois() { for (const e of L.querySelectorAll('.valo,.kohde')) e.classList.remove('valo', 'kohde'); }
function viesti(t = '', napit = [], kesto = 0) { clearTimeout(viestiT); $('#viesti')?.remove(); if (!t) return; L.append(luo('div', { id: 'viesti', role: 'status' }, t, luo('div', {}, napit.map(([n, f, c]) => luo('button', { type: 'button', class: c, onclick: () => { viesti(); f(); } }, n))))); if (kesto) viestiT = setTimeout(viesti, kesto); }
function vihje() {
  if (T.valmis || keruu) return; valotPois(); if (!polku?.length) { const r = etsi(T.S, T.kerralla); polku = null; if (r.polku) polku = auki(T.S, r.polku, T.kerralla).l; else if (r.umpi) return viesti('Tästä ei enää pääse maaliin.', [['Kumoa siirto', kumoa, 'kelta'], ['Aloita alusta', alusta, 'reuna']]); } T.vihjeet++;
  let s = polku?.[0]; if (!s) { s = siirrot(T.S, T.kerralla, false)[0]; if (!s) return tilanne(); if (s.q && s.q !== T.S.w) s = { a: 'k' }; }
  if (s.a === 'k') { const c = T.S.t[T.S.w]; (c == null ? PAKKA : K[c]).classList.add(c == null ? 'kohde' : 'valo'); return viesti(c == null ? 'Aloita pakka alusta.' : 'Käännä pakasta.', [], 2600); }
  const i = +s.a[1], l = s.a === 'w' ? [T.S.t[T.S.w - 1]] : s.a[0] === 'f' ? [T.S.f[i] - 1 << 2 | i] : T.S.p[i].slice(-(s.m || 1)); for (const c of l) K[c].classList.add('valo'); const p = s.b === 'f' ? null : T.S.p[+s.b[1]], k = p?.[p.length - 1]; (s.b === 'f' ? MAAPAIKAT[maa(l[0])] : k == null ? SARAKKEET[+s.b[1]] : K[k]).classList.add('kohde'); viesti(`${nimi(l[0])} ${s.b === 'f' ? 'maapinoon' : k == null ? 'tyhjään sarakkeeseen' : 'kortin ' + nimi(k).toLowerCase() + ' päälle'}.`, [], 3200);
}

// --- voitto ---
function voita() { T.valmis = true; clearInterval(keruu); keruu = 0; viesti(); const q = S[T.kerralla] ??= uusiT(), enn = !q.paras || T.aika < q.paras; q.v++; q.putki++; q.pisin = Math.max(q.pisin, q.putki); if (enn) q.paras = T.aika; if (!q.siirrot || T.siirrot < q.siirrot) q.siirrot = T.siirrot; M.pane('tilastot', S); tallenna(); aani('voitto'); asettele(); const t = ++sade; setTimeout(() => { if (t === sade) korttisade(() => { $('#voittoT').textContent = enn && q.v > 1 ? 'Uusi ennätysaika!' : `Voittoja ${q.v}, peräkkäin ${q.putki}.`; $('#tulos').replaceChildren(...[[aika(T.aika), 'Aika'], [T.siirrot, 'Siirtoa'], [T.vihjeet, 'Vihjettä']].map(ruutu)); avaaVoitto(); }); }, 380); }
const ruutu = ([a, b]) => luo('div', {}, luo('b', {}, String(a)), luo('span', {}, b));
// Kortit pomppivat maapinoista pöydälle ja jättävät jäljen. Napautus ohittaa.
function korttisade(loppu) {
  if (rauhallinen()) return loppu(); const t = sade, g = luo('canvas', { id: 'sade' }), d = Math.min(2, devicePixelRatio || 1), W = L.clientWidth, H = L.clientHeight, { w, h } = mitta; g.width = W * d; g.height = H * d; const x = g.getContext('2d'); L.append(g); const jono = []; for (let a = 12; a >= 0; a--) for (let m = 0; m < 4; m++) jono.push(a << 2 | m); const lennossa = []; let ed = performance.now(), seur = 0, ohi = false; const alku = ed; g.onpointerdown = () => { ohi = true; };
  const ruutuun = n => { if (t !== sade) return g.remove(); if (ohi || n - alku > 9000) { g.remove(); return loppu(); } let dt = Math.min(50, n - ed) / 1000; ed = n; seur -= dt; if (seur <= 0 && jono.length) { seur = .11; const c = jono.shift(), [px, py] = mitta.maat[c & 3]; K[c].style.visibility = 'hidden'; lennossa.push({ k: kuvaksi(w * d, c), x: px, y: py, vx: (Math.random() < .5 ? -1 : 1) * (90 + Math.random() * 330), vy: -Math.random() * 260 }); }
    for (; dt > 0; dt -= .016) { const s = Math.min(.016, dt); for (const q of lennossa) { q.vy += 1700 * s; q.x += q.vx * s; q.y += q.vy * s; if (q.y > H - h) { q.y = H - h; q.vy *= -.8; } x.drawImage(q.k, q.x * d, q.y * d); } } for (let i = lennossa.length; i--;) if (lennossa[i].x < -w || lennossa[i].x > W) lennossa.splice(i, 1); if (!jono.length && !lennossa.length) { g.remove(); return loppu(); } requestAnimationFrame(ruutuun); }; requestAnimationFrame(ruutuun);
}

// --- pelin vaihtuminen ---
const avaaUusi = ikkuna($('#dUusi')), avaaAset = ikkuna($('#dAset')), avaaVoitto = ikkuna($('#dVoitto'));
function aloita(kerralla, s = null) {
  sade++; clearInterval(keruu); keruu = 0; for (const d of document.querySelectorAll('dialog[open]')) d.close(); viesti(); valotPois(); if (T && !T.valmis && T.laskettu && (S[T.kerralla] || 0)) { S[T.kerralla].putki = 0; M.pane('tilastot', S); }
  if (s == null) { let j = M.hae('jono', []); if (!j.length) j = [...JAOT.keys()].sort(() => Math.random() - .5); s = JAOT[j.pop()]; M.pane('jono', j); } T = { S: jaa(s), jako: s, kerralla, siirrot: 0, aika: 0, vihjeet: 0, valmis: false }; his.length = 0; polku = null; jaaPoydalle(); tallenna();
}
function jaaPoydalle() { for (const e of K) { e.style.transition = 'none'; e.style.visibility = ''; e.classList.add('nurin'); e.style.transform = `translate(${mitta.pakka[0]}px,${mitta.pakka[1]}px)`; e.style.zIndex = 50; } P = []; void L.offsetWidth; for (const e of K) e.style.transition = ''; const j = new Map(); for (let r = 0, n = 0; r < 7; r++) for (let i = r; i < 7; i++) j.set(T.S.p[i][r], n++ * 24); asettele(c => j.get(c) || 0); aani('kortti'); }
const alusta = () => aloita(T.kerralla, T.jako), voitot = k => S[k]?.v ? `${S[k].v} ${S[k].v === 1 ? 'voitto' : 'voittoa'}` : '';
function uusiPeli() { $('#dVoitto').close(); $('#t1').textContent = voitot(1); $('#t3').textContent = voitot(3); $('#dUusi [data-sulje]').hidden = T.valmis; avaaUusi(); }
function asetukset() { $('#valinnat').replaceChildren(...VALINNAT.map(([k, t]) => luo('label', {}, t, luo('input', { type: 'checkbox', role: 'switch', id: 's-' + k, checked: A[k], onchange: e => { A[k] = e.target.checked; M.pane('asetukset', A); mittaa(); asettele(); } })))); const q = [1, 3].map(k => S[k] || uusiT()), n = q[0].n + q[1].n, v = q[0].v + q[1].v, paras = q.map(x => x.paras).filter(Boolean); $('#tilastot').replaceChildren(...[[n, 'Pelattu'], [v, 'Voitettu'], [n ? Math.round(v / n * 100) + ' %' : '–', 'Voitot'], [paras.length ? aika(Math.min(...paras)) : '–', 'Paras aika'], [q.map(x => x.siirrot).filter(Boolean).sort((a, b) => a - b)[0] || '–', 'Vähiten siirtoja'], [Math.max(q[0].pisin, q[1].pisin), 'Pisin putki']].map(ruutu)); avaaAset(); }
$('#bKumoa').onclick = kumoa; $('#bVihje').onclick = vihje; $('#bUusi').onclick = uusiPeli; $('#bAset').onclick = asetukset; $('#u1').onclick = () => aloita(1); $('#u3').onclick = () => aloita(3); $('#uSama').onclick = alusta; $('#wUusi').onclick = () => aloita(T.kerralla); $('#wVaihda').onclick = uusiPeli; $('#dVoitto').addEventListener('close', () => { if (T.valmis) for (const e of K) e.style.visibility = ''; });
addEventListener('keydown', e => { if ($('dialog[open]')) return; const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); kumoa(); } else if (e.ctrlKey || e.metaKey || e.altKey) return; else if (k === ' ' && !e.target.closest?.('button,a')) { e.preventDefault(); kaanna(); } else if (k === 'z' || k === 'u') kumoa(); else if (k === 'h') vihje(); });
setInterval(() => { if (!T || T.valmis || !T.siirrot || document.hidden || $('dialog[open]')) return; T.aika++; $('#kello').textContent = aika(T.aika); if (T.aika % 5 === 0) tallenna(); }, 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden && T) tallenna(); });
let koko = ''; new ResizeObserver(() => { const k = L.clientWidth + 'x' + L.clientHeight; if (k === koko || !L.isConnected) return; const eka = !koko; koko = k; if (eka) return; mittaa(); if (T && !raahaus) asettele(); }).observe(L); mittaa();
const vanha = M.hae('tila', null); if (vanha?.S?.p?.length === 7 && !vanha.valmis) { his.push(...vanha.his || []); delete vanha.his; T = vanha; asettele(); if (T.siirrot) tilanne(); } else aloita(vanha?.kerralla || 1);
globalThis.peli = { get T() { return T; }, get P() { return P; }, get mitta() { return mitta; }, get polku() { return polku; }, S, A, his, siirra, aloita, asettele, vihje, arvo, pinoon };
