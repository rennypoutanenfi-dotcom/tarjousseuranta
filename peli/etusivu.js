// Karpaasi Games: etusivu ja pelien avaaminen. Uusi peli = oma html-sivu tähän hakemistoon ja rivi PELIT-listaan.
const luku = n => Math.round(n).toLocaleString('fi-FI');
const PELIT = [
  { id: 'kauppias', nimi: 'Kauppakarpaasi', sivu: 'kauppias.html', kuva: 'kuvat/kauppias.jpg', alt: 'Autokauppias seisoo keltaisen autoliikkeen pihalla autojen välissä', teksti: 'Osta, kunnosta ja myy autoja avoimessa Nummelassa. Tingi, palkkaa myyjiä, aja kisoja ja kasvata liikkeestä ketju.', ennatys: ['kauppias.tila', e => e?.T && `Päivä ${Math.floor(e.T.t / 1440) + 1}, kassassa ${luku(e.T.raha)} €`] },
  { id: 'maki', nimi: 'Mäkikarpaasi', sivu: 'makikarpaasi.html', kuva: 'kuvat/maki.jpg', alt: 'Keltainen avoauto hyppää mäeltä kohti kolikoita', teksti: 'Aja kaasulla ja jarrulla mäkien yli niin pitkälle kuin bensa riittää. Viisi viritettävää ajoneuvoa ja neljä rataa, viimeinen Kuussa.', ennatys: ['maki.tila', e => { const d = Math.max(0, ...Object.values(e?.radat || {})); return d >= 1 && `Pisin ajosi ${luku(Math.floor(d))} m`; }] },
  { id: 'sudoku', nimi: 'Sudoku', sivu: 'sudoku.html', kuva: 'kuvat/sudoku.jpg', alt: 'Sudokuruudukko ja sininen kuulakärkikynä keltaisella pöydällä', teksti: 'Neljä tasoa ja uusi päivän sudoku joka päivä. Vihje kertoo aina, miksi numero kuuluu ruutuun.', ennatys: ['sudoku.tilastot', e => { const n = ['helppo', 'keski', 'vaikea', 'mestari'].reduce((a, t) => a + (e?.[t]?.n || 0), 0); return n > 0 && `Olet ratkaissut ${luku(n)} ${n === 1 ? 'sudokun' : 'sudokua'}`; }] },
  { id: 'pasianssi', nimi: 'Pasianssi', sivu: 'pasianssi.html', kuva: 'kuvat/pasianssi.jpg', alt: 'Kuninkaan, rouvan ja jätkän kortit viuhkana punaisella pöydällä', teksti: 'Tuttu seitsemän pinon pasianssi. Jokaisen jaon voi pelata loppuun asti.', ennatys: ['pasianssi.tilastot', e => { const n = (e?.[1]?.v || 0) + (e?.[3]?.v || 0); return n > 0 && `${luku(n)} ${n === 1 ? 'voitto' : 'voittoa'}`; }] },
  { id: 'ruukki', nimi: 'Ruukin robotit', sivu: 'ruukki.html', kuva: 'kuvat/ruukki.jpg', alt: 'Neljä valimorobottia tiilihallien välissä', teksti: 'Räiskintä Karkkilan ruukinalueella. Puolusta tiilihalleja ja pihoja aalto kerrallaan.', ennatys: ['ruukki.ennatys', e => e?.p > 0 && `Ennätyksesi ${luku(e.p)} pistettä, aalto ${e.a}`] },
  { id: 'nummela', nimi: 'Nummela-ajot', sivu: 'nummela.html', kuva: 'kuvat/nummela.jpg', alt: 'Punainen auto luisussa kerrostalon edessä', teksti: 'Driftausta oikean Nummelan kaduilla. Auton valitset vaihtoautoliikkeen listalta.', ennatys: ['nummela.kisaennatys', e => e?.p > 0 && `Kisaennätyksesi ${luku(e.p)} pistettä`] },
];
const muistista = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const haluttu = () => PELIT.find(p => '#' + p.id === location.hash);
let auki = null;

function etusivu() {
  document.querySelector('#pelit').replaceChildren(...PELIT.map((p, i) => {
    const a = document.createElement('a'), k = new Image(), d = document.createElement('div'), osa = (t, s) => { const e = document.createElement(t); e.textContent = s || ''; return e; };
    a.href = '#' + p.id; k.alt = p.alt; k.width = 1500; k.height = 1000; if (i > 1) k.loading = 'lazy'; k.src = p.kuva;
    d.append(osa('h2', p.nimi), osa('p', p.teksti), osa('small', p.ennatys[1](muistista(p.ennatys[0]))), osa('b', 'Pelaa')); a.append(k, d); return a;
  }));
}

// Peli korvaa etusivun kokonaan. Takaisin tullaan lataamalla sivu uudelleen, jolloin pelistä ei jää mitään pyörimään.
async function avaa(p) {
  auki = p;
  try {
    const v = await fetch(p.sivu); if (!v.ok) throw new Error('sivua ei löytynyt');
    const s = new DOMParser().parseFromString(await v.text(), 'text/html'), koodi = [...s.querySelectorAll('script[src]')].map(e => e.getAttribute('src'));
    for (const e of s.querySelectorAll('script')) e.remove();
    for (const e of document.head.querySelectorAll('style,link[rel=stylesheet]')) e.remove();
    document.head.querySelector('meta[name=viewport]').content = s.querySelector('meta[name=viewport]').content;
    document.head.append(...s.head.querySelectorAll('style,link[rel=stylesheet]')); document.title = s.title;
    document.body.replaceChildren(...s.body.childNodes); scrollTo(0, 0);
    for (const k of koodi) await import(new URL(k, document.baseURI).href);
  } catch (e) {
    console.error(e); auki = null; const a = document.querySelector('#alaviite');
    if (a) { a.textContent = `Peli ${p.nimi} ei auennut. Tarkista verkkoyhteys ja yritä uudelleen.`; a.scrollIntoView(); history.replaceState(null, '', location.pathname + location.search); }
  }
}
const kotiin = () => { document.body.replaceChildren(); setTimeout(() => location.reload(), 60); };
addEventListener('hashchange', () => { const p = haluttu(); if (auki) { if (p !== auki) kotiin(); } else if (p) avaa(p); });
addEventListener('click', e => { if (auki && e.target.closest?.('[data-koti]')) { e.preventDefault(); location.hash = ''; } });
if (haluttu()) avaa(haluttu()); else etusivu();
