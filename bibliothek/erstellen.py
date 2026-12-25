"""Erstellt die statische Bibliothek mit den Menü- und Fußzeilen der Startseite."""

import json
import re
from datetime import date
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import parse_qs, urlencode, urlsplit

HIER = Path(__file__).resolve().parent
WEBSITE = HIER.parent / "website"
BREITEN = json.loads((HIER / "breiten.json").read_text(encoding="utf-8"))
THEMEN = {
    "arbeit": "Arbeit und Verantwortung", "selbstbestimmung": "Selbstbestimmung",
    "einkommen": "Einkommen", "wohlstand": "Wohlstand und Frieden",
    "demokratie": "Mitbestimmung", "generationen": "Generationen",
    "stadt": "Stadtentwicklung", "macht": "Macht und Eigentum",
    "sinn": "Sinn und Zugehörigkeit", "bildung": "Bildung",
}
SPRACHEN = {"de": "Deutsch", "en": "Englisch"}
MONATE = ("Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez.")
EXTERN = '<svg aria-hidden="true" class="extern"><use href="#pfeil"/></svg>'
TICKET = "https://github.com/christianreber/mitte.de/issues/new?" + urlencode({
    "title": "[Bibliothek] Quelle vorschlagen",
    "body": "### Link zur Quelle\n\n\n### Was erfahren wir dort?\n\n",
})


def zeitangabe(datum):
    if datum is None:
        return "Ohne Datum"
    if not re.fullmatch(r"[0-9]{4}-[0-9]{2}(-[0-9]{2})?", datum):
        raise ValueError(f"Unbekanntes Datumsformat {datum}")
    monat = len(datum) == 7
    tag = date.fromisoformat(datum + "-01" if monat else datum)
    anfang = "" if monat else f"{tag.day}. "
    return f'<time datetime="{datum}">{anfang}{MONATE[tag.month - 1]} {tag.year}</time>'


def sekunden(zeit):
    if not re.fullmatch(r"(?:[0-9]+:)?[0-5]?[0-9]:[0-5][0-9]", zeit):
        raise ValueError(f"Ungültige Zeitangabe {zeit}")
    wert = 0
    for teil in zeit.split(":"):
        wert = wert * 60 + int(teil)
    return wert


def eintrag(q, nummer, thema=None):
    titel, quelle, text = (escape(q[k]) for k in ("titel", "quelle", "einordnung"))
    ziel = escape(q.get("youtube") or q["url"])
    sprache = q["sprache"]
    if "ueberschrift" in q:
        quelle = f'{quelle} · <span lang="{sprache}">{titel}</span>'
        titel, sprache = escape(q["ueberschrift"]), "de"
    fundstelle = f' data-fundstelle="{escape(q["fundstelle"])}"' if "fundstelle" in q else ""
    bild = q["bild"]
    klasse = f'feld feld-{bild["feld"]}' if "feld" in bild else bild.get("art", "foto")
    datei = bild["datei"]
    varianten = [f"/bibliothek/bilder/klein/{datei}.{b}.webp {b}w" for b in (420, 840)
                 if (WEBSITE / "bibliothek" / "bilder" / "klein" / f"{datei}.{b}.webp").is_file()]
    auswahl = ""
    if varianten and datei in BREITEN:
        varianten.append(f"/bibliothek/bilder/{datei} {BREITEN[datei]}w")
        # Eine Bildtafel ist zwei Kacheln breit.
        groessen = ("(max-width: 660px) 190vw, (max-width: 1030px) 94vw, min(64vw, 920px)"
                    if "feld" in bild else "(max-width: 660px) 92vw, (max-width: 1030px) 46vw, min(31vw, 450px)")
        auswahl = f' srcset="{", ".join(varianten)}" sizes="{groessen}"'
    laden = "eager" if nummer < 3 else "lazy"
    art = escape(q["format"])
    if urlsplit(ziel).path.endswith(".pdf"):
        art += " · PDF"
    dauer = ""
    frage = ""
    if thema:
        frage = f' · <a href="/#frage-{thema}">Forschungsfrage zu {THEMEN[thema]}</a>'
    if q.get("youtube"):
        art += " auf YouTube"
        dauer = f'\n            <span class="dauer"><svg aria-hidden="true"><use href="#start"/></svg>{escape(q["dauer"])}</span>'
        if "url" in q:
            quelle = f'<a href="{escape(q["url"])}" target="_blank" rel="noopener noreferrer">{quelle} {EXTERN}</a>'
        if "einstieg" in q:
            zeit = q["einstieg"]
            abschnitt = f"{ziel}&amp;t={sekunden(zeit)}s"
            quelle += f' · <a href="{abschnitt}" target="_blank" rel="noopener noreferrer">Ab {zeit} {EXTERN}</a>'
    elif q.get("zweitlink"):
        hinweis = escape(q["zweitlinktext"])
        quelle += f' · <a href="{escape(q["zweitlink"])}" target="_blank" rel="noopener noreferrer">{hinweis} {EXTERN}</a>'
    return f'''      <article id="{q["kennung"]}"{fundstelle}>
        <a class="beitrag" href="{ziel}" target="_blank" rel="noopener noreferrer">
          <div class="motivbild {klasse}">
            <img src="/bibliothek/bilder/{bild["datei"]}"{auswahl} alt="" loading="{laden}" decoding="async">{dauer}
          </div>
          <div class="angaben">{zeitangabe(q["datum"])} · {art} · {SPRACHEN[q["sprache"]]}</div>
          <h2 lang="{sprache}">{titel}&nbsp;{EXTERN}</h2>
        </a>
        <p>{text}</p>
        <div class="herausgeber">{quelle}{frage}</div>
      </article>'''


def pruefen(quellen, start):
    bekannt, bilder, kennungen = set(), set(), {}
    for q in quellen:
        if not (q.get("url") or q.get("youtube")):
            raise ValueError(f"Quellenlink fehlt bei {q['titel']}")
        for feld in ("url", "zweitlink", "youtube", "fundstelle"):
            if feld not in q:
                continue
            url = q[feld]
            pfad = urlsplit(url)
            if pfad.scheme != "https" or not pfad.hostname or pfad.username or url in bekannt:
                raise ValueError(f"Unzulässiger oder doppelter Link bei {q['titel']}")
            bekannt.add(url)
        if not set(q["themen"]) <= set(THEMEN) | {"ki", "robotik"} or not set(THEMEN).intersection(q["themen"]):
            raise ValueError(f"Forschungsfrage fehlt oder ist unbekannt bei {q['titel']}")
        kennung = q["kennung"]
        if q["datum"] is None and kennung != "taiwan":
            raise ValueError(f"Veröffentlichungsdatum fehlt bei {kennung}")
        if not re.fullmatch(r"[a-z0-9-]+", kennung) or kennung in kennungen:
            raise ValueError(f"Unzulässige oder doppelte Kennung {kennung}")
        kennungen[kennung] = q["themen"]
        bild = q["bild"]
        datei = bild["datei"]
        feld = bild.get("feld")
        if not re.fullmatch(r"[\w-]+\.(jpg|png|webp)", datei) or (datei, feld) in bilder:
            raise ValueError(f"Ungültiges oder doppeltes Vorschaubild für {kennung}")
        if not (WEBSITE / "bibliothek" / "bilder" / datei).is_file():
            raise ValueError(f"Das Vorschaubild für {kennung} fehlt.")
        if feld is not None and feld not in range(1, 9):
            raise ValueError(f"Ungültiges Bildfeld für {kennung}")
        if bild.get("art", "foto") not in ("foto", "umschlag", "grafik"):
            raise ValueError(f"Unbekannte Bildart für {kennung}")
        if "youtube" in q:
            adresse = urlsplit(q["youtube"])
            video = parse_qs(adresse.query).get("v", [""])[0]
            if adresse.hostname != "www.youtube.com" or not re.fullmatch(r"[\w-]{11}", video):
                raise ValueError(f"Ungültiger YouTube-Link für {kennung}")
            varianten = {f"https://i.ytimg.com/vi/{video}/{art}.jpg" for art in ("maxresdefault", "sddefault", "hqdefault")}
            if datei != f"{video}.jpg" or bild["herkunft"] not in varianten:
                raise ValueError(f"Das Vorschaubild gehört nicht zum Film {kennung}")
            if sekunden(q.get("einstieg", "0:00")) >= sekunden(q["dauer"]):
                raise ValueError(f"Der Einstieg liegt außerhalb des Videos {kennung}")
        bilder.add((datei, feld))
    paare = re.findall(r'<details id="frage-([a-z-]+)"[^>]*>.*?href="bibliothek/#([a-z0-9-]+)"', start, re.S)
    fragen = {ziel: thema for thema, ziel in paare}
    if (len(fragen) != len(THEMEN) or [t for t, _ in paare] != list(THEMEN)
            or any(t not in kennungen.get(z, ()) for t, z in paare)):
        raise ValueError("Bitte die Lesetipps auf der Startseite prüfen.")
    return fragen


def erstellen():
    start = (WEBSITE / "index.html").read_text(encoding="utf-8")
    symbole = start[start.index('<svg aria-hidden="true" class="symbole"'):start.index('</svg>') + 6]
    kopf = start[start.index("<header>"):start.index("</header>") + 9]
    kopf = (kopf.replace('href="#anfang"', 'href="../"').replace('<a href="#', '<a href="../#')
            .replace('href="#mitmachen"', 'href="../#mitmachen"').replace('src="medien/', 'src="../medien/')
            .replace('href="bibliothek/"', 'href="/bibliothek/" aria-current="page"'))
    fuss = start[start.index("<footer"):start.index("</footer>") + 9].replace('href="impressum/"', 'href="../impressum/"')
    quellen = json.loads((HIER / "quellen.json").read_text(encoding="utf-8"))
    fragen = pruefen(quellen, start)
    quellen.sort(key=lambda q: q["datum"] or "", reverse=True)
    vorlage = Template((HIER / "vorlage.html").read_text(encoding="utf-8"))
    html = vorlage.substitute(
        symbole=symbole, kopf=kopf, fuss=fuss, extern=EXTERN, vorbelegt=escape(TICKET),
        eintraege="\n".join(eintrag(q, i, fragen.get(q["kennung"])) for i, q in enumerate(quellen)),
    )
    (WEBSITE / "bibliothek" / "index.html").write_text(html, encoding="utf-8")
    print(f"{len(quellen)} Quellen in der Bibliothek.")


if __name__ == "__main__":
    erstellen()
