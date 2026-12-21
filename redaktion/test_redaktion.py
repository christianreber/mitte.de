"""Prüft die Freigabe mit einer temporären Kopie der Website."""

import shutil
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from redaktion import server, vorschlag


class Redaktionstest(unittest.TestCase):
    def setUp(self):
        ordner = TemporaryDirectory()
        self.addCleanup(ordner.cleanup)
        wurzel = Path(ordner.name)
        website = wurzel / "website"
        for pfad in server.SEITEN.values():
            (website / pfad).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(server.WEBSITE / pfad, website / pfad)
        umgebung = patch.multiple(server, WEBSITE=website, STAND=wurzel / ".redaktion/stand.json")
        umgebung.start()
        self.addCleanup(umgebung.stop)
        self.start = website / "index.html"
        self.original = self.start.read_bytes().decode()
        self.key = "start-ueber-p-1"
        _, stellen, daten, fassung = server.laden()
        self.teile = stellen[self.key]["teile"]
        daten["kommentare"].append({"stelle": self.key, "ort": "Über uns", "erledigt": False,
                                    "text": "Bitte kürzen", "zitat": " ".join(self.teile)})
        self.stand = {"fassung": fassung, "daten": daten, "stellen": stellen}

    def test_vorschlag_und_freigabe(self):
        neu = [self.teile[0], "fragt nach <Ideen> & Antworten."]
        vorschlag.vorschlagen(self.stand, {self.key: neu})
        antwort = server.aktualisieren("stand", self.stand)
        self.assertEqual(self.original, self.start.read_bytes().decode())
        with self.assertRaises(SystemExit):
            vorschlag.vorschlagen(self.stand, {self.key: neu})
        server.aktualisieren("annehmen", {**antwort, "stelle": self.key})
        self.assertEqual(self.original.replace(self.teile[1], "fragt nach &lt;Ideen&gt; &amp; Antworten."),
                         self.start.read_bytes().decode())
        _, stellen, daten, _ = server.laden()
        self.assertEqual(neu, stellen[self.key]["teile"])
        self.assertFalse(daten["entwuerfe"])
        self.assertEqual(len(daten["kommentare"]), 1)

    def test_parallele_aenderung(self):
        antwort = server.aktualisieren("stand", self.stand)
        with self.assertRaises(server.Konflikt):
            server.aktualisieren("stand", self.stand)
        self.start.write_text(self.original + "\n", encoding="utf-8")
        with self.assertRaises(server.Konflikt):
            server.aktualisieren("annehmen", {**antwort, "stelle": self.key})

    def test_vorschau_bleibt_lokal(self):
        seite = server.laden()[0]["start"]
        entwuerfe = {}
        for key in ["start-forschung-p-2", "start-forschung-p-3"]:
            entwuerfe[key] = {"vorher": seite.stellen[key]["teile"], "nachher": [key + " <Text>"]}
        html = seite.mit_entwuerfen(entwuerfe)
        for key in entwuerfe:
            self.assertIn(key + " &lt;Text&gt;", html)
        self.assertEqual(self.original, self.start.read_bytes().decode())

    def test_leitsatz_mit_frage(self):
        key = "start-auftakt-legende-1"
        texte = ["Ein gemeinsamer Entwurf.", "Wer gestaltet mit?"]
        self.stand["daten"]["entwuerfe"][key] = {
            "vorher": self.stand["stellen"][key]["teile"], "nachher": texte, "mitFrage": True,
        }
        antwort = server.aktualisieren("stand", self.stand)
        self.assertEqual(self.original, self.start.read_bytes().decode())
        server.aktualisieren("annehmen", {**antwort, "stelle": key})
        self.assertIn('class="legende mit-frage"', self.start.read_text(encoding="utf-8"))
        self.assertEqual(server.laden()[1][key]["teile"], texte)

    def test_veralteter_entwurf_nach_neuladen(self):
        vorschlag.vorschlagen(self.stand, {self.key: ["Neuer Name", "fragt nach Ideen."]})
        server.aktualisieren("stand", self.stand)
        aktuell = self.original.replace(self.teile[1], "eine andere Formulierung")
        self.start.write_bytes(aktuell.encode())
        with self.assertRaises(server.Konflikt):
            server.aktualisieren("annehmen", {"fassung": server.laden()[3], "stelle": self.key})
        self.assertEqual(aktuell, self.start.read_bytes().decode())


class Statistiktest(unittest.TestCase):
    def test_nur_tageswerte(self):
        from datetime import datetime, timezone
        from redaktion.statistik import auswerten
        jetzt = datetime(2026, 12, 20, 10, 0, tzinfo=timezone.utc)
        gruppen = [{"dimensions": {"date": "2026-12-19", "clientRequestPath": pfad, "extra": "ignorieren"},
                    "count": anzahl} for pfad, anzahl in [("/", 12), ("/impressum/", 2)]]
        antwort = {"data": {"viewer": {"zones": [{"httpRequestsAdaptiveGroups": gruppen}]}}}
        self.assertEqual(auswerten(antwort, jetzt), {"stand": "2026-12-20T10:00+00:00",
                         "tage": {"2026-12-19": {"startseite": 12, "impressum": 2}}})
        antwort["errors"] = [{"message": "Daten fehlen"}]
        with self.assertRaises(ValueError):
            auswerten(antwort, jetzt)
