// Tinkiminen. Sama kone hoitaa myynnin asiakkaalle ja oston yksityiseltä: toisella osapuolella on salainen raja, ja jokainen puheenvuoro kuluttaa hänen kärsivällisyyttään.
import { PERSOONAT, MYYJA, KEINOVASTE } from './ihmistiedot.js';
const rajaa = (v, a, b) => v < a ? a : v > b ? b : v; export const pyor = h => { const p = h < 3000 ? 50 : h < 20000 ? 100 : h < 80000 ? 250 : 500; return Math.round(h / p) * p; }, eur = v => Math.round(v).toLocaleString('fi-FI') + ' €';
export const LISAT = { tankki: { nimi: 'Täysi tankki', hinta: 90 }, renkaat: { nimi: 'Talvirenkaat', hinta: 380 }, takuu: { nimi: '6 kk takuu', hinta: 290 } };
const ARVOSTUS = { tankki: { _: 120, kiire: 220, pihi: 160, ensi: 200, juttu: 180, unelmoija: 180 }, renkaat: { _: 380, perhe: 620, pihi: 560, yrittaja: 560, konkari: 560, ensi: 520, hieno: 260 }, takuu: { _: 330, epailija: 900, perhe: 620, hieno: 560, ensi: 480, konkari: 250, harrastaja: 120 } };

export class Kauppa {
  // o: {rooli:'myynti'|'osto', nimi, persoona, auto, pyynti, raja, viat:[{k,hinta}], vaihto:{auto,toive}, r}
  constructor(o) {
    Object.assign(this, { vaihto: null, viat: [], ...o }); const p = this.p = PERSOONAT[this.persoona] || PERSOONAT.konkari, my = this.myynti = this.rooli === 'myynti'; this.sg = my ? 1 : -1;
    this.malti = this.malti0 = my ? p.malti : Math.max(4, p.malti); this.mieli = 0; this.luotto = p.luotto; this.kaytetyt = new Set(); this.lisat = new Set(); this.vedotut = new Set(); this.tila = 'auki'; this.loki = []; this.kierros = 0; this.viim = false; this.kerrottu = false; this.hyvitys = this.vaihto ? pyor(this.vaihto.toive) : 0;
    this.tarj = my ? pyor(Math.min(this.pyynti * .985, this.raja * (1 - p.tinki * (.8 + .4 * this.r())))) : this.pyynti; this.sano(this.lause('tere'));
    if (my) { this.sano(this.vaihto ? `Tarjoan ${eur(this.tarj)}, jos saan vaihdossa ${eur(this.vaihto.toive)}.` : this.lause('vasta')); }
  }
  get teksti() { return this.myynti ? this.p : MYYJA; }
  lause(l) { const t = this.teksti[l]; return t[this.r() * t.length | 0].replace('{h}', eur(this.tarj)); }
  sano(t, kuka = 'he') { this.loki.push({ kuka, t }); return t; }
  // Raja elää mielialan mukaan. Pelaaja ei näe tätä lukua.
  get R() { return this.raja * (1 + this.sg * .045 * this.mieli); }
  get tunnelma() { return this.malti <= 1.2 || this.mieli < -.45 ? 'lähdössä' : this.mieli < -.12 ? 'ärtynyt' : this.mieli > .35 ? 'innostunut' : this.mieli > .1 ? 'hyvällä tuulella' : 'odottava'; }
  lopeta(tila) { this.tila = tila; this.sano(this.lause(tila === 'sopu' ? 'sopi' : 'lahti')); return this.tila; }
  // Hinta vaihtoautoineen: runsas hyvitys tuntuu asiakkaasta alennukselta
  teho(h, hyv = this.hyvitys) { return this.vaihto ? h + this.vaihto.toive - hyv : h; }
  tarjoa(h, hyv = this.hyvitys) {
    if (this.tila !== 'auki') return this.tila; h = Math.round(h); this.hyvitys = this.vaihto ? hyv : 0; this.sano(this.vaihto ? `${eur(h)}, ja autostasi hyvitän ${eur(hyv)}.` : this.myynti ? `Hinta on ${eur(h)}.` : `Tarjoan ${eur(h)}.`, 'mina'); const sg = this.sg, e = this.teho(h), R = this.R, ero = sg * (e - R) / R;
    if (sg * (e - this.tarj) <= 0) { this.hinta = h; return this.lopeta('sopu'); }
    if (ero <= 0 && (this.viim || this.r() < .2 + .55 * this.kierros / this.malti0 + -ero * 7 + this.mieli * .25)) { this.hinta = h; return this.lopeta('sopu'); }
    if (this.viim) return this.lopeta('poikki');
    this.kierros++; const paha = ero > .14; this.malti -= paha ? 1.7 : 1; if (paha) this.mieli = Math.max(-1, this.mieli - .22); if (ero > .45) this.malti -= 1.5;
    if (this.malti <= 0) { if (paha && this.mieli < -.4) return this.lopeta('poikki'); this.viim = true; this.tarj = pyor(this.R * (1 - sg * .012)); this.sano(this.lause('viim')); return this.tila; }
    const kohti = sg > 0 ? Math.min(e, R) : Math.max(e, R), uusi = this.tarj + (kohti - this.tarj) * this.p.anto * (1 + .4 * this.mieli) * (paha ? .45 : 1), q = pyor(uusi); this.tarj = sg > 0 ? Math.max(this.tarj, Math.min(q, h)) : Math.min(this.tarj, Math.max(q, h)); this.sano(this.lause(paha ? 'liikaa' : 'vasta')); return this.tila;
  }
  hyvaksy() { if (this.tila !== 'auki') return this.tila; this.hinta = this.vaihto ? this.tarj - this.vaihto.toive + this.hyvitys : this.tarj; if (this.vaihto) { this.hinta = this.tarj; this.hyvitys = this.vaihto.toive; } this.sano('Sovitaan niin.', 'mina'); return this.lopeta('sopu'); }
  keino(k, puhe) {
    if (this.tila !== 'auki' || this.kaytetyt.has(k)) return; this.kaytetyt.add(k); if (puhe) this.sano(puhe, 'mina'); let e = this.p.keinot[k] + (this.r() - .5) * .3;
    if (k === 'kunto' && this.myynti) { const v = this.viat; this.kerrottu = true; if (v.length) { this.sano('Kerron suoraan: ' + v.map(q => q.nimi.toLowerCase()).join(', ') + '.', 'mina'); this.raja -= v.reduce((s, q) => s + q.hinta, 0) * .55; this.luotto = Math.min(1, this.luotto + .35); this.mieli = Math.min(1, this.mieli + .15); this.sano('Arvostan, että kerroit.'); return true; } e += .15; }
    if (e > 0) { this.mieli = Math.min(1, this.mieli + e * .55); this.luotto = Math.min(1, this.luotto + e * .25); this.raja *= 1 + this.sg * e * .028; if (e > .45) this.malti += 1; } else { this.mieli = Math.max(-1, this.mieli + e * .45); this.malti -= .8; } this.sano(KEINOVASTE[k][e > 0 ? 0 : 1]); this.varmista(); return e > 0;
  }
  lisaa(l) { if (this.tila !== 'auki' || this.lisat.has(l) || !this.myynti) return; this.lisat.add(l); const a = ARVOSTUS[l], v = a[this.persoona] ?? a._; this.raja += v; this.mieli = Math.min(1, this.mieli + v / 3000); this.sano(LISAT[l].nimi + ' tulee kaupan päälle.', 'mina'); this.sano(v > 450 ? 'No sehän on hyvä lisä!' : v > 250 ? 'Se kelpaa.' : 'Ihan mukava, vaikka en sitä pyytänyt.'); }
  vetoa(k) { const v = this.viat.find(q => q.k === k); if (!v || this.vedotut.has(k) || this.tila !== 'auki' || this.myynti) return; this.vedotut.add(k); this.raja -= v.hinta * .75; this.tarj = pyor(Math.max(this.R, this.tarj - v.hinta * .55)); this.malti -= .4; this.sano(`${v.nimi}. Korjaus maksaa ${eur(v.hinta)}.`, 'mina'); this.sano(this.r() < .5 ? `Hmm, en huomannut tuota. Olkoon ${eur(this.tarj)}.` : `Olet oikeassa. Voin laskea: ${eur(this.tarj)}.`); this.varmista(); }
  eiVaihtoa() { if (!this.vaihto || this.tila !== 'auki') return; this.vaihto = null; this.hyvitys = 0; this.raja *= .965; this.mieli -= .1; this.sano('Vaihtoautoa en valitettavasti ota.', 'mina'); this.tarj = pyor(this.tarj * .97); this.sano(`Harmi. Sitten ${eur(this.tarj)}.`); }
  koeajo(piilo) { if (this.koeajettu || !this.myynti || this.tila !== 'auki') return; this.koeajettu = true; this.sano('Lähdetään koeajolle.', 'mina'); if (piilo.length) { this.raja -= piilo.reduce((s, v) => s + v.hinta, 0) * .9; this.mieli -= .25; this.luotto *= .6; this.sano(`Ajossa kuului kaikenlaista: ${piilo.map(v => v.nimi.toLowerCase()).join(', ')}. Se laskee hintaa.`); } else { this.raja *= 1.03; this.mieli = Math.min(1, this.mieli + .3); this.luotto = Math.min(1, this.luotto + .2); this.malti += 1; this.sano('Hyvinhän se kulkee! Pidän tästä.'); } }
  // Vapaa puhe: Claude arvioi sävyn (-1..1), kone päättää rahasta
  puhe(teksti, vastaus, savy) { savy = rajaa(+savy || 0, -1, 1); this.sano(teksti, 'mina'); this.mieli = rajaa(this.mieli + savy * .3, -1, 1); this.luotto = rajaa(this.luotto + savy * .12, 0, 1); this.puheita = (this.puheita || 0) + 1; if (this.puheita <= 5) this.raja *= 1 + this.sg * savy * .008; this.malti -= savy < -.2 ? 1 : .35; this.sano(vastaus); this.varmista(); }
  varmista() { if (this.malti <= 0 && !this.viim && this.tila === 'auki') { this.viim = true; this.tarj = pyor(this.R * (1 - this.sg * .012)); this.sano(this.lause('viim')); } }
}
