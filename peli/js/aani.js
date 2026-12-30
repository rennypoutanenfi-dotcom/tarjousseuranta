// Moottori-, rengas- ja törmäysäänet syntetisoituna.
export class Aani {
  constructor() { this.paalla = true; }
  alusta() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(), g = this.m = c.createGain(); g.gain.value = this.paalla ? .5 : 0; g.connect(c.destination);
    const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; const mg = this.mg = c.createGain(); mg.gain.value = 0; lp.connect(mg).connect(g);
    this.o = [['sawtooth', 1, .5], ['square', .5, .35], ['sawtooth', 1.51, .18]].map(([t, k, v]) => { const o = c.createOscillator(), a = c.createGain(); o.type = t; a.gain.value = v; o.connect(a).connect(lp); o.start(); return [o, k]; });
    const s = this.s = c.createOscillator(), sg = this.sg = c.createGain(); s.type = 'sine'; sg.gain.value = 0; s.connect(sg).connect(g); s.start();
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.b = b;
    const n = (f, q, t) => { const x = c.createBufferSource(); x.buffer = b; x.loop = true; const y = c.createBiquadFilter(); y.type = t; y.frequency.value = f; y.Q.value = q; const z = c.createGain(); z.gain.value = 0; x.connect(y).connect(z).connect(g); x.start(); return [z, y]; }; this.ren = n(1150, 7, 'bandpass'); this.tuu = n(500, .4, 'lowpass');
  }
  vaimenna() { this.paalla = !this.paalla; if (this.m) this.m.gain.value = this.paalla ? .5 : 0; return this.paalla; }
  hiljaa() { if (!this.c) return; const t = this.c.currentTime; for (const g of [this.mg, this.sg, this.ren[0], this.tuu[0]]) g.gain.setTargetAtTime(0, t, .1); }
  paivita(a) {
    if (!this.c) return; const t = this.c.currentTime, v = Math.abs(a.vf), k = a.kaasu, S = (p, x, d = .05) => p.setTargetAtTime(x, t, d);
    const rajat = [0, 9, 16, 24, 33, 43, 200]; let i = 1; while (v > rajat[i] * 1.02) i++; const f = (v - rajat[i - 1]) / ((rajat[i] > 100 ? 70 : rajat[i]) - rajat[i - 1]), rpm = this.rpm = a.o.sahko ? 0 : 850 + (i === 1 ? 4300 * f : 1900 + 2700 * f) * (.72 + .28 * k) + (v < 1 ? k * 900 : 0); this.vaihde = i;
    if (a.o.sahko) { S(this.mg.gain, 0); S(this.s.frequency, 180 + v * 34); S(this.sg.gain, Math.min(.05, v * .004) * (.4 + k)); } else { S(this.sg.gain, 0); for (const [o, q] of this.o) S(o.frequency, rpm / 30 * q); S(this.lp.frequency, 260 + rpm * .13 + k * 700); S(this.mg.gain, .075 + k * .12); }
    S(this.ren[0].gain, a.pinta === 'asfaltti' ? a.luisto * .16 : 0); S(this.tuu[0].gain, Math.min(.16, v * v * .00012) + (a.pinta !== 'asfaltti' ? Math.min(.2, v * .018) : 0)); S(this.tuu[1].frequency, a.pinta === 'asfaltti' ? 420 + v * 9 : 240);
  }
  pamaus(x) { if (!this.c) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.b; f.type = 'lowpass'; f.frequency.value = 300 + x * 60; g.gain.value = Math.min(.8, x * .06); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .28); s.connect(f).connect(g).connect(this.m); s.start(0, Math.random() * .5, .3); }
  piippi(h, d = .12) { if (!this.c) return; const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = h; g.gain.value = .22; g.gain.exponentialRampToValueAtTime(.001, c.currentTime + d); o.connect(g).connect(this.m); o.start(); o.stop(c.currentTime + d); }
  torvi(p) { if (!this.c) return; if (p && !this.t) { const c = this.c, g = c.createGain(); g.gain.value = .12; g.connect(this.m); this.t = [g, ...[415, 523].map(f => { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(); return o; })]; } else if (!p && this.t) { this.t.slice(1).forEach(o => o.stop()); this.t = null; } }
}
