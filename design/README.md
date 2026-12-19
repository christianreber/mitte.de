# MITTE · Entwürfe der Startseite

[Vergleich der ursprünglichen Entwürfe](vergleich.png)

Die Startseite verbindet die drei Entwürfe. „Viele Stimmen“ eröffnet die Seite. Nach den Forschungsfragen führt die Wortwand zu den Menschen hinter dem Projekt. „Morgenlicht“ schließt die Seite ab.

| Entwurf | Idee | Worauf wir beim Test achten können |
| --- | --- | --- |
| Wortwand | „Mitreden“, „Mitdenken“ und „Mitwirken“ rahmen die leuchtende Wortmarke ein. Die Zeilen reagieren auf Zeiger und Scrollen. | Wird der Zusammenhang zwischen MITTE und Mitwirkung auf Anhieb verständlich? |
| Viele Stimmen | Einzelne Punkte bilden ein gemeinsames Wort. Beim Berühren oder mit dem Mauszeiger lassen sie sich auseinanderbewegen. | Vermittelt die Interaktion die Verbindung zwischen Forschung, Technik und Beteiligung? |
| Morgenlicht | Die Buchstaben erscheinen hinter den Hügeln im Morgenlicht. | Wie stark erinnert die Bildsprache noch an eine politische Kampagne? |

## Vorlagen und Medien

Die drei Originaldateien liegen unverändert unter [vorlagen](vorlagen). Das Wellenzeichen, die Schrift Geist und das Morgenmotiv im Hoch- und Querformat stammen von der [bisherigen Website](https://staging.neuemitte.eu/). Die für die Seite benötigten Dateien liegen in [website/medien](../website/medien), einschließlich der [Schriftlizenz](../website/medien/geist-lizenz.txt). Das dreifarbige Band ist eine eigenständige SVG-Grafik.

## Lokale Vorschau

Die Seite läuft ohne Build-Schritt. Im Stammverzeichnis des Projekts startet dieser Befehl eine Vorschau, die nur auf dem eigenen Rechner erreichbar ist.

```sh
python3 -m http.server 4317 --directory website --bind 127.0.0.1
```

[Website im Browser öffnen](http://127.0.0.1:4317/)

## Betrieb

Der Cloudflare Worker `mitte-de` bedient die Routen `mitte.de/*` und `www.mitte.de/*`. Der Einstiegspunkt [worker.mjs](../website/worker.mjs) leitet HTTP und www auf die Hauptadresse unter HTTPS um. Die übrigen Anfragen beantwortet er über die Bindung `ASSETS` mit den statischen Dateien aus `website`. Dazu läuft das Skript vor der Dateiauslieferung (`run_worker_first`). Der Ordner `design` gehört ausschließlich ins Repository.

## Linkvorschau

Die [Vorlage der Social Card](vorschaubild.html) nutzt die Schrift und das Punktbild der Website. Für den Export die Vorlage bei 1200 × 630 CSS-Pixeln mit einem Skalierungsfaktor von 1 im Browser öffnen. Die gerenderte Fläche als [mitte.png](../website/medien/mitte.png) speichern. Open Graph und X verwenden dieselbe Datei.
