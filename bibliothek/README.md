# Die Bibliothek von MITTE

Die [Bibliothek](https://mitte.de/bibliothek/) ist seit dem 21. Dezember 2026 über das Menü erreichbar. Das Raster zeigt zuerst die neuesten Veröffentlichungen. Neue Beiträge brauchen ein Veröffentlichungsdatum. Die Projektseite von vTaiwan bleibt als einzige undatierte Ausnahme am Ende. Unter jeder der zehn Forschungsfragen auf der Startseite führt „Lesetipp zur Frage“ direkt zum empfohlenen Beitrag im Raster.

## Was gehört hinein?

**Was verändert sich für uns Menschen, wenn KI und Roboter immer mehr unserer Aufgaben übernehmen?** Eine Quelle sollte zeigen, für wen sich konkret etwas ändert, oder eine zentrale Annahme einer der zehn Forschungsfragen prüfen. Eine Studie zur Pflege sollte zum Beispiel erkennen lassen, ob sie den Arbeitsalltag der Pflegenden, das Wohlbefinden der Bewohner oder beides untersucht.

Allgemeine Nutzungszahlen und technische Produktvorstellungen dienen der Recherche. Für einen eigenen Beitrag sollte sich erklären lassen, was die Quelle über unser Zusammenleben aussagt. Bei einer umfangreichen Studie möglichst direkt zum relevanten Kapitel verlinken. Bei einem Gedankenexperiment die Annahmen offenlegen.

- Vorrang haben Originalstudien, frei zugängliche Berichte und nachvollziehbare Daten. Filme, Interviews und Positionen eröffnen weitere Perspektiven.
- Die Einordnung ist auf Deutsch. Der Originaltitel erleichtert das Wiederfinden. Bei englischsprachigem Material erklärt der Text die relevante Beobachtung oder Fragestellung auf Deutsch.
- Vergleiche brauchen Kontext. Ergebnisse aus einem einzelnen Betrieb, einem anderen Land oder einem befristeten Versuch lassen sich nur unter bestimmten Voraussetzungen übertragen.
- Eine Aufnahme ist keine Zustimmung. Gegenbeispiele und spätere Korrekturen gehören zum selben Thema. Die verlinkten Texte, Filme und Aufnahmen verbleiben bei den jeweiligen Anbietern.

## Von der Empfehlung zur Veröffentlichung

1. Besucher tragen einen Link und eine kurze Begründung ein. „Weiter zu GitHub“ öffnet ein vorausgefülltes, noch ungesendetes Ticket. GitHub erhält die Eingaben beim Öffnen, öffentlich werden sie nach dem Absenden. Dafür ist ein GitHub-Konto nötig. [Offene Vorschläge ansehen](https://github.com/christianreber/mitte.de/issues?q=is%3Aissue%20is%3Aopen%20in%3Atitle%20Bibliothek).
2. Ein täglicher Prüflauf könnte offene Tickets mit dem Titelanfang `[Bibliothek]` auflisten. Der lokale Befehl `python3 bibliothek/pruefen.py` liest die öffentliche GitHub-Schnittstelle mit curl und meldet fehlende Angaben, bekannte Quellen und mögliche Dopplungen. Er ruft eingereichte Links nicht auf und ändert weder Tickets noch Website. Die Zeitsteuerung ist nicht aktiviert.
3. Die Redaktion prüft Urheberschaft, Zugänglichkeit, Methode, Finanzierung, Datum und mögliche Gegenbelege. Bei einer Studie sind insbesondere Vergleichsgruppe, Land und Übertragbarkeit wichtig. Bei Filmen auch Ablaufdatum und Verfügbarkeit in Deutschland prüfen.
4. Eine Aufnahme oder Ablehnung soll im Ticket kurz begründet werden. Bei Aufnahme ergänzt die Redaktion die Quelldatei und kontrolliert die Vorschau. Die Veröffentlichung bleibt ein eigener Schritt.

## Pflege der Sammlung

- [quellen.json](quellen.json) enthält zu jeder Quelle eine feste `kennung` für Direktlinks und das `datum` der verlinkten Veröffentlichung oder Fassung. Verwende `JJJJ-MM-TT`, bei ungenauer Angabe `JJJJ-MM` und nur bei vTaiwan `null`. Bei Filmen zählt die Veröffentlichung auf YouTube. Quellen mit gleichem Datum behalten die Reihenfolge der Datei.
- [erstellen.py](erstellen.py) übernimmt Menü und Fußzeile der Startseite, prüft die Lesetipps anhand der zugeordneten Themen und sortiert die Beiträge. Beim Wechsel eines Lesetipps in der [Startseite](../website/index.html) den Link auf die gewünschte Kennung setzen.
- Ergänzungen wie eine spätere methodische Einordnung können mit `zweitlink` und `zweitlinktext` direkt bei der jeweiligen Quelle stehen.
- Wenn ein Beitrag auf X auf eine frei zugängliche Originalquelle hinweist, erhält diese den Hauptlink. Der ursprüngliche Beitrag kann als `fundstelle` hinterlegt werden. Die Vorschlagsprüfung erkennt dann beide Adressen.
- Mit `ueberschrift` lässt sich die gesellschaftliche Frage auf Deutsch hervorheben. Der Originaltitel bleibt in `titel` gespeichert und erscheint dann bei der Quellenangabe.
- Nach Änderungen an Daten, Vorlage, Navigation oder Fragen `python3 bibliothek/erstellen.py` aus dem Projektordner ausführen. Die generierte [Bibliothek](../website/bibliothek/index.html) enthält alle Quellen als HTML. Auch ohne JavaScript bleiben die Einträge lesbar.
- Die lokale Ansicht läuft mit `python3 -m http.server 4317 --bind 127.0.0.1 --directory website` unter [localhost:4317/bibliothek/](http://localhost:4317/bibliothek/). Der öffentliche Ordner ist ausschließlich `website/`.

## Vorschaubilder

Alle [Bilder](../website/bibliothek/bilder/) liegen lokal. So stellt der Browser beim Laden der Bibliothek keine Verbindung zu YouTube oder den anderen Anbietern her. Vor der Veröffentlichung die Nutzungsrechte und erforderlichen Bildnachweise prüfen.

- Für Videos den offiziellen YouTube-Link in `youtube` und die Laufzeit in `dauer` eintragen. Gibt es eine eigene Seite des Anbieters, kann sie zusätzlich in `url` stehen. Mit `einstieg` lässt sich ein interessantes Kapitel direkt verlinken. Für Zeitangaben gilt `MM:SS` oder `H:MM:SS`. Bild und Titel führen immer zum vollständigen Video.
- Das Originalvorschaubild von `https://i.ytimg.com/vi/VIDEO-ID/maxresdefault.jpg` unter `VIDEO-ID.jpg` speichern. Falls diese Auflösung fehlt, gibt es oft `sddefault.jpg` oder `hqdefault.jpg`. Die tatsächlich verwendete Bildadresse in `herkunft` dokumentieren.
- Unter `bild` stehen der lokale Dateiname in `datei` und bei fremden Bildern die Originaladresse in `herkunft`. Für Buchcover und Diagramme gibt es die Bildarten `umschlag` und `grafik`. Sie zeigen das Motiv vollständig.
- Für eigene Illustrationen verweist `feld` auf eines von acht Motiven einer [Bildtafel](../design/bibliothek/Bildmotive.md). Die Zählung beginnt oben links bei 1 und läuft zeilenweise weiter. Das separate Bild `begegnung.webp` dient als Vorschau beim Teilen der gesamten Bibliothek.

Bei neuen Bildern auf dem Mac zuerst `node bibliothek/vorschaubilder.mjs` mit installiertem `cwebp` ausführen. Anschließend `python3 -B bibliothek/erstellen.py` ausführen. Die kleinen WebP-Dateien in `bilder/klein/`, die Originalbreiten und die HTML-Seite gemeinsam prüfen und übernehmen. Bei Bildtafeln mit acht Ausschnitten benötigt der Browser etwa die doppelte Breite einer Kachel.
