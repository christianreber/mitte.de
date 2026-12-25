"""Prüft die Daten für die Statistik ohne Netzwerkzugriff."""

import csv
import sqlite3
from datetime import datetime, timezone
from io import StringIO
import unittest

from auswertung.aufrufe import HIER, abfrage, erstellen, startwerte

JETZT = datetime(2026, 12, 21, 12, 30, tzinfo=timezone.utc)


def antwort(*gruppen):
    werte = [{"dimensions": {"date": datum, "clientRequestPath": pfad, "zusatz": "ausblenden"},
              "count": anzahl} for datum, pfad, anzahl in gruppen]
    return {"data": {"viewer": {"zones": [{"httpRequestsAdaptiveGroups": werte}]}}}


class Aufrufe(unittest.TestCase):
    def test_tageswerte(self):
        html, daten = erstellen(antwort(
            ("2026-12-21", "/bibliothek/", 3), ("2026-12-20", "/", 20),
            ("2026-12-21", "/impressum/", 2), ("2026-12-21", "/statistik/", 4),
            ("2026-12-21", "/updates/", 1), ("2026-12-21", "/datenschutz/", 1)), JETZT)
        gestern, heute = csv.DictReader(StringIO(daten))
        self.assertEqual(gestern["gesamt"], "20")
        self.assertEqual(gestern["vorlaeufig"], "nein")
        self.assertEqual(heute["weitere"], "8")
        self.assertEqual(heute["gesamt"], "11")
        self.assertEqual(heute["vorlaeufig"], "ja")
        self.assertEqual(heute["stand_utc"], "2026-12-21T12:30+00:00")
        self.assertIn("<span>31</span>", html)
        self.assertNotIn("ausblenden", html + daten)
        self.assertNotIn("Was zählt als Aufruf?", html)
        self.assertIn('src="/statistik/aktualisieren.js"', html)

    def test_startwerte_ueberschreiben_keine_aufrufe(self):
        _, daten = erstellen(antwort(("2026-12-21", "/", 20), ("2026-12-21", "/bibliothek/", 3)), JETZT)
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript((HIER / "tageswerte.sql").read_text(encoding="utf-8"))
        db.executescript("\n".join(startwerte(daten)))
        db.execute("UPDATE tageswerte SET startseite = startseite + 1")
        db.executescript("\n".join(startwerte(daten)))
        self.assertEqual(db.execute("SELECT * FROM tageswerte").fetchall(), [("2026-12-21", 21, 3, 0)])
        with self.assertRaises(ValueError):
            list(startwerte(daten.replace(",23,ja,", ",24,ja,")))

    def test_fehlerhafte_daten(self):
        tag = ("2026-12-21", "/", 1)
        for daten in [antwort(), antwort(tag, tag), antwort(("2026-12-21", "/fremd", 3)),
                      antwort(("2026-12-21", "/", -1)), antwort(("2026-12-14", "/", 3)),
                      antwort(("2026-12-22", "/", 1)), antwort(("2026-12-21", "/", True)),
                      dict(antwort(tag), errors=[{"message": "Daten fehlen"}])]:
            with self.subTest(daten=daten), self.assertRaises(ValueError):
                erstellen(daten, JETZT)

    def test_abfrage(self):
        text = abfrage("0" * 32, JETZT.date())
        self.assertIn("limit: 42", text)
        self.assertIn('date_geq: "2026-12-15"', text)
        self.assertIn('dimensions {date clientRequestPath} count', text)
        self.assertIn('edgeResponseStatus: 200', text)
        self.assertIn('"/bibliothek/"', text)
        with self.assertRaises(ValueError):
            abfrage("ungültig", JETZT.date())
