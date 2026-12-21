"""Offene Kommentare lesen und Vorschläge zur Prüfung in der Redaktion ablegen."""

import argparse
import json
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def austausch(url, daten=None):
    nachricht = json.dumps(daten).encode() if daten is not None else None
    anfrage = Request(url + "/redaktion/stand", data=nachricht,
                      headers={"Content-Type": "application/json", "Origin": url})
    try:
        with urlopen(anfrage, timeout=5) as antwort:
            return json.load(antwort)
    except HTTPError as fehler:
        if fehler.code == 409:
            sys.exit("Der Stand hat sich geändert. Bitte lies das Feedback erneut.")
        sys.exit(f"Redaktion antwortet mit HTTP {fehler.code}.")
    except URLError:
        sys.exit("Starte zuerst die lokale Redaktion mit python3 redaktion/server.py.")


def offene_kommentare(stand):
    daten = stand["daten"]
    offen = {}
    for kommentar in daten["kommentare"]:
        if kommentar["erledigt"]:
            continue
        key = kommentar["stelle"]
        stelle = stand["stellen"].get(key)
        eintrag = offen.setdefault(key, {
            "ort": kommentar["ort"], "vorher": stelle["teile"] if stelle else None,
            "entwurf": daten["entwuerfe"].get(key), "kommentare": [],
        })
        eintrag["kommentare"].append({"zitat": kommentar["zitat"], "text": kommentar["text"]})
    return offen


def vorschlagen(stand, vorschlaege):
    offen = offene_kommentare(stand)
    if not isinstance(vorschlaege, dict) or not vorschlaege:
        sys.exit("Erwarte ein JSON-Objekt mit Textstellen und Vorschlägen.")
    for key, teile in vorschlaege.items():
        eintrag = offen.get(key)
        if not eintrag or not eintrag["vorher"] or eintrag["entwurf"]:
            sys.exit(f"{key} fehlt, ist erledigt oder hat bereits einen Entwurf.")
        if not isinstance(teile, list) or len(teile) != len(eintrag["vorher"]) or not all(
                isinstance(t, str) and t.strip() for t in teile):
            sys.exit(f"{key} benötigt für jeden Textteil einen nicht leeren Text.")
        stand["daten"]["entwuerfe"][key] = {
            "ort": eintrag["ort"], "vorher": eintrag["vorher"], "nachher": [t.strip() for t in teile],
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4317)
    parser.add_argument("--speichern", metavar="FASSUNG", help="Vorschläge als JSON von der Standardeingabe lesen")
    parser.add_argument("--mit-frage", action="store_true", help="Den zweiten Teil des Leitsatzes als Unterzeile setzen")
    args = parser.parse_args()
    url = f"http://127.0.0.1:{args.port}"
    stand = austausch(url)
    if args.speichern:
        if args.speichern != stand["fassung"]:
            sys.exit("Der Stand hat sich geändert. Bitte lies das Feedback erneut.")
        texte = json.load(sys.stdin)
        vorschlagen(stand, texte)
        if args.mit_frage and "start-auftakt-legende-1" in texte:
            stand["daten"]["entwuerfe"]["start-auftakt-legende-1"]["mitFrage"] = True
        austausch(url, {"fassung": stand["fassung"], "daten": stand["daten"]})
        print("Vorschläge liegen zur Prüfung in der lokalen Redaktion.")
    else:
        print(json.dumps({"fassung": stand["fassung"], "offen": offene_kommentare(stand)}, ensure_ascii=False, indent=2))
