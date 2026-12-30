"""Prüft die öffentliche Website ohne Netzwerkzugriff."""

import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree


WEBSITE = Path(__file__).resolve().parents[1] / "website"
START = "https://mitte.de/"


class Seite(HTMLParser):
    def __init__(self, pfad):
        super().__init__()
        self.anker = set()
        self.verweise = []
        self.adressen = []
        self.feed(pfad.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attribute):
        werte = dict(attribute)
        if "id" in werte:
            self.anker.add(werte["id"])
        for name in ("href", "src", "poster"):
            if werte.get(name):
                self.verweise.append(werte[name])
        if werte.get("srcset"):
            for bild in werte["srcset"].split(","):
                self.verweise.append(bild.strip().split()[0])
        if werte.get("rel") == "canonical":
            self.adressen.append(werte["href"])


class WebsiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.seiten = {p: Seite(p) for p in WEBSITE.rglob("index.html")}

    def test_interne_verweise_und_anker(self):
        for pfad, seite in self.seiten.items():
            basis = urljoin(START, pfad.relative_to(WEBSITE).as_posix())
            for verweis in seite.verweise:
                url = urlsplit(urljoin(basis, verweis))
                if url.hostname != "mitte.de":
                    continue
                with self.subTest(seite=pfad, verweis=verweis):
                    # Dynamische Bilder und Kontoseiten liefert MITTE OS.
                    if url.path.startswith("/updates/mitwirkende/"):
                        self.assertRegex(url.path, r"^/updates/mitwirkende/[a-z0-9-]{1,39}\.webp$")
                        self.assertFalse(url.fragment or url.query)
                        continue
                    if url.path in {"/os/konto/benachrichtigungen", "/os/konto/sicherheit", "/os/verbindungen"}:
                        self.assertFalse(url.fragment or url.query)
                        continue
                    ziel = (WEBSITE / unquote(url.path).lstrip("/")).resolve()
                    self.assertTrue(ziel.is_relative_to(WEBSITE))
                    if ziel.is_dir():
                        ziel /= "index.html"
                    if url.path == "/registrieren":
                        ziel = WEBSITE / "registrieren.html"
                    self.assertTrue(ziel.is_file(), ziel)
                    if url.fragment and ziel in self.seiten:
                        self.assertIn(unquote(url.fragment), self.seiten[ziel].anker)

    def test_sitemap_und_seitenadressen(self):
        baum = ElementTree.parse(WEBSITE / "sitemap.xml")
        urls = [e.text for e in baum.findall("{*}url/{*}loc")]
        erwartet = []
        for pfad, seite in self.seiten.items():
            url = urljoin(START, pfad.relative_to(WEBSITE).as_posix().removesuffix("index.html"))
            self.assertEqual(seite.adressen, [url])
            erwartet.append(url)
        self.assertCountEqual(urls, erwartet)
        self.assertIn("Sitemap: " + START + "sitemap.xml", (WEBSITE / "robots.txt").read_text())

    def test_github_verweise_fuer_projekt_und_software(self):
        projekt = "https://github.com/christianreber/mitte.de"
        software = "https://github.com/christianreber/mitte-os"
        for pfad in (WEBSITE / "index.html", WEBSITE / "bibliothek/index.html"):
            hauptteil, fuss = pfad.read_text(encoding="utf-8").split("<footer", 1)
            with self.subTest(seite=pfad):
                for ziel in (projekt, software):
                    self.assertEqual(fuss.count(f'href="{ziel}"'), 1)
                if pfad == WEBSITE / "index.html":
                    abschnitt = hauptteil.split('id="mitte-os"', 1)[1].split("</section>", 1)[0]
                    self.assertIn(f'href="{software}"', abschnitt)

    def test_bewerbung_ohne_registrierung(self):
        start = (WEBSITE / "index.html").read_text()
        self.assertGreaterEqual(start.count('href="/registrieren"'), 2)
        self.assertNotIn('data-beitrag="mitarbeit"', start)
        bewerbung = (WEBSITE / "registrieren.html").read_text()
        self.assertIn('href="/api/bewerben"', bewerbung)
        self.assertIn('href="mailto:christian@mitte.de?subject=Bewerbung', bewerbung)
        self.assertNotIn("issues/new", bewerbung)
        self.assertIn('href="/datenschutz/#meinungen"', bewerbung)

    def test_einwilligung_und_zugang_zum_arbeitsbereich(self):
        regeln = (WEBSITE / "teilnahme/index.html").read_text(encoding="utf-8")
        datenschutz = (WEBSITE / "datenschutz/index.html").read_text(encoding="utf-8")
        self.assertIn('href="/datenschutz/#meinungen"', regeln)
        self.assertIn('href="/teilnahme/#zugang"', datenschutz)
        self.assertIn('href="#konto-loeschen"', datenschutz)
        for anker in ("meinungen", "meldungen", "konto-loeschen"):
            self.assertIn(anker, self.seiten[WEBSITE / "datenschutz/index.html"].anker)
        for seite, anker in ((regeln, "zugang"), (datenschutz, "meinungen")):
            with self.subTest(abschnitt=anker):
                abschnitt = seite.split(f'id="{anker}"', 1)[1].split("<h", 1)[0]
                self.assertIn('href="/os/konto/sicherheit"', abschnitt)
                self.assertIn('href="mailto:christian@mitte.de"', abschnitt)
                self.assertIn("keine Weitergabe an externe KI-Anbieter", abschnitt)
                self.assertIn("Ohne Einwilligung hast du keinen Zugang zum Arbeitsbereich", abschnitt)
                self.assertIn("für die Zukunft widerrufen", abschnitt)
                self.assertIn("dein Konto löschen", abschnitt)
        self.assertNotIn("Du kannst MITTE OS ohne Zustimmung nutzen", datenschutz)

    def test_auslieferung(self):
        ausschluss = (WEBSITE / ".assetsignore").read_text().splitlines()
        for name in ("worker.mjs", ".assetsignore"):
            self.assertIn(name, ausschluss)
        for pfad in WEBSITE.rglob("*"):
            self.assertFalse(pfad.is_symlink(), pfad)
            self.assertNotIn(pfad.name, {".redaktion", "redaktion", "werkstatt", "design", ".git"})
            self.assertFalse(pfad.name.startswith((".env", ".dev.vars")), pfad)
            self.assertNotIn(pfad.suffix, {".pem", ".key", ".p12", ".pfx"}, pfad)
