# Seitenaufrufe von mitte.de

Der [Worker](../website/worker.mjs) zählt erfolgreiche Seitenabrufe direkt bei der Auslieferung. Pro UTC-Kalendertag gibt es eine Zeile in der Cloudflare-Datenbank D1. Sie enthält nur das Datum und drei Summen. Der Zähler speichert weder IP-Adressen noch einzelne Abrufe. Tests und Bots zählen mit.

## Wie die Statistik aktuell bleibt

- Der Worker zählt GET-Anfragen mit Status 200 an die Startseite, die Bibliothek sowie die Gruppe „Weitere“ aus Impressum, Datenschutz und Statistik. Ein Aufruf erhöht genau eine Summe. Bilder, Downloads, Weiterleitungen und der automatische Abruf mit `?stand` zählen nicht.
- Die Datenbank aktualisiert die Tageszeile in einem einzigen Schreibvorgang. Gleichzeitige Aufrufe überschreiben einander dadurch nicht. Der Schreibvorgang läuft im Hintergrund. Bei einem Fehler kann ein Aufruf fehlen, die Seite bleibt erreichbar.
- Die Statistik und der CSV-Download zeigen dieselben drei Summen sowie die Gesamtzahl für bis zu sieben Kalendertage. Die Tagesgrenze ist Mitternacht in Weltzeit (UTC). Der laufende Tag ist vorläufig. Frühere Tageswerte bleiben in der Datenbank.
- Der Worker liefert aktuelles HTML auch ohne JavaScript. Solange die Statistik sichtbar ist, fragt [der Browser](../website/statistik/aktualisieren.js) einmal pro Minute nach einem neuen Stand. Der Wechsel zurück zum Tab löst ebenfalls eine Aktualisierung aus. Der Browser erhält keine Datenbankzugänge.
- Bei einer Störung oder ohne Datenbankbindung liefert der Worker die statische Momentaufnahme mit dem ursprünglichen Zeitstempel. Eine bereits geöffnete Seite behält den jüngeren Stand.

## Einmalige Einrichtung auf Cloudflare

1. Unmittelbar vor dem ersten Wechsel die bisherige Momentaufnahme aktualisieren. Die [Cloudflare-Abfrage](aufrufe.py) enthält nur Tageswerte der fünf Seiten von mitte.de. Sie kann auf [Stichproben](https://developers.cloudflare.com/analytics/graphql-api/sampling/) beruhen. Den Zeitabstand zwischen Import und Umschaltung kurz halten, da die beiden Zähler unabhängig sind.
2. Eine D1-Datenbank für MITTE verwenden. `python3 auswertung/aufrufe.py --startwerte` gibt das [Tabellenschema](tageswerte.sql) und die geprüften Summen der lokalen CSV als SQL aus. Diese Anweisungen einmal in D1 ausführen. Bereits vorhandene Tageszeilen werden ausgelassen.
3. Beim Veröffentlichen des Workers `AUFRUFE` als D1-Bindung ergänzen. Die Bindung `ASSETS` beibehalten und weiterhin den Worker vor den statischen Dateien ausführen. Keine weiteren Schlüssel oder Zeitpläne erforderlich.
4. Über `/statistik/aufrufe.csv` und `/statistik/?stand` prüfen, dass ein einzelner Seitenaufruf genau einmal ankommt. Beide Prüfadressen selbst erhöhen den Zähler nicht.

## Statische Vorschau und Ausfallsicherung

Für die [lokale Redaktion](http://localhost:4317/statistik/) genügt eine Momentaufnahme. Diese Vorschau schreibt keine Aufrufe in D1.

1. `python3 auswertung/aufrufe.py --abfrage ZONENKENNUNG` für die Zone mitte.de ausführen.
2. Das Ergebnis über die autorisierte Cloudflare-Verbindung als Feld `query` an `POST /graphql` senden.
3. Das Antwortobjekt mit `data.viewer.zones` per Standardeingabe an `python3 auswertung/aufrufe.py --importieren` übergeben. So entstehen statisches HTML und eine [CSV-Datei](../website/statistik/aufrufe.csv). Die Eingabe wird nicht gespeichert.
4. `python3 -B -m unittest auswertung.test_aufrufe` ausführen. Die Veröffentlichung erfolgt separat.

## Automatische Aktualisierung lokal testen

Die [Worker-Vorschau](vorschau.cjs) verwendet Miniflare mit einer eigenen lokalen D1-Datenbank. Sie übernimmt beim Start die statischen Tageswerte. Alle weiteren Aufrufe auf Port 4320 zählen nur im lokalen Test und verfallen beim Beenden. Die Redaktion auf Port 4317 bleibt unabhängig.

```sh
werkzeuge=$(mktemp -d)
npm install --prefix "$werkzeuge" miniflare@5.20261217.0
NODE_PATH="$werkzeuge/node_modules" node auswertung/vorschau.cjs
```

Die [Statistik](http://127.0.0.1:4320/statistik/?stand) und die [Startseite](http://127.0.0.1:4320/) in getrennten Tabs öffnen. Die Zahl aktualisiert sich bei Rückkehr zur Statistik oder nach einer Minute im sichtbaren Tab.
