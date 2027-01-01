// Yhden ajon säännöt: keräily, bonukset, tasot ja loppuminen. Ei piirtoa, joten testien botti ajaa samaa peliä.
import { Maasto, TASOT, palkkio } from './maasto.js';
import { viritetty } from './kalusto.js';
import { uusi, askel, DT } from './fysiikka.js';
export class Ajo {
  constructor(auto, viritys, rata) { this.rata = rata; this.M = new Maasto(rata); this.A = viritetty(auto, viritys, rata); this.q = uusi(this.A, this.M); this.raha = 0; this.kolikot = 0; this.matka = 0; this.taso = 0; this.voltit = 0; this.ilmassa = 0; this.pisinIlma = 0; this.loppu = ''; this.hidas = 0; this.tap = []; this.i0 = 0; this.ker = 0; }
  bonus(nimi, n) { const r = Math.round(n * this.rata.raha / 5) * 5; this.raha += r; this.tap.push({ t: 'bonus', nimi, r }); }
  // Etenee dt sekuntia, tapahtumat kertyvät listaan tap
  eteen(dt, kaasu, jarru) {
    const q = this.q; for (this.ker += dt; this.ker >= DT; this.ker -= DT) { if (this.loppu) { this.ker = 0; break; } askel(q, kaasu, jarru); this.tarkista(DT); }
  }
  tarkista(dt) {
    const q = this.q; this.matka = Math.max(this.matka, q.x - 2); while (this.taso < TASOT.length && this.matka >= TASOT[this.taso]) { this.bonus(`Taso ${this.taso + 1}`, palkkio(this.taso)); this.taso++; }
    // Ilmalennot, voltit ja keuliminen
    if (!q.maassa && !q.runkoMaassa) { q.ilma += dt; q.kierto += q.w * dt; if (Math.abs(q.kierto) > 5.6) { const taakse = q.kierto > 0; q.kierto -= Math.sign(q.kierto) * Math.PI * 2; this.voltit++; this.bonus(taakse ? 'Takavoltti' : 'Etuvoltti', 250); } } else { if (q.ilma > .9) { this.pisinIlma = Math.max(this.pisinIlma, q.ilma); this.bonus('Ilmalento', 20 + Math.floor(q.ilma * 2) * 15); } if (q.ilma > .25) this.tap.push({ t: 'tomays', v: q.isku }); q.ilma = 0; q.kierto = 0; }
    if (q.p[0].maa && !q.p[1].maa && !q.runkoMaassa && q.vx > 2) { q.keula += dt; if (q.keula > 1.3) { this.bonus('Keuliminen', 30); q.keula = .3; } } else if (q.p[1].maa || q.runkoMaassa) q.keula = 0; q.runkoMaassa = false; q.isku *= .97;
    // Kolikot ja bensa
    const l = this.M.tavarat(q.x); while (this.i0 < l.length && l[this.i0].x < q.x - 12) this.i0++; const co = Math.cos(q.a), si = Math.sin(q.a), R = this.A.runko, W = -R[0][0], H = this.A.paa[1]; for (let i = this.i0; i < l.length && l[i].x < q.x + 12; i++) { const k = l[i]; if (k.otettu) continue; const dx = k.x - q.x, dy = k.y - q.y, lx = Math.abs(dx * co + dy * si), ly = -dx * si + dy * co; if (lx < W + .35 && ly < H + .5 && ly > -1.1 || k.t === 'b' && Math.abs(dx) < W && dy < 0 && dy > -3.5) { k.otettu = q.t; if (k.t === 'b') { q.bensa = 1; this.tap.push({ t: 'bensa', x: k.x, y: k.y }); } else { this.raha += k.a; this.kolikot++; this.tap.push({ t: 'kolikko', x: k.x, y: k.y, a: k.a }); } } }
    if (q.kolari) this.loppu = 'kolari'; else if (q.bensa <= 0) { this.hidas = Math.hypot(q.vx, q.vy) < .7 ? this.hidas + dt : 0; if (this.hidas > 1.2 || (this.kuiva = (this.kuiva || 0) + dt) > 12) this.loppu = 'bensa'; } else this.kuiva = 0; if (!(Math.abs(q.x) < 1e6 && Math.abs(q.y) < 1e6)) this.loppu = 'virhe';
  }
}
// Botti testeihin ja tallin taustalle: pitää nokan maaston suuntaisena ja peruuttaa, jos jää jumiin
export function botti(ajo, B) { const q = ajo.q, M = ajo.M; B.t = (B.t || 0) - 1 / 60; if (B.t > 0) return [0, 1]; if (!q.maassa) { const k = M.kalt(q.x + q.vx * .45), e = q.a + q.w * .4 - k; return e > .14 ? [0, 1] : e < -.14 ? [1, 0] : [0, 0]; } const e = q.a + q.w * .25 - M.kalt(q.x); B.j = Math.abs(q.vx) < .35 ? (B.j || 0) + 1 / 60 : 0; if (B.j > 2.2) { B.j = 0; B.t = 1.5; return [0, 1]; } return e > .42 ? [0, e > .75 ? .6 : 0] : [1, 0]; }
