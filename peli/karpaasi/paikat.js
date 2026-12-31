// Pelin paikat Nummelan kartalla. Jokaisella on oma koordinaatisto: u alueen pitkää sivua pitkin, v siitä kohtisuoraan.
const keh = (cx, cz, ux, uz) => ({ cx, cz, ux, uz, piste(u, v) { return { x: cx + u * ux - v * uz, z: cz + u * uz + v * ux }; }, kulma(a) { return Math.atan2(ux, uz) - a; }, sis(x, z) { return { u: (x - cx) * ux + (z - cz) * uz, v: -(x - cx) * uz + (z - cz) * ux }; } }); // kulma(0) = +u, kulma(π/2) = +v
const PI = Math.PI, norm = (a, b) => { const l = Math.hypot(a, b); return [a / l, b / l]; };
export const OMA = keh(140.6, -371, ...norm(.937, .349)), HUUTO = keh(-707.1, 1046.3, ...norm(.069, .998)), KENTTA = keh(-1277.6, 99.1, ...norm(.841, -.541)), KESKUSTA = keh(361.9, 372.8, ...norm(1, -.01));
export const PAIKAT = {
  oma: { nimi: 'Oma liike', keh: OMA, u: 6, v: -17.5, r: 60 }, huuto: { nimi: 'Autohuutokauppa', keh: HUUTO, u: -7, v: 4, r: 45 }, kentta: { nimi: 'Lentokentän kisat', keh: KENTTA, u: 36, v: -7, r: 45 }, talli: { nimi: 'Unelmatalli', keh: KENTTA, u: -12, v: -14, r: 40 }, keskusta: { nimi: 'Keskustan kisat', keh: KESKUSTA, u: -23, v: 36, r: 40 }
};
for (const k in PAIKAT) { const p = PAIKAT[k]; Object.assign(p, p.keh.piste(p.u, p.v), { id: k }); }
export const TALLI = { u0: -30, u1: 6, v0: -35, v1: -19, h: 6.4 };
// Oman pihan ruudut: kaksi riviä nokat vastakkain keskisaarekkeella
export const RUUDUT = Array.from({ length: 22 }, (_, i) => { const r = i & 1, n = i >> 1, u = -15 + n * 5; return { ...OMA.piste(u, r ? 1.6 : -6), yaw: OMA.kulma(r ? PI / 2 : -PI / 2), u }; });
export const OMARUUDUT = Array.from({ length: 6 }, (_, i) => ({ ...OMA.piste(38 - i * 3.4, -20.2), yaw: OMA.kulma(PI / 2) }));
export const OVET = { paja: { ...OMA.piste(24, -25), nimi: 'Paja' }, toimisto: { ...OMA.piste(-3, -25), nimi: 'Toimisto' }, tiski: { ...HUUTO.piste(-11, 2.6), nimi: 'Meklari' }, kentta: { ...KENTTA.piste(40, -8), nimi: 'Kisatoimisto' }, keskusta: { ...KESKUSTA.piste(-24, 40), nimi: 'Kisatoimisto' }, talli: { ...KENTTA.piste(-12, -18), nimi: 'Unelmatalli' } };
export const HUUTORUUDUT = Array.from({ length: 7 }, (_, i) => ({ ...HUUTO.piste(3.6 + (i >> 1) * 3.9, i & 1 ? -7.4 : 1.2), yaw: HUUTO.kulma(i & 1 ? PI / 2 : -PI / 2) })), HUUTOLAVA = { ...HUUTO.piste(-12, -5), yaw: HUUTO.kulma(PI * .35) };
export const TALLIRUUDUT = Array.from({ length: 12 }, (_, i) => ({ ...KENTTA.piste(TALLI.u0 + 3.4 + (i % 6) * 5.8, i < 6 ? -31 : -24.2), yaw: KENTTA.kulma(PI / 2 - .35) }));
// Yksityisten myyjien pihat: 24 pientaloa tasaisesti eri puolilta Nummelaa, auto tien reunassa talon edessä
export function pihat(m, n = 24) {
  const e = m.talot.filter(t => t.t === 0 && t.h > 2.2 && t.bb[2] - t.bb[0] > 8 && t.bb[2] - t.bb[0] < 24), l = []; for (let i = 0; i < e.length; i += 2) { const t = e[i], x = (t.bb[0] + t.bb[2]) / 2, z = (t.bb[1] + t.bb[3]) / 2; if (Math.hypot(x - 0, z + 200) > 1900 || x < m.x0 + 200 || x > m.x1 - 200) continue; const q = m.lahinTie(x, z, 6, 45); if (!q || q.r.c < 4 || q.r.u || q.r.y || q.d < 9 || q.d > 40 || q.s < 10 || q.s > q.r.L - 10) continue; const nx = (x - q.x) / q.d, nz = (z - q.z) / q.d, s = m.puoli(q.r, q.s) + 1.5, ax = q.x + nx * s, az = q.z + nz * s, o = {}; if (Math.abs(m.maa(ax + nx * 2, az + nz * 2) - m.maa(ax - nx * 2, az - nz * 2)) > .9) continue; const a = m.alla(ax, az, 1e3, o); if (a.silta) continue; l.push({ x: ax, z: az, yaw: q.yaw, mx: ax + nx * 2.2, mz: az + nz * 2.2, tie: q.r.n || 'Nummela', talo: t.i, tx: q.x, tz: q.z }); }
  const o = []; let p = l.reduce((a, b) => Math.hypot(a.x - 149, a.z + 372) < Math.hypot(b.x - 149, b.z + 372) ? a : b); const D = new Float64Array(l.length).fill(1e9); while (o.length < Math.min(n, l.length) && p) { o.push(p); let b = -1, bi = -1; l.forEach((q, i) => { D[i] = Math.min(D[i], Math.hypot(q.x - p.x, q.z - p.z)); if (D[i] > b) { b = D[i]; bi = i; } }); p = l[bi]; } return o;
}
