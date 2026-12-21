# Lokale Redaktion

Im Projektordner startet `python3 redaktion/server.py` die Redaktion unter
[localhost:4317/redaktion](http://localhost:4317/redaktion). Python ab Version 3.9 genügt.
Der Server lauscht nur auf dem eigenen Rechner. Mit Strg+C lässt er sich beenden.

## Texte prüfen

- **Kommentieren** öffnet beim Klick auf einen Text die Kommentarspalte. Das Plus neben einer Forschungsfrage klappt die Antwort auf. Ein Kommentar wird erst mit „Kommentar speichern“ oder ⌘/Strg + Eingabe für die Bearbeitung vorgemerkt. Unfertige Notizen bleiben erhalten.
- **Text ändern** erlaubt die Eingabe direkt in der Website oder in der Spalte daneben. Bei Links und Hervorhebungen gibt es mehrere Textteile. Bearbeitet werden nur sichtbare Texte. Linkziele, Datumsattribute, Metadaten und Grafiken bleiben unverändert.
- **Vorschau** zeigt alle Entwürfe. Die Symbole über der Seite wechseln zwischen verfügbarer Breite und einer Mobilansicht mit bis zu 390 Pixeln. Die [Vorschau ohne Werkzeugleiste](http://localhost:4317/vorschau) zeigt den letzten gespeicherten Stand der Startseite einschließlich der offenen Textvorschläge.
- **Änderungen ansehen** vergleicht jeden Entwurf mit der lokalen Ausgangsfassung. „Annehmen“ schreibt ihn in die entsprechende HTML-Datei. „Ablehnen“ verwirft den Entwurf. Die [lokale Website](http://localhost:4317/) zeigt nur angenommene Texte. Kommentare lassen sich unabhängig davon erledigen und wieder öffnen.

Die Anzeige „Lokal gespeichert“ bestätigt, dass der Server die Daten erhalten hat.
Die Datei `.redaktion/stand.json` bleibt außerhalb von Git und dem öffentlichen Ordner
`website/`. Die Redaktion veröffentlicht nichts. Vor gleichzeitiger Bearbeitung in mehreren Tabs den aktuellen Stand laden.

## Feedback mit Codex bearbeiten

Nach dem Speichern der Kommentare genügt im Chat „Arbeite mein Feedback ein“.
Die Vorschläge erscheinen beim Zurückwechseln zur Redaktion oder beim Neuladen unter „Änderungen ansehen“.

`python3 redaktion/vorschlag.py` liest die offenen Kommentare mit ihrer Fassung und den aktuellen Textteilen aus.
Für einen Vorschlag übernimmt man die Kennung und schreibt pro Textteil einen Eintrag in derselben Reihenfolge.
Ein Beispiel für einen Absatz mit zwei Textteilen ist

```sh
python3 redaktion/vorschlag.py --speichern FASSUNG <<'EOF_TEXT'
{"start-projekt-p-1":["MITTE ist ein offenes Forschungsprojekt.","Wie wollen wir mit KI zusammenleben?"]}
EOF_TEXT
```

Ersetze `FASSUNG` durch den ausgegebenen Wert. Das Werkzeug lehnt veraltete Fassungen und das Überschreiben bereits vorhandener Entwürfe ab. Es nimmt keine Änderungen an der Website vor.

## Statistik für mitte.de

Die [Statistik](http://localhost:4317/redaktion#statistik) zeigt die Tageswerte der letzten sieben Kalendertage bis zum angezeigten Stand (UTC). Cloudflare zählt bereits serverseitig die Anfragen an die Website. Die Redaktion fragt über die [Cloudflare-Schnittstelle für Statistiken](https://developers.cloudflare.com/analytics/graphql-api/) nur erfolgreiche GET-Abrufe (HTTP-Status 200) für `/`, `/bibliothek/`, `/impressum/`, `/datenschutz/` und `/statistik/` auf dem Host `mitte.de` ab. Lokale Aufrufe, Weiterleitungen, Bilder und andere Dateien bleiben außen vor. Mehrfachabrufe und Bots zählen mit. Die Zahlen können auf Stichproben beruhen.

Für einen neuen Import genügt „Aktualisiere die Statistik“ im Chat. Der Ablauf mit der Cloudflare-Verbindung ist wie folgt.

1. Die Zone für `mitte.de` über `GET /zones?name=mitte.de` ermitteln.
2. Mit `python3 redaktion/statistik.py --abfrage ZONENKENNUNG` die Abfrage erstellen und über die Cloudflare-Verbindung als Feld `query` an `POST /graphql` senden.
3. Das Antwortobjekt mit `data.viewer.zones` per Standardeingabe an `python3 redaktion/statistik.py --importieren` übergeben. Die Statistik schließen und wieder öffnen.

Die [Statistik der Website](http://localhost:4317/statistik/) wird [getrennt als HTML und CSV erstellt](../auswertung/README.md). Ein privater Import ändert diese Dateien nicht.

Die private Datei `.redaktion/statistik.json` enthält nur den Abrufzeitpunkt und Summen je Tag und Seite. Jeder Import ersetzt den vorherigen Stand. Der Zugriff auf Kommentare und die Freigabe von Texten sind davon unabhängig.

Optional kann der lokale Server die Zahlen beim Öffnen der Statistik selbst abrufen, höchstens einmal in zehn Minuten. Dafür benötigt der Server in seiner Umgebung `MITTE_CLOUDFLARE_ZONE` und `MITTE_CLOUDFLARE_TOKEN` mit Leserechten für die Statistik von mitte.de. Zugangsdaten gehören weder in Dateien des Projekts noch in den Chat.
