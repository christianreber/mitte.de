"""Prüft die statische Ausgabe und die Sortierung der GitHub-Vorschläge ohne Netzwerk."""

import json
from pathlib import Path
import re
import tempfile
import unittest
from unittest.mock import patch

from bibliothek import erstellen, pruefen


class Bibliothekstest(unittest.TestCase):
    def test_sammlung(self):
        quellen = json.loads((erstellen.HIER / "quellen.json").read_text(encoding="utf-8"))
        self.assertEqual([q["kennung"] for q in quellen if not q["datum"]], ["taiwan"])
        with self.assertRaisesRegex(ValueError, "Veröffentlichungsdatum fehlt"):
            erstellen.pruefen([dict(quellen[0], datum=None)], "")
        for thema in erstellen.THEMEN:
            self.assertTrue(any(thema in q["themen"] for q in quellen), thema)
        self.assertEqual({q["sprache"] for q in quellen}, {"de", "en"})
        with tempfile.TemporaryDirectory() as ordner:
            ziel = Path(ordner)
            (ziel / "bibliothek").mkdir()
            (ziel / "bibliothek/bilder").symlink_to(erstellen.WEBSITE / "bibliothek/bilder", target_is_directory=True)
            (ziel / "index.html").write_bytes((erstellen.WEBSITE / "index.html").read_bytes())
            with patch.object(erstellen, "WEBSITE", ziel):
                erstellen.erstellen()
            html = (ziel / "bibliothek/index.html").read_text(encoding="utf-8")
            self.assertEqual(html.count("<article "), len(quellen))
            self.assertIn('srcset="/bibliothek/bilder/klein/', html)
            for pfad, breite in re.findall(r'(/bibliothek/bilder/klein/[^ ]+?) (\d+)w', html):
                self.assertIn(f".{breite}.webp", pfad)
                self.assertTrue((ziel / pfad.lstrip("/")).is_file())
            self.assertEqual(html.count('<img src="/bibliothek/bilder/'), len(quellen))
            self.assertNotIn('type="search"', html)
            self.assertNotIn('<select', html)
            self.assertNotIn("Vorschaubilder stammen", html)
            self.assertEqual(html.count('>Nach oben '), 1)
            for thema in erstellen.THEMEN:
                self.assertEqual(html.count(f'href="/#frage-{thema}"'), 1)
            reihenfolge = sorted(quellen, key=lambda q: q["datum"] or "", reverse=True)
            self.assertEqual(re.findall(r'<article id="([^"]+)"', html), [q["kennung"] for q in reihenfolge])
            for q in quellen:
                if "zweitlink" in q:
                    self.assertIn(f'href="{q["zweitlink"]}"', html)
                    self.assertIn(q["zweitlinktext"], html)
                if q["format"] == "Film" or "youtube" in q:
                    self.assertIn(f'href="{q["youtube"]}"', html)
                    self.assertIn(f'src="/bibliothek/bilder/{q["youtube"].split("v=")[1]}.jpg"', html)
                if "einstieg" in q:
                    self.assertIn(f'{q["youtube"]}&amp;t={erstellen.sekunden(q["einstieg"])}s', html)
            self.assertEqual(html, (erstellen.WEBSITE / "bibliothek/index.html").read_text(encoding="utf-8"))

    def test_zeitmarken(self):
        self.assertEqual(erstellen.sekunden("09:00"), 540)
        self.assertEqual(erstellen.sekunden("1:34:02"), 5642)
        with self.assertRaises(ValueError):
            erstellen.sekunden("1:60")

    def test_vorschlaege(self):
        def ticket(nummer, link, grund="Ein Vergleich"):
            return {"number": nummer, "body": f"### Link zur Quelle\r\n\r\n{link}\r\n\r\n### Was erfahren wir dort?\r\n{grund}"}

        beispiele = [
            ticket(1, "https://youtu.be/v5h4Jp_IzbQ?si=abc"),
            ticket(2, "https://example.org/studie?utm_source=abc"),
            ticket(3, "https://example.org/studie/#absatz"),
            ticket(4, "https://example.org/daten", "  "),
            ticket(5, "file:///probe"),
            ticket(6, "https://example.org/studie?ausgabe=2"),
            ticket(7, "https://twitter.com/test/status/12345?s=20"),
            ticket(8, "https://www.youtube.com/watch?v=abcdefghijk&t=60s"),
        ]
        quellen = [{"url": "https://www.arte.tv/", "youtube": "https://www.youtube.com/watch?v=v5h4Jp_IzbQ"},
                   {"youtube": "https://www.youtube.com/watch?v=abcdefghijk", "fundstelle": "https://x.com/test/status/12345"}]
        status = [zeile.split(" – ")[1] for zeile in pruefen.pruefen(beispiele, quellen)]
        self.assertEqual(status, ["Bereits in der Sammlung", "Inhalt prüfen", "Mögliche Dopplung mit #2",
                                  "Link oder Begründung prüfen", "Link oder Begründung prüfen", "Inhalt prüfen",
                                  "Bereits in der Sammlung", "Bereits in der Sammlung"])
