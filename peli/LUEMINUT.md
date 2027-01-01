# Karpaasi Games

Selaimessa pelattavia pelejä. Epävirallisia harrastepelejä, ei käännösvaihetta: `python3 -m http.server` tässä hakemistossa ja selain osoitteeseen `http://localhost:8000`.

- `index.html`, `etusivu.js`: etusivu, jolta peli valitaan. Osoitteen loppu `#kauppias`, `#maki`, `#sudoku`, `#pasianssi`, `#ruukki` tai `#nummela` avaa pelin suoraan.
- `kauppias.html`, `karpaasi/`: Kauppakarpaasi.
- `makikarpaasi.html`, `maki/`: Mäkikarpaasi.
- `sudoku.html`, `sudoku/` ja `pasianssi.html`, `pasianssi/`: sudoku ja pasianssi, yhteiset apurit hakemistossa `yhteinen/`.
- `nummela.html`, `js/`: Nummela-ajot.
- `ruukki.html`, `ruukki/`: Ruukin robotit.
- `lib/`: three.js (MIT), yhteinen 3D-peleille.
- `testit/kaikki.sh`: kaikkien pelien testit rinnakkain, noin 35 s. Vaatii Node 22:n.

Uusi peli: tee oma `peli.html`, kansikuva `kuvat/`-hakemistoon (1500 × 1000) ja rivi `PELIT`-listaan tiedostossa `etusivu.js`. Pelisivu toimii myös yksinään. Etusivulta avattaessa sen tyylit ja sisältö siirretään etusivun tilalle, ja `data-koti`-linkki palaa takaisin lataamalla sivun uudelleen.

# Kauppakarpaasi

Autokauppapeli avoimessa 3D-Nummelassa. Kartta, ajomalli, liikenne ja kuvaputki ovat samat kuin Nummela-ajoissa (`js/`, `kartta.json`), muu on hakemistossa `karpaasi/`.

- Säännöt ilman grafiikkaa: `mallit.js` (autot, viat, osat, luokat), `ihmistiedot.js` (persoonat ja repliikit), `kauppa.js` (yksi tinkiminen), `talous.js` (päivät, varasto, paja, henkilöstö, ketju, tunnusluvut), `kisa.js` (radat ja vastustajat), `reitti.js` (reitinhaku tieverkossa).
- Paikat ja 3D: `paikat.js` (pihat, ruudut ja ovet koordinaatteina), `kalusto.js` (kyltit, katokset, halli), `hahmot.js` (ihmiset), `nayttely.js` (mitä autoja ja ihmisiä lähellä näkyy), `kavely.js`, `nayttamo.js` (valo, kuva, minikartta).
- `ui.js`: puhelin, tinkinäkymä, huutokauppa ja kuviot. `suomi.js`: Suomen ääriviiva (Natural Earth, vapaa käyttö). `peli.js`: pelisilmukka ja tallennus selaimen muistiin (`kauppias.tila`).
- Peli tallentuu 20 sekunnin välein ja päivän lopussa. Kisa ja koeajo eivät tallennu kesken.
- Vastapuoli puhuu valmiilla repliikeillä. Claudessa avattuna pelaaja voi kirjoittaa omin sanoin, ja Claude vastaa roolissa (`claude()` tiedostossa `peli.js`). Hinnat laskee aina `kauppa.js`.
- Testit: `node testit/kauppiastesti.mjs [numerot]`. Testi 8 pelauttaa bottia (`testit/kauppias-apu.mjs`) 75 päivää kahdeksalla siemenellä ja valvoo tasapainoa: toinen liike noin päivänä 20, valtakunnallinen ketju noin päivänä 40.

Näppäimet: WASD kävelee ja ajaa, hiirellä vedetään katsetta, E, F ja G käyttävät ruudun painikkeita, Tab puhelin, M kartta, C kamera, välilyönti käsijarru, R palauttaa tielle, H torvi, Esc tauko.

# Mäkikarpaasi

Sivulta kuvattu mäkiajopeli: kaasu, jarru, bensa, kolikot, temput, viisi viritettävää ajoneuvoa ja neljä rataa. 2D-canvas, ei three.js:ää.

- Säännöt ilman grafiikkaa: `maki/maasto.js` (radat, kolikot ja kanisterit), `kalusto.js` (ajoneuvot, viritykset, hinnat), `fysiikka.js` (runko ja kaksi jousitettua pyörää, 240 askelta sekunnissa), `ajo.js` (keräily, bonukset, loppuminen ja testien botti). Rata lasketaan radan siemenestä, joten se on joka kerta sama.
- Piirto: `piirto.js` (kamera, kerrokset, maa, hiukkaset), `maisemat.js` (ratojen värit ja koristeet), `autokuvat.js` (ajoneuvot ja kuski). `aani.js` tekee äänet, `peli.js` on talli, ohjaimet ja tallennus (`maki.tila`).
- Vaikeus säädetään kahdesta paikasta: kanisterien väli tiedostossa `maasto.js` (`this.bx +=`) ja tankin koko sekunteina tiedostossa `kalusto.js`.
- Testit: `node testit/makitesti.mjs [numerot]`. Testi 13 pelauttaa bottia läpi koko talouden ja tulostaa, monennellako ajolla mikäkin ostos onnistuu.

Näppäimet: oikea nuoli tai D kaasu, vasen nuoli tai A jarru ja peruutus, P tai Esc tauko. Tallissa nuolet vaihtavat ajoneuvoa ja rataa, Enter lähtee ajoon.

# Sudoku ja pasianssi

Tavallisia sivuja ilman 3D:tä. Yhteiset apurit ovat tiedostossa `yhteinen/apu.js`, ja laskenta on erillään käyttöliittymästä, joten testit ajavat samaa koodia kuin peli.

- `sudoku/logiikka.js`: luonti, yksikäsitteisyys, vaikeusaste ja vihjeet. Taso määräytyy vaikeimmasta päättelystä, jonka ruudukko vaatii: helppo ja keskitaso ratkeavat yksittäisillä numeroilla, vaikea pareilla ja lukituilla riveillä, mestari kolmikoilla, X-siivellä, miekkakalalla tai XY-siivellä. Arvaamista ei tarvita millään tasolla.
- Päivän sudoku lasketaan päivämäärästä, joten se on kaikille sama ilman palvelinta. `PAIVAN_TASO` kertoo viikonpäivän tason.
- `pasianssi/logiikka.js` on säännöt, `ratkaisija.js` haku, `kortit.js` korttien piirrokset ja `jaot.js` tuhat ratkeavaa jakoa. Jaot tehdään uudelleen komennolla `node tyokalut/tee_jaot.mjs 1000` (noin 40 s).
- Pasianssin vihje hakee ratkaisijalla tien voittoon ja näyttää sen ensimmäisen siirron. Jos ratkaisua ei enää ole, peli kertoo sen.
- Näppäimet, sudoku: numerot, nuolet, `N` muistiinpano, `H` vihje, `P` tauko, `Ctrl+Z` ja `Ctrl+Y`. Pasianssi: välilyönti kääntää pakasta, `Z` kumoaa, `H` vihje.
- Tallennus: `sudoku.*` ja `pasianssi.*` selaimen localStoragessa.
- Testit: `node testit/sudokutesti.mjs` ja `node testit/pasianssitesti.mjs`, alle kaksi sekuntia kumpikin.

# Ruukin robotit

Ensimmäisen persoonan räiskintä Karkkilan ruukinalueella. Robotit tulevat aalloittain, ja joka viides aalto tuo järkäleen.

- `ruukki/alue.json`: rakennukset, tiet, metsät, vesi ja maaston korkeus. Uusiksi: `tyokalut/tee_ruukki.py`. Mitat ovat oikeat, ja koko alue on käännetty 16,1 astetta, jotta hallit ovat akselien suuntaiset.
- `ruukki/alue.js`: rakentaa alueen. Rakennusten paikat ja muodot tulevat kartasta. Ovet, ikkunat, sisätilat ja tavarat ovat pelin keksintöä.
- `ruukki/tormays.js`: törmäykset, luodin säde ja robottien reitinhaku (`Navi`).
- `ruukki/taistelu.js`: pelin säännöt ilman grafiikkaa: aseet (`ASEET`), robotit (`LAJIT`), aallot, pisteet. Kelpaa sellaisenaan verkkopeliin.
- `ruukki/peli.js`: pelisilmukka, näyttö ja valikot. `ohjaus.js` lukee näppäimet, hiiren ja kosketuksen.
- `ruukki/kuviot.js`, `robottimallit.js`, `asemallit.js`, `tehosteet.js`, `aani.js`: kaikki kuviot, mallit ja äänet tehdään koodilla.
- Testit: `node testit/ruukkitesti.mjs [numerot]`. Testeissä pelaa botti (`testit/ruukki-apu.mjs`), jonka tähtäys on yhtä hidas ja epätarkka kuin ihmisen.

Näppäimet: WASD liikkuu, vaihto juoksee, välilyönti hyppää, C kyykky, hiiri tähtää ja ampuu, R lataa, 1–3 tai rulla vaihtaa asetta, Esc tauko. Puhelimessa vasen puoli liikuttaa ja oikea kääntää. Tulinapista voi kääntää katsetta samalla sormella.

# Nummela-ajot

Peli, jossa ajetaan oikeaa Nummelaa Saka Nummelan myyntiautoilla.

- `nummela.html`, `js/`: peli (three.js).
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
- Testit: `node testit/ajotesti.mjs 5 15` (valitut).

Ajomalli: auto liikkuu nopeusvektorinsa suuntaan, ja keula osoittaa luisukulman verran sivuun. Perä irtoaa kaasulla ja pidetyllä ohjauksella tai käsijarrulla (`drifti`). Luisussa `kiertyma` laskee, kuinka nopeasti kulma muuttuu: täysi kaasu kasvattaa sitä jatkuvasti, kaasun nosto ja vastaohjaus pienentävät, ohjaus luisun suuntaan ja käsijarru kasvattavat. Kulma ei siis pysy paikallaan ilman pelaajaa. Yli 80 asteessa (`DR.pyora`) auto pyörähtää, ja drifti-ketjun pisteistä menee puolet. Hitaassa vauhdissa (alle noin 40 km/h) kulma rajoittuu, jotta donitsit onnistuvat. Luisukulma ja ohjaus määräävät kaarteen jyrkkyyden, luisukulma ja kaasu vauhdin. Säädöt ovat taulukossa `DR`. Kyse on pelimallista, ei rengassimulaatiosta.

Kosketusohjaus: kaasupainike antaa heti täyden kaasun, ja sormen liu'utus alaspäin keventää sitä 20 prosenttiin asti.

Driftikisa: kaksi minuuttia Nummelan lentokentän pisimmällä kiitoradalla (`kentta()` ja `KISA` tiedostossa `js/peli.js`), portit vuorotellen radan reunoilla. Kisassa ei ole muuta liikennettä.

Näppäimet: W/S kaasu ja jarru, A/D ohjaus, välilyönti käsijarru, C kamera, R tielle, B auton vaihto pihassa, M kartta, N yö, H torvi, Esc tauko.

Teiden leveys: pelissä tiet ovat noin 1,5-kertaisia oikeaan verrattuna. Tavoiteleveydet ovat taulukossa `LEVEYS` (`js/maailma.js`), oikeat leveydet kartan kentässä `wid`. `leveydet()` kaventaa tietä loivasti talojen ja vastakkaisen ajoradan kohdalla, ja `puoli(tie, matka)` antaa puolileveyden. Testi 18 tarkistaa koko kartan.

Tien pinta: `tasaaTiet()` suodattaa korkeusaineiston kohinan teiden kohdalta latauksessa, `alla()` lukee penkereen korkeuden vain tien lähimmästä pätkästä ja `tasoitus()` pyöristää loput taitteet renkaan kosketuksessa. `paallyste()` tekee parkkipaikoista ja kiitoradoista asfalttia.

Vanha nelipyöräinen rengassimulaatio ajotiloineen, vaihdelaatikoineen ja säätöpaneeleineen on committissa `e43c9f8`.

Kallistusohjaus (`kallistus()` tiedostossa `js/ohjaimet.js`): puhelimen oletusohjaus. Claude-artifaktissa se vaatii `motion`-luvan (capabilities) ja toimii vain puhelimen selaimessa. Jos anturia ei saada, näkyviin tulevat nuolinapit. Tapa vaihdetaan taukovalikosta.
