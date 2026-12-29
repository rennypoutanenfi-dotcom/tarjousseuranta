# Viestibotti

Tekee Alkalin päiväraportista ja tilaussopimuksista jokaiselle asiakkaalle valmiin WhatsApp- ja sähköpostiviestin.
Sinä hyväksyt jokaisen viestin, ja se lähtee omasta WhatsApp Businessistasi tai sähköpostistasi.

## Minne asiakastiedot menevät

- Ohjelma ei avaa verkkoyhteyksiä. Se lukitsee ne itseltään käynnistyessään, eikä siinä ole tekoälypalvelua,
  lisäkirjastoja, kirjautumisia tai automaattisia päivityksiä.
- Hyväksytty viesti annetaan koneelle asennetulle WhatsAppille tai sähköpostiohjelmalle. Ne lähettävät sen
  netin yli, kuten itse kirjoittamasi viestinkin.
- Levylle jää vain puhelinnumero tai sähköposti, rekisterinumero ja aika, jottei sama asiakas saa viestiä kahdesti. Merkintä poistuu
  90 päivän jälkeen. Estolista säilyy. Raporttia ja sopimuksia ei tallenneta.
- **Laita Macin Handoff pois päältä** (Järjestelmäasetukset > Yleiset > AirDrop ja Handoff). Muuten kopioitu
  raportti voi näkyä myös muilla Apple-laitteillasi. Jos käytät leikepöydän historiaa tai
  leikepöytäsovellusta, poista sekin käytöstä.

## Käyttöönotto (Mac)

1. Asenna uusin Python osoitteesta python.org. Macin oma Python on liian vanha.
2. Asenna WhatsApp App Storesta. Yhdistä se puhelimesi WhatsApp Businessiin: puhelimessa
   Yhdistetyt laitteet > Yhdistä laite.
3. Pura zip ja kaksoisnapsauta `Viestibotti.command`. Ensimmäisellä kerralla Mac todennäköisesti estää
   avaamisen: valitse Järjestelmäasetukset > Tietosuoja ja suojaus > Avaa silti.
4. Paina **Asetukset ja viestit**. Kolme tiedostoa avautuu TextEditiin: lisää tiedostoon
   `asetukset.toml` oma ja liikkeen numero ja sähköposti (kohta `omat_tiedot`) ja muokkaa viestit (`whatsapp.txt`, `sahkoposti.txt`). Tallenna Cmd+S.
   Kentät: `{ etunimi}`, `{nimi}`, `{auto}`.
5. Sähköposti aukeaa Macin oletusohjelmaan. Sen voi vaihtaa Mail-sovelluksen asetuksista.

Windowsissa käynnistys on `Viestibotti.pyw`. Laita siellä leikepöydän synkronointi ja historia pois päältä.

## Joka päivä

1. Avaa Alkalissa Tilaussopimukset > Päiväraportti ja paina Cmd+A, Cmd+C.
2. Viestibotissa **Hae kopioitu raportti**. Saat listan asiakkaista. Vertaa määrää raporttiin.
3. Avaa Alkalissa asiakkaan allekirjoitettu tilaussopimus ja paina Cmd+A, Cmd+C. Kuulet äänimerkin, kun
   Viestibotti on poiminut tiedot. Siirry suoraan seuraavaan sopimukseen. Jos Mac kysyy lupaa
   leikepöydän lukemiseen, salli se.
4. Lue viesti, muokkaa tarvittaessa ja paina **Hyväksy ja avaa WhatsAppissa**. Viesti on valmiina oikeassa
   keskustelussa: paina Enter. Seuraava asiakas on jo valittuna.

Sopimus yhdistetään asiakkaaseen vain, jos sekä nimi että rekisterinumero täsmäävät. Tila **valitse** tarkoittaa,
että sopimuksessa on monta numeroa tai osoitetta: valitse oikea kohdasta Vastaanottaja. Siihen voi myös kirjoittaa.

"Avattu" tarkoittaa, että viesti annettiin WhatsAppille tai sähköpostille. Jos et lähettänyt sitä,
paina **Ei lähtenytkään**.

## Testit

    python -m pytest
