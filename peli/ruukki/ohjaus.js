// Syötteet: näppäimet ja hiiri tietokoneella, kosketus puhelimella. lue() antaa pelille yhden kuvan ajan tilan.
const raja = (v, a, b) => v < a ? a : v > b ? b : v;
export class Ohjaus {
  constructor(o) { // o: {hud, sauva, napit, tauko, herkkyys, kosketus}
    this.o = o; this.k = new Set(); this.dx = this.dy = 0; this.ase = null; this.tuli = this.tahtaa = false; this.paalla = false; this.lukko = false; this.reuna = 0; this.sormet = new Map(); this.sx = this.sy = 0; this.pain = {}; this.lataa = this.hyppy = false; this.kyykky = false; this.kaytto = 0;
    addEventListener('keydown', e => { if (e.repeat || !this.paalla) return; const c = e.code; if (/^(Space|Arrow|Tab)/.test(c)) e.preventDefault(); this.k.add(c); if (/^Digit[1-3]$/.test(c)) this.ase = +c[5] - 1; if (c === 'KeyQ') this.kierra(-1); if (c === 'KeyR') this.lataa = true; if (c === 'Space') this.hyppy = true; if (c === 'KeyP' || c === 'Escape' && !this.lukko) o.tauko(); });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => { this.nollaa(); if (this.paalla) o.tauko(); });
    if (o.kosketus) this.sormin(); else this.hiirella();
  }
  kierra(d) { this.ase = ((this.o.nykyinen() + d) % 3 + 3) % 3; }
  nollaa() { this.k.clear(); this.tuli = this.tahtaa = this.lataa = this.hyppy = false; this.dx = this.dy = 0; this.sx = this.sy = 0; this.reuna = 0; this.kyykky = false; this.sormet.clear(); this.piirraSauva(); }
  aloita() { this.nollaa(); this.paalla = true; if (!this.o.kosketus) { const c = this.o.hud; try { const p = c.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } } }
  lopeta() { this.paalla = false; this.nollaa(); if (document.pointerLockElement) document.exitPointerLock(); }
  hiirella() {
    const c = this.o.hud; c.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === c; if (this.lukko && !l && this.paalla) { this.lukko = l; this.o.tauko(); } this.lukko = l; this.reuna = 0; });
    addEventListener('mousemove', e => { if (!this.paalla) return; this.dx += raja(e.movementX, -160, 160); this.dy += raja(e.movementY, -160, 160); if (!this.lukko) { const f = e.clientX / innerWidth; this.reuna = f < .07 ? -1 : f > .93 ? 1 : 0; } }); // ilman lukitusta hiiri kääntää, ja ikkunan reunassa kääntyminen jatkuu
    addEventListener('mousedown', e => { if (!this.paalla) return; if (e.target.closest?.('button')) return; if (!this.lukko && e.button === 0) { try { c.requestPointerLock?.()?.catch?.(() => { }); } catch { } } if (e.button === 0) this.tuli = true; if (e.button === 2) this.tahtaa = true; }); addEventListener('mouseup', e => { if (e.button === 0) this.tuli = false; if (e.button === 2) this.tahtaa = false; });
    addEventListener('wheel', e => { if (this.paalla && Math.abs(e.deltaY) > 2) { const t = performance.now(); if (t - (this.rt || 0) > 130) { this.rt = t; this.kierra(e.deltaY > 0 ? 1 : -1); } } }, { passive: true });
  }
  sormin() {
    const h = this.o.hud, n = this.o.napit; h.addEventListener('touchstart', e => { if (!e.target.closest('[data-valikko]')) e.preventDefault(); }, { passive: false }); // estää zoomauksen ja valinnan, mutta ei nielaise Tauko-napin painallusta
    h.addEventListener('pointerdown', e => { if (!this.paalla || e.target.closest('[data-valikko]')) return; e.preventDefault(); this.kaytto = performance.now(); const b = e.target.closest('[data-n]')?.dataset.n, s = { x: e.clientX, y: e.clientY, b, t: performance.now() }; try { h.setPointerCapture(e.pointerId); } catch { }
      if (!b && e.clientX < innerWidth * .42 && ![...this.sormet.values()].some(q => q.laji === 'sauva')) { s.laji = 'sauva'; s.x0 = e.clientX; s.y0 = e.clientY; } else s.laji = 'katse'; this.sormet.set(e.pointerId, s);
      if (b === 'tuli') this.tuli = true; else if (b === 'tahtaa') this.tahtaa = !this.tahtaa; else if (b === 'lataa') this.lataa = true; else if (b === 'hyppy') this.hyppy = true; else if (b === 'ase') this.kierra(1); else if (b === 'kyykky') this.kyykky = !this.kyykky; if (b) n[b]?.classList.add('p'); this.piirraSauva(); });
    h.addEventListener('pointermove', e => { const s = this.sormet.get(e.pointerId); if (!s) return; this.kaytto = performance.now(); if (s.laji === 'katse') { const d = e.clientX - s.x, q = e.clientY - s.y, v = Math.hypot(d, q), k = 1 + Math.min(.9, v * .035); this.dx += d * k * 2.6; this.dy += q * k * 2.2; } s.x = e.clientX; s.y = e.clientY; if (s.laji === 'sauva') { const R = 52, dx = s.x - s.x0, dy = s.y - s.y0, l = Math.hypot(dx, dy); if (l > R * 1.5) { s.x0 += dx * (1 - R * 1.5 / l); s.y0 += dy * (1 - R * 1.5 / l); } const m = Math.max(1, l / R), d = l < 7 ? 0 : 1; this.sx = dx / R / m * d; this.sy = dy / R / m * d; this.piirraSauva(); } });
    const ylos = e => { const s = this.sormet.get(e.pointerId); if (!s) return; this.sormet.delete(e.pointerId); if (s.laji === 'sauva') { this.sx = this.sy = 0; } if (s.b) { if (s.b === 'tuli' && ![...this.sormet.values()].some(q => q.b === 'tuli')) this.tuli = false; n[s.b]?.classList.remove('p'); } this.piirraSauva(); }; h.addEventListener('pointerup', ylos); h.addEventListener('pointercancel', ylos);
  }
  piirraSauva() { const s = [...this.sormet.values()].find(q => q.laji === 'sauva'), e = this.o.sauva; if (!e) return; e.classList.toggle('nay', !!s); if (s) { e.style.transform = `translate(${s.x0}px,${s.y0}px)`; e.firstElementChild.style.transform = `translate(${this.sx * 40}px,${this.sy * 40}px)`; } else { e.style.transform = ''; e.firstElementChild.style.transform = ''; } }
  lue(dt) {
    const k = this.k, on = (...l) => l.some(c => k.has(c)) ? 1 : 0, h = this.o.herkkyys() * (this.o.kosketus ? .0021 : .0021), sy = { eteen: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - this.sy, sivu: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + this.sx, juoksu: !!on('ShiftLeft', 'ShiftRight') || this.sy < -.86, hyppy: this.hyppy || !!on('Space'), kyykky: !!on('KeyC', 'ControlLeft') || this.kyykky, tuli: this.tuli, tahtaa: this.tahtaa, lataa: this.lataa, ase: this.ase, dyaw: -(this.dx * h) - this.reuna * 2.2 * dt, dpitch: -this.dy * h };
    if (this.kyykky && sy.hyppy) { this.kyykky = false; } this.dx = this.dy = 0; this.lataa = this.hyppy = false; this.ase = null; return sy;
  }
}
