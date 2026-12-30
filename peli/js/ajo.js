// Ajofysiikka: nelipyöräinen voimamalli. Pelkkä data (ei grafiikkaa), kiinteä askel, sama syöte antaa aina saman tuloksen.
// Merkit: f = eteen, r = oikealle, kulmanopeus r > 0 kääntää oikealle, yaw pienenee oikealle. SI-yksiköt.
// VAUHTI: autojen oma aika kulkee 1,3-kertaisena. Voimat, säteet ja painonsiirto pysyvät siis fysikaalisina, mutta peli on nopeampi.
import { viritys, SAADOT, KITKA, VIERINTA } from './viritys.js';
export const VAUHTI = 1.3, G = 9.81; const OSIA = 4, AS = Math.PI / 180, rajaa = (v, a, b) => v < a ? a : v > b ? b : v, peh = (a, b, x) => { x = rajaa((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// Ajotilat: abs/tcs/esc/vasta 0..1, kaasu = polkimen nopeus
export const TILAT = {
  mukava: { nimi: 'Mukava', abs: 1, tcs: 1, esc: 1, vasta: .75, kaasu: .8 }, sport: { nimi: 'Sport', abs: 1, tcs: .55, esc: .4, vasta: .45, kaasu: 1 }, sportplus: { nimi: 'Sport+', abs: 1, tcs: .2, esc: .12, vasta: .3, kaasu: 1.3 },
  drift: { nimi: 'Drift', abs: 1, tcs: 0, esc: 0, vasta: .55, kaasu: 1.2, lisalukko: 6 }, taituri: { nimi: 'Taituri', abs: 0, tcs: 0, esc: 0, vasta: 0, kaasu: 1.2 }, oma: { nimi: 'Oma', abs: 1, tcs: .5, esc: .3, vasta: .45, kaasu: 1 }
};
// Normaaliajon kääntökulma nopeuden mukaan (km/h, astetta)
const KULMA = [[0, 38], [20, 35], [50, 25], [80, 16], [120, 10], [160, 7], [200, 5], [250, 4]];
const kulma = kmh => { for (let i = 1; i < KULMA.length; i++) if (kmh <= KULMA[i][0]) { const [a, b] = KULMA[i - 1], [c, d] = KULMA[i]; return b + (d - b) * (kmh - a) / (c - a); } return 4; };
// Renkaan voimakäyrä: huippu kohdassa s = 1, sen jälkeen pito laskee vähitellen liukukitkaan
const kayra = (s, l) => { if (s <= 1) return 2 * s / (1 + s * s); const q = 1 + (s - 1) * .45; return l + (1 - l) * 2 * q / (1 + q * q); };
const pyora = () => ({ w: 0, k: 0, al: 0, S: 0, N: 0, Fx: 0, Fy: 0, mu: 1, T: 65, kul: 0, komp: 0, g: null, abs: 1, teho: 0, maassa: true, pinta: 'asfaltti', et: -1, jT: 80, esc: 0, ux: 0, uy: 0, jac: 0 });

export class Ajo {
  constructor(maailma, auto) { this.m = maailma; this.sarja = 'vakio'; this.apu = { ...TILAT.sport }; this.asetus = { herkkyys: 1, manuaali: false, sekv: false, laukaisu: true, keli: 'kuiva' }; this.p = [0, 1, 2, 3].map(pyora); this.x = this.z = this.y = this.yaw = 0; this.vaihda(auto); this.nolla(); }
  vaihda(auto) { this.auto = auto; this.o = viritys(auto, this.sarja); this.vaihde = 1; this.w = this.o.moottori.tyhja; }
  nolla() {
    this.vx = this.vz = this.vy = this.r = this.ohj = this.kaasu = this.jarru = this.vf = this.vl = this.luisto = this.kall = this.keik = this.vkall = this.vkeik = this.ax = this.ay = this.beta = this.isku = this.db = this.bv = 0; this.u = this.uv = 0; this.kytkin = 1; this.lukossa = false; this.vaihtoT = 0; this.vaihtoOd = 0; this.vaihde = 1; this.w = this.o.moottori.tyhja; this.turbo = 0; this.rajoitin = false; this.tcs = 1; this.kierros = 0; this.apuv = 0; this.wslip = 0; this.pakkoT = 0; this.kaatunut = 0; this.lauk = 0; this.vapaalla = 0; this.seisoo = true;
    this.a = { tie: null, et: 99, pinta: 'maa' }; this.pinta = 'asfaltti'; this.ilmassa = false; for (const p of this.p) { const { T, kul, jT } = p; Object.assign(p, pyora(), { T, kul, jT }); }
  }
  huolla() { for (const p of this.p) { p.T = 65; p.kul = 0; p.jT = 80; } }
  aseta(x, z, yaw, y) { this.x = x; this.z = z; this.yaw = yaw; this.nolla(); this.y = this.m.alla(x, z, y ?? 1e3, {}).y; this.vanha = null; }
  get rpm() { return this.w * 30 / Math.PI; }
  // Vaihteen vaihto: -1 = pakki, 0 = vapaa
  // Palauttaa syyn, jos vaihto estettiin
  vaihdaVaihde(d) { if (this.o.sahko && this.asetus.manuaali === false) return; const n = rajaa(this.vaihde + d, -1, this.o.vaihteet.length); if (n === this.vaihde) return this.o.sahko && d > 0 ? 'Sähköautossa on vain yksi vaihde' : undefined; if ((n < 0 && this.vf > 1) || (n > 0 && this.vaihde <= 0 && this.vf < -1.5)) return 'Pysäytä auto ensin'; if (n > 0 && Math.abs(this.vf) / this.o.R * this.o.vaihteet[n - 1] > this.o.moottori.puna * 1.06) return 'Liian kova vauhti tälle vaihteelle'; this.kytkeVaihde(n); }
  kytkeVaihde(n) { if (n === this.vaihde) return; this.vaihtui = n > this.vaihde ? 1 : -1; this.vaihde = n; if (!this.o.sahko) { this.vaihtoT = this.asetus.sekv ? .045 : this.o.moottori.vaihtoaika; // sekventiaali: sytytyskatko, ei kytkintä
    this.kytkin = 0; this.lukossa = false; } this.vaihtoOd = .45; }

  // --- syöte: näppäimen 0/1 muuttuu polkimen ja ratin liikkeeksi ---
  // s: {kaasu, jarru 0..1, ohj -1..1 (oikea +), kasi, tarkka, kytkin, anaOhj, anaPol}
  syote(dt, s) {
    const o = this.o, A = this.apu, J = SAADOT, v = Math.hypot(this.vf, this.vl); let ka = s.kaasu * (s.tarkka ? .45 : 1), ja = s.jarru * (s.tarkka ? .38 : 1);
    if (!this.asetus.manuaali) { // automaatti: pakki kytkeytyy vasta pysähdyttyä
      if (this.vaihde >= 0 && s.jarru > .1 && s.kaasu < .1 && this.vf < .5) { this.pakkoT += dt; if (this.pakkoT > .12) this.kytkeVaihde(-1); } else if (this.vaihde <= 0 && s.kaasu > .1 && s.jarru < .1 && this.vf > -.6) this.kytkeVaihde(1); else this.pakkoT = 0;
      if (this.vaihde < 0) [ka, ja] = [ja, ka];
    }
    const kn = (s.anaPol ? 16 : 1 / .36) * A.kaasu * J.kaasuvaste, jn = (s.anaPol ? 20 : 1 / .2) * J.jarruvaste; this.kaasu += rajaa(ka - this.kaasu, -dt * Math.max(kn, 5), dt * kn); this.jarru += rajaa(ja - this.jarru, -dt * Math.max(jn, 7), dt * jn);
    // ratti
    const eteen = this.vf > -1, bf = eteen && v > 3 ? Math.atan2(this.vl + this.r * o.a, Math.max(this.vf, 1)) : 0, b = this.beta, taka = (this.p[2].S + this.p[3].S) / 2;
    // sopiva ohjauskulma luisussa: etupään kulkusuunta, ennakoituna luisukulman muutosnopeudella
    this.db += (rajaa((b - this.bv) / dt, -6, 6) - this.db) * Math.min(1, dt * 36); this.bv = b; let sop = bf + rajaa(this.db * .28, -.16, .16); 
    const luisu = eteen ? peh(5 * AS, 12 * AS, Math.abs(b)) * peh(.55, 1, taka) * peh(4.2, 8, v) : 0; this.luisu = luisu; const vasta = luisu > .05 && s.ohj * b > 0, lisa = (A.lisalukko || 0) * AS, lukko = o.lukko + lisa;
    const nop = J.ohjnop * (s.anaOhj ? 3 : 1), suu = s.ohj, kaan = suu * this.u < -.01, T = (vasta ? .13 : !suu ? .2 / J.palautus : kaan ? .16 : .21 + .11 * peh(15, 45, v)) / nop, vm = 1 / T, uvt = rajaa((suu - this.u) * 22, -vm, vm); this.uv += rajaa(uvt - this.uv, -vm * dt / .05, vm * dt / .05); this.u = rajaa(this.u + this.uv * dt, -1, 1); if (!suu && Math.abs(this.u) < .004) this.u = this.uv = 0;
    // etupyörille annetaan enintään hieman yli huippupidon oleva luistokulma, joten täysi näppäin ei puske turhaan
    const taulu = Math.min(kulma(v * 3.6) * AS, lukko, eteen ? 9 : Math.atan(.75 * G * o.WB / Math.max(v * v, 1))) * this.asetus.herkkyys * J.ohjherk, su = Math.sign(this.u), huippu = o.ap[0] * 1.12 + Math.max(0, bf * su), norm = v > 6 ? Math.min(taulu, huippu) : taulu; let raja = norm;
    if (luisu > 0 && this.u * b > 0) raja = norm + (Math.max(norm, A.vasta > .02 ? Math.min(lukko, Math.abs(bf) + 14 * AS) : lukko) - norm) * luisu; // vastaohjauksessa enemmän kääntökulmaa
    // Avustus: luisussa näppäin säätää etupyörien kulmaa suhteessa kulkusuuntaan eikä koriin. Painotus tulee ajotilasta,
    // ja osa ohjauksesta jää aina pelaajalle: väärä ohjaus ja liika kaasu pyöräyttävät auton yhä.
    const u2 = Math.sign(this.u) * Math.pow(Math.abs(this.u), 1.25), w = luisu * Math.min(.95, A.vasta * J.vasta * 1.33), suora = u2 * raja, suht = sop + u2 * o.ap[0] * (this.u * b > 0 ? 1.0 : .56);
    this.ohjp = u2 * norm; this.apuv = (suht - suora) * w; const tav = rajaa(suora + this.apuv, -lukko, lukko); this.ohj += rajaa(tav - this.ohj, -dt * 6, dt * 6);
  }
  vaihteisto(T, s) { // automaatti
    const o = this.o, M = o.moottori, n = o.vaihteet.length; if (o.sahko || this.asetus.manuaali || this.vaihde < 1) return; this.vaihtoOd -= T; if (this.vaihtoOd > 0 || s.kasi) return; const liuku = Math.abs(this.beta) > 9 * AS, va = (liuku ? Math.max(Math.hypot(this.vf, this.vl), (this.w / (o.vaihteet[this.vaihde - 1] || 1)) * o.R) : Math.abs(this.vf)) / o.R, i = this.vaihde - 1, wv = va * o.vaihteet[i], k = this.kaasu, red = M.puna, yl = red * (.42 + .53 * peh(.15, .95, k)), al = red * (liuku ? .3 : .2 + .34 * peh(.3, 1, k)); this.rajT = this.rajoitin ? (this.rajT || 0) + T : Math.max(0, (this.rajT || 0) - T);
    if (i < n - 1 && !this.ilmassa && ((wv > yl && !liuku) || (this.rajT > .22 && wv > red * .45))) { this.rajT = 0; this.kytkeVaihde(this.vaihde + 1); } else if (i > 0 && wv < al) { let q = i; while (q > 0 && va * o.vaihteet[q] < al && va * o.vaihteet[q - 1] < red * (k > .8 ? .86 : .62)) q--; if (q !== i) this.kytkeVaihde(q + 1); }
  }

  askel(dt, s) {
    if (this.kaatunut) { this.kaatunut += dt; }
    this.syote(dt, s); const o = this.o, T = dt * VAUHTI, h = T / OSIA, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), d0 = o.WB / 2, t2 = o.raide / 2; let maassa = 0;
    const al = this.m.alla(this.x, this.z, this.y + .3, this.a); this.pinta = al.pinta; const q = this.q ||= {};
    for (let i = 0; i < 4; i++) { const p = this.p[i], L = i < 2 ? d0 : -d0, S = i & 1 ? t2 : -t2, X = this.x + fx * L - fz * S, Z = this.z + fz * L + fx * S, yb = Math.max(p.g ?? -1e9, this.y), e = this.m.alla(X, Z, yb - 1.05, q); p.pinta = e.pinta; p.et = e.et; const gy = Math.min(e.y, yb + .55); this.reuna(X, Z, yb, e.y); if (p.g == null || Math.abs(gy - p.g) > 3) p.g = gy; p.g0 = p.g; p.gt = p.g + (gy - p.g) * Math.min(1, T * 28); }
    this.vaihteisto(T, s); this.avut(T, s); this.sf = rajaa((this.p[0].g + this.p[1].g - this.p[2].g - this.p[3].g) / (2 * o.WB), -.5, .5); this.sr = rajaa((this.p[1].g + this.p[3].g - this.p[0].g - this.p[2].g) / (2 * o.raide), -.5, .5); const vf0 = this.vf, vl0 = this.vl; this.Fs = this.Fl = 0;
    for (let j = 0; j < OSIA; j++) { for (const p of this.p) p.g = p.g0 + (p.gt - p.g0) * (j + 1) / OSIA; this.osa(h, s); }
    for (const p of this.p) { if (p.maassa) maassa++; const kuuma = p.teho / o.massa * 1500; p.T += (kuuma * .00062 - (p.T - 35) * (.018 + Math.abs(this.vf) * .0006)) * T; p.T = Math.min(p.T, 190); p.kul = Math.min(1, p.kul + kuuma * T * 6e-9); p.jT += (Math.abs(p.jv || 0) * .0016 - (p.jT - 25) * (.02 + Math.abs(this.vf) * .0012)) * T; }
    this.ilmassa = maassa === 0; this.ax += (this.Fs / OSIA / o.massa - this.ax) * Math.min(1, T * 18); this.ay += (this.Fl / OSIA / o.massa - this.ay) * Math.min(1, T * 18); const lt = this.p.reduce((a, p) => a + (p.pinta === 'asfaltti' ? p.teho : 0), 0); this.luisto += (rajaa((lt - 7000) / 60000, 0, 1) - this.luisto) * Math.min(1, T * 14);
    // lepokitka: pysähtynyt auto pysyy paikallaan
    const pys = Math.hypot(this.vf, this.vl) < .16 && Math.abs(this.r) < .08 && this.kaasu < .03 && !this.ilmassa && Math.hypot(this.sf, this.sr) < .42; this.seisoo = pys; if (pys) { this.vx = this.vz = this.r = this.vf = this.vl = this.beta = 0; for (const p of this.p) p.w = 0; }
    const mm = this.m; if (this.x < mm.x0 + 25 || this.x > mm.x1 - 25 || this.z < mm.z0 + 25 || this.z > mm.z1 - 25) { this.x = rajaa(this.x, mm.x0 + 25, mm.x1 - 25); this.z = rajaa(this.z, mm.z0 + 25, mm.z1 - 25); this.vx *= -.2; this.vz *= -.2; this.raja = true; }
    this.tormaa(); if (![this.x, this.y, this.z, this.yaw, this.vx, this.vz, this.r, this.w].every(Number.isFinite)) { const v = this.varma; this.virheita = (this.virheita || 0) + 1; if (v) this.aseta(...v); } else this.varma = [this.x, this.z, this.yaw, this.y + .5];
  }
  avut(T, s) { // ABS, luistonesto ja ajonvakautus: vain jarruja ja moottorin vääntöä
    const o = this.o, A = this.apu, v = Math.abs(this.vf); this.absOn = this.escOn = false;
    for (const p of this.p) { const lk = -p.k * Math.sign(p.ux || 1); if (A.abs && v > 1.6 && lk > o.kp * 1.15) { p.abs = Math.max(.12, p.abs - T * 16 * A.abs); if (this.jarru > .05) this.absOn = true; } else p.abs = Math.min(1, p.abs + T * 5); p.esc = 0; }
    const lau = this.lauk > 0, tc = lau ? .8 : A.tcs; let kx = 0; for (let i = 0; i < 4; i++) if (i < 2 ? o.jako > 0 : o.jako < 1) kx = Math.max(kx, this.p[i].k * Math.sign(this.vaihde || 1)); const kt = o.kp * (1.1 + 2.6 * (1 - tc)); let tav = 1; if (tc > 0 && kx > kt) tav = lau ? Math.max(.45, 1 - (kx - kt) / kt * .5) : Math.max(.06, 1 - (kx - kt) / kt * (.7 + tc)); this.tcs += (tav - this.tcs) * Math.min(1, T * (tav < this.tcs ? 30 : 7)); this.tcsOn = this.tcs < .92 && this.kaasu > .1;
    if (s.jarru > .5 && s.kaasu > .5 && v < 1 && this.asetus.laukaisu && A.tcs > 0) this.lauk = 2.5; else if (this.lauk > 0) this.lauk -= T; this.pito = s.jarru > .5 && s.kaasu > .5 && v < 2;
    this.r0 = 0; if (this.vf > 6) { const mu = o.mu * this.p[0].kitka, vk = 27; this.r0 = rajaa(this.vf * Math.tan(this.ohjp) / (o.WB * (1 + (this.vf / vk) ** 2)), -.95 * mu * G / this.vf, .95 * mu * G / this.vf); if (A.esc) { const e = this.r - this.r0, sg = Math.sign(this.r), yli = sg * e, toler = .1 + .25 * (1 - A.esc), ylib = Math.abs(this.beta) - (3.5 + 9 * (1 - A.esc)) * AS, F = o.jarru * .5 * A.esc; if (yli > toler && ylib > 0) { this.p[sg > 0 ? 0 : 1].esc = Math.min(1, (yli - toler) * 2.2 + ylib * 4) * F; this.tcs = Math.min(this.tcs, 1 - .8 * A.esc); this.escOn = true; } else if (Math.abs(this.r0) > .15 && this.r0 * e < 0 && Math.abs(e) > toler * 1.6 + .1) { this.p[this.r0 > 0 ? 3 : 2].esc = Math.min(1, Math.abs(e) - toler) * F * .3; this.escOn = true; } } }
  }
  osa(h, s) {
    const o = this.o, M = o.moottori, P = this.p, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), vf = this.vx * fx + this.vz * fz, vr = -this.vx * fz + this.vz * fx, t2 = o.raide / 2, R = o.R;
    // --- jousitus: painonsiirto syntyy tästä, sitä ei lisätä erikseen ---
    const sk = Math.sin(this.kall), sp = Math.sin(this.keik), W = o.massa * G; let Ns = 0, mk = 0, mp = 0;
    for (let i = 0; i < 4; i++) { const p = P[i], e = i < 2 ? 0 : 1, px = i < 2 ? o.a : -o.b, py = i & 1 ? t2 : -t2, st = (e ? W * o.a : W * o.b) / o.WB / 2 / o.k[e]; p.z = this.y + px * sk - py * sp; const ko = st + p.g - p.z, kd = rajaa(((p.gt - p.g0) / (h * OSIA)) - (this.vy + px * this.vkall * Math.cos(this.kall) - py * this.vkeik * Math.cos(this.keik)), -2.5, 2.5); p.st = st; p.komp = ko; p.kd = kd; }
    for (let i = 0; i < 4; i++) { const p = P[i], e = i < 2 ? 0 : 1, pari = P[i ^ 1], px = i < 2 ? o.a : -o.b, py = i & 1 ? t2 : -t2; let N = 0; if (p.komp > 0) { N = o.k[e] * p.komp + o.c[e] * p.kd * (p.kd > 0 ? .8 : 1.15) + o.arb[e] * (p.komp - Math.max(0, pari.komp)); const po = p.komp - p.st - .085; if (po > 0) N += o.k[e] * 5 * po; N = rajaa(N, 0, W * 1.3); } p.N = N; p.maassa = N > 0; Ns += N; mk += N * px; mp -= N * py; }
    // --- moottori ja voimansiirto ---
    const eteen = this.vaihde > 0, ig = this.vaihde === 0 ? 0 : eteen ? o.vaihteet[this.vaihde - 1] : -o.vaihteet[0] * (o.sahko ? 1 : .95), jf = o.jako, wd = (jf * (P[0].w + P[1].w) + (1 - jf) * (P[2].w + P[3].w)) / 2 * ig; let Tm = 0, vaim = 0, hit = 0; const ka = this.kaasu * this.tcs;
    if (this.vaihtoT > 0) this.vaihtoT -= h;
    if (o.sahko) { this.w = Math.abs(wd); this.lukossa = true; if (ig) { const vr2 = eteen ? o.vmax : 9, katto = rajaa((vr2 * 1.01 - Math.abs(vf)) * 1.2, 0, 1) * rajaa((M.puna * 1.12 - this.w) / 60, 0, 1); Tm = Math.min(M.T, M.P / Math.max(this.w, 20)) * ka * katto; if (this.kaasu < .06 && !s.kasi) Tm -= M.regen * peh(1, 5, Math.abs(vf)) * Math.sign(wd) * (1 - this.kaasu / .06) * (this.p[2].k < -o.kp ? .3 : 1); } hit = M.hitaus * ig * ig; if (s.kasi) Tm = Math.min(Tm, 0) * 0; }
    else {
      const auki = s.kasi || s.kytkin || (this.pito && this.lauk > 0) || this.vaihtoT > 0 || !ig; this.kytkin = auki ? 0 : Math.min(1, this.kytkin + h * (this.lauk > 0 ? 30 : this.asetus.sekv && Math.abs(vf) > 3 ? 60 : this.kaasu > .5 ? 11 : 5)); this.turbo += ((ka > .25 ? ka * peh(1000, 2300, this.rpm) : .1) - this.turbo) * Math.min(1, h * (ka > .25 ? 4.5 : 5));
      if (this.w > M.puna) this.rajoitin = true; else if (this.w < M.puna - 22) this.rajoitin = false; const ti = rajaa(this.rpm / 100, 0, 78.9), ta = ti | 0, taysi = (M.taulu[ta] + (M.taulu[ta + 1] - M.taulu[ta]) * (ti - ta)) * (1 - M.ahdin * (1 - this.turbo)), jar = M.T * (.05 + .13 * this.w / M.puna); let Te = this.rajoitin || vf > o.vmax || this.vaihtoT > 0 ? -jar : taysi * ka - jar * (1 - ka); if (this.pito && this.lauk > 0 && this.rpm > 3900 * (o.tyyppi === 'diesel' ? .7 : 1)) Te = -jar; if (this.w < M.tyhja) Te += (M.tyhja - this.w) * M.T * .03;
      if (this.lukossa && (this.kytkin < 1 || Math.abs(wd) < M.tyhja * 1.12 || wd < 0)) this.lukossa = false;
      if (!this.lukossa) { const luk = wd < M.tyhja * 1.15 ? rajaa((this.w - .92 * M.tyhja) / (M.tyhja * (1.4 + 2.2 * this.kaasu)), 0, 1) * peh(0, .12, this.kaasu) : 1, kap = M.T * 1.7 * this.kytkin * luk, d = this.w - wd, n = kap / 14; Tm = Math.abs(d) < 14 ? n * d : kap * Math.sign(d); vaim = Math.abs(d) < 14 ? n : kap / Math.abs(d); this.w += h * (Te - Tm) / (M.hitaus + h * vaim); if (this.vaihtoT > 0 && wd > M.tyhja) this.w += (wd - this.w) * Math.min(1, h * (this.asetus.sekv ? 70 : 16)); if (this.kytkin >= 1 && wd > M.tyhja * 1.15 && Math.abs(d) < 12) { this.lukossa = true; this.w = wd; } }
      else { Tm = Te; this.w = wd; hit = M.hitaus * ig * ig; } this.w = rajaa(this.w, 0, M.puna * 1.12);
    }
    const Tv = Tm * ig * (Tm * wd >= 0 ? o.eta : 1 / o.eta), nv = jf > 0 && jf < 1 ? 4 : 2; let Tf = Tv * jf, Tr = Tv * (1 - jf); if (o.keski) { const d = (P[2].w + P[3].w - P[0].w - P[1].w) / 2, X = rajaa(d * 90, -o.keski, o.keski); Tf += X; Tr -= X; }
    const tas = (T, a, b, ve) => { if (!ve) return 0; const kat = o.lsd >= .99 ? 5000 : 25 + o.lsd * (90 + Math.abs(T) * .9); return rajaa((a.w - b.w) * 110, -kat, kat); }, Xf = tas(Tf, P[0], P[1], jf > 0), Xr = tas(Tr, P[2], P[3], jf < 1);
    // --- renkaat ---
    const tan = Math.tan(this.ohj), hf = Math.min(1, 1.15 - .15 * this.jarru); let Ff = 0, Fr = 0, Mz = 0, Me = 0, Mr = 0;
    for (let i = 0; i < 4; i++) {
      const p = P[i], e = i < 2 ? 0 : 1, px = e ? -o.b : o.a, py = i & 1 ? t2 : -t2, de = e ? 0 : Math.atan(tan / (1 - .7 * py * tan / o.WB)), cd = Math.cos(de), sd = Math.sin(de), wx = vf - this.r * py, wy = vr + this.r * px, ux = wx * cd + wy * sd, uy = wy * cd - wx * sd; p.ux = ux; p.uy = uy;
      const vet = e ? jf < 1 : jf > 0, Td = vet ? (e ? Tr / 2 + (i & 1 ? Xr : -Xr) : Tf / 2 + (i & 1 ? Xf : -Xf)) : 0, den = Math.max(Math.abs(ux), Math.abs(p.w * R), 2.6), lx = p.w * R - ux; p.k = lx / den; p.al = Math.atan2(uy, Math.max(Math.abs(ux), 2.6)); const sx = p.k / o.kp, sy = -uy / den / o.ap[e], S = Math.hypot(sx, sy); p.S = S;
      const kit = KITKA[p.pinta][this.asetus.keli], lam = 1 - .0011 * Math.max(0, 55 - p.T) - .0024 * Math.max(0, p.T - 115); p.kitka = kit; const irto = kit < .65 ? 2.1 : 1, mu = p.mu = o.mu * kit * lam * (1 - .08 * p.kul) * rajaa(1 - .1 * (p.N / o.N0 - 1), .72, 1.08), F = mu * p.N * kayra(S / irto, kit < .65 ? .93 : o.liuku);
      let dx = 0, dy = 0; if (S > 1e-6) { const g = peh(1, 5, S), l = Math.hypot(lx, uy) || 1; dx = sx / S * (1 - g) + lx / l * g; dy = sy / S * (1 - g) - uy / l * g; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; } let Fx = F * dx; const Fy = F * dy, jac = S > 1e-6 ? F / S / o.kp * R / den : mu * p.N * 2 / irto / o.kp * R / den;
      const burn = this.pito && this.apu.tcs === 0 && vet, haal = 1 - .4 * rajaa((p.jT - 480) / 450, 0, 1), jw = o.jarru * (e ? (1 - o.jb) : o.jb) / 2 * this.jarru * p.abs * haal * (burn ? 0 : 1) + p.esc + (e && s.kasi ? o.massa * G * R * .55 : 0) + VIERINTA[p.pinta] * p.N * R; p.jv = jw * p.w;
      const I = o.Iw + (vet ? hit / nv : 0), den2 = I + h * (R * jac + (vet ? vaim * ig * ig / nv : 0)); let w = p.w + h * (Td - R * Fx) / den2; const dj = h * jw / den2; w = Math.abs(w) <= dj ? 0 : w - Math.sign(w) * dj; w = rajaa(w, -260, 420); Fx = rajaa(Fx + jac * (w - p.w), -mu * p.N, mu * p.N); p.w = w; p.Fx = Fx; p.Fy = Fy; p.teho = p.N > 0 && S > .9 ? Math.hypot(Fx, Fy) * Math.hypot(lx, uy) * peh(.9, 1.5, S) : 0;
      const bx = Fx * cd - Fy * sd, by = Fx * sd + Fy * cd; Ff += bx; Fr += by; Mz += px * by - py * bx; Me += bx; Mr += by;
    }
    // --- kori ---
    Ff -= Ns * this.sf; Fr -= Ns * this.sr; const va = Math.hypot(vf, vr), il = .6 * o.cda * va; Me -= Ns * this.sf; Mr -= Ns * this.sr; if (this.kaatunut) { Ff -= Math.sign(vf) * Math.min(.5 * W, Math.abs(vf) / h * o.massa * .2); Fr -= Math.sign(vr) * Math.min(.5 * W, Math.abs(vr) / h * o.massa * .2); }
    this.Fs += Ff - il * vf; this.Fl += Fr; const af = (Ff - il * vf) / o.massa, ar = (Fr - il * 1.8 * vr) / o.massa; this.vx += (af * fx - ar * fz) * h; this.vz += (af * fz + ar * fx) * h; this.r += Mz / o.Iz * h; this.r *= 1 - .04 * h; this.r = rajaa(this.r, -9, 9);
    mk += Me * o.h; mp -= Mr * o.h; mp += Ns * o.h * Math.sin(this.keik + Math.atan(this.sr)) ; this.vkall += mk / o.Iy * h; this.vkeik += mp / o.Ix * h; this.kall = rajaa(this.kall + this.vkall * h, -.75, .75); this.keik += this.vkeik * h;
    if (Math.abs(this.keik) > .95) { if (!this.kaatunut) this.kaatunut = .001; this.keik = rajaa(this.keik, -1.5, 1.5); if (Math.abs(this.keik) >= 1.5) this.vkeik = 0; }
    this.vy += (Ns / o.massa - G - o.nosto * va * va / o.massa * .3) * h; this.y += this.vy * h; const ka4 = (P[0].g + P[1].g + P[2].g + P[3].g) / 4; if (this.y < ka4 - .16) { if (this.vy < -2.5) this.tarina = Math.min(1, -this.vy / 9); this.y = ka4 - .16; this.vy = Math.max(0, this.vy); }
    this.yaw -= this.r * h; const c = Math.sin(this.yaw), d = Math.cos(this.yaw), nf = this.vx * c + this.vz * d, nr = -this.vx * d + this.vz * c, vo = nr - this.r * (o.WB / 2 - o.a); this.x += (nf * c - vo * d) * h; this.z += (nf * d + vo * c) * h; this.vf = nf; this.vl = nr; this.beta = va > 1.5 ? Math.atan2(nr, Math.max(Math.abs(nf), 1)) : 0;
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
      const kaanna = (nx, nz) => { if (!k) return; const vn = -(this.vx * nx + this.vz * nz); if (vn > .5) this.r += rajaa((fx * nz - fz * nx) * Math.sign(k) * vn * .12, -1.2, 1.2) * -1; };
      for (const s of this.m.seinat.get(Math.floor(X / 25) * 8192 + Math.floor(Z / 25)) || []) {
        if (this.y > s.top) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, t = rajaa(((X - s.ax) * dx + (Z - s.az) * dz) / (dx * dx + dz * dz), 0, 1), qx = X - s.ax - dx * t, qz = Z - s.az - dz * t, d = Math.hypot(qx, qz);
        if (d < R) { const sis = qx * s.nx + qz * s.nz < 0 && t > 0 && t < 1; const nx = sis ? s.nx : qx / (d || 1), nz = sis ? s.nz : qz / (d || 1); kaanna(nx, nz); this.sysaa(nx, nz, sis ? R + d : R - d); return; }
      }
      for (let a = Math.floor((X - 2) / 25); a <= Math.floor((X + 2) / 25); a++) for (let b = Math.floor((Z - 2) / 25); b <= Math.floor((Z + 2) / 25); b++) for (const p of this.m.rungot.get(a * 8192 + b) || []) { const dx = X - p.x, dz = Z - p.z, d = Math.hypot(dx, dz); if (d < R * .9 + p.r && d > .001) { kaanna(dx / d, dz / d); this.sysaa(dx / d, dz / d, R * .9 + p.r - d, .1); return; } }
    }
  }
}

// Kiihtyvyys ja huippunopeus mitataan ajamalla sama malli tasaisella radalla (auton omassa ajassa)
export function mittaa(auto, sarja) {
  const m = { x0: -1e7, x1: 1e7, z0: -1e7, z1: 1e7, seinat: new Map(), rungot: new Map(), alla: (x, z, y, o = {}) => { o.y = 0; o.tie = null; o.et = -1; o.pinta = 'asfaltti'; return o; } }, a = new Ajo(m, auto); a.sarja = sarja; a.vaihda(auto); a.aseta(0, 0, 0); let t = 0; while (a.vf < 27.78 && t < 40) { a.askel(1 / 120, { kaasu: 1, jarru: 0, ohj: 0, kasi: false }); t += VAUHTI / 120; } return { sata: t, vmax: a.o.vmax, o: a.o };
}
