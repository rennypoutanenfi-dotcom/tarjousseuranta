# Viestibotti

Tekee Alkalin päiväraportista jokaiselle asiakkaalle valmiin WhatsApp- ja sähköpostiviestin.
Sinä hyväksyt jokaisen viestin, ja se lähtee omasta WhatsApp Businessistasi tai sähköpostistasi.

## Minne asiakastiedot menevät

- Ohjelma ei avaa verkkoyhteyksiä. Se lukitsee ne itseltään käynnistyessään, eikä siinä ole tekoälypalvelua,
  lisäkirjastoja, kirjautumisia tai automaattisia päivityksiä.
- Hyväksytty viesti annetaan koneelle asennetulle WhatsAppille tai sähköpostiohjelmalle. Ne lähettävät sen
  netin yli, kuten itse kirjoittamasi viestinkin.
- Levylle jää vain puhelinnumero tai sähköposti ja aika, jottei sama asiakas saa viestiä kahdesti. Merkintä poistuu
  90 päivän jälkeen. Estolista säilyy. Raporttia ei tallenneta.
- **Laita Windowsin leikepöydän synkronointi pois päältä** (Asetukset > Järjestelmä > Leikepöytä).
  Muuten Windows voi kopioida raportin Microsoft-tilillesi. Poista myös leikepöydän historia käytöstä.

## Käyttöönotto (Windows)

1. Asenna Python 3.11 tai uudempi (python.org) ja WhatsApp Microsoft Storesta. Yhdistä WhatsApp
   puhelimesi WhatsApp Businessiin: puhelimessa Yhdistetyt laitteet > Yhdistä laite.
2. Kopioi tämä kansio koneelle ja kaksoisnapsauta `Viestibotti.pyw`.
3. Paina **Asetukset ja viestit**. Kirjoita nimesi tiedostoon `asetukset.toml` ja muokkaa viestit
   (`whatsapp.txt`, `sahkoposti.txt`). Kentät: `{ etunimi}`, `{nimi}`, `{auto}`.

## Joka päivä

1. Avaa Alkalissa Tilaussopimukset > Päiväraportti ja paina Ctrl+A, Ctrl+C.
2. Viestibotissa **Hae kopioitu raportti**. Vertaa asiakasmäärää raporttiin.
3. Lue viesti, muokkaa tarvittaessa ja paina **Hyväksy ja avaa WhatsAppissa**. Viesti on valmiina oikeassa
   keskustelussa: paina Enter. Seuraava asiakas on jo valittuna.

"Avattu" tarkoittaa, että viesti annettiin WhatsAppille tai sähköpostille. Jos et lähettänyt sitä,
paina **Ei lähtenytkään**.

## Testit

    python -m pytest
