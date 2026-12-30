// Moottori-, rengas- ja törmäysäänet syntetisoituna.
export class Aani {
  constructor() { this.paalla = true; }
  alusta() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(), g = this.m = c.createGain(); g.gain.value = this.paalla ? .5 : 0; g.connect(c.destination);
    const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; const mg = this.mg = c.createGain(); mg.gain.value = 0; lp.connect(mg).connect(g);
    this.o = [['sawtooth', 1, .5], ['square', .5, .35], ['sawtooth', 1.51, .18]].map(([t, k, v]) => { const o = c.createOscillator(), a = c.createGain(); o.type = t; a.gain.value = v; o.connect(a).connect(lp); o.start(); return [o, k]; });
    const s = this.s = c.createOscillator(), sg = this.sg = c.createGain(); s.type = 'sine'; sg.gain.value = 0; s.connect(sg).connect(g); s.start();
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.b = b;
    const n = (f, q, t) => { const x = c.createBufferSource(); x.buffer = b; x.loop = true; const y = c.createBiquadFilter(); y.type = t; y.frequency.value = f; y.Q.value = q; const z = c.createGain(); z.gain.value = 0; x.connect(y).connect(z).connect(g); x.start(); return [z, y]; }; this.ren = n(1150, 7, 'bandpass'); this.tuu = n(500, .4, 'lowpass'); const ah = this.ahd = c.createOscillator(), ag = this.ahg = c.createGain(); ah.type = 'sine'; ag.gain.value = 0; ah.connect(ag).connect(g); ah.start(); this.et = 0;
  }
  vaimenna() { this.paalla = !this.paalla; if (this.m) this.m.gain.value = this.paalla ? .5 : 0; return this.paalla; }
  hiljaa() { if (!this.c) return; const t = this.c.currentTime; for (const g of [this.mg, this.sg, this.ahg, this.ren[0], this.tuu[0]]) g.gain.setTargetAtTime(0, t, .1); }
  paivita(a) {
    if (!this.c) return; const t = this.c.currentTime, v = Math.hypot(a.vf, a.vl), k = a.kaasu * a.tcs, S = (p, x, d = .05) => p.setTargetAtTime(x, t, d), rpm = this.rpm = a.rpm, asf = a.pinta === 'asfaltti'; let sora = 0; for (const p of a.p) if (p.pinta !== 'asfaltti') sora += p.teho;
    if (a.o.sahko) { S(this.mg.gain, 0); S(this.s.frequency, 160 + a.w * 1.5, .03); S(this.sg.gain, Math.min(.05, a.w * .0002) * (.35 + k)); } else { const d = a.o.tyyppi === 'diesel' ? 1.25 : 1; S(this.s.frequency, 260 + a.w * 1.9, .02); S(this.sg.gain, a.asetus.sekv && v > 2 ? Math.min(.022, v * .0008) * (.4 + k) : 0); for (const [o, q] of this.o) S(o.frequency, rpm / 30 * q * d, .025); S(this.lp.frequency, 240 + rpm * .13 + k * 800); S(this.mg.gain, (.07 + k * .13) * (a.vaihtoT > 0 ? .35 : a.rajoitin ? .45 : 1), .02); }
    if (a.o.moottori.ahdin) { S(this.ahd.frequency, 2600 + a.turbo * 4200, .08); S(this.ahg.gain, a.turbo * a.turbo * k * .012); if (this.et > .55 && a.turbo < this.et - .04 && k < .1 && !this.pih) { this.pih = 1; this.suhina(.09, 2600, .22); } if (k > .4) this.pih = 0; this.et = a.turbo; } else S(this.ahg.gain, 0);
    if (a.vaihtui) { if (!a.o.sahko) { if (a.asetus.sekv) { this.suhina(.3, 1900, .035); this.suhina(.22, a.vaihtui > 0 ? 300 : 520, a.kaasu > .6 ? .11 : .06); } else this.suhina(.12, 420, .07); } a.vaihtui = 0; }
    S(this.ren[0].gain, a.asetus.keli === 'kuiva' ? a.luisto * .17 : a.luisto * .05); S(this.ren[1].frequency, 900 + Math.min(420, v * 14)); S(this.tuu[0].gain, Math.min(.17, v * v * .00012) + (asf ? 0 : Math.min(.2, v * .016)) + Math.min(.16, sora / 160000)); S(this.tuu[1].frequency, asf ? 420 + v * 9 : 260);
  }
  suhina(g0, f0, d) { const c = this.c, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.b; f.type = 'bandpass'; f.frequency.value = f0; g.gain.value = g0; g.gain.exponentialRampToValueAtTime(.001, c.currentTime + d); s.connect(f).connect(g).connect(this.m); s.start(0, Math.random() * .5, d); }
  pamaus(x) { if (!this.c) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.b; f.type = 'lowpass'; f.frequency.value = 300 + x * 60; g.gain.value = Math.min(.8, x * .06); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .28); s.connect(f).connect(g).connect(this.m); s.start(0, Math.random() * .5, .3); }
  piippi(h, d = .12) { if (!this.c) return; const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = h; g.gain.value = .22; g.gain.exponentialRampToValueAtTime(.001, c.currentTime + d); o.connect(g).connect(this.m); o.start(); o.stop(c.currentTime + d); }
  torvi(p) { if (!this.c) return; if (p && !this.t) { const c = this.c, g = c.createGain(); g.gain.value = .12; g.connect(this.m); this.t = [g, ...[415, 523].map(f => { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(); return o; })]; } else if (!p && this.t) { this.t.slice(1).forEach(o => o.stop()); this.t = null; } }
}
