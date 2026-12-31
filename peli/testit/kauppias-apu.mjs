// Botti, joka pelaa Kauppakarpaasia pelkillä säännöillä: ostaa, tinkii, kunnostaa, myy, palkkaa ja laajentaa
import { Talous, KAUPUNGIT, TASOT } from '../karpaasi/talous.js'; import { VIAT } from '../karpaasi/mallit.js';
export function tingi(k, T, raja) { // ostaja aloittaa alhaalta, myyjä ylhäältä; askel kohti omaa rajaa
  let h = k.myynti ? k.pyynti : k.pyynti * .78, n = 0; if (k.myynti) { k.keino('kunto'); if (k.p.keinot.juttu > .3) k.keino('juttu'); } else for (const v of k.viat) k.vetoa(v.k);
  while (k.tila === 'auki' && n++ < 14) { if (k.myynti ? k.tarj >= raja && (k.malti < 2 || k.tarj >= h) : k.tarj <= raja && (k.malti < 2 || k.tarj <= h)) return k.hyvaksy(); h = k.myynti ? Math.max(raja, h - (h - raja) * .35) : Math.min(raja, h + (raja - h) * .35); k.tarjoa(Math.round(h)); } return k.tila;
}
export function pelaa(siemen, paivia, { kasva = true, itse = 5 } = {}) {
  const T = new Talous(null, siemen), s = T.s, loki = [], tila = { hata: 0, tarjouksia: 0, ostoja: 0, omaAs: 0, omaKa: 0 };
  for (let p = 1; p <= paivia; p++) {
    let ostot = 0; for (const i of [...s.ilmot]) { if (ostot >= 3 || T.vapaita() < 1 || i.pyynti > s.raha * .8 || i.lato) continue; for (const v of i.auto.viat) if (VIAT[v.k].mista !== 'piilo') v.tied = true; if (i.pyynti > 6000) T.tarkastus(i.auto); const k = T.ostoneuvottelu(i); tila.tarjouksia++; if (tingi(k, T, T.arvo(i.auto, 'tied') * .88) === 'sopu' && T.ostettu(i, k)) { ostot++; tila.ostoja++; } s.ilmot = s.ilmot.filter(q => q !== i); T.kulje(60); }
    for (const a of s.autot) { if (a.liike === 0 && a.tila === 'varasto') { const t = []; if (a.puhdas < .7) t.push({ l: 'pesu' }); for (const v of a.viat) if (v.tied && v.k !== 'kolari') t.push({ l: 'vika', k: v.k }); if (t.length) T.pajaan(a, t); a.pyynti ||= T.suositus(a); if (T.paivia(a) > 12) a.pyynti = Math.round(T.arvo(a, 'tied') * .98); } }
    let palv = 0; while (T.klo < 1200) { T.kulje(5); for (const c of [...s.asiakkaat]) { if (palv >= itse || c.varattu || s.t - c.tuli < 10 || !T.auto(c.auto)) continue; const a = T.auto(c.auto), k = T.myyntineuvottelu(c); palv++; tila.omaAs++; T.kavi(s.liikkeet[0]); if (tingi(k, T, T.arvo(a, 'tied') * .95) === 'sopu') { T.myyty(a, { hinta: k.hinta, hyvitys: k.hyvitys, vaihto: k.vaihto?.auto, lisat: k.lisat, kerrottu: k.kerrottu, nimi: c.nimi }); T.poistu(c, true); tila.omaKa++; } else T.poistu(c); T.s.t += 25; } }
    if (kasva) {
      const myy = li => s.vaki.filter(v => v.rooli === 'myyja' && v.li === li).length, on = r => s.vaki.some(v => v.rooli === r), ota = (r, li) => { const h = s.hakijat.filter(q => q.rooli === r).sort((a, b) => b.taito - a.taito)[0]; if (h) T.palkkaa(h, li); }; if (p > 4 && s.raha > 15000 && !myy(0)) ota('myyja', 0); if (s.raha > 40000 && !on('ostaja')) ota('ostaja', 0); if (s.raha > 45000 && !on('asentaja')) ota('asentaja', 0); if (s.liikkeet.length > 4 && s.vaki.filter(v => v.rooli === 'ostaja').length < s.liikkeet.length / 3) ota('ostaja', 0);
      s.liikkeet.forEach((L, li) => { const n = TASOT[L.taso + 1]; if (myy(li) < 1 + L.taso) ota('myyja', li); if (n && s.raha > n.hinta * 2.2 && T.vapaita(li) < 3) T.laajenna(li); if (!L.markk && s.raha > 20000) L.markk = 1; }); const u = KAUPUNGIT.find(c => !s.liikkeet.some(l => l.k === c.i)); if (u && s.raha > u.avaus * 1.5 + 15000 && T.avaa(u.i)) ota('myyja', s.liikkeet.length - 1); s.raja.max = Math.max(14000, s.raha * .12); s.raja.vara = Math.max(5000, s.liikkeet.length * 4000);
    }
    const v = T.paataPaiva(); if (v.hata) tila.hata++; loki.push(v); T.tap.length = 0;
  }
  return { T, loki, tila };
}
