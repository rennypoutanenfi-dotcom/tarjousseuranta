// Etsii pasianssiin jaot, jotka ratkeavat kolme korttia kerrallaan kääntäen (ja silloin myös yksi kerrallaan). Tulos: pasianssi/jaot.js
import { writeFileSync } from 'node:fs'; import { jaa, voitto } from '../pasianssi/logiikka.js'; import { ratkaise, auki } from '../pasianssi/ratkaisija.js';
const N = +(process.argv[2] || 600), l = []; let s = 0; const t = performance.now(); while (l.length < N) { const S = jaa(++s), r = ratkaise(S, 3, 12000); if (r.polku && voitto(auki(S, r.polku, 3).S)) l.push(s); }
writeFileSync(new URL('../pasianssi/jaot.js', import.meta.url), `// Ratkeavien jakojen siemenet. Tehty ohjelmalla tyokalut/tee_jaot.mjs, älä muokkaa käsin.\nexport default [${l}];\n`); console.log(`${l.length} jakoa ${s} kokeillusta, ${((performance.now() - t) / 1000).toFixed(1)} s`);
