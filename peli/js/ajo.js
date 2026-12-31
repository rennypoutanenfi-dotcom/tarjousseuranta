// Driftimalli. Pelkkä data (ei grafiikkaa), kiinteä askel, sama syöte antaa aina saman tuloksen. Kaikki autot käyttävät samoja arvoja (AUTO).
// Merkit: f = eteen, r = oikealle, kulmanopeus r > 0 kääntää oikealle, yaw pienenee oikealle. SI-yksiköt.
// Idea: auto liikkuu nopeusvektorinsa suuntaan ja keula osoittaa luisukulman verran sivuun (oikealle +). Luisussa kaasu kasvattaa kulmaa,
// kaasun nosto ja vastaohjaus pienentävät sitä, ja liian suuri kulma pyöräyttää auton. Kulma ja kaasu määräävät kaarteen jyrkkyyden ja vauhdin.
export const VAUHTI = 1.1, G = 9.81; const OSIA = 4, AS = Math.PI / 180, rajaa = (v, a, b) => v < a ? a : v > b ? b : v, peh = (a, b, x) => { x = rajaa((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const taulu = t => x => { for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, b] = t[i - 1], [c, d] = t[i]; return b + (d - b) * (x - a) / (c - a); } return t[t.length - 1][1]; };

// Yksi yhteinen auto: vain ulkokuori vaihtuu
const M0 = 1350, KJ = 38500;
export const AUTO = Object.freeze({ massa: M0, WB: 2.62, raide: 1.54, R: .32, h: .5, k: KJ, c: 2900, arb: KJ * .7, Ix: 560, Iy: 1950, vmax: 62, puna: 775, tyhja: 95, huiput: [13, 21, 30, 40, 51, 66] }); // huiput = vaihteiden huippunopeudet (m/s)
// Driftin säädöt: kulmat asteina, nopeudet astetta sekunnissa (auton aikaa). Taulukot kertovat, kuinka nopeasti luisukulma muuttuu eri kulmilla.
export const DR = {
  kasvu: taulu([[0, 0], [6, 0], [12, 13], [20, 18], [45, 20], [55, 36], [65, 64], [80, 120]]), // täysi kaasu, ohjaus keskellä: kulma kasvaa itsestään, lopuksi kiihtyen
  nosto: taulu([[0, 30], [15, 60], [45, 60], [60, 57], [80, 42]]),   // kuinka paljon kaasun nosto pienentää kulmaa
  vasta: taulu([[0, 85], [40, 85], [60, 64], [80, 40]]),             // täysi vastaohjaus; teho heikkenee suurilla kulmilla
  sisaan: taulu([[0, 66], [15, 50], [28, 38], [80, 38]]),            // täysi ohjaus luisun suuntaan kasvattaa kulmaa
  kasi: 38,                  // käsijarru kasvattaa kulmaa
  hitaus: 7,                 // kuinka nopeasti kiertyminen seuraa pyyntöä (1/s): pienempi on raskaampi
  pyora: 80,                 // tästä kulmasta autoa ei enää saa kiinni
  jousi: 10,                 // kuinka tiukasti kori seuraa kulkusuuntaa pidossa (1/s)
  linja: .6,                 // kuinka paljon ohjaus kiristää tai loiventaa kaarretta suoraan
  sivu: taulu([[0, 0], [10, 3.2], [20, 6], [32, 8.6], [52, 10], [75, 7], [100, 0], [180, 0]]),     // sivukiihtyvyys kulman mukaan (m/s²)
  hidas: taulu([[0, 0], [10, 1.6], [20, 5.2], [32, 7.6], [52, 8.4], [90, 10], [140, 6], [180, 5]])        // luisun jarrutus kulman mukaan (m/s²)
};
const PINTA = { asfaltti: [1, 1, 0], sora: [.82, .85, .5], maa: [.72, .75, 1.1] }; // pito, veto, vierintä
const PAINOT = [[1 / 3, 2.6], [2 / 3, 1.8], [1, .8]]; // maakosketuksen näytteet: osuus matkasta, paino
const pyora = () => ({ w: 0, N: 0, komp: 0, g: null, teho: 0, maassa: true, pinta: 'asfaltti', et: -1 });

// Suorituskyvyn kertoimet: Nummela-ajoissa kaikki ovat ykkösiä, Kauppakarpaasissa ne tulevat auton tehosta ja virityksistä
export const VAKIO = Object.freeze({ teho: 1, veto: 1, vmax: 1, pito: 1, jarru: 1 });

export class Ajo {
  constructor(maailma) { this.m = maailma; this.o = AUTO; this.suor = VAKIO; this.p = [0, 1, 2, 3].map(pyora); this.x = this.z = this.y = this.yaw = 0; this.nolla(); }
  nolla() {
    this.vx = this.vz = this.vy = this.r = this.vf = this.vl = this.beta = 0; this.ohj = this.u = this.kaasu = this.jarru = this.kasiv = 0;
    this.irti = false; this.irtiT = this.spin = this.kier = this.tv = 0; this.al = 0; this.syT = 0; this.dr = 0; // irti = perä luistaa, spin = pyörähdyksen suunta, tv = luisukulman muutosnopeus (rad/s)
    this.kall = this.keik = this.vkall = this.vkeik = this.ax = this.ay = this.isku = this.luisto = 0; this.vaihde = 1; this.vaihtoOd = 0; this.w = AUTO.tyhja; this.turbo = 0; this.vaihtoT = 0; this.rajoitin = false; this.pakkoT = 0;
    this.a = { tie: null, et: 99, pinta: 'maa' }; this.pinta = 'asfaltti'; this.ilmassa = false; for (const p of this.p) Object.assign(p, pyora());
  }
  aseta(x, z, yaw, y) { this.x = x; this.z = z; this.yaw = yaw; this.nolla(); this.y = this.m.alla(x, z, y ?? 1e3, {}).y; }
  get rpm() { return this.w * 30 / Math.PI; }
  get kulma() { return Math.hypot(this.vf, this.vl) > 1.5 ? Math.atan2(-this.vl, this.vf) / AS : 0; } // luisukulma asteina, + = keula oikealla, pyörähdyksessä yli 90

  // s: {kaasu, jarru 0..1, ohj -1..1 (oikea +), kasi, anaOhj, anaPol}. Näppäin 0/1 pehmenee polkimen ja ratin liikkeeksi.
  syote(dt, s) {
    let ka = s.kaasu, ja = s.jarru; if (this.vaihde > 0 && ja > .1 && ka < .1 && this.vf < .5) { this.pakkoT += dt; if (this.pakkoT > .12) this.vaihde = -1; } else if (this.vaihde < 0 && ka > .1 && ja < .1 && this.vf > -.6) this.vaihde = 1; else this.pakkoT = 0; if (this.vaihde < 0) [ka, ja] = [ja, ka];
    const kohti = (x, t, ylos, alas) => t > x ? Math.min(t, x + dt * ylos) : Math.max(t, x - dt * alas); this.kaasu = kohti(this.kaasu, ka, s.anaPol ? 12 : 7, 9); this.jarru = kohti(this.jarru, ja, 8, 12); this.kasiv = kohti(this.kasiv, s.kasi ? 1 : 0, 16, 9);
    const n = s.anaOhj ? 14 : !s.ohj ? 9 : s.ohj * this.u < 0 ? 15 : 8.5; this.u += rajaa(s.ohj - this.u, -dt * n, dt * n); if (Math.abs(this.u) < 1e-4) this.u = 0;
  }
  // Milloin perä irtoaa, milloin pito palaa ja milloin auto pyörähtää
  drifti(T, v) {
    const u = this.u, au = Math.abs(u), k = this.kulma, ak = Math.abs(k), kasi = this.kasiv > .4, tv = this.tv / AS;
    if (this.spin) { // pyörähdys kestää, kunnes vauhti loppuu tai auto on kiertänyt ympäri takaisin kulkusuuntaan
      this.kier += Math.abs(tv) * T; if (v < 3 || (this.kier > 200 && ak < 30)) { this.spin = 0; this.irti = false; } return;
    }
    if (!this.irti) { // kaasu ja pidetty ohjaus lähettävät perän liikkeelle, kovassa vauhdissa vasta pidempi pito
      this.syT = this.kaasu > .6 && au > .55 && v > 5.5 ? this.syT + T : Math.max(0, this.syT - 3 * T); if (this.ilmassa || v < 4) this.syT = 0; else if ((kasi && au > .15) || this.syT > .2 + .5 * peh(16, 36, v)) { this.irti = true; this.syT = 0; this.irtiT = 0; }
    } else if ((this.irtiT += T) < .25 && v > 3.2) return; else if (v < 3.2 || (ak < 6 && Math.abs(tv) < 35 && !(au > .3 && (this.kaasu > .3 || kasi)))) this.irti = false;
    else if (ak > DR.pyora) { this.spin = Math.sign(k); this.kier = 0; this.pyorahti = true; }
  }
  // Luisukulman muutosnopeus (astetta/s), johon kaasu, ohjaus ja käsijarru auton vievät
  kiertyma(th, v) {
    const k = th / AS, ak = Math.abs(k), sg = Math.sign(k); if (this.spin) return this.spin * Math.min(190, 70 + 7 * v);
    const u = this.u, kasi = this.kasiv, luja = Math.max(this.kaasu, kasi), q = peh(-7, 7, k * Math.sign(u)), ohjaus = u * (DR.vasta(ak) * (1 - q) + DR.sisaan(ak) * q); // q = 1, kun ohjaus on luisun suuntaan, 0 = vastaohjaus
    const suunta = ak > 6 || !u ? sg : Math.sign(u); // luisun alussa suunnan antaa ohjaus, ei lähes nollan suuruinen kulma
    return sg * (DR.kasvu(ak) - DR.nosto(ak) * (1 - luja) * Math.min(1, ak / 3) - Math.max(0, ak - 45) * 9 * (1 - peh(8.5, 12, v))) + ohjaus + suunta * DR.kasi * kasi; // hitaassa vauhdissa kulma rajoittuu: donitsit
  }

  askel(dt, s) {
    this.syote(dt, s); const o = AUTO, T = dt * VAUHTI, h = T / OSIA, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), d0 = o.WB / 2, t2 = o.raide / 2, m = this.m;
    const al = m.alla(this.x, this.z, this.y + .3, this.a); if (al.pinta === 'maa' && m.paallyste?.(this.x, this.z)) al.pinta = 'asfaltti'; this.pinta = al.pinta; const q = this.q ||= {};
    for (let i = 0; i < 4; i++) { const p = this.p[i], L = i < 2 ? d0 : -d0, S = i & 1 ? t2 : -t2, X = this.x + fx * L - fz * S, Z = this.z + fz * L + fx * S, yb = Math.max(p.g ?? -1e9, this.y), e = m.alla(X, Z, yb - 1.05, q); p.pinta = e.pinta === 'maa' && m.paallyste?.(X, Z) ? 'asfaltti' : e.pinta; p.et = e.et; const ey = e.y, gy = Math.min(this.tasoitus(X, Z, yb, ey), yb + .55); this.reuna(X, Z, yb, ey); if (p.g == null || Math.abs(gy - p.g) > 3) p.g = gy; p.g0 = p.g; p.gt = p.g + (gy - p.g) * Math.min(1, T * 28); }
    this.sf = rajaa((this.p[0].g + this.p[1].g - this.p[2].g - this.p[3].g) / (2 * o.WB), -.5, .5); this.sr = rajaa((this.p[1].g + this.p[3].g - this.p[0].g - this.p[2].g) / (2 * o.raide), -.5, .5);
    let pito = 0, veto = 0, vier = 0; for (const p of this.p) { const a = PINTA[p.pinta]; pito += a[0] / 4; veto += a[1] / 4; vier += a[2] / 4; } const v0 = Math.hypot(this.vx, this.vz); if (!this.ilmassa) this.drifti(T, v0);
    for (let j = 0; j < OSIA; j++) { for (const p of this.p) p.g = p.g0 + (p.gt - p.g0) * (j + 1) / OSIA; this.osa(h, pito, veto, vier); }
    this.ilmassa = !this.p.some(p => p.maassa); this.renkaat(T, pito);
    if (Math.hypot(this.vf, this.vl) < .2 && this.kaasu < .03 && !this.ilmassa && Math.abs(this.sf) < .42) this.vx = this.vz = this.r = this.vf = this.vl = this.beta = this.tv = 0; // pysähtynyt auto pysyy paikallaan
    if (this.x < m.x0 + 25 || this.x > m.x1 - 25 || this.z < m.z0 + 25 || this.z > m.z1 - 25) { this.x = rajaa(this.x, m.x0 + 25, m.x1 - 25); this.z = rajaa(this.z, m.z0 + 25, m.z1 - 25); this.vx *= -.2; this.vz *= -.2; this.raja = true; }
    this.tormaa(); if (this.isku > 2.5) { this.irti = this.vf > 3 && Math.abs(this.kulma) > 7; this.spin = 0; }
    if (![this.x, this.y, this.z, this.yaw, this.vx, this.vz, this.r, this.w].every(Number.isFinite)) { const v = this.varma; this.virheita = (this.virheita || 0) + 1; if (v) this.aseta(...v); } else this.varma = [this.x, this.z, this.yaw, this.y + .5];
  }
  // Maasto ja tiet koostuvat tasoista, joiden taitteet eivät ole oikeita kuoppia. Kosketuskorkeus on symmetrinen painotettu keskiarvo
  // kulkusuunnassa, joten mäet säilyvät ilman viivettä mutta taite muuttuu kaareksi. Jyrkkä reuna (silta, muuri) jää pois keskiarvosta.
  tasoitus(X, Z, yb, y0) {
    const v = Math.hypot(this.vx, this.vz), L = Math.min(9, v * .2); if (L < .15) return y0; const dx = this.vx / v * L, dz = this.vz / v * L, q = this.q2 ||= {}; let s = y0 * 3, w = 3;
    for (const [k, p] of PAINOT) { const h1 = this.m.alla(X + dx * k, Z + dz * k, yb - 1.05, q).y, h2 = this.m.alla(X - dx * k, Z - dz * k, yb - 1.05, q).y, ra = .25 + .22 * L * k; if (Math.abs(h1 - y0) < ra && Math.abs(h2 - y0) < ra) { s += (h1 + h2) * p; w += 2 * p; } } return s / w;
  }
  // Renkaiden pyöriminen, savu, jäljet ja moottorin kierrokset: vain kuvaa ja ääntä varten
  renkaat(T, pito) {
    const o = AUTO, P = this.p, v = Math.hypot(this.vf, this.vl), th = this.spin ? 1.4 : Math.abs(this.beta), d = this.dr = this.spin ? 1 : peh(5 * AS, 16 * AS, th) * (v > 3 ? 1 : 0), lahto = this.kaasu > .8 && v < 7 && this.vaihde > 0 ? (7 - v) * .7 : 0, suti = (d * (2 + 7 * this.kaasu) + lahto) * (this.vaihde < 0 ? 0 : 1), lukko = this.kasiv > .4 && v > 1;
    const veto = this.vf + suti; for (let i = 0; i < 4; i++) { const p = P[i], e = i > 1, t = e ? lukko ? 0 : veto / o.R : (this.jarru > .9 && v > 2 ? .85 : 1) * this.vf / o.R; p.w += (t - p.w) * Math.min(1, T * 22); const l = e ? Math.hypot(Math.sin(th) * v, lukko ? v : suti) * Math.max(d, lukko || lahto ? 1 : 0) : Math.sin(Math.max(0, th - 12 * AS)) * v * .25 * d; p.teho = p.maassa ? l * p.N * pito : 0; }
    let lt = 0; for (const p of P) if (p.pinta === 'asfaltti') lt += p.teho; this.luisto += (rajaa((lt - 5000) / 60000, 0, 1) - this.luisto) * Math.min(1, T * 14);
    // etupyörät osoittavat luisussa kulkusuuntaan: vastaohjaus näkyy itsestään
    const geo = this.u * Math.min(34 * AS, Math.atan(o.WB * 1.25 * Math.min(1 / 5.2, 9.8 / Math.max(1, v * v)))), t = rajaa(geo * (1 - d) + (this.beta * .7 + this.u * 18 * AS) * d, -48 * AS, 48 * AS); this.ohj += (t - this.ohj) * Math.min(1, T * 16);
    const vw = Math.max(0, lukko && this.kaasu < .1 ? v * .5 : Math.abs(veto)), H = o.huiput, n = H.length; this.vaihtui = this.vaihtui || 0; this.vaihtoOd -= T; if (this.vaihtoT > 0) this.vaihtoT -= T;
    if (this.vaihde > 0 && this.vaihtoOd <= 0) { let g = this.vaihde; if (g < n && vw > H[g - 1] * (.5 + .47 * this.kaasu)) g++; else if (g > 1 && vw < H[g - 2] * (.3 + .42 * this.kaasu)) g--; if (g !== this.vaihde) { this.vaihtui = g > this.vaihde ? 1 : -1; this.vaihde = g; this.vaihtoOd = .4; this.vaihtoT = .09; } }
    const tw = Math.max(o.tyhja + this.kaasu * 90, o.puna * Math.min(1.02, vw / (this.vaihde < 0 ? 10 : H[this.vaihde - 1]))); this.w += (tw - this.w) * Math.min(1, T * 16); this.rajoitin = this.w > o.puna; this.turbo += ((this.kaasu > .3 ? this.kaasu * peh(150, 330, this.w) : .05) - this.turbo) * Math.min(1, T * 5);
  }
  osa(h, pito, veto, vier) {
    const o = AUTO, sk0 = this.suor, P = this.p, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), vf = this.vx * fx + this.vz * fz, vr = -this.vx * fz + this.vz * fx, t2 = o.raide / 2, L2 = o.WB / 2, v = Math.hypot(vf, vr);
    // --- jousitus: korin nyökkäys, kallistelu ja hypyt ---
    const sk = Math.sin(this.kall), sp = Math.sin(this.keik), W = o.massa * G, st = W / 4 / o.k; let Ns = 0, mk = 0, mp = 0;
    for (let i = 0; i < 4; i++) { const p = P[i], px = i < 2 ? L2 : -L2, py = i & 1 ? t2 : -t2; p.z = this.y + px * sk - py * sp; p.komp = st + p.g - p.z; p.kd = rajaa((p.gt - p.g0) / (h * OSIA) - (this.vy + px * this.vkall * Math.cos(this.kall) - py * this.vkeik * Math.cos(this.keik)), -2.5, 2.5); }
    for (let i = 0; i < 4; i++) { const p = P[i], pari = P[i ^ 1], px = i < 2 ? L2 : -L2, py = i & 1 ? t2 : -t2; let N = 0; if (p.komp > 0) { N = o.k * p.komp + o.c * p.kd * (p.kd > 0 ? .8 : 1.15) + o.arb * (p.komp - Math.max(0, pari.komp)); const po = p.komp - st - .085; if (po > 0) N += o.k * 5 * po; N = rajaa(N, 0, W * 1.3); } p.N = N; p.maassa = N > 0; Ns += N; mk += N * px; mp -= N * py; }
    const maa = this.ilmassa ? 0 : 1, u = this.u, ohjaus = Math.sign(u) * Math.pow(Math.abs(u), 1.25); let af, ar;
    if (v > 3 && (vf > 0 || this.spin)) { // --- vauhdissa: nopeusvektori ja luisukulma ---
      const th = Math.atan2(-vr, vf), at = Math.abs(th), ad = at / AS, sg = Math.sign(th), v2 = Math.min(v * v / 5.2, 99), b = peh(4, 19, ad);
      const pitava = ohjaus * Math.min(v2, (9.8 - 2.3 * peh(25, 50, v)) * sk0.pito), luisu = sg * Math.min(v2, DR.sivu(ad) * (this.spin ? 1 : 1 + DR.linja * u * sg)), tav = (pitava * (1 - b) + luisu * b) * pito * maa; this.al += (tav - this.al) * Math.min(1, h * 13);
      const veta = v < o.vmax * sk0.vmax ? this.kaasu * Math.min(8.6 * sk0.veto, 165 * sk0.teho / v) * veto * Math.sqrt(Math.max(0, Math.cos(th))) * (1 - .45 * this.kasiv) : 0, jar = this.jarru * 10.5 * sk0.jarru * pito + this.kasiv * (2 + 4.5 * (1 - b)) * pito + (1 - this.kaasu) * 1.8;
      const a1 = (veta - jar - DR.hidas(ad) * (.63 + .77 * (this.spin ? 1 : this.kaasu)) * v / (v + 6) * b * pito - vier * (.6 + v * .05) - .12) * maa - .00065 * v * v - G * this.sf * Math.cos(th) * maa, wC = rajaa(this.al / v, -1.9, 1.9);
      this.tv += rajaa(this.irti || this.spin ? (this.kiertyma(th, v) * AS - this.tv) * DR.hitaus : -DR.jousi * DR.jousi * th - 2 * DR.jousi * this.tv, -26, 26) * h * (maa || .1); this.r = wC + this.tv; af = a1 * Math.cos(th) + this.al * Math.sin(th); ar = -a1 * Math.sin(th) + this.al * Math.cos(th);
      const v1 = Math.max(0, v + a1 * h), ch = Math.atan2(this.vx, this.vz) - wC * h; this.vx = Math.sin(ch) * v1; this.vz = Math.cos(ch) * v1;
    } else { // --- hidas ajo ja peruutus: auto kulkee pyöriensä suuntaan ---
      const s = Math.sign(vf), eteen = this.vaihde > 0, avf = Math.abs(vf), ve = eteen ? this.kaasu * 8.6 * sk0.veto * veto : avf < 9 ? -this.kaasu * 5 * veto : 0, ja = (this.jarru * 10.5 + this.kasiv * 5 + (this.kaasu < .05 ? 2 : 0)) * pito + vier; let n = vf + (ve - G * this.sf) * h * maa; const d = ja * h * maa; n = Math.abs(n) <= d ? 0 : n - Math.sign(n) * d;
      const vl = vr - Math.sign(vr) * Math.min(Math.abs(vr) * 9, 8 * pito) * h * maa, wt = ohjaus * s * Math.min(avf / 5.2, 9 / Math.max(1, avf)) * maa; this.r += (wt - this.r) * Math.min(1, h * 14); this.tv = this.r - wt; this.al += (wt * vf - this.al) * Math.min(1, h * 13); this.irti = false; this.spin = 0; af = (n - vf) / h; ar = this.al; this.vx = n * fx - vl * fz; this.vz = n * fz + vl * fx;
    }
    // --- kori ---
    this.ax += (af - this.ax) * Math.min(1, h * 16); this.ay += (ar - this.ay) * Math.min(1, h * 16); mk += o.massa * rajaa(af, -11, 9) * o.h * maa; mp += o.massa * (-rajaa(ar, -11, 11) * .85 + G * Math.sin(this.keik + Math.atan(this.sr))) * o.h * maa; this.vkall += mk / o.Iy * h; this.vkeik += mp / o.Ix * h; this.kall = rajaa(this.kall + this.vkall * h, -.6, .6); this.keik = rajaa(this.keik + this.vkeik * h, -.55, .55); if (Math.abs(this.keik) === .55) this.vkeik = 0;
    this.vy += (Ns / o.massa - G) * h; this.y += this.vy * h; const ka = (P[0].g + P[1].g + P[2].g + P[3].g) / 4; if (this.y < ka - .16) { if (this.vy < -2.5) this.tarina = Math.min(1, -this.vy / 9); this.y = ka - .16; this.vy = Math.max(0, this.vy); }
    this.yaw -= this.r * h; this.x += this.vx * h; this.z += this.vz * h; const c = Math.sin(this.yaw), d = Math.cos(this.yaw); this.vf = this.vx * c + this.vz * d; this.vl = -this.vx * d + this.vz * c; this.beta = Math.hypot(this.vf, this.vl) > 1.5 ? Math.atan2(this.vl, Math.max(Math.abs(this.vf), 1)) : 0;
  }
  // Yli puolen metrin pystyreuna (sillan penger, tukimuuri) on este eikä ramppi
  reuna(x, z, yb, y) {
    const m = this.m, H = (a, b) => { const e = m.alla(a, b, yb + 1.2, this.q2 ||= {}); return e.silta ? y : e.y; }, h = H(x, z); if (h - y < .5) return; let gx = H(x + .7, z) - H(x - .7, z), gz = H(x, z + .7) - H(x, z - .7), l = Math.hypot(gx, gz); if (l < .05) { gx = this.vx; gz = this.vz; l = Math.hypot(gx, gz) || 1; } this.sysaa(-gx / l, -gz / l, .04, .1);
  }
  sysaa(nx, nz, syv, kimmo = .25) { // työntö esteestä ulos + nopeuden heijastus
    this.x += nx * syv; this.z += nz * syv; const vn = this.vx * nx + this.vz * nz; if (vn < 0) { this.vx -= nx * vn * (1 + kimmo); this.vz -= nz * vn * (1 + kimmo); this.vx *= .985; this.vz *= .985; this.isku = Math.max(this.isku || 0, -vn); }
  }
  tormaa() {
    const L = this.o.WB * .62;
    for (const k of [L, 0, -L]) {
      const R = .92, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), X = this.x + fx * k, Z = this.z + fz * k;
      const kaanna = (nx, nz) => { if (!k) return; const vn = -(this.vx * nx + this.vz * nz); if (vn > .5) this.tv += rajaa((fx * nz - fz * nx) * Math.sign(k) * vn * .12, -1.2, 1.2) * -1; };
      for (const s of this.m.seinat.get(Math.floor(X / 25) * 8192 + Math.floor(Z / 25)) || []) {
        if (this.y > s.top) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, t = rajaa(((X - s.ax) * dx + (Z - s.az) * dz) / (dx * dx + dz * dz), 0, 1), qx = X - s.ax - dx * t, qz = Z - s.az - dz * t, d = Math.hypot(qx, qz);
        if (d < R) { const sis = qx * s.nx + qz * s.nz < 0 && t > 0 && t < 1; const nx = sis ? s.nx : qx / (d || 1), nz = sis ? s.nz : qz / (d || 1); kaanna(nx, nz); this.sysaa(nx, nz, sis ? R + d : R - d); return; }
      }
      for (let a = Math.floor((X - 2) / 25); a <= Math.floor((X + 2) / 25); a++) for (let b = Math.floor((Z - 2) / 25); b <= Math.floor((Z + 2) / 25); b++) for (const p of this.m.rungot.get(a * 8192 + b) || []) { const dx = X - p.x, dz = Z - p.z, d = Math.hypot(dx, dz); if (d < R * .9 + p.r && d > .001) { kaanna(dx / d, dz / d); this.sysaa(dx / d, dz / d, R * .9 + p.r - d, .1); return; } }
    }
  }
}
