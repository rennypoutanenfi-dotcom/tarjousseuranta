#!/usr/bin/env python3
"""Viestibotti: Alkalin päiväraportti -> valmiit WhatsApp- ja sähköpostiviestit hyväksyttäväksi.

Ohjelma ei avaa verkkoyhteyksiä. Se lukee raportin ja tilaussopimukset leikepöydältä ja antaa
hyväksytyn viestin koneelle asennetulle WhatsAppille tai sähköpostiohjelmalle.
"""
import csv
import io
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tomllib
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path
from urllib.parse import quote

KOTI = Path.home() / ".viestibotti"
MALLIT = Path(__file__).parent / "mallit"
MAC = sys.platform == "darwin"
KOPIOINTI = "Cmd+A ja Cmd+C" if MAC else "Ctrl+A ja Ctrl+C"


class Virhe(Exception):
    """Käyttäjälle näytettävä virhe."""


def esta_verkko():
    """Lukitsee tämän ohjelman irti verkosta. Lukitusta ei voi purkaa ohjelman ajon aikana."""
    def vahti(tapahtuma, _):
        if tapahtuma.startswith("socket."):
            raise RuntimeError("Verkkoyhteydet on estetty")
    sys.addaudithook(vahti)


@dataclass
class Asiakas:
    nimi: str
    etunimi: str
    puhelin: str
    sahkoposti: str
    auto: str
    rek: str = ""


@dataclass
class Viesti:
    asiakas: Asiakas
    kanava: str  # "whatsapp" tai "sahkoposti"
    kenelle: str
    otsikko: str
    teksti: str
    tila: str = "odottaa"  # puuttuu, valitse, odottaa, avattu, ohitettu, estetty, jo viestitty
    ehdokkaat: list = field(default_factory=list)
    loki_id: int = 0


# ---------- tietojen siistiminen ----------

def siisti(s):
    return re.sub(r"\s+", " ", s or "").strip()


def avain(s):
    return re.sub(r"[\W_]", "", (s or "").lower())


def puhelin(s):
    """Kansainvälinen muoto ilman plussaa, tai '' jos numero ei kelpaa WhatsAppiin."""
    s = re.sub(r"[^\d+]", "", (s or "").replace("(0)", ""))
    if s.startswith("+"):
        s = s[1:]
    elif s.startswith("00"):
        s = s[2:]
    elif s.startswith("0"):
        s = "358" + s[1:]
    elif not s.startswith("358"):
        return ""
    if s.startswith("358"):
        return s if re.fullmatch(r"358(4\d|50)\d{4,8}", s) else ""
    return s if re.fullmatch(r"[1-9]\d{7,14}", s) else ""


def sahkoposti(s):
    s = siisti(s).lower()
    return s if re.fullmatch(r"[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}", s) else ""


def etunimi(nimi, jarjestys):
    """Etunimi, tai '' jos asiakas on yritys tai nimeä ei voi päätellä."""
    if re.search(r"\b(oyj?|ab|ky|tmi|ry|rf|as\.? oy|osk|kunta|kaupunki|seurakunta)\b", nimi, re.I):
        return ""
    if "," in nimi:
        osat = nimi.split(",", 1)[1].split()
    else:
        osat = nimi.split()
        if len(osat) < 2:
            return ""
        if jarjestys == "sukunimi_ensin":
            osat = osat[1:]
    if not osat or not re.fullmatch(r"[^\W\d_]+(-[^\W\d_]+)*", osat[0]):
        return ""
    return osat[0].title() if osat[0].isupper() or osat[0].islower() else osat[0]


def tayta(pohja, a):
    """{ etunimi} = välilyönti + nimi, tai ei mitään jos nimi puuttuu."""
    t = pohja.replace("{ etunimi}", f" {a.etunimi}" if a.etunimi else "")
    t = t.replace("{etunimi}", a.etunimi).replace("{nimi}", a.nimi)
    t = t.replace("{auto}", a.auto)
    if m := re.search(r"\{[^}]*\}", t):
        raise Virhe(f"Viestipohjassa on tuntematon kenttä {m.group()}")
    return t.strip()


# ---------- asetukset ja kirjanpito ----------

def alusta():
    KOTI.mkdir(mode=0o700, exist_ok=True)
    for f in MALLIT.iterdir():
        if not (KOTI / f.name).exists():
            shutil.copy(f, KOTI / f.name)


def lue_asetukset():
    try:
        teksti = (KOTI / "asetukset.toml").read_text(encoding="utf-8-sig")
        # Macin TextEdit voi vaihtaa suorat lainausmerkit kaareviksi.
        c = tomllib.loads(re.sub("[“”„]", '"', teksti))
    except tomllib.TOMLDecodeError as e:
        raise Virhe(f"asetukset.toml on rikki: {e}")
    return c


class Loki:
    """Muistaa vain, kenelle ja milloin viesti on avattu. Vanhat merkinnät poistetaan."""

    def __init__(self, polku):
        self.db = sqlite3.connect(polku)
        self.db.execute("CREATE TABLE IF NOT EXISTS viestit "
                        "(id INTEGER PRIMARY KEY, aika TEXT, kanava TEXT, kenelle TEXT, rek TEXT)")
        self.db.execute("CREATE TABLE IF NOT EXISTS estot (kenelle TEXT PRIMARY KEY)")
        if "rek" not in [r[1] for r in self.db.execute("PRAGMA table_info(viestit)")]:  # ensimmäinen versio
            self.db.execute("ALTER TABLE viestit ADD COLUMN rek TEXT")
        self.db.commit()

    def siivoa(self, paivat):
        with self.db:
            self.db.execute("DELETE FROM viestit WHERE aika<?",
                            ((datetime.now() - timedelta(days=paivat)).isoformat(),))

    def saa_lahettaa(self, kanava, kenelle):
        return not (self.db.execute("SELECT 1 FROM estot WHERE kenelle=?", (kenelle,)).fetchone()
                    or self.db.execute("SELECT 1 FROM viestit WHERE kanava=? AND kenelle=?",
                                       (kanava, kenelle)).fetchone())

    def kauppa_hoidettu(self, kanava, rek):
        """Tästä autosta on jo viestitty, joten sopimusta ei tarvitse avata uudelleen."""
        return bool(rek and self.db.execute("SELECT 1 FROM viestit WHERE kanava=? AND rek=?",
                                            (kanava, rek)).fetchone())

    def merkitse(self, kanava, kenelle, rek):
        with self.db:
            return self.db.execute("INSERT INTO viestit (aika,kanava,kenelle,rek) VALUES (?,?,?,?)",
                                   (datetime.now().isoformat(), kanava, kenelle, rek)).lastrowid

    def peru(self, id_):
        with self.db:
            self.db.execute("DELETE FROM viestit WHERE id=?", (id_,))

    def esta(self, *kenelle):
        with self.db:
            self.db.executemany("INSERT OR IGNORE INTO estot VALUES (?)", [(k,) for k in kenelle if k])


# ---------- raportti ----------

def etsi_sarakkeet(otsikot, sarakkeet):
    """Vain täsmäosumat, jotta esim. vaihtoauton rekisterinumero ei sekoitu ostettuun autoon."""
    normit = [avain(o) for o in otsikot]
    loydot = {}
    for kentta, nimet in sarakkeet.items():
        halutut = {avain(n) for n in nimet}
        loydot[kentta] = [i for i, o in enumerate(normit) if o in halutut]
    return loydot


def rivita(teksti):
    """Teksti riveiksi ja soluiksi. Sarkain (kopioitu taulukko), puolipiste tai pilkku (csv)."""
    erotin = max("\t;,", key=teksti.count)
    return [[siisti(s) for s in r] for r in csv.reader(io.StringIO(teksti), delimiter=erotin)]


def poimi(teksti, c):
    """Palauttaa (asiakkaat, huomautukset)."""
    rivit = rivita(teksti)
    for alku, otsikot in enumerate(rivit):
        s = etsi_sarakkeet(otsikot, c["sarakkeet"])
        if s["nimi"] and s["rekisterinumero"]:
            break
    else:
        raise Virhe("Päiväraportin otsikkoriviä ei löytynyt. Kopioi koko raportti otsikoineen "
                    f"({KOPIOINTI}) tai lisää raportin otsikot asetusten kohtaan [sarakkeet].")
    for kentta, i in s.items():
        if len(i) > 1 and kentta != "auto":
            raise Virhe(f"Kentälle '{kentta}' sopii monta saraketta: {[otsikot[x] for x in i]}. "
                        "Jätä asetuksiin vain oikea.")
    if c["myyja"] != "*" and not s["myyja"]:
        raise Virhe("Raportissa ei ole myyjäsaraketta, joten omia kauppojasi ei voi erottaa. "
                    "Jos raportti näyttää vain omasi, kirjoita asetuksiin myyja = \"*\".")

    asiakkaat, huomiot = [], []
    if c["myyja"] == "*" and s["myyja"]:
        huomiot.append("Mukana ovat kaikkien myyjien kaupat. Rajaa omiin kirjoittamalla nimesi asetuksiin.")
    for nro, rivi in enumerate(rivit[alku + 1:], 1):
        if len(rivi) != len(otsikot):
            if any(rivi):
                huomiot.append(f"Raportin rivi {nro} ohitettiin, koska siinä on eri määrä sarakkeita.")
            continue
        arvo = lambda k: rivi[s[k][0]] if s[k] else ""
        if not arvo("nimi") or (c["myyja"] != "*" and avain(arvo("myyja")) != avain(c["myyja"])):
            continue
        malli = siisti(" ".join(rivi[i] for i in s["auto"]))
        rek = arvo("rekisterinumero").upper()
        auto = f"{malli} ({rek})" if malli and rek else malli or rek
        if not auto:
            huomiot.append(f"{arvo('nimi')}: auton tiedot puuttuvat, ohitettiin.")
            continue
        asiakkaat.append(Asiakas(arvo("nimi"), etunimi(arvo("nimi"), c["nimen_jarjestys"]),
                                 puhelin(arvo("puhelin")), sahkoposti(arvo("sahkoposti")), auto, rek))
    return asiakkaat, huomiot


def suunnittele(asiakkaat, c, loki):
    """Palauttaa (viestit, huomautukset). Viesti jää tilaan 'puuttuu', kunnes yhteystieto löytyy."""
    loki.siivoa(c["karenssi_paivat"])
    viestit, huomiot = [], []
    for a in asiakkaat:
        for kanava, kenelle in (("whatsapp", a.puhelin), ("sahkoposti", a.sahkoposti)):
            if not c[kanava]:
                continue
            if loki.kauppa_hoidettu(kanava, a.rek) or (kenelle and not loki.saa_lahettaa(kanava, kenelle)):
                huomiot.append(f"{a.nimi}: {kanava} ohitettiin (jo viestitty tai estetty).")
                continue
            pohja = (KOTI / f"{kanava}.txt").read_text(encoding="utf-8-sig")
            otsikko = c["otsikko"] if a.etunimi else c["otsikko_ilman_nimea"]
            viestit.append(Viesti(a, kanava, kenelle, tayta(otsikko, a), tayta(pohja, a),
                                  "odottaa" if kenelle else "puuttuu"))
    return viestit, huomiot


# ---------- tilaussopimus ----------

def on_rekisteri(rek, teksti):
    m = re.fullmatch(r"([A-ZÅÄÖ]+)[- ]?(\d+)", rek)
    kuvio = rf"{m[1]}[-\s]?{m[2]}" if m else re.escape(rek)
    return bool(rek and re.search(rf"(?<!\w){kuvio}(?!\w)", teksti, re.I))


def yhteystiedot(teksti, omat):
    """Sopimuksen kaikki (matkapuhelimet, sähköpostit), ilman liikkeen ja myyjän omia tietoja."""
    omat_numerot = {puhelin(o) for o in omat}
    omat_postit = tuple(o.lower() for o in omat if "@" in o)  # koko osoite tai "@liike.fi"
    numerot = [puhelin(m) for m in re.findall(
        r"(?<![\w+])(?:\+|00|0)\d*(?:(?:[ -]|\(0\))*\d){6,13}(?!\w)", teksti)]
    postit = [sahkoposti(m) for m in re.findall(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", teksti)]
    return (list(dict.fromkeys(n for n in numerot if n and n not in omat_numerot)),
            list(dict.fromkeys(e for e in postit if e and not (omat_postit and e.endswith(omat_postit)))))


def liita_sopimus(teksti, viestit, omat, loki):
    """Lisää sopimuksen yhteystiedot oikean asiakkaan viesteihin. Palauttaa asiakkaan, tai None.

    Sekä rekisterinumeron että nimen pitää löytyä sopimuksesta.
    """
    # Sähköpostiosoitteessa oleva nimi ei riitä todisteeksi.
    sanat = set(re.findall(r"\w+", re.sub(r"\S+@\S+", " ", teksti.lower())))
    avoimet = {v.asiakas.rek: v.asiakas for v in viestit if v.tila in ("puuttuu", "valitse", "odottaa")}
    autot = [a for a in avoimet.values() if on_rekisteri(a.rek, teksti)]
    osumat = [a for a in autot if set(re.findall(r"\w+", a.nimi.lower())) <= sanat]
    if len(osumat) != 1:
        if autot:
            raise Virhe(f"Sopimus ei täsmää varmasti: {autot[0].rek} löytyi, mutta nimi ei ole sama kuin raportissa"
                        if not osumat else "Sopimuksessa on monta raportin autoa. Lisää yhteystiedot käsin")
        return None
    numerot, postit = yhteystiedot(teksti, omat)
    for v in viestit:
        if v.asiakas is osumat[0] and v.tila in ("puuttuu", "valitse", "odottaa"):
            v.ehdokkaat = numerot if v.kanava == "whatsapp" else postit
            v.kenelle = v.ehdokkaat[0] if len(v.ehdokkaat) == 1 else ""  # useasta ei arvata
            v.tila = "odottaa" if v.kenelle else "valitse" if v.ehdokkaat else "puuttuu"
            if v.kenelle and not loki.saa_lahettaa(v.kanava, v.kenelle):
                v.tila = "jo viestitty"
    return osumat[0]


# ---------- luovutus WhatsAppille ja sähköpostille ----------

def linkki(v):
    teksti = quote(v.teksti.replace("\n", "\r\n") if v.kanava == "sahkoposti" else v.teksti, safe="")
    if v.kanava == "whatsapp":
        osoite = f"whatsapp://send?phone={v.kenelle}&text={teksti}"
    else:
        osoite = f"mailto:{quote(v.kenelle, safe='@')}?subject={quote(v.otsikko, safe='')}&body={teksti}"
    if len(osoite) > 2000:  # Windows katkaisee pidemmät
        raise Virhe("Viesti on liian pitkä. Lyhennä sitä.")
    return osoite


def avaa_ohjelma(osoite):
    """Avaa vain asennetun WhatsAppin tai sähköpostiohjelman, ei koskaan verkko-osoitetta."""
    if not osoite.startswith(("whatsapp://send?", "mailto:")):
        raise Virhe("Tuntematon osoite")
    try:
        if sys.platform == "win32":
            os.startfile(osoite)
        else:
            subprocess.run(["open" if MAC else "xdg-open", osoite], check=True)
    except (OSError, subprocess.CalledProcessError):
        raise Virhe("Ohjelma ei auennut. Onko WhatsApp / sähköpostiohjelma asennettu ja oletuksena?")


# ---------- ikkuna ----------

class Ikkuna:
    NAPIT = {"whatsapp": "Hyväksy ja avaa WhatsAppissa", "sahkoposti": "Hyväksy ja avaa sähköpostissa"}

    def __init__(self, juuri, loki):
        import tkinter as tk
        from tkinter import ttk
        self.juuri, self.loki, self.viestit, self.valittu = juuri, loki, [], None
        self.viimeksi, self.omat = None, []
        juuri.title("Viestibotti")
        juuri.geometry("1000x640")
        yla = ttk.Frame(juuri, padding=10)
        yla.pack(fill="x")
        ttk.Button(yla, text="Hae kopioitu raportti", command=self.leikepoyta).pack(side="left")
        ttk.Button(yla, text="Avaa CSV-tiedosto", command=self.tiedosto).pack(side="left", padx=6)
        ttk.Button(yla, text="Asetukset ja viestit", command=self.kansio).pack(side="left")
        self.tilanne = ttk.Label(juuri, padding=(10, 0, 10, 8),
                                 text=f"Avaa Alkalin päiväraportti, paina {KOPIOINTI}, ja hae se tähän.")
        self.tilanne.pack(fill="x")

        ala = ttk.Frame(juuri, padding=(10, 0, 10, 10))
        ala.pack(fill="both", expand=True)
        self.lista = ttk.Treeview(ala, columns=("nimi", "kanava", "tila"), show="headings", selectmode="browse")
        for k, t, w in (("nimi", "Asiakas", 190), ("kanava", "Kanava", 90), ("tila", "Tila", 80)):
            self.lista.heading(k, text=t)
            self.lista.column(k, width=w)
        self.lista.pack(side="left", fill="y")
        self.lista.bind("<<TreeviewSelect>>", lambda _: self.nayta())

        oikea = ttk.Frame(ala, padding=(10, 0, 0, 0))
        oikea.pack(side="left", fill="both", expand=True)
        self.tiedot = ttk.Label(oikea)
        self.tiedot.pack(anchor="w")
        rivi = ttk.Frame(oikea)
        rivi.pack(fill="x", pady=(6, 0))
        ttk.Label(rivi, text="Vastaanottaja:").pack(side="left")
        self.kenelle = ttk.Combobox(rivi, width=36)
        self.kenelle.pack(side="left", padx=6)
        napit = ttk.Frame(oikea)
        napit.pack(side="bottom", fill="x", pady=(8, 0))
        self.laheta = ttk.Button(napit, text="Hyväksy ja avaa", command=self.hyvaksy)
        self.laheta.pack(side="left")
        ttk.Button(napit, text="Ohita", command=self.ohita).pack(side="left", padx=6)
        ttk.Button(napit, text="Ei lähtenytkään", command=self.peru).pack(side="left")
        ttk.Button(napit, text="Älä viesti tälle enää", command=self.esta).pack(side="right")
        self.teksti = tk.Text(oikea, wrap="word", height=10, font=("TkDefaultFont", 11), undo=True)
        self.teksti.pack(fill="both", expand=True, pady=6)
        self.huomiot = tk.Text(oikea, wrap="word", height=5, state="disabled", relief="flat")
        self.huomiot.pack(fill="x")
        juuri.after(800, self.vahdi)

    def virhe(self, e):
        from tkinter import messagebox
        messagebox.showerror("Viestibotti", str(e))

    def lue_leikepoyta(self):
        import tkinter as tk
        try:
            return self.juuri.clipboard_get()
        except tk.TclError:
            return ""

    def tyhjenna_leikepoyta(self):
        """Asiakastiedot eivät jää leikepöydälle."""
        self.juuri.clipboard_clear()
        if MAC:
            subprocess.run(["pbcopy"], input=b"")
        self.viimeksi = None

    def leikepoyta(self):
        teksti = self.lue_leikepoyta()
        if not teksti:
            return self.virhe("Leikepöydällä ei ole tekstiä.")
        if self.lataa(teksti):
            self.tyhjenna_leikepoyta()

    def vahdi(self):
        """Poimii kopioidut sopimukset itsestään, kun yhteystietoja puuttuu."""
        try:
            if any(v.tila == "puuttuu" for v in self.viestit):
                teksti = self.lue_leikepoyta()
                if teksti and teksti != self.viimeksi:
                    self.viimeksi = teksti
                    self.sopimus(teksti)
        finally:
            self.juuri.after(800, self.vahdi)

    def sopimus(self, teksti):
        self.talleta()
        try:
            a = liita_sopimus(teksti, self.viestit, self.omat, self.loki)
        except Virhe as e:
            self.juuri.bell()
            return self.tilanne.config(text=str(e))
        if a is None:
            return  # jotain muuta kopioitua, ei kosketa
        self.tyhjenna_leikepoyta()
        self.juuri.bell()
        for i, v in enumerate(self.viestit):
            self.lista.set(str(i), "tila", v.tila)
        eka = next(i for i, v in enumerate(self.viestit) if v.asiakas is a)
        valmis = [v.kanava for v in self.viestit if v.asiakas is a and v.tila != "puuttuu"]
        self.ohje(f"{a.nimi}: löytyi {' ja '.join(valmis) or 'ei yhteystietoja'}. ")
        self.valittu = None
        self.lista.selection_set(str(eka))
        self.nayta()

    def ohje(self, alku=""):
        n = len({v.asiakas.rek for v in self.viestit if v.tila == "puuttuu"})
        self.tilanne.config(text=alku + (f"Yhteystietoja puuttuu {n} asiakkaalta. Avaa allekirjoitettu "
                                         f"tilaussopimus ja paina {KOPIOINTI}." if n else "Kaikki yhteystiedot haettu."))

    def tiedosto(self):
        from tkinter import filedialog
        polku = filedialog.askopenfilename(filetypes=[("CSV tai teksti", "*.csv *.txt")])
        if polku:
            data = Path(polku).read_bytes()
            try:
                teksti = data.decode("utf-8-sig")
            except UnicodeDecodeError:
                teksti = data.decode("cp1252", errors="replace")
            self.lataa(teksti)

    def kansio(self):
        if sys.platform == "win32":
            os.startfile(KOTI)
        elif MAC:  # .toml-tiedostolla ei ole Macissa oletusohjelmaa, ja kansio on piilossa
            subprocess.run(["open", "-e", *(str(KOTI / f.name) for f in MALLIT.iterdir())])
        else:
            subprocess.run(["xdg-open", str(KOTI)])

    def lataa(self, teksti):
        try:
            c = lue_asetukset()
            asiakkaat, h1 = poimi(teksti, c)
            self.omat = c.get("omat_tiedot", [])
            self.viestit, h2 = suunnittele(asiakkaat, c, self.loki)
        except (Virhe, KeyError, OSError, csv.Error) as e:
            self.virhe(f"Asetus puuttuu: {e}" if isinstance(e, KeyError) else e)
            return False
        self.valittu = None
        self.lista.delete(*self.lista.get_children())
        for i, v in enumerate(self.viestit):
            self.lista.insert("", "end", iid=str(i), values=(v.asiakas.nimi, v.kanava, v.tila))
        self.huomiot.config(state="normal")
        self.huomiot.delete("1.0", "end")
        self.huomiot.insert("1.0", "\n".join(h1 + h2))
        self.huomiot.config(state="disabled")
        self.ohje(f"Raportissa {len(asiakkaat)} asiakasta. ")
        self.teksti.delete("1.0", "end")
        self.tiedot.config(text="")
        self.kenelle.config(values=[])
        self.kenelle.set("")
        self.seuraava()
        return True

    def talleta(self):
        if self.valittu is not None:
            v = self.viestit[self.valittu]
            v.teksti = self.teksti.get("1.0", "end").strip()
            if v.tila in ("puuttuu", "valitse", "odottaa"):
                v.kenelle = self.kenelle.get().strip()

    def nayta(self):
        valinta = self.lista.selection()
        if not valinta or int(valinta[0]) == self.valittu:
            return
        self.talleta()  # käsin tehdyt muokkaukset säilyvät
        self.valittu = int(valinta[0])
        v = self.viestit[self.valittu]
        self.tiedot.config(text=f"{v.asiakas.nimi}  ·  {v.asiakas.auto}"
                           + (f"\nOtsikko: {v.otsikko}" if v.kanava == "sahkoposti" else ""))
        self.kenelle.config(values=v.ehdokkaat)
        self.kenelle.set(v.kenelle)
        self.laheta.config(text=self.NAPIT[v.kanava])
        self.teksti.delete("1.0", "end")
        self.teksti.insert("1.0", v.teksti)

    def aseta(self, i, tila):
        self.viestit[i].tila = tila
        self.lista.set(str(i), "tila", tila)

    def seuraava(self):
        for i, v in enumerate(self.viestit):
            if v.tila in ("odottaa", "valitse"):
                self.lista.selection_set(str(i))
                self.lista.see(str(i))
                self.nayta()
                return

    def hyvaksy(self):
        if self.valittu is None or self.viestit[self.valittu].tila not in ("puuttuu", "valitse", "odottaa"):
            return
        self.talleta()
        v = self.viestit[self.valittu]
        kelvollinen = (puhelin if v.kanava == "whatsapp" else sahkoposti)(v.kenelle)
        if not kelvollinen:
            return self.virhe("Valitse tai kirjoita ensin vastaanottaja.")
        if not self.loki.saa_lahettaa(v.kanava, kelvollinen):
            self.aseta(self.valittu, "jo viestitty")
            return self.virhe("Tälle vastaanottajalle on jo viestitty tai se on estetty.")
        v.kenelle = kelvollinen
        if not v.teksti:
            return self.virhe("Viesti on tyhjä.")
        try:
            avaa_ohjelma(linkki(v))
        except Virhe as e:
            return self.virhe(e)
        v.loki_id = self.loki.merkitse(v.kanava, v.kenelle, v.asiakas.rek)
        self.aseta(self.valittu, "avattu")
        self.seuraava()

    def ohita(self):
        if self.valittu is not None and self.viestit[self.valittu].tila in ("puuttuu", "valitse", "odottaa"):
            self.aseta(self.valittu, "ohitettu")
            self.seuraava()

    def peru(self):
        """Avattu tai ohitettu viesti takaisin odottamaan."""
        if self.valittu is None:
            return
        v = self.viestit[self.valittu]
        if v.tila == "avattu":
            self.loki.peru(v.loki_id)
        if v.tila in ("avattu", "ohitettu"):
            self.aseta(self.valittu, "odottaa" if v.kenelle else "puuttuu")

    def esta(self):
        if self.valittu is None:
            return
        self.talleta()
        a = self.viestit[self.valittu].asiakas
        omat = [v for v in self.viestit if v.asiakas is a]
        tiedot = {(puhelin if v.kanava == "whatsapp" else sahkoposti)(v.kenelle) for v in omat} - {""}
        if not tiedot:
            return self.virhe("Hae ensin asiakkaan yhteystiedot, jotta esto voidaan tallentaa.")
        self.loki.esta(*tiedot)
        for i, v in enumerate(self.viestit):
            if (v.asiakas is a or v.kenelle in tiedot) and v.tila != "avattu":
                self.aseta(i, "estetty")
        self.seuraava()


def main():
    esta_verkko()
    import tkinter as tk
    alusta()
    juuri = tk.Tk()
    Ikkuna(juuri, Loki(KOTI / "loki.db"))
    juuri.mainloop()


if __name__ == "__main__":
    main()
