// Ajoneuvot, viritykset ja hinnat. Mitat metreinä, paikat painopisteestä (x eteen, y ylös).
export const VIRITYKSET = [{ id: 'moottori', nimi: 'Moottori', teksti: 'lisää vääntöä ja vauhtia' }, { id: 'jousitus', nimi: 'Jousitus', teksti: 'pehmeämmät alastulot' }, { id: 'renkaat', nimi: 'Renkaat', teksti: 'parempi pito nousuissa' }, { id: 'tankki', nimi: 'Tankki', teksti: 'bensa riittää pidemmälle' }];
export const KATTO = 12;
// pyorat: [x, y levossa, säde, osuus vedosta]. voima = suurin työntö newtoneina, vmax = pyörän suurin kehänopeus m/s, ilma = pyörimisen kiihtyvyys ilmassa
export const AUTOT = [
  { id: 'avo', nimi: 'Mummon avo', hinta: 0, kuvaus: 'Lempeä ja luotettava', m: 900, I: 1150, pyorat: [[-1.15, -.36, .33, .65], [1.18, -.36, .33, .35]], voima: 4700, vmax: 14.5, pito: 1.02, painuma: .15, liike: .36, ilma: 3.1, tankki: 17, runko: [[-1.8, -.2], [-1.8, .28], [-.6, .33], [.25, .72], [1.45, .28], [1.8, -.16], [0, -.24]], paa: [-.14, .78], perus: 110 },
  { id: 'monkija', nimi: 'Mönkijä', hinta: 3500, kuvaus: 'Kevyt, kaatuu herkästi', m: 360, I: 250, pyorat: [[-.64, -.33, .31, .6], [.66, -.33, .31, .4]], voima: 2150, vmax: 16, pito: 1.12, painuma: .13, liike: .36, ilma: 4.3, tankki: 18, runko: [[-.95, .15], [-.9, .32], [.9, .3], [.96, .12], [0, -.2]], paa: [-.16, 1.1], perus: 150 },
  { id: 'traktori', nimi: 'Traktori', hinta: 9000, kuvaus: 'Hidas, mutta kiipeää hyvin', m: 1750, I: 2300, pyorat: [[-.96, -.1, .62, .8], [.66, -.39, .33, .2]], voima: 13200, vmax: 11, pito: 1.42, painuma: .08, liike: .22, ilma: 2.5, tankki: 27, runko: [[-1.58, .2], [-.58, .5], [.9, .48], [.92, 0], [-.08, -.3]], paa: [-.8, 1.3], reak: .3, perus: 260 },
  { id: 'maasturi', nimi: 'Maasturi', hinta: 20000, kuvaus: 'Neliveto ja pitkä jousto', m: 1350, I: 1950, pyorat: [[-1.08, -.44, .44, .5], [1.12, -.44, .44, .5]], voima: 8600, vmax: 18, pito: 1.25, painuma: .2, liike: .52, ilma: 3.1, tankki: 22, runko: [[-1.72, -.12], [-1.72, .34], [-.62, 1.02], [.48, .86], [1.5, .38], [1.6, -.12], [0, -.22]], paa: [-.18, .96], perus: 420 },
  { id: 'kiituri', nimi: 'Mäkikiituri', hinta: 48000, kuvaus: 'Nopea ja lentää pitkälle', m: 720, I: 900, pyorat: [[-1.04, -.34, .46, .7], [1.16, -.42, .38, .3]], voima: 5900, vmax: 23, pito: 1.3, painuma: .2, liike: .56, ilma: 3.9, tankki: 21, runko: [[-1.5, .1], [-1.2, .56], [-.5, 1], [.3, .74], [1.6, .05], [0, -.25]], paa: [-.22, .84], perus: 700 }
];
export const hinta = (a, n) => Math.round(a.perus * 1.42 ** n / 10) * 10;
// Viritetty ajoneuvo fysiikalle. v = [moottori, jousitus, renkaat, tankki], rata antaa pidon ja painovoiman.
export function viritetty(a, v, rata) {
  const [m, j, r, t] = v, k = a.m * rata.g / 2 / a.painuma; return { ...a, voima: a.voima * (1 + .085 * m) * (rata.g / 10.5) ** .7, vmax: a.vmax * (1 + .035 * m), pito: a.pito * (1 + .045 * r) * rata.pito, tankki: a.tankki * (1 + .065 * t), liike: a.liike * (1 + .025 * j), k: k * (1 - .012 * j), c: 2 * (.34 + .03 * j) * Math.sqrt(k * a.m / 2), lasku: .009 * j, I: a.I * (1 + .012 * j), ilma: a.ilma * (rata.g / 10.5) ** .45, g: rata.g };
}
