// Ajoneuvon fysiikka: jäykkä runko ja kaksi jousitettua pyörää, joilla on oma pyörimisnopeus. y osoittaa ylös, kulma kasvaa nokan noustessa.
export const DT = 1 / 240;
const o = { s: 0, nx: 0, ny: 1 };
export function uusi(A, M, x = 2) {
  const y = M.y(x) + Math.max(...A.pyorat.map(p => p[2] - p[1])) + .02; return { A, M, x, y, a: 0, vx: 0, vy: 0, w: 0, t: 0, bensa: 1, ilma: 0, kierto: 0, keula: 0, isku: 0, kolari: false, kier: 0, maassa: 0, p: A.pyorat.map(([px, py, r, veto]) => ({ x: px, y: py + A.liike - A.painuma + A.lasku, r, veto, L: A.liike - A.painuma, u: 0, kulma: 0, maa: false, luisu: 0, N: 0, I: A.m * .018 * (r / .33) ** 2 })) };
}
// Yksi askel. kaasu ja jarru välillä 0–1; jarru peruuttaa, kun ajoneuvo on pysähtynyt.
export function askel(q, kaasu, jarru, dt = DT) {
  const { A, M } = q, co = Math.cos(q.a), si = Math.sin(q.a); if (q.bensa <= 0) kaasu = 0; const nousu = q.a - M.kalt(q.x), kevyt = q.p[0].maa && !q.p[1].maa && nousu > .2 ? Math.max(.2, 1 - (nousu - .2) * 1.3) : 1; let Fx = 0, Fy = -A.m * A.g, T = 0, maassa = 0; const vauhti = q.vx * co + q.vy * si;
  for (const p of q.p) {
    const ax = q.x + p.x * co - p.y * si, ay = q.y + p.x * si + p.y * co, dx = si, dy = -co; let L = A.liike, osui = false, nx = 0, ny = 1;
    for (let i = 0; i < 5; i++) { if (!M.osuma(ax + dx * L, ay + dy * L, p.r, o)) break; osui = true; nx = o.nx; ny = o.ny; L -= o.s / Math.max(.4, -(dx * nx + dy * ny)); if (L < -.3) { L = -.3; break; } }
    let Td = 0; const u = p.u; if (kaasu > 0) Td = A.voima * p.veto * p.r * kaasu * kevyt * (u > 0 ? Math.max(0, 1 - (u / A.vmax) ** 3) : 1.2); if (jarru > 0) Td -= vauhti > .6 || u > .8 ? Math.min(A.voima * .8 * p.r * jarru, (Math.max(0, u) / p.r * p.I / dt + 1) * 1e3) : A.voima * .5 * p.veto * p.r * jarru * Math.max(0, 1 + u / (A.vmax * .4));
    const u0 = p.u; p.u += Td * p.r / p.I * dt; if (jarru > 0 && u0 > .8 && p.u < 0) p.u = 0; T += (p.u - u0) * p.I / p.r / dt * (A.reak ?? .55);
    if (osui) {
      maassa++; const tiivis = (p.L - L) / dt, cosv = Math.max(.4, -(dx * nx + dy * ny)); let F = A.k * (A.liike - L) + A.c * tiivis * (tiivis > 0 ? .8 : 1.15); if (L < .05) F += A.k * 7 * (.05 - L) + Math.max(0, A.c * 2 * tiivis); F = Math.max(0, Math.min(F, A.m * A.g * 14)); const N = F / cosv; if (tiivis > 2.2) q.isku = Math.max(q.isku, tiivis);
      const rx = ax + dx * L - nx * p.r - q.x, ry = ay + dy * L - ny * p.r - q.y, tx = ny, ty = -nx, vt = (q.vx - q.w * ry) * tx + (q.vy + q.w * rx) * ty, slip = p.u - vt, rt = rx * ty - ry * tx, mef = 1 / (1 / A.m + rt * rt / A.I + p.r * p.r / p.I), raja = A.pito * N * dt, J = Math.max(-raja, Math.min(raja, slip * mef)), Ft = J / dt; p.u -= J * p.r * p.r / p.I; p.luisu = Math.abs(slip) > 1.2 ? slip : 0; p.N = N; p.nx = nx; p.ny = ny;
      const fx = nx * N + tx * Ft, fy = ny * N + ty * Ft; Fx += fx; Fy += fy; T += rx * fy - ry * fx; p.maa = true;
    } else { p.maa = false; p.luisu = 0; p.N = 0; p.u *= 1 - .25 * dt; }
    p.L = L; p.kulma -= p.u / p.r * dt; if (!kaasu && !jarru) p.u *= 1 - .22 * dt;
  }
  if (!maassa) T += (kaasu - jarru) * A.ilma * A.I * (q.bensa > 0 || jarru ? 1 : 0); T -= q.w * A.I * (maassa ? .9 : .55);
  // Runko kolhiutuu maahan
  for (const [px, py] of A.runko) { const rx = px * co - py * si, ry = px * si + py * co; if (!M.osuma(q.x + rx, q.y + ry, .04, o)) continue; const vx = q.vx - q.w * ry, vy = q.vy + q.w * rx, vn = vx * o.nx + vy * o.ny, vt = vx * o.ny - vy * o.nx, N = Math.max(0, Math.min(A.m * 420 * o.s - A.m * 9 * vn, A.m * A.g * 12)), Ft = -Math.max(-.45 * N, Math.min(.45 * N, vt * A.m * 20)), fx = o.nx * N + o.ny * Ft, fy = o.ny * N - o.nx * Ft; Fx += fx; Fy += fy; T += rx * fy - ry * fx; if (vn < -3) q.isku = Math.max(q.isku, -vn); q.runkoMaassa = true; }
  const ilm = .32 * Math.hypot(q.vx, q.vy); Fx -= ilm * q.vx; Fy -= ilm * q.vy;
  q.vx += Fx / A.m * dt; q.vy += Fy / A.m * dt; q.w = Math.max(-9, Math.min(9, q.w + T / A.I * dt)); q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.w * dt; q.t += dt; q.maassa = maassa;
  q.bensa = Math.max(0, q.bensa - dt / A.tankki * (.55 + .45 * Math.max(kaasu, jarru * .5))); const hx = A.paa[0] * co - A.paa[1] * si, hy = A.paa[0] * si + A.paa[1] * co; if (M.osuma(q.x + hx, q.y + hy, .15, o) && o.s > .02) q.kolari = true;
}
