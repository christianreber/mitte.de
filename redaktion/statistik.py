"""Nur Tageswerte abrufen. Keine einzelnen Anfragen oder Besucherkennungen."""

import argparse
import json
import os
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import Lock
from urllib.request import Request, urlopen

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from auswertung.aufrufe import abfrage, auswerten

DATEI = Path(__file__).resolve().parents[1] / ".redaktion" / "statistik.json"
SPERRE = Lock()


def speichern(antwort):
    bericht = auswerten(antwort, datetime.now(timezone.utc))
    DATEI.parent.mkdir(mode=0o700, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", dir=DATEI.parent, delete=False) as datei:
        json.dump(bericht, datei)
    os.replace(datei.name, DATEI)
    return bericht


def statistik():
    zone = os.getenv("MITTE_CLOUDFLARE_ZONE")
    token = os.getenv("MITTE_CLOUDFLARE_TOKEN")
    with SPERRE:
        letzter = json.loads(DATEI.read_text()) if DATEI.exists() else None
        if not (zone and token):
            return {"bericht": letzter, "modus": "import"}
        jetzt = datetime.now(timezone.utc)
        if letzter and jetzt - datetime.fromisoformat(letzter["stand"]) < timedelta(minutes=10):
            return {"bericht": letzter, "modus": "automatisch"}
        try:
            anfrage = Request("https://api.cloudflare.com/client/v4/graphql",
                              data=json.dumps({"query": abfrage(zone, jetzt.date())}).encode(),
                              headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
            with urlopen(anfrage, timeout=6) as antwort:
                return {"bericht": speichern(json.load(antwort)), "modus": "automatisch"}
        except (OSError, ValueError, TypeError, KeyError):
            return {"bericht": letzter, "modus": "fehler"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--abfrage", metavar="ZONE", help="Cloudflare-Abfrage für die letzten sieben Tage ausgeben")
    parser.add_argument("--importieren", action="store_true", help="GraphQL-Antwort von der Standardeingabe einlesen")
    args = parser.parse_args()
    if args.abfrage:
        print(abfrage(args.abfrage, datetime.now(timezone.utc).date()))
    elif args.importieren:
        speichern(json.load(sys.stdin))
        print("Tageswerte lokal gespeichert.")
    else:
        parser.print_help()
