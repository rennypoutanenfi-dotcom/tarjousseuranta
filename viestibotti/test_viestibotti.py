"""Testit keksityillä asiakkailla. Mitään ei lähde ulos."""
import ast
import subprocess
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pytest

import viestibotti as v

RAPORTTI = """Alkali\tTilaussopimukset
Päiväraportti
Myyjä\tAsiakas\tPuhelin\tSähköposti\tMerkki\tMalli\tRek.nro\tVaihtoauton rek.nro
Testi Myyjä\tMaija Esimerkki\t040 123 4567\tMaija@example.com\tSkoda\tOctavia\tabc-123\tXXX-999
Testi Myyjä\tFirma Oy\t09 123456\tfirma@example.com\tKia\tCeed\tDEF-456\t
Toinen Myyjä\tVille Vieras\t0501234567\tville@example.com\tVW\tGolf\tGHI-789\t
Yhteensä 3
"""


@pytest.fixture
def koti(tmp_path, monkeypatch):
    monkeypatch.setattr(v, "KOTI", tmp_path)
    v.alusta()
    f = tmp_path / "asetukset.toml"
    f.write_text(f.read_text(encoding="utf-8").replace("TÄYTÄ\"", "Testi Myyjä\"", 1), encoding="utf-8")
    return tmp_path


def test_raportista_viesteiksi(koti):
    c = v.lue_asetukset()
    asiakkaat, _ = v.poimi(RAPORTTI, c)
    viestit, huomiot = v.suunnittele(asiakkaat, c, v.Loki(koti / "l.db"))
    assert [(x.kanava, x.kenelle) for x in viestit] == [
        ("whatsapp", "358401234567"), ("sahkoposti", "maija@example.com"), ("sahkoposti", "firma@example.com")]
    assert "Moikka Maija!" in viestit[0].teksti and "Skoda Octavia (ABC-123)" in viestit[0].teksti
    assert viestit[2].teksti.startswith("Moikka!") and viestit[2].otsikko == "Kiitos kaupoista!"
    assert any("Firma Oy" in h for h in huomiot)
    q = parse_qs(urlparse(v.linkki(viestit[0])).query)
    assert q == {"phone": ["358401234567"], "text": [viestit[0].teksti]}
    q = parse_qs(urlparse(v.linkki(viestit[1])).query)
    assert q["body"][0].replace("\r\n", "\n") == viestit[1].teksti


def test_csv_puolipisteella(koti):
    assert len(v.poimi(RAPORTTI.replace("\t", ";"), v.lue_asetukset())[0]) == 2


def test_vaarat_raportit_pysayttavat(koti):
    c = v.lue_asetukset()
    with pytest.raises(v.Virhe, match="otsikkoriviä"):
        v.poimi("jotain\tmuuta\n", c)
    with pytest.raises(v.Virhe, match="myyjäsaraketta"):
        v.poimi("Asiakas\tPuhelin\tRek\nMatti M\t0401234567\tABC-1\n", c)
    with pytest.raises(v.Virhe, match="monta"):
        v.poimi("Asiakas\tNimi\tPuhelin\tRek\n", c)


def test_ikkuna_hyvaksynta_ei_tuplia_ja_esto(koti, monkeypatch):
    import tkinter as tk
    avatut = []
    monkeypatch.setattr(v, "avaa_ohjelma", avatut.append)
    juuri = tk.Tk()
    ikkuna = v.Ikkuna(juuri, v.Loki(koti / "l.db"))
    juuri.clipboard_append(RAPORTTI)
    ikkuna.leikepoyta()
    juuri.update()
    with pytest.raises(tk.TclError):
        juuri.clipboard_get()
    assert avatut == []  # mitään ei tapahdu ennen hyväksyntää
    ikkuna.teksti.insert("1.0", "MUOKATTU ")
    ikkuna.hyvaksy()
    juuri.update()
    assert len(avatut) == 1 and "text=MUOKATTU" in avatut[0]
    assert ikkuna.valittu == 1
    ikkuna.lataa(RAPORTTI)  # sama raportti uudelleen
    juuri.update()
    assert [x.kanava for x in ikkuna.viestit] == ["sahkoposti", "sahkoposti"]
    ikkuna.hyvaksy()
    ikkuna.lista.selection_set("0")
    ikkuna.nayta()
    ikkuna.peru()
    assert ikkuna.viestit[0].tila == "odottaa"
    ikkuna.esta()
    ikkuna.lataa(RAPORTTI)
    assert [x.kenelle for x in ikkuna.viestit] == ["firma@example.com"]
    juuri.destroy()


def test_kaarevat_lainausmerkit(koti):
    f = koti / "asetukset.toml"
    f.write_text(f.read_text(encoding="utf-8").replace('"Testi Myyjä"', "”Testi Myyjä”"), encoding="utf-8")
    assert v.lue_asetukset()["myyja"] == "Testi Myyjä"


def test_mac_komennot(koti, monkeypatch):
    ajetut = []
    monkeypatch.setattr(v, "MAC", True)
    monkeypatch.setattr(v.sys, "platform", "darwin")
    monkeypatch.setattr(v.subprocess, "run", lambda k, **_: ajetut.append(k))
    v.avaa_ohjelma("whatsapp://send?phone=1&text=a")
    v.Ikkuna.kansio(None)
    assert ajetut[0] == ["open", "whatsapp://send?phone=1&text=a"]
    assert ajetut[1][:2] == ["open", "-e"] and len(ajetut[1]) == 5


def test_ei_verkkokirjastoja():
    sallitut = {"csv", "dataclasses", "datetime", "io", "os", "pathlib", "re", "shutil", "sqlite3",
                "subprocess", "sys", "tkinter", "tomllib", "urllib.parse"}
    puu = ast.parse(Path(v.__file__).read_text(encoding="utf-8"))
    tuodut = {a.name for n in ast.walk(puu) if isinstance(n, ast.Import) for a in n.names}
    tuodut |= {n.module for n in ast.walk(puu) if isinstance(n, ast.ImportFrom)}
    assert tuodut <= sallitut


def test_verkkolukko():
    koodi = ("import viestibotti,socket\nviestibotti.esta_verkko()\n"
             "try: socket.create_connection(('127.0.0.1',9))\nexcept RuntimeError as e: print('LUKOSSA')")
    r = subprocess.run([sys.executable, "-c", koodi], capture_output=True, text=True, cwd=Path(v.__file__).parent)
    assert "LUKOSSA" in r.stdout


def test_avaa_vain_ohjelmia():
    with pytest.raises(v.Virhe):
        v.avaa_ohjelma("https://example.com")


@pytest.mark.parametrize("s,odotus", [
    ("040 123 4567", "358401234567"), ("+358 (0)50-1234567", "358501234567"), ("00358401234567", "358401234567"),
    ("+46 70 123 45 67", "46701234567"), ("09 1234567", ""), ("", ""), ("1234567", "")])
def test_puhelin(s, odotus):
    assert v.puhelin(s) == odotus


@pytest.mark.parametrize("s,j,odotus", [
    ("MATTI MEIKÄLÄINEN", "etunimi_ensin", "Matti"), ("Meikäläinen Anna-Liisa", "sukunimi_ensin", "Anna-Liisa"),
    ("Meikäläinen, Matti", "etunimi_ensin", "Matti"), ("Autotalo Oy", "etunimi_ensin", ""), ("Virtanen", "etunimi_ensin", "")])
def test_etunimi(s, j, odotus):
    assert v.etunimi(s, j) == odotus
