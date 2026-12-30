// Ohjaimet: näppäimet, kosketus, puhelimen kallistus ja peliohjain päätyvät samaan syötteeseen.
const $ = s => document.querySelector(s), rajaa = (v, a, b) => Math.max(a, Math.min(b, v)), D = 180 / Math.PI, KALL = 25; // KALL = kallistus, jolla ohjaus on ääriasennossa
const NAP = { KeyW: 'k', ArrowUp: 'k', KeyS: 'j', ArrowDown: 'j', KeyA: 'v', ArrowLeft: 'v', KeyD: 'o', ArrowRight: 'o', Space: 'h' };

export class Ohjaimet {
  constructor(muisti, p) { // p: { ajossa(), viesti() }
    this.muisti = muisti; this.p = p; this.nap = {}; this.kos = { k: 0, j: 0, h: 0, v: 0, o: 0 }; this.sy = { kaasu: 0, jarru: 0, ohj: 0, kasi: false, anaOhj: false, anaPol: false };
    this.tapa = muisti.hae('ohjaus', null) || (muisti.hae('ajo', {}).kosketus === 'napit' ? 'napit' : 'kallistus'); this.nolla = muisti.hae('kallnolla', 0); this.kosketus(); this.kallistus(); this.asettele();
    addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const n = NAP[e.code]; if (n && p.ajossa()) { this.nap[n] = 1; e.preventDefault(); } });
    addEventListener('keyup', e => { const n = NAP[e.code]; if (n) this.nap[n] = 0; }); for (const t of ['blur', 'pagehide']) addEventListener(t, () => this.vapauta()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.vapauta(); });
  }
  vapauta() { for (const k in this.nap) this.nap[k] = 0; for (const k in this.kos) this.kos[k] = 0; document.querySelectorAll('#kosketus .p').forEach(b => b.classList.remove('p')); this.naytaKaasu(); }
  naytaKaasu() { $('#kaa i').style.transform = `scaleY(${this.kos.k})`; }
  lue() {
    const { nap: n, kos: k, sy: s } = this; s.kaasu = n.k ? 1 : k.k; s.jarru = n.j || k.j ? 1 : 0; s.ohj = (n.o || k.o ? 1 : 0) - (n.v || k.v ? 1 : 0); s.kasi = !!(n.h || k.h); s.anaOhj = false; s.anaPol = !n.k && k.k > 0 && k.k < 1; if (!s.ohj && this.kallPaalla() && this.kall.u) { s.ohj = this.kall.u; s.anaOhj = true; }
    const g = navigator.getGamepads?.()[0]; if (g) { const x = g.axes[0] || 0, a = g.buttons[7]?.value || 0, b = g.buttons[6]?.value || 0; if (Math.abs(x) > .08 && !s.ohj) { s.ohj = Math.sign(x) * (Math.abs(x) - .08) / .92; s.anaOhj = true; } if (a > .02 || b > .02) { s.anaPol = !s.kaasu && !s.jarru; s.kaasu = Math.max(s.kaasu, a); s.jarru = Math.max(s.jarru, b); } s.kasi ||= !!g.buttons[0]?.pressed; }
    return s;
  }
  // --- kosketus: jokaisella sormella oma osoittimensa, joten kaikkea voi painaa yhtä aikaa ---
  kosketus() {
    for (const [id, k] of [['vas', 'v'], ['oik', 'o'], ['kas', 'h'], ['kaa', 'k'], ['jar', 'j']]) {
      const b = $('#' + id); let sormi = null, y0 = 0; b.addEventListener('pointerdown', e => { e.preventDefault(); if (sormi !== null) return; sormi = e.pointerId; try { b.setPointerCapture(sormi); } catch { } b.classList.add('p'); this.kos[k] = 1; y0 = e.clientY; if (k === 'k') this.naytaKaasu(); });
      if (k === 'k') b.addEventListener('pointermove', e => { if (e.pointerId !== sormi) return; if (e.clientY < y0) y0 = e.clientY; this.kos.k = 1 - rajaa((e.clientY - y0 - 10) / 80, 0, .8); this.naytaKaasu(); }); // painallus on täysi kaasu, sormen liu'utus alaspäin keventää sitä
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => { if (e.pointerId !== sormi) return; sormi = null; b.classList.remove('p'); this.kos[k] = 0; if (k === 'k') this.naytaKaasu(); });
    }
    for (const t of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(t, e => { if (this.p.ajossa()) e.preventDefault(); }); $('#hud').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  }
  // --- kallistusohjaus: puhelin on ratti. Kulma lasketaan painovoiman suunnasta näytön koordinaatistossa, joten se toimii pysty- ja vaaka-asennossa ---
  kallistus() {
    const K = this.kall = { u: 0, aste: 0, raaka: 0, t: -1e9, lupa: null, tila: '', luvat: null };
    if (!document.body.classList.contains('kosk')) return;
    addEventListener('deviceorientation', e => {
      if (e.beta == null || e.gamma == null) return; const b = e.beta / D, g = e.gamma / D, th = (screen.orientation?.angle ?? window.orientation ?? 0) / D, ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b), sx = ux * Math.cos(th) - uy * Math.sin(th);
      const nyt = performance.now(), raaka = Math.asin(rajaa(-sx, -1, 1)) * D, vali = nyt - K.t; K.raaka = vali > 500 ? raaka : K.raaka + (raaka - K.raaka) * Math.min(1, vali / 45); K.t = nyt; K.aste = K.raaka - this.nolla; const m = Math.max(0, Math.abs(K.aste) - 1.5) / (KALL - 1.5); K.u = Math.sign(K.aste) * Math.min(1, m);
      if (K.tila !== 'ok') { K.tila = 'ok'; this.asettele(); }
    });
    Promise.resolve(globalThis.claude?.use?.('permissions')).then(async l => { if (!l) return; K.luvat = l; K.lupa = await l.state('motion'); }).catch(() => { });
    $('#keskita').onclick = e => { e.currentTarget.blur(); this.nolla = rajaa(K.raaka, -40, 40); this.muisti.pane('kallnolla', this.nolla); this.p.viesti('', 'Tämä asento on nyt suoraan eteenpäin'); };
  }
  kallPaalla() { return this.tapa === 'kallistus' && this.kall.tila === 'ok'; }
  vaihdaTapa() { this.tapa = this.tapa === 'kallistus' ? 'napit' : 'kallistus'; this.muisti.pane('ohjaus', this.tapa); this.asettele(); this.pyydaKallistus(); return this.tapa; }
  // Kutsutaan napin painalluksesta, koska selain kysyy anturiluvan vain silloin
  async pyydaKallistus() {
    const K = this.kall; if (!document.body.classList.contains('kosk') || this.tapa !== 'kallistus' || K.tila === 'ok' || K.kesken) return; K.kesken = true; const eiToimi = s => { K.tila = 'ei'; this.asettele(); this.p.viesti('Kallistus ei ole käytössä', s, 6000); };
    try {
      if (K.luvat && K.lupa !== 'granted' && K.lupa !== 'unavailable') { await K.luvat.request(['motion']); K.lupa = await K.luvat.state('motion'); }
      const kysy = globalThis.DeviceOrientationEvent?.requestPermission; if (kysy && await kysy.call(DeviceOrientationEvent) !== 'granted') { eiToimi('Lupa puuttuu. Ohjaa nuolilla tai salli liikeanturit'); return; }
      await new Promise(r => setTimeout(r, 1500)); if (K.tila !== 'ok') eiToimi('Avaa peli puhelimen selaimessa. Siihen asti ohjaat nuolilla');
    } catch { eiToimi('Avaa peli puhelimen selaimessa. Siihen asti ohjaat nuolilla'); } finally { K.kesken = false; }
  }
  asettele() { const k = this.kallPaalla(), koti = $(k ? '#kv' : '#ko'); if ($('#jar').parentNode !== koti) koti.append($('#jar'), $('#kas')); $('#kosketus').classList.toggle('kallis', k); } // kallistuksessa jarru on vasemmalla ja kaasu oikealla peukalolla
  paivita() { if (!this.kallPaalla()) return; if (performance.now() - this.kall.t > 5000) { this.kall.tila = 'ei'; this.kall.u = 0; this.asettele(); } else $('#kallm i').style.transform = `translateX(${(rajaa(this.kall.aste / KALL, -1, 1) * 62).toFixed(1)}px)`; }
}
