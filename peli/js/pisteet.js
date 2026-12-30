// Driftipisteet ilman grafiikkaa. Pisteitä kertyy luisukulman ja vauhdin mukaan. Ketju jatkuu, kun uusi luisu alkaa ennen kuin aika loppuu,
// ja kerroin kasvaa pitkästä luisusta, puolenvaihdoista ja porteista. Kova törmäys ja pyörähdys katkaisevat ketjun ja vievät puolet sen pisteistä.
export const RAJA = { kulma: 12, vauhti: 5.5, vara: 1.4, isku: 3.5, kerroin: 10 };
const ARVIOT = [[25000, 'Uskomaton drifti'], [10000, 'Mahtava drifti'], [4000, 'Upea drifti'], [1500, 'Hieno drifti'], [0, 'Drifti']];
export const arvio = p => ARVIOT.find(a => p >= a[0])[1];
export class Pisteet {
  constructor() { this.alusta(); }
  alusta() { this.yht = this.paras = 0; this.uusiKetju(); }
  uusiKetju() { this.ketju = this.kesto = this.vaihdot = this.portit = this.puoli = this.tauko = 0; this.paalla = false; }
  get kerroin() { return Math.min(RAJA.kerroin, 1 + Math.floor(this.kesto / 3) + this.vaihdot + this.portit); }
  get vara() { return this.ketju ? this.paalla ? 1 : Math.max(0, 1 - this.tauko / RAJA.vara) : 0; } // paljonko aikaa ketjulla on jäljellä, 0..1
  // Palauttaa tapahtuman: { t: 'pankki' | 'katkesi' | 'vaihto', p }
  paivita(dt, ajo) {
    const v = Math.hypot(ajo.vf, ajo.vl), k = ajo.kulma, ak = Math.abs(k); if (((ajo.isku || 0) > RAJA.isku || ajo.pyorahti) && this.ketju > 0) { this.ketju /= 2; return { t: 'katkesi', pyora: !!ajo.pyorahti, p: this.pankkiin()?.p || 0 }; }
    this.paalla = !ajo.ilmassa && !ajo.spin && ajo.vf > 0 && v > RAJA.vauhti && ak > RAJA.kulma; if (!this.paalla) { if (!this.ketju) return null; this.tauko += dt; return this.tauko > RAJA.vara ? this.pankkiin() : null; }
    this.tauko = 0; this.kesto += dt; this.ketju += Math.min(ak, 60) * v * .35 * this.kerroin * (ajo.pinta === 'asfaltti' ? 1 : .5) * dt; const s = Math.sign(k), oli = this.puoli; this.puoli = s; if (oli && oli !== s) { this.vaihdot++; return { t: 'vaihto', p: this.kerroin }; } return null;
  }
  portti() { this.portit++; const p = 300 * this.kerroin; this.ketju += p; return p; }
  pankkiin() { const p = Math.round(this.ketju); this.uusiKetju(); if (!p) return null; this.yht += p; this.paras = Math.max(this.paras, p); return { t: 'pankki', p }; }
}
