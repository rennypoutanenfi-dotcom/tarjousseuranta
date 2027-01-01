// Sudokun käyttöliittymä: ruudukko, näppäimet, vihjeet, kello, tallennus ja tilastot
import { $, luo, muisti, aika, pvm, edellinen, siemen, rauhallinen, ikkuna } from '../yhteinen/apu.js';
import { TASOT, YKSIKOT, OMAT, NAAPURIT, ehdokkaat, yrita, vihje, PAIVAN_TASO, PAIVAN_SIEMEN } from './logiikka.js';
const M = muisti('sudoku'), A = { virheet: true, sama: true, siivous: true, numero: false, ...M.hae('asetukset', {}) }, VALINNAT = [['virheet', 'Näytä väärät numerot heti'], ['sama', 'Korosta samat numerot'], ['siivous', 'Poista turhat muistiinpanot'], ['numero', 'Valitse ensin numero, sitten ruutu']];
const nimi = id => TASOT.find(t => t.id === id).nimi, tyhja = () => ({ n: 0, yht: 0, paras: 0 });
let T = null, S = { ...M.hae('tilastot', {}) }, valittu = -1, muis = false, lukko = 0, tauko = false, kaynnissa = false, V = null, hae = 0; const his = [], tul = [], vara = {};

// --- ruudukko ja näppäimet ---
const ruudut = Array.from({ length: 81 }, (_, i) => { const n = luo('i', { 'aria-hidden': 'true' }, Array.from({ length: 9 }, (_, d) => luo('b', {}, String(d + 1)))), t = document.createTextNode(''), b = luo('button', { type: 'button', onclick: () => napautus(i) }, t, n); b.style.setProperty('--v', 0); return { b, t, n: [...n.children], i: n }; });
$('#lauta').append(...ruudut.map(r => r.b));
const nap = Array.from({ length: 9 }, (_, d) => luo('button', { type: 'button', onclick: () => numero(d + 1) }, String(d + 1), luo('small')));
$('#numerot').append(...nap, luo('button', { type: 'button', id: 'pyyhi', onclick: () => pyyhi() }, 'Pyyhi'));
const vaarin = i => T.v[i] && T.v[i] !== T.r[i], lukittu = i => T.a[i] > 0, tarkoitus = () => lukko || (valittu >= 0 && T.v[valittu]) || 0;

function piirra() {
  const d = tarkoitus(), omat = new Set(valittu >= 0 ? NAAPURIT[valittu] : []), h = V && V.l[V.i], al = new Set(h?.alue), ku = new Set(h?.solut), pois = new Map(h?.pois), eh = h?.pois && ehdokkaat(T.v);
  if (eh) for (const a of V.l.slice(0, V.i)) for (const [i, m] of a.pois) eh[i] &= ~m;
  $('#lauta').classList.toggle('vihjeessa', !!h); $('#lauta').classList.toggle('piilo', tauko); $('#peite')?.remove(); if (tauko) $('#lauta').append(luo('div', { id: 'peite' }, luo('h2', {}, 'Tauko'), luo('button', { class: 'paa', onclick: () => tauolle(false) }, 'Jatka')));
  ruudut.forEach((r, i) => {
    const v = T.v[i], vika = A.virheet && vaarin(i), c = []; if (lukittu(i)) c.push('annettu'); if (!h) { if (omat.has(i)) c.push('omat'); if (A.sama && d && v === d) c.push('sama'); if (i === valittu) c.push('valittu'); if (vika || V?.vika === i) c.push('vaara'); } else { if (al.has(i)) c.push('alue'); if (ku.has(i)) c.push('kuvio'); if (h.aseta?.[0] === i) c.push('kohde'); }
    r.b.className = c.join(' '); r.b.tabIndex = i === Math.max(0, valittu) ? 0 : -1; r.t.data = v || ''; const m = v ? 0 : eh && (ku.has(i) || pois.has(i)) ? eh[i] : T.m[i]; r.i.hidden = !m; if (m) r.n.forEach((b, n) => { b.className = (m >> n & 1 ? 'on' : '') + (pois.get(i) >> n & 1 ? ' pois' : !h && A.sama && d === n + 1 ? ' kor' : ''); });
    r.b.setAttribute('aria-label', `Rivi ${(i / 9 | 0) + 1}, sarake ${i % 9 + 1}, ${v ? v + (vika ? ', väärin' : lukittu(i) ? ', annettu' : '') : m ? 'muistiinpanot ' + r.n.flatMap((_, n) => m >> n & 1 ? n + 1 : []).join(' ') : 'tyhjä'}`);
  });
  nap.forEach((b, n) => { const j = 9 - T.v.filter((v, i) => v === n + 1 && !vaarin(i)).length; b.lastChild.textContent = j > 0 ? j : ''; b.classList.toggle('valmis', j < 1); b.setAttribute('aria-label', `${n + 1}, jäljellä ${Math.max(0, j)}`); if (A.numero) b.setAttribute('aria-pressed', String(lukko === n + 1)); else b.removeAttribute('aria-pressed'); });
  $('#numerot').classList.toggle('muis', muis); $('#mMuis').setAttribute('aria-pressed', String(muis)); $('#mKumoa').disabled = !his.length || T.valmis; $('#mTakaisin').disabled = !tul.length || T.valmis; $('#mVihje').disabled = T.valmis;
  $('#taso').textContent = T.pvm ? 'Päivän sudoku' : nimi(T.taso); $('#virheet').textContent = A.virheet ? `Virheitä ${T.virheet}` : ''; kelloon();
  $('#vihje').hidden = !V; $('#numerot').style.visibility = V ? 'hidden' : ''; if (V) { $('#vTeksti').textContent = V.teksti || h.teksti; $('#vSeur').textContent = V.nappi || (h.aseta ? `Aseta ${h.aseta[1]}` : 'Seuraava'); }
}
const kelloon = () => { $('#kello').textContent = aika(T.aika); }, tallenna = () => M.pane('tila', { ...T, his: his.slice(-60) });
const kuva = () => ({ v: [...T.v], m: [...T.m], s: valittu }), muistiin = () => { his.push(kuva()); if (his.length > 400) his.shift(); tul.length = 0; kaynnissa = true; };

// --- siirrot ---
function napautus(i) { if (tauko || T.valmis) return; if (V) suljeVihje(); if (A.numero && lukko && !lukittu(i)) { valittu = i; sijoita(lukko); return; } valittu = i; if (A.numero && T.v[i]) lukko = T.v[i]; piirra(); }
function numero(d) { if (tauko || T.valmis) return; if (A.numero) { lukko = lukko === d ? 0 : d; valittu = -1; piirra(); return; } sijoita(d); }
function sijoita(d) {
  const i = valittu; if (i < 0 || lukittu(i)) return piirra(); if (muis) { if (T.v[i]) return piirra(); muistiin(); T.m[i] ^= 1 << d - 1; piirra(); tallenna(); return; }
  if (T.v[i] === T.r[i] && A.virheet && T.v[i] !== d) return piirra(); muistiin(); if (T.v[i] === d) { T.v[i] = 0; piirra(); tallenna(); return; }
  T.v[i] = d; if (d !== T.r[i]) T.virheet++; else if (A.siivous) siivoa(i, d); T.m[i] = 0; piirra(); juhli(i); tallenna(); tarkista();
}
const siivoa = (i, d) => { for (const j of NAAPURIT[i]) T.m[j] &= ~(1 << d - 1); };
function pyyhi() { const i = valittu; if (tauko || T.valmis || i < 0 || lukittu(i) || !(T.v[i] || T.m[i])) return; muistiin(); T.v[i] = T.m[i] = 0; piirra(); tallenna(); }
function vaihda(a, b) { if (!a.length || T.valmis || tauko) return; if (V) suljeVihje(); b.push(kuva()); const k = a.pop(); T.v = k.v; T.m = k.m; valittu = k.s; piirra(); tallenna(); }
function juhli(i) { if (T.v[i] !== T.r[i] || rauhallinen()) return; for (const y of OMAT[i]) if (YKSIKOT[y].every(j => T.v[j] === T.r[j])) aalto(YKSIKOT[y], i); }
function aalto(l, i) { for (const j of l) { const b = ruudut[j].b; b.style.setProperty('--v', Math.abs((i / 9 | 0) - (j / 9 | 0)) + Math.abs(i % 9 - j % 9)); b.classList.add('aalto'); b.addEventListener('animationend', () => b.classList.remove('aalto'), { once: true }); } }
function tarkista() {
  if (T.v.includes(0)) return; const n = T.v.filter((_, i) => vaarin(i)).length; if (n) { if (!A.virheet) { V = { teksti: `Ruudukko on täynnä, mutta ${n === 1 ? 'yksi numero on' : n + ' numeroa on'} väärin.`, nappi: 'Näytä väärät', tee() { A.virheet = true; M.pane('asetukset', A); } }; piirra(); } return; }
  T.valmis = true; kaynnissa = false; const s = S[T.taso] ??= tyhja(), enn = !s.paras || T.aika < s.paras; s.n++; s.yht += T.aika; if (enn) s.paras = T.aika; if (T.pvm && S.paiva !== T.pvm) { S.putki = S.paiva === edellinen(T.pvm) ? (S.putki || 0) + 1 : 1; S.pisin = Math.max(S.pisin || 0, S.putki); S.paiva = T.pvm; S.aika = T.aika; } M.pane('tilastot', S); tallenna(); const v = valittu; valittu = -1; piirra(); if (!rauhallinen()) aalto([...Array(81).keys()], Math.max(0, v)); setTimeout(() => voitto(enn && s.n > 1), rauhallinen() ? 0 : 950);
}
function voitto(enn) { $('#voittoT').textContent = T.pvm ? `Päivän sudoku valmis. Putkesi on ${S.putki} ${S.putki === 1 ? 'päivä' : 'päivää'}.` : enn ? `Uusi ennätys tasolla ${nimi(T.taso).toLowerCase()}!` : `Taso ${nimi(T.taso).toLowerCase()} on nyt ratkaistu ${S[T.taso].n} ${S[T.taso].n === 1 ? 'kerran' : 'kertaa'}.`; $('#tulos').replaceChildren(...[[aika(T.aika), 'Aika'], [T.virheet, 'Virheitä'], [T.vihjeet, 'Vihjeitä']].map(([a, b]) => luo('div', {}, luo('b', {}, String(a)), luo('span', {}, b)))); $('#wUusi').textContent = `Uusi ${nimi(T.taso).toLowerCase()}`; avaaVoitto(); }

// --- vihjeet ---
function vihjeeseen() {
  if (tauko || T.valmis || V) return; const x = T.v.findIndex((_, i) => vaarin(i)); kaynnissa = true;
  if (x >= 0) { V = { vika: x, teksti: 'Tämä numero on väärin. Korjaa se ensin, niin voin auttaa eteenpäin.', nappi: 'Poista numero', tee() { muistiin(); T.v[x] = 0; } }; valittu = x; } else { const l = vihje(T.v); if (!l) return; T.vihjeet++; V = { l, i: 0 }; valittu = l[l.length - 1].aseta[0]; } piirra(); tallenna();
}
const suljeVihje = () => { V = null; piirra(); };
function seuraava() { const w = V, h = w.l?.[w.i]; if (w.tee) { V = null; w.tee(); piirra(); tallenna(); return; } if (!h.aseta) { w.i++; piirra(); return; } V = null; const [i, d] = h.aseta, e = muis; valittu = i; muis = false; sijoita(d); muis = e; piirra(); }

// --- pelin vaihtuminen ja tauko ---
const tauolle = t => { if (T.valmis || t === tauko) return; tauko = t; if (t && V) V = null; piirra(); if (!t) ruudut[Math.max(0, valittu)].b.focus({ preventScroll: true }); };
const hetki = () => new Promise(r => setTimeout(r));
async function luoPeli(taso, r) { let t = performance.now(); for (; ;) { const p = yrita(taso, r); if (p) return p; if (performance.now() - t > 14) { await hetki(); t = performance.now(); } } }
async function uusi(taso, p = null) {
  const oma = ++hae; for (const d of document.querySelectorAll('dialog[open]')) d.close(); const q = p ? await luoPeli(taso, siemen(PAIVAN_SIEMEN(p))) : vara[taso] || await luoPeli(taso, Math.random); if (oma !== hae) return; if (!p) delete vara[taso];
  T = { a: q.tehtava, v: [...q.tehtava], r: q.ratkaisu, m: Array(81).fill(0), taso, pvm: p, aika: 0, virheet: 0, vihjeet: 0, valmis: false }; his.length = tul.length = 0; valittu = -1; lukko = 0; V = null; tauko = kaynnissa = false; piirra(); tallenna(); M.pane('taso', taso); setTimeout(async () => { vara[taso] ||= await luoPeli(taso, Math.random); }, 400);
}
const avaaUusi = ikkuna($('#dUusi')), avaaVoitto = ikkuna($('#dVoitto')), avaaAset = ikkuna($('#dAset'));
function uusiPeli() {
  const t = pvm(), tehty = S.paiva === t, kesken = T && T.pvm === t && !T.valmis && T.v.some((v, i) => v !== T.a[i]); $('#dVoitto').close();
  $('#tasot').replaceChildren(luo('button', { class: 'paa', onclick: () => kesken ? $('#dUusi').close() : uusi(PAIVAN_TASO(t), t) }, 'Päivän sudoku', luo('small', {}, tehty ? `Ratkaistu ${aika(S.aika)}` : kesken ? 'Kesken' : nimi(PAIVAN_TASO(t)))), ...TASOT.map(q => luo('button', { onclick: () => uusi(q.id) }, q.nimi, luo('small', {}, S[q.id]?.n ? `Paras ${aika(S[q.id].paras)}` : ''))));
  $('#dUusi [data-sulje]').hidden = !T || T.valmis; avaaUusi();
}
function asetukset() {
  $('#valinnat').replaceChildren(...VALINNAT.map(([k, t]) => luo('label', {}, t, luo('input', { type: 'checkbox', role: 'switch', id: 's-' + k, checked: A[k], onchange: e => { A[k] = e.target.checked; lukko = 0; M.pane('asetukset', A); piirra(); } }))));
  $('#tilastot').replaceChildren(...TASOT.map(t => { const s = S[t.id] || tyhja(); return luo('tr', {}, luo('td', {}, t.nimi), luo('td', {}, String(s.n)), luo('td', {}, s.n ? aika(s.paras) : '–'), luo('td', {}, s.n ? aika(s.yht / s.n) : '–')); })); const voimassa = S.paiva === pvm() || S.paiva === edellinen(pvm()); $('#putki').textContent = S.paiva ? `Päivän sudokuja putkeen ${voimassa ? S.putki : 0}, pisin putki ${S.pisin}.` : 'Ratkaise päivän sudoku, niin putkesi alkaa.'; avaaAset();
}
$('#bUusi').onclick = uusiPeli; $('#bAset').onclick = asetukset; $('#bTauko').onclick = () => tauolle(!tauko); $('#mKumoa').onclick = () => vaihda(his, tul); $('#mTakaisin').onclick = () => vaihda(tul, his); $('#mMuis').onclick = () => { muis = !muis; piirra(); }; $('#mVihje').onclick = () => V ? suljeVihje() : vihjeeseen(); $('#vSeur').onclick = seuraava; $('#vSulje').onclick = suljeVihje; $('#wUusi').onclick = () => uusi(T.taso); $('#wTaso').onclick = uusiPeli;
$('#aTayta').onclick = () => { $('#dAset').close(); if (T.valmis) return; muistiin(); T.m = [...ehdokkaat(T.v)]; piirra(); tallenna(); };
$('#aAlusta').onclick = () => { $('#dAset').close(); Object.assign(T, { v: [...T.a], m: Array(81).fill(0), aika: 0, virheet: 0, vihjeet: 0, valmis: false }); his.length = tul.length = 0; valittu = -1; V = null; tauko = kaynnissa = false; piirra(); tallenna(); };
addEventListener('keydown', e => {
  if ($('dialog[open]') || e.altKey) return; const k = e.key.toLowerCase(), N = { arrowup: -9, arrowdown: 9, arrowleft: -1, arrowright: 1 }[k], d = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); return k === 'y' || e.shiftKey ? vaihda(tul, his) : vaihda(his, tul); } if (e.ctrlKey || e.metaKey) return;
  if (N) { e.preventDefault(); if (V) suljeVihje(); const r = valittu < 0 ? 0 : valittu, u = Math.abs(N) === 9 ? (r + N + 81) % 81 : (r / 9 | 0) * 9 + (r % 9 + N + 9) % 9; valittu = valittu < 0 ? 40 : u; piirra(); ruudut[valittu].b.focus(); } else if (d) { if (V) suljeVihje(); numero(+d[1]); } else if (k === 'backspace' || k === 'delete' || k === '0') { e.preventDefault(); pyyhi(); } else if (k === 'n') { muis = !muis; piirra(); } else if (k === 'h') $('#mVihje').click(); else if (k === 'p') tauolle(!tauko); else if (k === 'escape') { if (V) suljeVihje(); }
});
setInterval(() => { if (!T || !kaynnissa || tauko || T.valmis || document.hidden || $('dialog[open]')) return; T.aika++; kelloon(); if (T.aika % 5 === 0) tallenna(); }, 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden && T) tallenna(); });
const vanha = M.hae('tila', null); if (vanha?.r?.length === 81 && vanha.v?.length === 81 && !vanha.valmis) { his.push(...vanha.his || []); delete vanha.his; T = vanha; kaynnissa = T.aika > 0; piirra(); } else uusi(M.hae('taso', 'helppo'));
globalThis.peli = { get T() { return T; }, get V() { return V; }, get valittu() { return valittu; }, S, A, uusi, piirra };
