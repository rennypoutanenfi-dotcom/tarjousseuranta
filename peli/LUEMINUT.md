# Nummela-ajot

Selainpeli, jossa ajetaan oikeaa Nummelaa Saka Nummelan myyntiautoilla. Epävirallinen harrasteprojekti.

- `index.html`, `js/`: peli (three.js, ei käännösvaihetta). Paikallisesti: `python3 -m http.server` tässä hakemistossa.
- `js/efektit.js`: HDR-taivas, materiaalien kohina ja heijastukset sekä jälkikäsittely (AO, volumetrinen valo, liike-epäterävyys, värimäärittely). Pintojen kohina lasketaan kerran kuvaksi (`kohinakuva()`), jotta kaukainen tie ei väreile.
- `autot.json`: myyntiautot. Päivitys: `python3 tyokalut/hae_autot.py` (GitHub Actions ajaa sen öisin, kun työnkulku on päähaarassa).
- `kartta.json`: kartta. Uusiksi: `tyokalut/hae_aineisto.py` hakee Overture Maps -aineiston, `tyokalut/tee_kartta.py` tekee siitä pelin kartan.
- `js/ajo.js`: ajofysiikka ilman grafiikkaa ja kiinteällä aika-askeleella, jotta sama koodi kelpaa verkkopeliin.

## Sulavuus

- Kartta rakennetaan 400 metrin ruutuina ajon aikana. `rakenna()` on generaattori, ja `paivita()` antaa sille muutaman millisekunnin kuvaa kohti, joten uusi ruutu ei pysäytä peliä.
- `tarkkaile()` seuraa kuvaväliä 1,5 sekunnin jaksoissa ja laskee piirtotarkkuutta portaittain (`PORTAAT`), jos kuva ei pysy 60 Hz:ssä. Jos lasku ei auta (esim. virransäästön 30 kuvan raja), tarkkuus palautetaan. Porras jää muistiin seuraavaan kertaan.
- Minikartan tiet piirretään taustalla valmiiksi kuvaksi (`piirraTiet()`), ja selain vain kääntää kuvaa.
- Mittarit kirjoitetaan sivulle vain, kun arvo muuttuu.
- Testi 17 valvoo, etteivät auto ja kamera nykäise.

Aineistot: © OpenStreetMapin tekijät (ODbL), Overture Maps Foundation, Terrain Tiles (mm. Maanmittauslaitos). three.js: MIT.

## Driftipeli

- `js/ajo.js`: driftimalli (120 Hz × 4 osa-askelta). Kaikki autot käyttävät samoja arvoja (`AUTO`), ja vain ulkokuori vaihtuu. Autojen aika kulkee 1,1-kertaisena (`VAUHTI`).
- `js/pisteet.js`: ketju, kerroin ja pankkiin meno ilman grafiikkaa.
- `js/ohjaimet.js`: näppäimet, kosketus, kallistus ja peliohjain.
- `js/kamerat.js`: kuusi kameraa.
- Testit: `testit/kaikki.sh` (rinnakkain, noin 10 s) tai `node testit/ajotesti.mjs 5 15` (valitut). Vaatii Node 22:n.

Ajomalli: auto liikkuu nopeusvektorinsa suuntaan, ja keula osoittaa luisukulman verran sivuun. Perä irtoaa kaasulla ja pidetyllä ohjauksella tai käsijarrulla (`drifti`). Luisussa `kiertyma` laskee, kuinka nopeasti kulma muuttuu: täysi kaasu kasvattaa sitä jatkuvasti, kaasun nosto ja vastaohjaus pienentävät, ohjaus luisun suuntaan ja käsijarru kasvattavat. Kulma ei siis pysy paikallaan ilman pelaajaa. Yli 80 asteessa (`DR.pyora`) auto pyörähtää, ja drifti-ketjun pisteistä menee puolet. Hitaassa vauhdissa (alle noin 40 km/h) kulma rajoittuu, jotta donitsit onnistuvat. Luisukulma ja ohjaus määräävät kaarteen jyrkkyyden, luisukulma ja kaasu vauhdin. Säädöt ovat taulukossa `DR`. Kyse on pelimallista, ei rengassimulaatiosta.

Kosketusohjaus: kaasupainike antaa heti täyden kaasun, ja sormen liu'utus alaspäin keventää sitä 20 prosenttiin asti.

Driftikisa: kaksi minuuttia Nummelan lentokentän pisimmällä kiitoradalla (`kentta()` ja `KISA` tiedostossa `js/peli.js`), portit vuorotellen radan reunoilla. Kisassa ei ole muuta liikennettä.

Näppäimet: W/S kaasu ja jarru, A/D ohjaus, välilyönti käsijarru, C kamera, R tielle, B auton vaihto pihassa, M kartta, N yö, H torvi, Esc tauko.

Teiden leveys: pelissä tiet ovat noin 1,5-kertaisia oikeaan verrattuna. Tavoiteleveydet ovat taulukossa `LEVEYS` (`js/maailma.js`), oikeat leveydet kartan kentässä `wid`. `leveydet()` kaventaa tietä loivasti talojen ja vastakkaisen ajoradan kohdalla, ja `puoli(tie, matka)` antaa puolileveyden. Testi 18 tarkistaa koko kartan.

Tien pinta: `tasaaTiet()` suodattaa korkeusaineiston kohinan teiden kohdalta latauksessa, `alla()` lukee penkereen korkeuden vain tien lähimmästä pätkästä ja `tasoitus()` pyöristää loput taitteet renkaan kosketuksessa. `paallyste()` tekee parkkipaikoista ja kiitoradoista asfalttia.

Vanha nelipyöräinen rengassimulaatio ajotiloineen, vaihdelaatikoineen ja säätöpaneeleineen on committissa `e43c9f8`.

Kallistusohjaus (`kallistus()` tiedostossa `js/ohjaimet.js`): puhelimen oletusohjaus. Claude-artifaktissa se vaatii `motion`-luvan (capabilities) ja toimii vain puhelimen selaimessa. Jos anturia ei saada, näkyviin tulevat nuolinapit. Tapa vaihdetaan taukovalikosta.
