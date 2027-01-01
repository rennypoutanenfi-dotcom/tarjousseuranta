// Mäkikarpaasin äänet: moottori soi koko ajon ajan, muut ovat lyhyitä tehosteita. Kaikki syntyy selaimessa, tiedostoja ei ole.
let ac = null, ulos, moot = null, paalla = true, kohinaa;
const nyt = () => ac.currentTime;
export const aanet = v => { paalla = v; if (ulos) ulos.gain.setTargetAtTime(v ? .5 : 0, nyt(), .03); };
// Selain sallii äänen vasta kosketuksen jälkeen, joten tätä kutsutaan painalluksista
export function herata() {
  try {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); ulos = ac.createGain(); ulos.gain.value = paalla ? .5 : 0; const k = ac.createDynamicsCompressor(); ulos.connect(k); k.connect(ac.destination); kohinaa = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = kohinaa.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch { ac = null; }
}
export const hiljaa = () => { if (ac?.state === 'running') ac.suspend().catch(() => {}); };
function savel(f, t, kesto, v, tyyppi = 'triangle', f2 = f) { const o = ac.createOscillator(), g = ac.createGain(), a = nyt() + t; o.type = tyyppi; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), a + kesto); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + .006); g.gain.exponentialRampToValueAtTime(.0008, a + kesto); o.connect(g); g.connect(ulos); o.start(a); o.stop(a + kesto + .02); }
function suhina(t, kesto, v, f, q = .8) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), a = nyt() + t; s.buffer = kohinaa; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(.0008, a + kesto); s.connect(b); b.connect(g); g.connect(ulos); s.start(a, Math.random() * .4); s.stop(a + kesto); }
let putki = 0, viime = 0;
const T = {
  kolikko() { const n = nyt(); putki = n - viime < .6 ? Math.min(putki + 1, 9) : 0; viime = n; const f = 880 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16][putki] / 12); savel(f, 0, .09, .16); savel(f * 1.5, .05, .2, .14); },
  bensa() { for (let i = 0; i < 4; i++) savel(190 + i * 60, i * .07, .12, .26, 'sine', 330 + i * 80); savel(780, .3, .3, .12); },
  bonus() { [523, 659, 784, 1047].forEach((f, i) => savel(f, i * .065, .24, .13)); },
  tomays(v = 5) { const k = Math.min(1, v / 9); savel(115, 0, .16, .5 * k, 'sine', 48); suhina(0, .12, .3 * k, 420); },
  kolari() { savel(170, 0, .4, .6, 'sine', 42); suhina(0, .35, .5, 900, .5); [660, 590, 495, 392].forEach((f, i) => savel(f, .35 + i * .15, .22, .1, 'square', f * .97)); },
  loppu() { [392, 330, 262].forEach((f, i) => savel(f, i * .17, .3, .14)); },
  osto() { suhina(0, .05, .4, 2600, 2); suhina(.07, .05, .4, 3000, 2); savel(1047, .12, .3, .14); savel(1568, .18, .4, .12); },
  nappi() { savel(420, 0, .05, .12, 'square', 300); }, ei() { savel(160, 0, .12, .16, 'square', 130); }, vahissa() { savel(990, 0, .07, .09, 'square'); savel(990, .13, .07, .09, 'square'); }
};
export const soita = (n, v) => { if (ac && paalla && ac.state === 'running') T[n](v); };
// kierrokset 0–1, kuorma 0–1; null sammuttaa moottorin
export function moottori(kierrokset, kuorma, matala = 1) {
  if (!ac) return; if (kierrokset == null) { if (moot) { moot.g.gain.setTargetAtTime(0, nyt(), .08); const m = moot; moot = null; setTimeout(() => { m.o.forEach(o => o.stop()); m.g.disconnect(); }, 500); } return; }
  if (!moot) { const g = ac.createGain(), b = ac.createBiquadFilter(), o = [['sawtooth', 0], ['square', -9], ['sawtooth', 11]].map(([t, d]) => { const x = ac.createOscillator(); x.type = t; x.detune.value = d; x.connect(b); x.start(); return x; }); b.type = 'lowpass'; b.Q.value = 1.2; g.gain.value = 0; b.connect(g); g.connect(ulos); moot = { o, g, b }; }
  const f = (38 + kierrokset * 105) * matala, n = nyt(); moot.o[0].frequency.setTargetAtTime(f, n, .05); moot.o[1].frequency.setTargetAtTime(f / 2, n, .05); moot.o[2].frequency.setTargetAtTime(f * 1.5, n, .05); moot.b.frequency.setTargetAtTime(260 + kierrokset * 900 + kuorma * 700, n, .06); moot.g.gain.setTargetAtTime(.05 + kuorma * .07 + kierrokset * .02, n, .07);
}
