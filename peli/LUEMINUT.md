# Nummela-ajot

Selainpeli, jossa ajetaan oikeaa Nummelaa Saka Nummelan myyntiautoilla. Epävirallinen harrasteprojekti.

- `index.html`, `js/`: peli (three.js, ei käännösvaihetta). Paikallisesti: `python3 -m http.server` tässä hakemistossa.
- `js/efektit.js`: HDR-taivas, materiaalien kohina ja heijastukset sekä jälkikäsittely (AO, volumetrinen valo, liike-epäterävyys, värimäärittely). Kolme laatutasoa.
- `autot.json`: myyntiautot. Päivitys: `python3 tyokalut/hae_autot.py` (GitHub Actions ajaa sen öisin, kun työnkulku on päähaarassa).
- `kartta.json`: kartta. Uusiksi: `tyokalut/hae_aineisto.py` hakee Overture Maps -aineiston, `tyokalut/tee_kartta.py` tekee siitä pelin kartan.
- `js/ajo.js`: ajofysiikka ilman grafiikkaa ja kiinteällä aika-askeleella, jotta sama koodi kelpaa verkkopeliin.

Aineistot: © OpenStreetMapin tekijät (ODbL), Overture Maps Foundation, Terrain Tiles (mm. Maanmittauslaitos). three.js: MIT.
