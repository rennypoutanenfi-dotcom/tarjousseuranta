# Nummela-ajot

Selainpeli, jossa ajetaan oikeaa Nummelaa Saka Nummelan myyntiautoilla. Epävirallinen harrasteprojekti.

- `index.html`, `js/`: peli (three.js, ei käännösvaihetta). Paikallisesti: `python3 -m http.server` tässä hakemistossa.
- `js/efektit.js`: HDR-taivas, materiaalien kohina ja heijastukset sekä jälkikäsittely (AO, volumetrinen valo, liike-epäterävyys, värimäärittely). Kolme laatutasoa.
- `autot.json`: myyntiautot. Päivitys: `python3 tyokalut/hae_autot.py` (GitHub Actions ajaa sen öisin, kun työnkulku on päähaarassa).
- `kartta.json`: kartta. Uusiksi: `tyokalut/hae_aineisto.py` hakee Overture Maps -aineiston, `tyokalut/tee_kartta.py` tekee siitä pelin kartan.
- `js/ajo.js`: ajofysiikka ilman grafiikkaa ja kiinteällä aika-askeleella, jotta sama koodi kelpaa verkkopeliin.

Aineistot: © OpenStreetMapin tekijät (ODbL), Overture Maps Foundation, Terrain Tiles (mm. Maanmittauslaitos). three.js: MIT.

## Ajofysiikka

- `js/ajo.js`: nelipyöräinen voimamalli (120 Hz × 4 osa-askelta). Renkailla on yhdistetty pituus- ja sivuluisto, kitkaympyrä, kuormaherkkyys, lämpö ja kuluminen. Painonsiirto syntyy jousituksesta. Moottori, kytkin, vaihteet ja tasauspyörästöt ovat mukana, samoin ABS, TCS, ESC ja vastaohjausapu. Autojen aika kulkee 1,3-kertaisena (`VAUHTI`), muuten yksiköt ovat SI-yksiköitä.
- `js/viritys.js`: autojen tiedot. `PROFIILIT` = luonteet, `POIKKEUS` = mallikohtaiset muutokset, `SARJAT` = virityssarjat. Teho, mitat ja neliveto tulevat ilmoituksesta, muut arvot ovat arvioita.
- `js/ohjaimet.js`: näppäimet, kosketus, peliohjain, ajoasetukset ja kehittäjävalikko (F3 ja F4).
- `js/kamerat.js`: kuusi kameraa.
- Testit: `node testit/ajotesti.mjs` (kaikki) tai `node testit/ajotesti.mjs 6 7` (valitut). Vaatii Node 22:n.

Näppäimet: W/S kaasu ja jarru, A/D ohjaus, välilyönti käsijarru, V tai G ajotila, T vaihdelaatikko (automaatti, käsivaihteet, sekventiaali), Q/E vaihde alas/ylös (myös Z/X ja pilkku/piste), Shift kytkin, F kevyt poljin, C kamera, R tielle, B auton vaihto, M kartta, N yö, H torvi, F3 mittarit (myös O), F4 säädöt, Esc tauko.

Ohjaus luisussa (`syote` tiedostossa `js/ajo.js`): etuakselin kulkusuunta lasketaan jäykän kappaleen nopeudesta, ratti on vaimennettu toisen kertaluvun järjestelmä (hitaus, vaimennus, renkaan palauttava momentti) ja avustuksen osuus kasvaa liukuvasti sivuluisun mukaan (`APU`). Avustus kääntää vain etupyöriä; se ei koskaan kierrä autoa tai muuta nopeutta. Testit 21-31 ajetaan 500 hv:n testiautolla (`SARJAT.testi`, vain testeissä).

Vaihtoehtoiset ohjaustavat ovat nuolinapit (`#vas`, `#oik`), ohjausliuku (`#liuku`) ja ratti (`#ratti`, `js/ohjaimet.js`): ohjaus lasketaan sormen kiertämästä kulmasta. Ääriasento on oletuksena 210° keskeltä, ja sen voi säätää ajoasetuksista (90-450°).

Kallistusohjaus (`kallistus()` tiedostossa `js/ohjaimet.js`): puhelimen oletusohjaus. Claude-artifaktissa se vaatii `motion`-luvan (capabilities) ja toimii vain puhelimen selaimessa. Jos anturia ei saada, näkyviin tulevat nuolinapit.
