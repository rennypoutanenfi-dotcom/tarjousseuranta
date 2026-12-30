// Ajofysiikka: nelipyöräinen voimamalli. Pelkkä data (ei grafiikkaa), kiinteä askel, sama syöte antaa aina saman tuloksen.
// Merkit: f = eteen, r = oikealle, kulmanopeus r > 0 kääntää oikealle, yaw pienenee oikealle. SI-yksiköt.
// VAUHTI: autojen oma aika kulkee 1,1-kertaisena. Voimat, säteet ja painonsiirto pysyvät siis fysikaalisina, mutta peli on nopeampi.
import { viritys, SAADOT, KITKA, VIERINTA } from './viritys.js';
export const VAUHTI = 1.1, G = 9.81; const OSIA = 4, AS = Math.PI / 180, rajaa = (v, a, b) => v < a ? a : v > b ? b : v, peh = (a, b, x) => { x = rajaa((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// Ajotilat: abs/tcs/esc/vasta 0..1, kaasu = polkimen nopeus, ratti = ohjauksen nopeus, pida = automaatti pitää vaihteen luisussa.
// Fysiikka on kaikissa tiloissa sama, vain avut ja syötteen nopeus muuttuvat.
export const TILAT = {
  katu: { nimi: 'Katu', abs: 1, tcs: .7, esc: .5, vasta: .5, kaasu: .95, ratti: 1 }, hybridi: { nimi: 'Hybridi', abs: 1, tcs: .15, esc: .1, vasta: .75, kaasu: 1.2, ratti: 1.05, kartta: .85 },
  drift: { nimi: 'Drift', abs: 1, tcs: 0, esc: 0, vasta: .85, kaasu: 1.1, ratti: 1.25, lisalukko: 6, pida: 1, kartta: .7 }, taituri: { nimi: 'Taituri', abs: 0, tcs: 0, esc: 0, vasta: 0, kaasu: 1, ratti: 1.15, pida: 1 }, oma: { nimi: 'Oma', abs: 1, tcs: .15, esc: .1, vasta: .75, kaasu: 1.1, ratti: 1.05 }
};
export const PAATILAT = ['katu', 'hybridi', 'drift'];
// Vastaohjausavun osuus tilan enimmäisavusta sivuluisun mukaan (astetta, osuus): alkava 25 %, kohtalainen 55 %, drifti 75 %, suuri kulma 85 %. Yli 65° auton saa pyöräyttää.
const APU = [[0, 0], [3, 0], [6, .3], [13, .72], [22, .93], [36, 1], [62, 1], [85, .2], [180, 0]];
const apuKayra = d => { for (let i = 1; i < APU.length; i++) if (d <= APU[i][0]) { const [a, b] = APU[i - 1], [c, e] = APU[i], q = (d - a) / (c - a); return b + (e - b) * q * q * (3 - 2 * q); } return 0; };
// Näppäimen täysi kääntökulma hitaassa ajossa (km/h, astetta). Kovemmassa vauhdissa kulma lasketaan renkaiden sallimasta sivukiihtyvyydestä.
const KULMA = [[0, 38], [20, 35], [40, 27], [60, 19], [80, 13], [100, 9], [120, 6.5], [150, 4.5], [180, 3], [220, 2.2], [250, 1.8]];
const kulma = kmh => { for (let i = 1; i < KULMA.length; i++) if (kmh <= KULMA[i][0]) { const [a, b] = KULMA[i - 1], [c, d] = KULMA[i]; return b + (d - b) * (kmh - a) / (c - a); } return 1.8; };
const PAINOT = [[1 / 3, 2.6], [2 / 3, 1.8], [1, .8]]; // maakosketuksen näytteet: osuus matkasta, paino
export const KOE = { tas: .2, w: 62, ay: .97, vn: .3, vb: .15, en: .26, ta: .8, va: .5, si: .25, hv: .3, hp: .45, h1: 1, h2: 8, hd: .3 }; // tas = kosketuksen tasoitus (s), w = ohjauksen ominaistaajuus, ay = täyden ohjauksen osuus pidosta, vn/vb = kuljettajan kiertymisen ja sivuluisun tasaus normaaliajossa (s), en = ennakko luisussa (s), ta = etupään tasapaino, va/si = pelaajan vaikutus luisussa, hv = kuinka kauan vastakkaista ohjausta pidetään ennen heittoa (s), hp = etupään osuus pidosta heitossa, h1/h2 = uuden luisun kulma, jossa apu ottaa kiinni (astetta), hd = vaimennuksen kevennys heitossa
// Renkaan voimakäyrä: suhteellinen luisto (1 = huippu, 8° tai 12 %) ja osuus huippuvoimasta. Leveä huippu, loiva lasku liukukitkaan 0,85.
const RENGAS = [[0, 0], [.125, .25], [.25, .48], [.5, .78], [.75, .95], [1, 1], [1.5, .98], [2.25, .94], [3.125, .9], [4.375, .87], [5.625, .85]];
const KAYRA = (() => { // monotoninen kuutiosplini taulukoksi: ei kulmia eikä hyppyjä
  const n = RENGAS.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((RENGAS[i + 1][1] - RENGAS[i][1]) / (RENGAS[i + 1][0] - RENGAS[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return Float32Array.from({ length: 578 }, (_, q) => { const s = Math.min(q / 100, 5.625); let i = 0; while (i < n - 2 && s > RENGAS[i + 1][0]) i++; const [a, y0] = RENGAS[i], [b, y1] = RENGAS[i + 1], h = b - a, t = (s - a) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * h * m[i + 1]; });
})();
export const kayra = (s, l) => { const x = Math.min(s, 5.7) * 100, i = x | 0, y = KAYRA[i] + (KAYRA[i + 1] - KAYRA[i]) * (x - i); return s <= 1 ? y : 1 - (1 - y) * (1 - l) / .15; };
const pyora = () => ({ w: 0, k: 0, al: 0, S: 0, N: 0, Fx: 0, Fy: 0, mu: 1, T: 65, kul: 0, komp: 0, g: null, abs: 1, teho: 0, maassa: true, pinta: 'asfaltti', et: -1, jT: 80, esc: 0, ux: 0, uy: 0, Fr: 0 });

export class Ajo {
  constructor(maailma, auto) { this.m = maailma; this.sarja = 'vakio'; this.apu = { ...TILAT.hybridi }; this.asetus = { herkkyys: 1, manuaali: false, sekv: false, laukaisu: true, keli: 'kuiva' }; this.p = [0, 1, 2, 3].map(pyora); this.x = this.z = this.y = this.yaw = 0; this.vaihda(auto); this.nolla(); }
  vaihda(auto) { this.auto = auto; this.o = viritys(auto, this.sarja); this.vaihde = 1; this.w = this.o.moottori.tyhja; }
  nolla() {
    this.vx = this.vz = this.vy = this.r = this.ohj = this.kaasu = this.jarru = this.vf = this.vl = this.luistaa = false; this.rv = this.heitto = this.pitoT = this.hs = this.luisto = this.kall = this.keik = this.vkall = this.vkeik = this.ax = this.ay = this.beta = this.isku = this.db = this.bv = 0; this.u = this.uv = this.luisu = this.ohjv = this.kasiv = this.linj = 0; this.kytkin = 1; this.lukossa = false; this.vaihtoT = 0; this.vaihtoOd = 0; this.vaihde = 1; this.w = this.o.moottori.tyhja; this.turbo = 0; this.rajoitin = false; this.tcs = 1; this.kierros = 0; this.apuv = 0; this.wslip = 0; this.pakkoT = 0; this.kaatunut = 0; this.lauk = 0; this.vapaalla = 0; this.bf = this.bt = this.bfv = this.tasap = this.Mratti = 0; this.seisoo = true;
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
  // s: {kaasu, jarru 0..1, ohj -1..1 (oikea +), kasi, tarkka, kytkin, anaOhj, anaPol, ratti}
  syote(dt, s) {
    const o = this.o, A = this.apu, J = SAADOT, v = Math.hypot(this.vf, this.vl); let ka = s.kaasu * (s.tarkka ? .45 : 1), ja = s.jarru * (s.tarkka ? .38 : 1);
    if (!this.asetus.manuaali) { // automaatti: pakki kytkeytyy vasta pysähdyttyä
      if (this.vaihde >= 0 && s.jarru > .1 && s.kaasu < .1 && this.vf < .5) { this.pakkoT += dt; if (this.pakkoT > .12) this.kytkeVaihde(-1); } else if (this.vaihde <= 0 && s.kaasu > .1 && s.jarru < .1 && this.vf > -.6) this.kytkeVaihde(1); else this.pakkoT = 0;
      if (this.vaihde < 0) [ka, ja] = [ja, ka];
    }
    if (this.vaihde < 0 && A.tcs > 0) ka *= 1 - .45 * peh(3, 6, -this.vf); // peruutuksessa täysi vääntö veisi etuvetoisen keulan
    // Näppäin: poljin täyttyy 0,28 s ja vapautuu 0,16 s. Nopeus riippuu asennosta, joten näpyttely antaa tasaisen osakaasun.
    const pol = (x, t, ylos, alas, ana) => ana ? x + rajaa(t - x, -dt * 16, dt * 4) : t > x ? Math.min(t, x + dt * 1.155 * (1.6 - 1.2 * x) / ylos) : Math.max(t, x - dt * 1.155 * (.4 + 1.2 * x) / alas), kv0 = (A.kaasu || 1) * J.kaasuvaste;
    if (s.anaPol && A.kartta && ka > 0) ka = Math.pow(ka, A.kartta); // liu'un keskialueella enemmän vääntöä
    this.kaasu = pol(this.kaasu, ka, .28 / kv0, .16, s.anaPol); this.jarru = pol(this.jarru, ja, .18 / J.jarruvaste, .12, s.anaPol); this.kasiv += rajaa((s.kasi ? 1 : 0) - this.kasiv, -dt / .14, dt / .07);
    // --- ratti ---
    // Etu- ja taka-akselin kulkusuunnat jäykän kappaleen nopeudesta (sis. kulmanopeus)
    const eteen = this.vf > -1, vx = Math.max(this.vf, 1), b = this.beta, bf = eteen && v > 1.5 ? Math.atan2(this.vl + this.r * o.a, vx) : 0, bt = eteen && v > 3 ? Math.atan2(this.vl - this.r * o.b, vx) : 0, taka = (this.p[2].S + this.p[3].S) / 2; this.bfv += (rajaa((bf - this.bf) / dt, -7, 7) - this.bfv) * Math.min(1, dt * 45); this.bf = bf; this.bt = bt;
    this.db += (rajaa((b - this.bv) / dt, -7, 7) - this.db) * Math.min(1, dt * 40); this.bv = b;
    // Luisun tunnistus hystereesillä: alkaa, kun taka-akseli luistaa selvästi, ja loppuu vasta pidon palattua. Osuus muuttuu aina liukuen.
    const dl = b * bt > 0 ? Math.min(Math.abs(b), Math.abs(bt)) : 0; // hitaan ajon geometrinen sivuluisu ei ole luisua
    if (!eteen || v < 3.5 || taka < .5 || dl < 2.5 * AS) this.luistaa = false; else if (taka > .85 && dl > 4 * AS) this.luistaa = true;
    const luisu = this.luistaa ? apuKayra(dl / AS) * peh(3.5, 7, v) : 0; this.luisu += (luisu - this.luisu || 0) * Math.min(1, dt * (luisu > this.luisu ? 22 : 8)); const L = this.luisu;
    // --- virtuaalikuljettaja: näppäin liikuttaa ratin pyyntöä u, ja tämä on ohjauksen ainoa varsinainen pehmennys ---
    const vasta = L > .05 && s.ohj * b > 0, lukko = o.lukko + (A.lisalukko || 0) * AS, nop = (A.ratti || 1) * (s.anaOhj ? 3 : 1), suu = s.ohj, kaan = suu * this.u < -.01;
    const Tn = (vasta ? .12 / J.ohjnop : kaan ? .09 / J.ohjnop : !suu ? .16 / J.palautus : .24 / J.ohjnop) / nop, vm = 1 / Tn, uvt = rajaa((suu - this.u) * 28, -vm, vm); this.uv += rajaa(uvt - this.uv, -vm * dt / .03, vm * dt / .03); this.u = rajaa(this.u + this.uv * dt, -1, 1); if (!suu && Math.abs(this.u) < .004) this.u = this.uv = 0;
    // Heitto puolelta toiselle: luisussa pidetty vastakkainen ohjaus on tahallinen siirtymä, lyhyt painallus pelkkä korjaus. Apu ei silloin vastusta kiertymistä, ja lupa kestää keskikohdan yli uuteen luisuun asti.
    const hs = Math.sign(suu), pit = Math.abs(suu) > .35; if (pit && L > .25 && suu * b > 0) this.pitoT = (this.hs === hs ? this.pitoT : 0) + dt; else if (!pit || hs !== this.hs) this.pitoT = 0; else if (this.pitoT > 0) this.pitoT += dt; if (pit) this.hs = hs;
    const uusi = -b * hs, heT = this.pitoT > KOE.hv && this.pitoT < 2.6 ? 1 - peh(KOE.h1 * AS, KOE.h2 * AS, uusi) : 0; this.heitto += (heT - this.heitto) * Math.min(1, dt * (heT > this.heitto ? 9 : 7)); const H = this.heitto * (A.vasta > 0 ? 1 : 0);
    // Täysi pyyntö vastaa renkaiden sallimaa sivukiihtyvyyttä: geometrinen kulma atan(L ay / v²) + akselien luistokulmien ero. Hitaasti ajettaessa kulmataulukko.
    const vv = Math.max(v * v, 1), kit = this.p[0].kitka || 1, pitoG = KOE.ay * Math.min(o.mue[0], o.mue[1]) * kit * G, laskettu = Math.atan(o.WB * pitoG / vv) + Math.max(.5 * AS, .95 * o.ap[0] - .72 * o.ap[1]), nopea = peh(8, 20, v), vh = 1 + (J.nopherk - 1) * peh(18, 34, v);
    const taulu = Math.min(kulma(v * 3.6) * AS * (1 - nopea) + Math.min(laskettu, kulma(v * 3.6) * AS * 1.6) * nopea, lukko, eteen ? 9 : Math.atan(.42 * G * o.WB / vv)) * this.asetus.herkkyys * J.ohjherk * vh, su = Math.sign(this.u), huippu = o.ap[0] * 1.05 + Math.max(0, bf * su), norm = v > 6 ? Math.min(taulu, huippu) : taulu; let raja = norm + Math.max(0, Math.min(huippu, lukko) - norm) * H;
    if (L > 0 && this.u * b > 0) raja = Math.max(raja, norm + (Math.max(norm, Math.min(lukko, Math.abs(bf) + 12 * AS)) - norm) * L); // vastaohjaukseen lisää kääntövaraa
    const u2 = su * Math.pow(Math.abs(this.u), s.ratti ? 1.4 : 1.2), P = this.p, ennak = rajaa(this.db * J.vastav, -1.2, 1.2); this.ohjp = u2 * norm;
    this.rv += (u2 * pitoG * Math.min(1, this.asetus.herkkyys * J.ohjherk * vh) / Math.max(v, 6) - this.rv) * Math.min(1, dt / .16); const re = this.rv - this.r; const tahto = (1 - A.esc) * Math.max(this.kasiv, peh(.4, .8, this.kaasu) * peh(o.kp, 2 * o.kp, Math.max(P[2].k, P[3].k))); // sutiminen tai käsijarru = pelaaja haluaa luisuun
    const suora = u2 * raja + (rajaa(re, -.5, .5) * (re * this.r > 0 ? .3 : 1) * KOE.vn + ennak * KOE.vb) * J.ohjvaim * peh(10, 26, v) * (1 - L) * (1 - Math.max(tahto, H)) * (eteen ? 1 : 0); // kuljettaja tasaa kiertymisen pyydettyyn (v = säde × kulmanopeus) pelkällä ohjauksella, koriin ei lisätä voimia
    // Itsesuuntautuminen: kun ote ratista on löysä, caster kääntää pyöriä kohti etuakselin kulkusuuntaa (kaikissa tiloissa)
    const vapaa = (1 - Math.abs(this.u)) * peh(2, 9, v) * (eteen ? 1 : 0), its = rajaa(.35 * J.itse, 0, .95) * vapaa * peh(3 * AS, 12 * AS, dl);
    // Vastaohjausapu: etupyörät etuakselin kulkusuuntaan + ennakko sivuluisun muutoksesta + kulma, jolla etupää kumoaa takapään kiertomomentin.
    const qv = rajaa((P[2].Fy + P[3].Fy) * o.b / o.a / Math.max(1, P[0].mu * P[0].N + P[1].mu * P[1].N), -.9, .9), tp = Math.abs(qv) > .01 ? (1 - Math.sqrt(1 - qv * qv)) / qv * o.ap[0] : 0; this.tasap += (tp - this.tasap) * Math.min(1, dt * 14);
    const sop = bf + rajaa(ennak * KOE.en, -.2, .2) * (this.db * hs < 0 ? 1 - KOE.hd * H : 1) + this.tasap * KOE.ta * (.35 + .65 * this.kaasu), suht = sop + u2 * o.ap[0] * ((this.u * b > 0 ? KOE.va : KOE.si) * (1 - H) + KOE.hp * H), w = L * (1 - Math.pow(1 - Math.min(1, A.vasta), 1.4)) * (1 - (this.u * b < 0 ? .55 * Math.abs(this.u) * peh(30 * AS, 50 * AS, dl) : 0)); // syvällä luisussa väärä ohjaus on jo pelaajan virhe
    const vapaana = suora + (bf - suora) * its; this.apuv = (suht - vapaana) * w; const tav = rajaa(vapaana + this.apuv, -lukko, lukko);
    // Toisen kertaluvun ohjaus: hitaus, vaimennus ja renkaiden palauttava momentti. Kulma ei koskaan hyppää tavoitteeseen.
    const P0 = this.p[0], P1 = this.p[1], jatto = p => .028 + .035 * Math.max(0, 1 - p.S / 1.4), Mr = -(P0.Fy * jatto(P0) + P1.Fy * jatto(P1)) * J.itse; this.Mratti = Mr;
    const wn = KOE.w, ze = J.ohjvaim, kv = wn * wn;
    this.ohjv = (this.ohjv + dt * (kv * (tav - this.ohj) + Mr / 38 + 2 * ze * wn * this.bfv * Math.max(w, its))) / (1 + 2 * ze * wn * dt + kv * dt * dt); const rk = 8.5 * (A.ratti || 1); this.ohjv = rajaa(this.ohjv, -rk, rk); this.ohj += this.ohjv * dt; if (Math.abs(this.ohj) > lukko) { this.ohj = Math.sign(this.ohj) * lukko; this.ohjv = 0; } if (v < .3 && !suu && Math.abs(this.ohj) < 1e-4) this.ohj = this.ohjv = 0;
  }
  vaihteisto(T, s) { // automaatti
    const o = this.o, M = o.moottori, n = o.vaihteet.length; if (o.sahko || this.asetus.manuaali || this.vaihde < 1) return; this.vaihtoOd -= T; if (this.vaihtoOd > 0 || s.kasi) return; const liuku = Math.abs(this.beta) > 9 * AS, va = (liuku ? Math.max(Math.hypot(this.vf, this.vl), (this.w / (o.vaihteet[this.vaihde - 1] || 1)) * o.R) : Math.abs(this.vf)) / o.R, i = this.vaihde - 1, wv = va * o.vaihteet[i], k = this.kaasu, red = M.puna, yl = red * (.42 + .53 * peh(.15, .95, k)), al = red * (liuku ? .24 + .2 * peh(.3, .7, k) : .2 + .34 * peh(.3, 1, k)); this.rajT = this.rajoitin ? (this.rajT || 0) + T : Math.max(0, (this.rajT || 0) - T);
    if (i < n - 1 && !this.ilmassa && ((wv > yl && !liuku) || (this.rajT > (liuku && this.apu.pida ? .9 : .22) && wv > red * .45))) { this.rajT = 0; this.kytkeVaihde(this.vaihde + 1); } else if (i > 0 && wv < al) { let q = i; while (q > 0 && va * o.vaihteet[q] < al && va * o.vaihteet[q - 1] < red * (k > .8 ? .86 : liuku && k > .4 ? .78 : .62)) q--; if (q !== i) this.kytkeVaihde(q + 1); }
  }

  askel(dt, s) {
    if (this.kaatunut) { this.kaatunut += dt; }
    this.syote(dt, s); const o = this.o, T = dt * VAUHTI, h = T / OSIA, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), d0 = o.WB / 2, t2 = o.raide / 2; let maassa = 0;
    const al = this.m.alla(this.x, this.z, this.y + .3, this.a); this.pinta = al.pinta; const q = this.q ||= {};
    for (let i = 0; i < 4; i++) { const p = this.p[i], L = i < 2 ? d0 : -d0, S = i & 1 ? t2 : -t2, X = this.x + fx * L - fz * S, Z = this.z + fz * L + fx * S, yb = Math.max(p.g ?? -1e9, this.y), e = this.m.alla(X, Z, yb - 1.05, q); p.pinta = e.pinta; p.et = e.et; const ey = e.y, gy = Math.min(this.tasoitus(X, Z, yb, ey), yb + .55); this.reuna(X, Z, yb, ey); if (p.g == null || Math.abs(gy - p.g) > 3) p.g = gy; p.g0 = p.g; p.gt = p.g + (gy - p.g) * Math.min(1, T * 28); }
    this.vaihteisto(T, s); this.avut(T, s); this.sf = rajaa((this.p[0].g + this.p[1].g - this.p[2].g - this.p[3].g) / (2 * o.WB), -.5, .5); this.sr = rajaa((this.p[1].g + this.p[3].g - this.p[0].g - this.p[2].g) / (2 * o.raide), -.5, .5); const vf0 = this.vf, vl0 = this.vl; this.Fs = this.Fl = 0;
    for (let j = 0; j < OSIA; j++) { for (const p of this.p) p.g = p.g0 + (p.gt - p.g0) * (j + 1) / OSIA; this.osa(h, s); }
    for (const p of this.p) { if (p.maassa) maassa++; const kuuma = p.teho / o.massa * 1500; p.T += (kuuma * .00062 - (p.T - 35) * (.018 + Math.abs(this.vf) * .0006)) * T; p.T = Math.min(p.T, 190); p.kul = Math.min(1, p.kul + kuuma * T * 6e-9); p.jT += (Math.abs(p.jv || 0) * .0016 - (p.jT - 25) * (.02 + Math.abs(this.vf) * .0012)) * T; }
    this.ilmassa = maassa === 0; this.ax += (this.Fs / OSIA / o.massa - this.ax) * Math.min(1, T * 18); this.ay += (this.Fl / OSIA / o.massa - this.ay) * Math.min(1, T * 18); const lt = this.p.reduce((a, p) => a + (p.pinta === 'asfaltti' ? p.teho : 0), 0); this.luisto += (rajaa((lt - 7000) / 60000, 0, 1) - this.luisto) * Math.min(1, T * 14);
    // lepokitka: pysähtynyt auto pysyy paikallaan
    const pys = Math.hypot(this.vf, this.vl) < .16 && Math.abs(this.r) < .08 && this.kaasu < .03 && !this.ilmassa && Math.hypot(this.sf, this.sr) < .42; this.seisoo = pys; if (pys) { this.vx = this.vz = this.r = this.vf = this.vl = this.beta = 0; for (const p of this.p) p.w = 0; }
    const mm = this.m; if (this.x < mm.x0 + 25 || this.x > mm.x1 - 25 || this.z < mm.z0 + 25 || this.z > mm.z1 - 25) { this.x = rajaa(this.x, mm.x0 + 25, mm.x1 - 25); this.z = rajaa(this.z, mm.z0 + 25, mm.z1 - 25); this.vx *= -.2; this.vz *= -.2; this.raja = true; }
    this.tormaa(); if (![this.x, this.y, this.z, this.yaw, this.vx, this.vz, this.r, this.w].every(Number.isFinite)) { const v = this.varma; this.virheita = (this.virheita || 0) + 1; if (v) this.aseta(...v); } else this.varma = [this.x, this.z, this.yaw, this.y + .5];
  }
  // Maasto ja tiet koostuvat tasoista, joiden taitteet eivät ole oikeita kuoppia. Kosketuskorkeus on symmetrinen painotettu keskiarvo
  // kulkusuunnassa, joten mäet säilyvät ilman viivettä mutta taite muuttuu kaareksi. Jyrkkä reuna (silta, muuri) jää pois keskiarvosta.
  tasoitus(X, Z, yb, y0) {
    const v = Math.hypot(this.vx, this.vz), L = Math.min(9, v * KOE.tas); if (L < .15) return y0; const dx = this.vx / v * L, dz = this.vz / v * L, q = this.q2 ||= {}; let s = y0 * 3, w = 3;
    for (const [k, p] of PAINOT) { const h1 = this.m.alla(X + dx * k, Z + dz * k, yb - 1.05, q).y, h2 = this.m.alla(X - dx * k, Z - dz * k, yb - 1.05, q).y, ra = .25 + .22 * L * k; if (Math.abs(h1 - y0) < ra && Math.abs(h2 - y0) < ra) { s += (h1 + h2) * p; w += 2 * p; } } return s / w;
  }
  avut(T, s) { // ABS, luistonesto ja ajonvakautus: vain jarruja ja moottorin vääntöä
    const o = this.o, A = this.apu, v = Math.abs(this.vf); this.absOn = this.escOn = false;
    for (const p of this.p) { const lk = -p.k * Math.sign(p.ux || 1); if (A.abs && v > 1.6 && lk > o.kp * 1.15) { p.abs = Math.max(.12, p.abs - T * 16 * A.abs); if (this.jarru > .05) this.absOn = true; } else p.abs = Math.min(1, p.abs + T * 5); p.esc = 0; }
    const lau = this.lauk > 0, tc = lau ? .4 : A.tcs * (A.tcs < .5 ? 1 - Math.max(this.luisu, this.heitto) : 1); let kx = 0; for (let i = 0; i < 4; i++) if (i < 2 ? o.jako > 0 : o.jako < 1) kx = Math.max(kx, this.p[i].k * Math.sign(this.vaihde || 1)); const kt = o.kp * (1.1 + 2.6 * (1 - tc)); let tav = 1; if (tc > 0 && kx > kt) tav = lau ? Math.max(.8, 1 - (kx - kt) / kt * .2) : Math.max(.06 + .55 * (1 - tc) * (1 - .6 * peh(4, 14, v)), 1 - (kx - kt) / kt * (.7 + tc)); this.tcs += (tav - this.tcs) * Math.min(1, T * (tav < this.tcs ? 30 : 7)); this.tcsOn = this.tcs < .92 && this.kaasu > .1;
    if (s.jarru > .5 && s.kaasu > .5 && v < 1 && this.asetus.laukaisu && A.tcs > 0) this.lauk = 2.5; else if (this.lauk > 0) this.lauk -= T; this.pito = s.jarru > .5 && s.kaasu > .5 && v < 2;
    this.r0 = 0; if (this.vf > 6) { const mu = o.mue[0] * this.p[0].kitka, vk = 27; this.r0 = rajaa(this.vf * Math.tan(this.ohjp) / (o.WB * (1 + (this.vf / vk) ** 2)), -.95 * mu * G / this.vf, .95 * mu * G / this.vf); if (A.esc && !(A.esc < .3 && (this.kasiv > .1 || this.luisu > .2 && this.kaasu > .25))) { const e = this.r - this.r0, sg = Math.sign(this.r), yli = sg * e, toler = .1 + .25 * (1 - A.esc), ylib = Math.abs(this.beta) - (3.5 + 9 * (1 - A.esc)) * AS, F = o.jarru * .5 * A.esc; if (yli > toler && ylib > 0) { this.p[sg > 0 ? 0 : 1].esc = Math.min(1, (yli - toler) * 2.2 + ylib * 4) * F; this.tcs = Math.min(this.tcs, 1 - .8 * A.esc); this.escOn = true; } else if (Math.abs(this.r0) > .15 && this.r0 * e < 0 && Math.abs(e) > toler * 1.6 + .1) { this.p[this.r0 > 0 ? 3 : 2].esc = Math.min(1, Math.abs(e) - toler) * F * .3; this.escOn = true; } } }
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
      const auki = s.kasi || s.kytkin || (this.pito && this.lauk > 0) || this.vaihtoT > 0 || !ig; this.kytkin = auki ? 0 : Math.min(1, this.kytkin + h * (this.lauk > 0 ? 30 : this.asetus.sekv && Math.abs(vf) > 3 ? 60 : this.kaasu > .5 ? 11 : 5)); this.turbo += ((ka > .25 ? ka * peh(1000, 2300, this.rpm) : .1) - this.turbo) * Math.min(1, h * (ka > .25 ? 7 : this.luisu > .2 ? 1.5 : 4));
      if (this.w > M.puna) this.rajoitin = true; else if (this.w < M.puna - 22) this.rajoitin = false; const ti = rajaa(this.rpm / 100, 0, 78.9), ta = ti | 0, taysi = (M.taulu[ta] + (M.taulu[ta + 1] - M.taulu[ta]) * (ti - ta)) * (1 - M.ahdin * (1 - this.turbo)), jar = M.T * (.05 + .13 * this.w / M.puna); let Te = this.rajoitin || vf > o.vmax || this.vaihtoT > 0 ? -jar : taysi * ka - jar * (1 - ka); if (this.pito && this.lauk > 0 && this.rpm > 3900 * (o.tyyppi === 'diesel' ? .7 : 1)) Te = -jar; if (this.w < M.tyhja) Te += (M.tyhja - this.w) * M.T * .03;
      // Kaasulla kytkin luistaa, kunnes moottori on vääntöalueella: muuten turbomoottori tukehtuu, kun vauhti putoaa luisussa
      const veto = M.tyhja * (1.12 + (this.apu.pida ? 3 : 2) * (o.tyyppi === 'diesel' ? .6 : 1) * peh(.3, .75, this.kaasu)); if (this.lukossa && (this.kytkin < 1 || Math.abs(wd) < Math.max(M.tyhja * 1.12, this.kaasu > .3 && (this.vaihde <= 2 || Math.abs(this.beta) > .15) ? veto * .85 : 0) || wd < 0)) this.lukossa = false;
      if (!this.lukossa) { const luk = wd < veto * .85 && this.kaasu > .3 && this.lauk <= 0 ? rajaa((this.w - veto * .7) / (veto * .3), 0, 1) : wd < M.tyhja * 1.15 ? rajaa((this.w - .92 * M.tyhja) / (M.tyhja * (1.4 + 2.2 * this.kaasu)), 0, 1) * peh(0, .12, this.kaasu) : 1, kap = M.T * 1.7 * this.kytkin * luk, d = this.w - wd, n = kap / 14; Tm = Math.abs(d) < 14 ? n * d : kap * Math.sign(d); vaim = Math.abs(d) < 14 ? n : kap / Math.abs(d); this.w += h * (Te - Tm) / (M.hitaus + h * vaim); if (this.vaihtoT > 0 && wd > M.tyhja) this.w += (wd - this.w) * Math.min(1, h * (this.asetus.sekv ? 70 : 16)); if (this.kytkin >= 1 && wd > Math.max(M.tyhja * 1.15, this.kaasu > .3 ? veto * .85 : 0) && Math.abs(d) < 12) { this.lukossa = true; this.w = wd; } }
      else { Tm = Te; this.w = wd; hit = M.hitaus * ig * ig; } this.w = rajaa(this.w, 0, M.puna * 1.12);
    }
    const Tv = Tm * ig * (Tm * wd >= 0 ? o.eta : 1 / o.eta), nv = jf > 0 && jf < 1 ? 4 : 2; let Tf = Tv * jf, Tr = Tv * (1 - jf); if (o.keski) { const d = (P[2].w + P[3].w - P[0].w - P[1].w) / 2, X = rajaa(d * 90, -o.keski, o.keski); Tf += X; Tr -= X; }
    const tas = (T, a, b, ve) => { if (!ve) return 0; const kat = o.lsd >= .99 ? 5000 : o.esi + Math.abs(T) * .9 * (T >= 0 ? o.lsd : o.lsdj); return rajaa((a.w - b.w) * 110, -kat, kat); }, Xf = tas(Tf, P[0], P[1], jf > 0), Xr = tas(Tr, P[2], P[3], jf < 1);
    // --- renkaat ---
    const tan = Math.tan(this.ohj), hf = Math.min(1, 1.15 - .15 * this.jarru); let Ff = 0, Fr = 0, Mz = 0, Me = 0, Mr = 0;
    for (let i = 0; i < 4; i++) {
      const p = P[i], e = i < 2 ? 0 : 1, px = e ? -o.b : o.a, py = i & 1 ? t2 : -t2, de = e ? 0 : Math.atan(tan / (1 - o.acker * py * tan / o.WB)), cd = Math.cos(de), sd = Math.sin(de), wx = vf - this.r * py, wy = vr + this.r * px, ux = wx * cd + wy * sd, uy = wy * cd - wx * sd; p.ux = ux; p.uy = uy;
      const vet = e ? jf < 1 : jf > 0, Td = vet ? (e ? Tr / 2 + (i & 1 ? Xr : -Xr) : Tf / 2 + (i & 1 ? Xf : -Xf)) : 0, den = Math.max(Math.abs(ux), Math.abs(p.w * R), 2.6), lx = p.w * R - ux; p.k = lx / den; p.al = Math.atan2(uy, Math.max(Math.abs(ux), 2.6)); const sx = p.k / o.kp, sy = -uy / den / o.ap[e], S = Math.hypot(sx, sy); p.S = S;
      const kit = KITKA[p.pinta][this.asetus.keli], lam = 1 - .0008 * Math.max(0, 50 - p.T) - .0006 * Math.max(0, p.T - 130); p.kitka = kit; const irto = kit < .65 ? 2.1 : 1, mu = p.mu = o.mue[e] * kit * lam * (1 - .08 * p.kul) * rajaa(1 - .1 * (p.N / o.N0 - 1), .72, 1.08), F = mu * p.N * kayra(S / irto, kit < .65 ? .93 : o.liuku);
      let dx = 0, dy = 0; if (S > 1e-6) { const g = peh(1, 5, S), l = Math.hypot(lx, uy) || 1; dx = sx / S * (1 - g) + lx / l * g; dy = sy / S * (1 - g) - uy / l * g; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; } let Fx = F * dx; const v0 = Math.max(Math.abs(ux), Math.abs(uy)); p.Fr += (F * dy - p.Fr) * Math.min(1, h * (v0 / (.32 * SAADOT.relaks) + 130 / (1 + v0 / 6))); const Fy = p.Fr = rajaa(p.Fr, -mu * p.N, mu * p.N), jac = S > 1e-6 ? F / S / o.kp * R / den : mu * p.N * 2 / irto / o.kp * R / den;
      const burn = this.pito && this.apu.tcs === 0 && vet, haal = 1 - .4 * rajaa((p.jT - 480) / 450, 0, 1), jw = o.jarru * (e ? (1 - o.jb) : o.jb) / 2 * this.jarru * p.abs * haal * (burn ? 0 : 1) + p.esc + (e ? this.kasiv * o.massa * G * R * .55 : 0) + VIERINTA[p.pinta] * p.N * R; p.jv = jw * p.w;
      const I = o.Iw + (vet ? hit / nv : 0), den2 = I + h * (R * jac + (vet ? vaim * ig * ig / nv : 0)); let w = p.w + h * (Td - R * Fx) / den2; const dj = h * jw / den2; w = Math.abs(w) <= dj ? 0 : w - Math.sign(w) * dj; w = rajaa(w, -260, 420); Fx = rajaa(Fx + jac * (w - p.w), -mu * p.N, mu * p.N); p.w = w; p.Fx = Fx; p.Fy = Fy; p.teho = p.N > 0 && S > .9 ? Math.hypot(Fx, Fy) * Math.hypot(lx, uy) * peh(.9, 1.5, S) : 0;
      const bx = Fx * cd - Fy * sd, by = Fx * sd + Fy * cd; Ff += bx; Fr += by; Mz += px * by - py * bx; Me += bx; Mr += by;
    }
    // --- kori ---
    Ff -= Ns * this.sf; Fr -= Ns * this.sr; const va = Math.hypot(vf, vr), il = .6 * o.cda * va; Me -= Ns * this.sf; Mr -= Ns * this.sr; if (this.kaatunut) { Ff -= Math.sign(vf) * Math.min(.5 * W, Math.abs(vf) / h * o.massa * .2); Fr -= Math.sign(vr) * Math.min(.5 * W, Math.abs(vr) / h * o.massa * .2); }
    this.Fs += Ff - il * vf; this.Fl += Fr; const af = (Ff - il * vf) / o.massa, ar = (Fr - il * 1.8 * vr) / o.massa; this.vx += (af * fx - ar * fz) * h; this.vz += (af * fz + ar * fx) * h; this.r += Mz / o.Iz * h; this.r = rajaa(this.r, -9, 9);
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
