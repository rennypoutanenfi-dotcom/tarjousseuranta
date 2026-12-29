#!/usr/bin/env python3
"""Pystyvideon editori: raakaklipeistä valmis 1080x1920-video.

  editori.py litteroi    TYÖKANSIO klippi1.mov klippi2.mov ...
  editori.py suunnittele TYÖKANSIO          -> suunnitelma.json (tauot ja täytesanat pois)
  editori.py aikajana    TYÖKANSIO          -> tulostaa valmiin videon puheen aikoineen
  editori.py renderoi    TYÖKANSIO [--luonnos]

Suunnitelmaa muokataan käsin suunnittele- ja renderoi-vaiheiden välissä.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

L, K, FPS, HZ = 1080, 1920, 30, 48000
MALLI = Path(os.environ.get("SISALTO_MALLIT", Path.home() / ".cache/sisaltotiimi")) / \
    "sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8"
TAYTE = re.compile(r"^(ö+|ä+|e{2,}|öh+|äh+|h?m{2,})$", re.I)
TAUKO = 0.45          # tätä pidempi hiljaisuus leikataan
ENNEN, JALKEEN = 0.10, 0.18


def aja(*cmd):
    r = subprocess.run([str(c) for c in cmd], capture_output=True)
    if r.returncode:
        sys.exit(f"Komento epäonnistui: {' '.join(map(str, cmd))}\n{r.stderr.decode(errors='replace')[-2500:]}")
    return r


def tiedot(polku):
    d = json.loads(aja("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", polku).stdout)
    v = next((s for s in d["streams"] if s["codec_type"] == "video"), None)
    return {
        "kesto": float(d["format"]["duration"]),
        "video": v is not None,
        "aani": any(s["codec_type"] == "audio" for s in d["streams"]),
        "hdr": bool(v) and v.get("color_transfer") in ("arib-std-b67", "smpte2084"),
    }


def lue(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def kirjoita(p, d):
    Path(p).write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")


# ---------- litterointi ----------

def litteroi(tyo, klipit):
    import numpy as np
    import sherpa_onnx
    if not (MALLI / "valmis").exists():
        sys.exit("Puheentunnistus puuttuu. Aja ensin asenna.sh.")
    tunnistin = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=str(MALLI / "encoder.int8.onnx"), decoder=str(MALLI / "decoder.int8.onnx"),
        joiner=str(MALLI / "joiner.int8.onnx"), tokens=str(MALLI / "tokens.txt"),
        model_type="nemo_transducer", num_threads=min(4, os.cpu_count() or 1))
    sr, tulos = 16000, {}
    for klippi in klipit:
        klippi = Path(klippi).resolve()
        if klippi.name in tulos:
            sys.exit(f"Kahdella klipillä on sama nimi: {klippi.name}")
        t, sanat = tiedot(klippi), []
        if t["aani"]:
            raw = aja("ffmpeg", "-v", "error", "-i", klippi, "-vn", "-ac", 1, "-ar", sr, "-f", "f32le", "-").stdout
            x, alku = np.frombuffer(raw, dtype=np.float32), 0
            while alku < len(x):
                loppu = len(x)
                if loppu - alku > 30 * sr:      # katkaise hiljaisimmasta kohdasta 20-30 s väliltä
                    ikk = x[alku + 20 * sr: alku + 30 * sr]
                    n = sr // 5
                    rms = [float((ikk[i:i + n] ** 2).mean()) for i in range(0, len(ikk) - n, n // 2)]
                    loppu = alku + 20 * sr + int(np.argmin(rms)) * (n // 2) + n // 2
                s = tunnistin.create_stream()
                s.accept_waveform(sr, x[alku:loppu])
                tunnistin.decode_stream(s)
                sanat += sanoiksi(s.result, alku / sr, loppu / sr)
                alku = loppu
            venyta_puheeseen(x, sr, sanat)
        tulos[klippi.name] = {"polku": str(klippi), **t, "sanat": sanat}
        print(f"\n== {klippi.name} ({t['kesto']:.1f} s{', HDR' if t['hdr'] else ''}) ==")
        for r in riveiksi(sanat):
            print(f"[{r[0]['a']:7.2f}-{r[-1]['l']:7.2f}] {' '.join(w['s'] for w in r)}")
        if not sanat:
            print("(ei puhetta, sopii kuvituskuvaksi)")
    kirjoita(tyo / "puhe.json", tulos)


def sanoiksi(res, siirto, katto):
    ajat, kestot, sanat = list(res.timestamps), list(getattr(res, "durations", []) or []), []
    for i, tok in enumerate(res.tokens):
        a = ajat[i] + siirto
        kesto = kestot[i] if i < len(kestot) and kestot[i] > 0 else 0.16
        l = a + max(kesto, 0.08)
        uusi = tok[:1] in (" ", "▁")
        teksti = tok.strip(" ▁")
        if uusi or not sanat:
            sanat.append({"s": teksti, "a": a, "l": l})
        else:
            sanat[-1]["s"] += teksti
            if re.search(r"\w", teksti):        # välimerkki ei venytä sanaa
                sanat[-1]["l"] = l
    sanat = [w for w in sanat if w["s"]]
    for i, w in enumerate(sanat):
        raja = sanat[i + 1]["a"] if i + 1 < len(sanat) else katto
        w["a"], w["l"] = round(w["a"], 3), round(max(w["a"] + 0.05, min(w["l"], raja)), 3)
    return sanat


def venyta_puheeseen(x, sr, sanat):
    """Tunnistus voi jättää sanan lopun pois. Venytä sanoja niin kauan kuin ääntä kuuluu, ettei puhetta leikata."""
    import numpy as np
    n = sr // 50                                # 20 ms ruudut
    if not sanat or len(x) < n:
        return
    db = 10 * np.log10((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1) + 1e-10)
    db = np.convolve(db, np.ones(5) / 5, "same")
    puhe = np.concatenate([db[int(w["a"] * 50):max(int(w["l"] * 50), int(w["a"] * 50) + 1)] for w in sanat])
    aani = db > np.percentile(puhe, 75) - 20
    for i, w in enumerate(sanat):
        raja = sanat[i + 1]["a"] if i + 1 < len(sanat) else len(db) / 50
        f = int(w["l"] * 50)
        while f < min(int(raja * 50), len(db)) and aani[f]:
            f += 1
        w["l"] = round(min(max(w["l"], f / 50), raja), 3)
        edel = sanat[i - 1]["l"] if i else 0.0
        f = int(w["a"] * 50)
        while f > int(edel * 50) and aani[f - 1]:
            f -= 1
        w["a"] = round(max(min(w["a"], f / 50), edel), 3)


def riveiksi(sanat):
    rivit = []
    for w in sanat:
        if rivit and w["a"] - rivit[-1][-1]["l"] < TAUKO and rivit[-1][-1]["s"][-1] not in ".?!":
            rivit[-1].append(w)
        else:
            rivit.append([w])
    return rivit


# ---------- suunnitelma ----------

def suunnittele(tyo):
    kohde = tyo / "suunnitelma.json"
    if kohde.exists():
        sys.exit(f"{kohde} on jo olemassa. Poista tai nimeä se uudelleen, jos haluat aloittaa alusta.")
    leikkaukset, mykat = [], []
    for nimi, k in lue(tyo / "puhe.json").items():
        sanat = [w for w in k["sanat"] if not TAYTE.match(w["s"].strip(".,?!…"))]
        if not sanat:
            mykat.append(nimi)
            continue
        poistetut = [w for w in k["sanat"] if w not in sanat]
        palat = []
        for w in sanat:
            valissa = palat and any(palat[-1][1] <= p["a"] < w["a"] + 0.01 for p in poistetut)
            if palat and w["a"] - palat[-1][1] < TAUKO and not valissa:
                palat[-1][1] = w["l"]
            else:
                palat.append([w["a"], w["l"]])
        for i, (a, l) in enumerate(palat):
            ed = max([p["l"] for p in poistetut if p["l"] <= a] + [palat[i - 1][1] if i else 0.0])
            seur = min([p["a"] for p in poistetut if p["a"] >= l] + [palat[i + 1][0] if i + 1 < len(palat) else k["kesto"]])
            leikkaukset.append({"klippi": nimi, "alku": round(max(a - ENNEN, ed), 2),
                                "loppu": round(min(l + JALKEEN, seur), 2),
                                "zoom": 1.0 if len(leikkaukset) % 2 == 0 else 1.12})
    kirjoita(kohde, {"hook": "", "hook_kesto": 3.0, "rajaus": "tayta", "tekstitys": True, "korostus": "FFD400",
                     "leikkaukset": leikkaukset, "kuvituskuvat": [], "ruututekstit": [], "korjaukset": {},
                     "musiikki": None, "musiikin_taso": 0.10})
    print(f"Kirjoitettu {kohde}: {len(leikkaukset)} leikkausta.")
    if mykat:
        print("Kuvituskuvaksi vapaana:", ", ".join(mykat))
    aikajana(tyo)


def lataa(tyo):
    s, p = lue(tyo / "suunnitelma.json"), lue(tyo / "puhe.json")
    if not s["leikkaukset"]:
        sys.exit("Suunnitelmassa ei ole yhtään leikkausta.")
    for x in s["leikkaukset"] + s.get("kuvituskuvat", []):
        k = p.get(x["klippi"]) or sys.exit(f"Tuntematon klippi suunnitelmassa: {x['klippi']}")
        if not k["video"]:
            sys.exit(f"{x['klippi']}: tiedostossa ei ole kuvaa")
        if not 0 <= x["alku"] < k["kesto"]:
            sys.exit(f"{x['klippi']}: alku {x['alku']} on klipin ulkopuolella ({k['kesto']:.1f} s)")
    kohta, sanat = 0, []
    korj = {a.lower(): b for a, b in s.get("korjaukset", {}).items()}
    for nro, x in enumerate(s["leikkaukset"]):
        k = p[x["klippi"]]
        x["loppu"] = min(x["loppu"], k["kesto"])
        x["n"] = round((x["loppu"] - x["alku"]) * FPS)
        if x["n"] < 1:
            sys.exit(f"Leikkaus {nro + 1} on tyhjä: {x}")
        x["kohta"] = kohta / FPS
        for w in k["sanat"]:
            if x["alku"] <= (w["a"] + w["l"]) / 2 < x["loppu"]:
                m = re.match(r"^(\W*)(.*?)(\W*)$", w["s"], re.S)
                ydin = korj.get(m[2].lower(), m[2])
                if not ydin or TAYTE.match(ydin):
                    continue
                siirto = x["kohta"] - x["alku"]
                sanat.append({"s": m[1] + ydin + m[3], "a": max(x["kohta"], w["a"] + siirto),
                              "l": min(x["kohta"] + x["n"] / FPS, w["l"] + siirto), "nro": nro})
        if x.get("teksti") is not None:         # oikoluettu teksti korvaa tunnistetun
            vanhat, uudet = [w for w in sanat if w["nro"] == nro], x["teksti"].split()
            sanat = [w for w in sanat if w["nro"] != nro]
            if len(vanhat) == len(uudet):
                sanat += [{**w, "s": u} for w, u in zip(vanhat, uudet)]
            else:
                a = vanhat[0]["a"] if vanhat else x["kohta"]
                l = vanhat[-1]["l"] if vanhat else x["kohta"] + x["n"] / FPS
                yht, t = sum(len(u) + 1 for u in uudet), a
                for u in uudet:
                    d = (l - a) * (len(u) + 1) / yht
                    sanat.append({"s": u, "a": t, "l": t + d, "nro": nro})
                    t += d
        kohta += x["n"]
    kesto = kohta / FPS
    for b in s.get("kuvituskuvat", []):
        if b["kohta"] >= kesto:
            sys.exit(f"Kuvituskuva {b['klippi']} alkaa videon lopun jälkeen ({kesto:.1f} s)")
        if b["alku"] + b["kesto"] > p[b["klippi"]]["kesto"] + 0.05:
            sys.exit(f"Kuvituskuva {b['klippi']} loppuu kesken: klipissä {p[b['klippi']]['kesto']:.1f} s")
    return s, p, sanat, kesto


def aikajana(tyo):
    s, _, sanat, kesto = lataa(tyo)
    print(f"\nValmis video {kesto:.1f} s:")
    for nro, x in enumerate(s["leikkaukset"]):
        print(f"{nro + 1:3} [{x['kohta']:6.2f}] {x['klippi']} {x['alku']}-{x['loppu']}: "
              + " ".join(w["s"] for w in sanat if w["nro"] == nro))


# ---------- tekstit ----------

def ryhmat(sanat):
    out = []
    for w in sanat:
        g = out[-1] if out else None
        if g and len(g) < 4 and len(" ".join(v["s"] for v in g)) + len(w["s"]) < 21 \
                and w["a"] - g[-1]["l"] < 0.5 and g[-1]["s"][-1] not in ".?!":
            g.append(w)
        else:
            out.append([w])
    # teksti pysyy näkyvissä seuraavaan ryhmään asti, ellei väliin jää taukoa
    return [(g, out[i + 1][0]["a"] if i + 1 < len(out) and out[i + 1][0]["a"] - g[-1]["l"] < 0.6
             else g[-1]["l"] + 0.25) for i, g in enumerate(out)]


def aika(t, srt=False):
    yks = round(max(t, 0) * (1000 if srt else 100))
    jako = 1000 if srt else 100
    sek, osa = divmod(yks, jako)
    h, m, sek = sek // 3600, sek // 60 % 60, sek % 60
    return f"{h:02}:{m:02}:{sek:02},{osa:03}" if srt else f"{h}:{m:02}:{sek:02}.{osa:02}"


def puhdista(t):
    return t.replace("\\", "/").replace("{", "(").replace("}", ")").replace("\n", "\\N")


def tee_ass(s, sanat, kesto, polku):
    c = s.get("korostus", "FFD400")
    kor = f"&H{c[4:6]}{c[2:4]}{c[0:2]}&"
    # Marginaalit pitävät tekstin pois Instagramin ja TikTokin nappien ja kuvatekstin alta.
    rivit = [f"""[Script Info]
ScriptType: v4.00+
PlayResX: {L}
PlayResY: {K}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Puhe,Inter,88,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,7,2,2,130,130,560,1
Style: Hook,Inter,82,&H00111111,&H00111111,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,0,0,3,22,0,8,130,130,300,1
Style: Ruutu,Inter,66,&H00FFFFFF,&H00FFFFFF,&H00111111,&H00111111,-1,0,0,0,100,100,0,0,3,18,0,8,130,130,330,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"""]

    def lisaa(a, l, tyyli, teksti):
        l = min(l, kesto)
        if l > a:
            rivit.append(f"Dialogue: 0,{aika(a)},{aika(l)},{tyyli},,0,0,0,,{teksti}")

    if s.get("hook"):
        lisaa(0, s.get("hook_kesto", 3), "Hook", puhdista(s["hook"]))
    for r in s.get("ruututekstit", []):
        lisaa(r["kohta"], r["kohta"] + r["kesto"], "Ruutu", puhdista(r["teksti"]))
    if s.get("tekstitys", True):
        for g, loppu in ryhmat(sanat):
            for i, w in enumerate(g):
                teksti = " ".join(f"{{\\c{kor}}}{puhdista(v['s'])}{{\\c&HFFFFFF&}}" if j == i else puhdista(v["s"])
                                  for j, v in enumerate(g))
                lisaa(w["a"], g[i + 1]["a"] if i + 1 < len(g) else loppu, "Puhe", teksti)
    Path(polku).write_text("\n".join(rivit) + "\n", encoding="utf-8")


def tee_srt(sanat, kesto, polku):
    Path(polku).write_text("\n".join(
        f"{i}\n{aika(g[0]['a'], True)} --> {aika(min(l, kesto), True)}\n{' '.join(w['s'] for w in g)}\n"
        for i, (g, l) in enumerate(ryhmat(sanat), 1)), encoding="utf-8")


# ---------- renderöinti ----------

def kuvasuodin(k, zoom, rajaus):
    f = "setpts=PTS-STARTPTS,"
    if k["hdr"]:    # iPhonen HDR-kuva tavalliseksi, muuten värit haalistuvat
        f += ("zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,"
              "zscale=t=bt709:m=bt709:r=tv,format=yuv420p,")
    f += f"fps={FPS},"
    zl, zk = (round(v * zoom / 2) * 2 for v in (L, K))
    if rajaus == "sumea":
        f += (f"split[a][b];[a]scale={L}:{K}:force_original_aspect_ratio=increase,crop={L}:{K},boxblur=30:3,"
              f"eq=brightness=-0.12[t];[b]scale={zl}:{zk}:force_original_aspect_ratio=decrease:force_divisible_by=2,"
              f"crop='min(iw,{L})':'min(ih,{K})'[e];[t][e]overlay=(W-w)/2:(H-h)/2,")
    else:
        f += f"scale={zl}:{zk}:force_original_aspect_ratio=increase,crop={L}:{K},"
    return f + "setsar=1,tpad=stop_mode=clone:stop_duration=1,format=yuv420p"


def renderoi(tyo, luonnos):
    s, p, sanat, kesto = lataa(tyo)
    pre, crf = ("ultrafast", 28) if luonnos else ("medium", 19)
    vari = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"]
    out = tyo / ("luonnos" if luonnos else "valmis")
    out.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=tyo) as tmp:
        tmp = Path(tmp)

        def pala(a):
            tyyppi, i, x = a
            k = p[x["klippi"]]
            n = x["n"] if tyyppi == "l" else max(1, round(min(x["kesto"], kesto - x["kohta"]) * FPS))
            d, f = n / FPS, tmp / f"{tyyppi}{i:03}.mkv"
            cmd = ["ffmpeg", "-y", "-v", "error", "-ss", x["alku"], "-t", d + 0.5, "-i", k["polku"]]
            fc = f"[0:v:0]{kuvasuodin(k, x.get('zoom', 1.0), x.get('rajaus', s.get('rajaus', 'tayta')))}[v]"
            if tyyppi == "l":
                if k["aani"]:
                    fc += (f";[0:a:0]asetpts=PTS-STARTPTS,aresample={HZ},aformat=channel_layouts=stereo,apad,"
                           f"atrim=0:{d:.6f},afade=t=in:d=0.01,afade=t=out:st={max(d - .015, 0):.6f}:d=0.015[a]")
                else:
                    fc += f";anullsrc=r={HZ}:cl=stereo,atrim=0:{d:.6f}[a]"
            cmd += ["-filter_complex", fc, "-map", "[v]", "-frames:v", n]
            cmd += ["-map", "[a]", "-c:a", "pcm_s16le"] if tyyppi == "l" else ["-an"]
            aja(*cmd, "-c:v", "libx264", "-preset", "ultrafast" if luonnos else "veryfast",
                "-crf", 28 if luonnos else 14, "-pix_fmt", "yuv420p", *vari, f)
            return f

        tyot = [("l", i, x) for i, x in enumerate(s["leikkaukset"])] + \
               [("k", i, x) for i, x in enumerate(s.get("kuvituskuvat", []))]
        with ThreadPoolExecutor(2) as ex:
            tied = list(ex.map(pala, tyot))
        nl = len(s["leikkaukset"])
        (tmp / "lista.txt").write_text("".join(f"file '{f.name}'\n" for f in tied[:nl]))
        aja("ffmpeg", "-y", "-v", "error", "-f", "concat", "-i", tmp / "lista.txt", "-c", "copy", tmp / "runko.mkv")

        # Ääni: kohinan alarajaus, puhe -14 LUFS (somen taso), halutessa musiikki väistää puhetta
        cmd = ["ffmpeg", "-y", "-v", "error", "-i", tmp / "runko.mkv"]
        fa = "[0:a]highpass=f=80"
        if s.get("musiikki"):
            cmd += ["-stream_loop", -1, "-i", Path(s["musiikki"]).resolve()]
            fa += (f",asplit[p][o];[1:a:0]aresample={HZ},aformat=channel_layouts=stereo,volume={s.get('musiikin_taso', .1)}[m];"
                   "[m][o]sidechaincompress=threshold=0.03:ratio=6:release=400[mm];[p][mm]amix=inputs=2:duration=first:normalize=0")
        aja(*cmd, "-filter_complex", fa + "[a]", "-map", "[a]", "-t", kesto, tmp / "aani.wav")
        r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(tmp / "aani.wav"), "-af",
                            "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True)
        m = json.loads(re.findall(r"\{[^{}]*\}", r.stderr.decode(errors="replace"))[-1])
        ln = "anull"
        if "inf" not in m["input_i"]:
            ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
                  f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
        aja("ffmpeg", "-y", "-v", "error", "-i", tmp / "aani.wav", "-af", ln, "-ar", HZ, "-c:a", "aac", "-b:a", "192k",
            tmp / "aani.m4a")

        tee_ass(s, sanat, kesto, tmp / "tekstit.ass")
        tee_srt(sanat, kesto, out / "tekstit.srt")
        cmd, fc, ed = ["ffmpeg", "-y", "-v", "error", "-i", tmp / "runko.mkv", "-i", tmp / "aani.m4a"], [], "0:v"
        for i, (b, f) in enumerate(zip(s.get("kuvituskuvat", []), tied[nl:])):
            cmd += ["-i", f]
            fc += [f"[{i + 2}:v]setpts=PTS-STARTPTS+{b['kohta']}/TB[b{i}]",
                   f"[{ed}][b{i}]overlay=eof_action=pass:enable='between(t,{b['kohta']},{b['kohta'] + b['kesto']})'[o{i}]"]
            ed = f"o{i}"
        ass = str(tmp / "tekstit.ass").replace("\\", "/").replace(":", "\\:").replace("'", "\\'")
        fc += [f"[{ed}]split[c][d]", f"[d]ass=filename='{ass}'[teksti]"]
        cmd += ["-filter_complex", ";".join(fc)]
        for ulos, f in (("teksti", "valmis.mp4"), ("c", "ilman_teksteja.mp4")):
            cmd += ["-map", f"[{ulos}]", "-map", "1:a", "-c:v", "libx264", "-preset", pre, "-crf", crf,
                    "-pix_fmt", "yuv420p", *vari, "-c:a", "copy", "-t", kesto, "-movflags", "+faststart", out / f]
        aja(*cmd)
        aja("ffmpeg", "-y", "-v", "error", "-ss", min(1.0, kesto / 2), "-i", out / "valmis.mp4", "-frames:v", 1,
            "-q:v", 2, out / "kansi.jpg")
    print(f"Valmis ({kesto:.1f} s): {out}")
    for f in sorted(out.iterdir()):
        print(f"  {f.name}  {f.stat().st_size / 1e6:.1f} Mt")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("vaihe", choices=["litteroi", "suunnittele", "aikajana", "renderoi"])
    ap.add_argument("tyokansio", type=Path)
    ap.add_argument("klipit", nargs="*")
    ap.add_argument("--luonnos", action="store_true", help="nopea esikatselu")
    a = ap.parse_args()
    tyo = a.tyokansio.resolve()
    if a.vaihe == "litteroi":
        if not a.klipit:
            ap.error("anna vähintään yksi klippi")
        tyo.mkdir(parents=True, exist_ok=True)
        litteroi(tyo, a.klipit)
    elif a.vaihe == "renderoi":
        renderoi(tyo, a.luonnos)
    else:
        {"suunnittele": suunnittele, "aikajana": aikajana}[a.vaihe](tyo)


if __name__ == "__main__":
    main()
