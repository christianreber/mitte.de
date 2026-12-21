"""Lokale Redaktion für MITTE. Start mit python3 redaktion/server.py."""

import argparse
import hashlib
import json
import mimetypes
import os
import tempfile
from collections import Counter
from html import escape, unescape
from html.parser import HTMLParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit

if __package__:
    from .statistik import statistik
else:
    from statistik import statistik

ORDNER = Path(__file__).resolve().parent
WEBSITE = ORDNER.parent / "website"
STAND = ORDNER.parent / ".redaktion" / "stand.json"
SEITEN = {"start": "index.html", "impressum": "impressum/index.html"}
BEREICHE = {
    "kopf": "Navigation", "auftakt": "Auftakt", "projekt": "Das Projekt",
    "forschung": "Forschungsfragen", "ueber": "Über uns", "grundsaetze": "Grundsätze", "mitmachen": "Mitmachen",
    "changelog": "Projektchronik", "ausblick": "Ausblick", "fuss": "Fußzeile",
    "impressum": "Impressum",
}
ARTEN = {"p": "Absatz", "h1": "Titel", "h2": "Überschrift", "h3": "Zwischentitel",
         "summary": "Frage", "a": "Link", "small": "Hinweis", "rubrik": "Rubrik",
         "legende": "Leitsatz", "motto": "Motto", "time": "Datum"}
SPERRE = Lock()


class Konflikt(Exception):
    pass


class Seite(HTMLParser):
    """Merkt sich Textpositionen. Die HTML-Struktur wird nie neu serialisiert."""

    def __init__(self, seite, quelle):
        super().__init__()
        self.seite = seite
        self.quelle = quelle
        self.stellen = {}
        self.marken = []
        self.zeilen = [0]
        for zeile in quelle.splitlines(keepends=True):
            self.zeilen.append(self.zeilen[-1] + len(zeile))
        self.zaehler = Counter()
        self.bereich = "kopf"
        self.block = None
        self.feed(quelle)
        self.close()

    def position(self):
        zeile, spalte = self.getpos()
        return self.zeilen[zeile - 1] + spalte

    def handle_starttag(self, tag, attribute):
        if self.block:
            return
        attrs = dict(attribute)
        klassen = (attrs.get("class") or "").split()
        if tag == "main":
            self.bereich = "impressum" if self.seite == "impressum" else "auftakt"
        if tag == "section":
            self.bereich = attrs.get("id", "auftakt")
        if "ausblick" in klassen:
            self.bereich = "ausblick"
        if tag == "footer":
            self.bereich = "fuss"
        art = next((k for k in klassen if k in ARTEN), tag)
        if art in ARTEN and not {"sprung", "quelltext"}.intersection(klassen):
            self.block = (tag, art, self.position() + len(tag) + 1, [])

    def handle_data(self, text):
        if self.block and text.strip():
            start = self.position()
            # Die Länge einer HTML-Entität unterscheidet sich vom sichtbaren Text.
            ende = self.quelle.index("<", start)
            roh = self.quelle[start:ende]
            links = start + len(roh) - len(roh.lstrip())
            rechts = start + len(roh.rstrip())
            self.block[3].append((links, rechts, unescape(roh.strip())))

    def handle_endtag(self, tag):
        if not self.block or self.block[0] != tag:
            return
        _, art, marke, teile = self.block
        self.block = None
        if not teile:
            return
        gruppe = f"{self.seite}-{self.bereich}-{art}"
        self.zaehler[gruppe] += 1
        nummer = self.zaehler[gruppe]
        kennung = f"{gruppe}-{nummer}"
        ort = BEREICHE.get(self.bereich, self.bereich)
        if self.bereich == "forschung" and art == "p":
            frage = self.zaehler["start-forschung-summary"]
            if frage:
                ort += f" / Frage {frage}"
                nummer = (nummer - 2) % 2 + 1
        self.stellen[kennung] = {
            "seite": self.seite, "ort": f"{ort} / {ARTEN[art]} {nummer}",
            "teile": [t[2] for t in teile], "positionen": teile,
        }
        self.marken.append((marke, kennung))

    def vorschau(self):
        html = self.quelle
        for index, kennung in reversed(self.marken):
            html = html[:index] + f' data-stelle="{kennung}"' + html[index:]
        return html

    def mit_entwuerfen(self, entwuerfe):
        # Von hinten einsetzen, damit alle noch benötigten Textpositionen stimmen.
        html = self.quelle
        for _, kennung in reversed(self.marken):
            if kennung in entwuerfe:
                html = self.ersetzen(kennung, entwuerfe[kennung], html)
        return html

    def ersetzen(self, kennung, entwurf, html=None):
        stelle = self.stellen.get(kennung)
        if not stelle or stelle["teile"] != entwurf["vorher"]:
            raise Konflikt("Der Ausgangstext hat sich geändert. Bitte prüfe den Vorschlag erneut.")
        texte = entwurf["nachher"]
        if len(texte) != len(stelle["teile"]) or not all(t.strip() for t in texte):
            raise ValueError("Bitte fülle alle Textteile aus.")
        if html is None:
            html = self.quelle
        for (start, ende, alt), neu in reversed(list(zip(stelle["positionen"], texte))):
            if neu != alt:
                html = html[:start] + escape(neu.strip(), quote=False) + html[ende:]
        if kennung == "start-auftakt-legende-1" and entwurf.get("mitFrage"):
            html = html.replace('class="legende"', 'class="legende mit-frage"', 1)
        return html


def schreiben(pfad, text):
    pfad.parent.mkdir(mode=0o700, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", dir=pfad.parent, encoding="utf-8", delete=False) as datei:
        datei.write(text)
    if pfad.exists():
        os.chmod(datei.name, pfad.stat().st_mode & 0o777)
    os.replace(datei.name, pfad)


def laden():
    seiten = {name: Seite(name, (WEBSITE / pfad).read_bytes().decode()) for name, pfad in SEITEN.items()}
    stellen = {key: wert for seite in seiten.values() for key, wert in seite.stellen.items()}
    roh = STAND.read_bytes() if STAND.exists() else b'{"kommentare":[],"notizen":{},"entwuerfe":{}}'
    fassung = hashlib.sha256(roh + b"".join(s.quelle.encode() for s in seiten.values())).hexdigest()
    return seiten, stellen, json.loads(roh), fassung


def sichern(daten):
    schreiben(STAND, json.dumps(daten, ensure_ascii=False, indent=2) + "\n")


def aktualisieren(aktion, eingabe):
    seiten, stellen, daten, fassung = laden()
    if eingabe["fassung"] != fassung:
        raise Konflikt("Eine andere Bearbeitung liegt vor. Kopiere ungesicherte Texte und lade die Seite neu.")
    if aktion == "stand":
        daten = eingabe["daten"]
        if not (isinstance(daten["kommentare"], list) and isinstance(daten["notizen"], dict)
                and isinstance(daten["entwuerfe"], dict)):
            raise ValueError("Ungültige Redaktionsdaten.")
        for entwurf in daten["entwuerfe"].values():
            if not all(isinstance(entwurf[k], list) and all(isinstance(t, str) for t in entwurf[k])
                       for k in ("vorher", "nachher")):
                raise ValueError("Ungültiger Entwurf.")
    else:
        kennung = eingabe["stelle"]
        entwurf = daten["entwuerfe"].pop(kennung)
        name = stellen[kennung]["seite"]
        html = seiten[name].ersetzen(kennung, entwurf)
        schreiben(WEBSITE / SEITEN[name], html)
    sichern(daten)
    return {"fassung": laden()[3]}


class Redaktion(BaseHTTPRequestHandler):
    def lokal(self):
        port = self.server.server_port
        host = self.headers.get("Host")
        return host in (f"127.0.0.1:{port}", f"localhost:{port}") and (
            self.command == "GET" or self.headers.get("Origin") == f"http://{host}"
        )

    def senden(self, inhalt, typ="application/json", status=200):
        if typ == "application/json":
            inhalt = json.dumps(inhalt, ensure_ascii=False)
        if isinstance(inhalt, str):
            inhalt = inhalt.encode()
        self.send_response(status)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(inhalt)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; frame-src 'self' https://www.youtube-nocookie.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'")
        self.end_headers()
        self.wfile.write(inhalt)

    def do_GET(self):
        if not self.lokal():
            return self.send_error(403)
        url = urlsplit(self.path)
        pfad = url.path
        if pfad == "/vorschau":
            with SPERRE:
                seiten, _, daten, _ = laden()
            try:
                html = seiten["start"].mit_entwuerfen(daten["entwuerfe"])
            except (Konflikt, ValueError):
                return self.senden("Bitte prüfe die offenen Änderungen in der Redaktion.",
                                   "text/plain; charset=utf-8", 409)
            return self.senden(html, "text/html; charset=utf-8")
        if pfad == "/redaktion/statistik":
            return self.senden(statistik())
        if pfad == "/redaktion/stand":
            with SPERRE:
                _, stellen, daten, fassung = laden()
            for stelle in stellen.values():
                del stelle["positionen"]
            return self.senden({"fassung": fassung, "daten": daten, "stellen": stellen})
        if pfad in ("/redaktion", "/redaktion/"):
            datei = ORDNER / "index.html"
        elif pfad in ("/redaktion/redaktion.css", "/redaktion/redaktion.js", "/redaktion/marken.css",
                      "/redaktion/statistik.js"):
            datei = ORDNER / Path(pfad).name
        else:
            if pfad == "/impressum":
                self.send_response(301)
                self.send_header("Location", "/impressum/")
                self.end_headers()
                return
            datei = (WEBSITE / pfad.lstrip("/")).resolve()
            if datei.is_dir():
                datei = (datei / "index.html").resolve()
            if not datei.is_relative_to(WEBSITE) or datei.name.startswith("."):
                return self.send_error(404)
            if url.query == "redaktion" and str(datei.relative_to(WEBSITE)) in SEITEN.values():
                name = next(k for k, v in SEITEN.items() if datei == WEBSITE / v)
                return self.senden(Seite(name, datei.read_text(encoding="utf-8")).vorschau(), "text/html; charset=utf-8")
        if not datei.is_file():
            return self.send_error(404)
        self.senden(datei.read_bytes(), mimetypes.guess_type(datei)[0] or "application/octet-stream")

    def do_POST(self):
        if not self.lokal() or self.headers.get_content_type() != "application/json":
            return self.send_error(403)
        if self.path not in ("/redaktion/stand", "/redaktion/annehmen"):
            return self.send_error(404)
        try:
            laenge = int(self.headers["Content-Length"])
            if not 0 < laenge <= 4_000_000:
                return self.send_error(413)
            eingabe = json.loads(self.rfile.read(laenge))
            with SPERRE:
                ergebnis = aktualisieren(self.path.split("/")[-1], eingabe)
        except Konflikt as fehler:
            return self.senden({"fehler": str(fehler)}, status=409)
        except (ValueError, KeyError, TypeError, AttributeError):
            return self.senden({"fehler": "Bitte prüfe die Textteile und lade den Stand erneut."}, status=400)
        except OSError:
            return self.senden({"fehler": "Die Datei konnte nicht geschrieben werden."}, status=500)
        self.senden(ergebnis)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4317)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Redaktion) as server:
        print(f"Redaktion unter http://localhost:{args.port}/redaktion", flush=True)
        server.serve_forever()
