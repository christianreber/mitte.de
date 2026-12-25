"""Cloudflare-Tageswerte abrufen und daraus die statische Statistik samt CSV erstellen."""

import argparse
import csv
import json
import re
import sys
from datetime import date, datetime, timedelta, timezone
from io import StringIO
from pathlib import Path
from string import Template

HIER = Path(__file__).resolve().parent
ZIEL = HIER.parent / "website" / "statistik"
PFADE = {"/": "startseite", "/bibliothek/": "bibliothek", "/impressum/": "impressum",
         "/updates/": "updates", "/datenschutz/": "datenschutz", "/statistik/": "statistik"}
MONATE = ("Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez.")
TAGE = 7


def abfrage(zone, heute):
    if not re.fullmatch(r"[a-f0-9]{32}", zone):
        raise ValueError("Ungültige Zonenkennung")
    return f'''query {{
      viewer {{ zones(filter: {{zoneTag: "{zone}"}}) {{
        httpRequestsAdaptiveGroups(limit: {TAGE * len(PFADE)}, orderBy: [date_ASC], filter: {{
          date_geq: "{heute - timedelta(days=TAGE - 1)}", date_leq: "{heute}",
          requestSource: "eyeball", clientRequestHttpHost: "mitte.de",
          clientRequestPath_in: {json.dumps(list(PFADE))}, clientRequestHttpMethodName: "GET",
          edgeResponseStatus: 200
        }}) {{ dimensions {{date clientRequestPath}} count }}
      }} }}
    }}'''


def auswerten(antwort, jetzt):
    """Nur bekannte Seiten und ganzzahlige Tageswerte übernehmen, keine weiteren Felder."""
    zonen = antwort["data"]["viewer"]["zones"]
    if antwort.get("errors") or len(zonen) != 1:
        raise ValueError("Unvollständige Cloudflare-Antwort")
    jetzt = jetzt.astimezone(timezone.utc)
    tage = {}
    for gruppe in zonen[0]["httpRequestsAdaptiveGroups"]:
        tag = date.fromisoformat(gruppe["dimensions"]["date"])
        seite = PFADE.get(gruppe["dimensions"]["clientRequestPath"])
        anzahl = gruppe["count"]
        if not (0 <= (jetzt.date() - tag).days < TAGE and type(anzahl) is int and anzahl >= 0 and seite):
            raise ValueError("Ungültiger Tageswert")
        werte = tage.setdefault(tag.isoformat(), {})
        if seite in werte:
            raise ValueError("Doppelter Tageswert")
        werte[seite] = anzahl
    return {"stand": jetzt.isoformat(timespec="minutes"), "tage": tage}


def zahl(wert):
    return f"{wert:,}".replace(",", ".")


def erstellen(antwort, jetzt):
    bericht = auswerten(antwort, jetzt)
    tage = sorted(bericht["tage"].items())
    if not tage:
        raise ValueError("Keine Daten. Die letzte Statistik bleibt erhalten.")
    stand = datetime.fromisoformat(bericht["stand"])
    ausgabe = StringIO()
    tabelle = csv.writer(ausgabe, lineterminator="\n")
    tabelle.writerow(["datum_utc", "startseite", "bibliothek", "weitere", "gesamt", "vorlaeufig", "stand_utc"])
    zeilen, balken = [], []
    summe = sum(sum(t.values()) for _, t in tage)
    maximum = max(1, max(sum(t.values()) for _, t in tage))
    for datum, werte in tage:
        tag = date.fromisoformat(datum)
        offen = tag == stand.date()
        start = werte.get("startseite", 0)
        bibliothek = werte.get("bibliothek", 0)
        gesamt = sum(werte.values())
        weitere = gesamt - start - bibliothek
        tabelle.writerow([datum, start, bibliothek, weitere, gesamt, "ja" if offen else "nein", bericht["stand"]])
        kurz = f"{tag.day}. {MONATE[tag.month - 1]}"
        zeit = f'<time datetime="{datum}">{kurz}{"*" if offen else ""}</time>'
        zellen = "".join(f"<td>{zahl(wert)}</td>" for wert in (start, bibliothek, weitere, gesamt))
        zeilen.append(f'<tr><th scope="row">{zeit}</th>{zellen}</tr>')
        balken.append(f'<div>{zeit}<meter min="0" max="{maximum}" value="{gesamt}"></meter>'
                      f'<strong>{zahl(gesamt)}</strong></div>')
    vorlage = Template((HIER / "vorlage.html").read_text(encoding="utf-8"))
    html = vorlage.substitute(
        summe=zahl(summe), zeilen="\n          ".join(zeilen), balken="\n        ".join(balken),
        stand=bericht["stand"], uhrzeit=stand.strftime("%d.%m.%Y um %H:%M"),
        hinweis=f"* Der {stand.day}. {MONATE[stand.month - 1]} ist noch nicht abgeschlossen. "
        if stand.date().isoformat() in bericht["tage"] else "",
    )
    return html, ausgabe.getvalue()


def startwerte(daten):
    """Einmaliger Übergang von der bisherigen CSV zur Zählung im Worker."""
    for zeile in csv.DictReader(StringIO(daten)):
        tag = date.fromisoformat(zeile["datum_utc"]).isoformat()
        werte = [int(zeile[feld]) for feld in ("startseite", "bibliothek", "weitere")]
        if min(werte) < 0 or sum(werte) != int(zeile["gesamt"]):
            raise ValueError(f"Ungültige Summe für {tag}")
        yield ("INSERT INTO tageswerte (tag, startseite, bibliothek, weitere) "
               f"VALUES ('{tag}', {werte[0]}, {werte[1]}, {werte[2]}) ON CONFLICT(tag) DO NOTHING;")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modus = parser.add_mutually_exclusive_group(required=True)
    modus.add_argument("--abfrage", metavar="ZONE", help="Abfrage für die Cloudflare-Schnittstelle ausgeben")
    modus.add_argument("--importieren", action="store_true", help="Cloudflare-Antwort über die Standardeingabe lesen")
    modus.add_argument("--startwerte", action="store_true", help="SQL für die erste Einrichtung ausgeben")
    args = parser.parse_args()
    jetzt = datetime.now(timezone.utc)
    if args.abfrage:
        print(abfrage(args.abfrage, jetzt.date()))
    elif args.startwerte:
        print((HIER / "tageswerte.sql").read_text(encoding="utf-8"))
        print(*startwerte((ZIEL / "aufrufe.csv").read_text(encoding="utf-8")), sep="\n")
    else:
        html, daten = erstellen(json.load(sys.stdin), jetzt)
        ZIEL.mkdir(exist_ok=True)
        (ZIEL / "aufrufe.csv").write_text(daten, encoding="utf-8")
        (ZIEL / "index.html").write_text(html, encoding="utf-8")
        print("Statistik und CSV lokal aktualisiert.")
