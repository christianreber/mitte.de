# An mitte.de mitarbeiten

Hier liegen die öffentliche Website und die Werkzeuge, mit denen wir sie pflegen. Die Entwicklung der Apps für MITTE OS findet separat statt.

## Lokal starten

Im Projektordner mit Python 3.11 oder neuer ausführen.

```sh
python3 redaktion/server.py
```

[Website](http://localhost:4317/) und [Redaktion](http://localhost:4317/redaktion) öffnen. Mit Strg+C beendest du den Server. Die Vorschau verwendet die gespeicherte Statistik. Für den Test mit einer lokalen Datenbank gibt es eine [eigene Anleitung](../auswertung/README.md).

| Was möchtest du ändern? | Wo fängst du an? |
| --- | --- |
| Texte der Startseite und des Impressums | [Lokale Redaktion](../redaktion/README.md) |
| Gestaltung, Navigation und statische Seiten | [Website](../website/) |
| Quellen, Vorschaubilder und Lesetipps | [Bibliothek](../bibliothek/README.md) |
| Aufrufzahlen und CSV-Export | [Auswertung](../auswertung/README.md) |
| Wortmarke, Vorlagen und frühere Entwürfe | [Design](../design/README.md) |

Kommentare, Zwischenstände und lokale Statistikimporte liegen in `.redaktion/`. Dieser Ordner bleibt privat. Prüfe vor jedem Commit die vorgemerkten Dateien mit `git diff --cached --stat` und die Änderungen mit `git diff --cached`.

## Änderungen prüfen

Nach Änderungen an Quellen, der Bibliotheksvorlage, der Navigation oder dem Seitenfuß erzeugt `python3 bibliothek/erstellen.py` die Bibliothek neu. Prüfe die Änderung an `website/bibliothek/index.html` und nimm die erzeugte Seite zusammen mit der Vorlage oder den Daten in den Commit auf.

```sh
python3 -B -m unittest discover -s tests
python3 -B -m unittest bibliothek.test_bibliothek auswertung.test_aufrufe redaktion.test_redaktion
```

[GitHub Actions](../.github/workflows/pruefen.yml) führt diese Tests bei Änderungsvorschlägen und bei jedem Push auf `main` aus. Zusätzlich prüft Node.js die JavaScript-Syntax. Der Neuaufbau der Bibliothek muss dieselbe HTML-Datei ergeben. Der Prüfablauf veröffentlicht keine Website.

## Teilnahmeregeln und Datenschutz

[Teilnahmeregeln](../website/teilnahme/index.html), [Datenschutzhinweise](../website/datenschutz/index.html) und die Formulierung in MITTE OS gemeinsam prüfen. Die Fassung der Teilnahmeregeln muss mit der Bestätigung bei der Registrierung übereinstimmen. Änderungen daran erhalten eine neue Fassung. Vor der ersten Freigabe den tatsächlichen Meldeweg einschließlich des Postfachs, den Widerruf, die Aufbewahrung und die Zuständigkeit für Einsprüche prüfen. Die Texte zur Moderation erst mit der passenden App veröffentlichen.

Der Entwurf zu MIT-154 knüpft den Zugang zum Arbeitsbereich an eine ausdrückliche Einwilligung. Vor der Veröffentlichung rechtlich prüfen lassen, ob die Verarbeitung für den gesamten Arbeitsbereich erforderlich ist und die Einwilligung unter dieser Bedingung freiwillig erteilt werden kann. Mit erfundenen Konten die Registrierung, ein bestehendes Konto ohne aktuelle Einwilligung und den Widerruf im zweiten Fenster prüfen. Ohne Einwilligung müssen Kontosicherheit, Abmeldung und die vorgesehene Kontolöschung erreichbar bleiben. Die Bewerbung und die öffentliche Website bleiben unabhängig davon zugänglich.

## Betrieb auf Cloudflare

Wir verwenden dauerhaft `main` für mitte.de und `staging` für die Prüfung mit MITTE OS. Weitere Zweige gibt es nur für laufende Arbeiten. Benenne sie kurz nach der Änderung und entferne sie nach der Übernahme in `main`.

Der [Webdienst](../website/worker.mjs) prüft die Sitzung parallel zum Abruf der Startseite. Bei gültiger Anmeldung wechselt der Browser gleich am Anfang des Seitenkopfs zu `/os/`. Das Laden der Gestaltung und der übrigen Skripte muss er dafür nicht abwarten. Links mit Sprungmarke oder Suchparametern bleiben auf der Website. Über [das MITTE-Logo](https://mitte.de/#anfang) kommt man jederzeit dorthin zurück.

Der geprüfte Stand liegt auf `main`. Die öffentliche Anschrift wird beim Ausliefern von Impressum und Datenschutzerklärung aus `MITTE_ANSCHRIFT` ergänzt. Hinterlege Straße und Ort in zwei Zeilen bei Cloudflare und beim Webdienst von MITTE OS. Die Anschrift ist auf der Website sichtbar. So bleiben frühere Anschriften bei einem Umzug aus der Versionsgeschichte heraus. Beim Veröffentlichen beide Seiten auf beiden Domains prüfen.

Als Quelle für die Veröffentlichung dient ein frisch ausgecheckter, geprüfter Commit. Die [Startdatei des Workers](../website/worker.mjs) verarbeitet die Anfragen, leitet HTTP und www auf `https://mitte.de/` um und aktualisiert die Statistik.

Der Worker beantwortet [Anfragen zum Sicherheitskontakt](https://mitte.de/.well-known/security.txt) direkt. Prüfe vor dem 1. Dezember 2027, ob das Postfach noch betreut wird, und aktualisiere danach das Ablaufdatum gemäß [RFC 9116](https://www.rfc-editor.org/rfc/rfc9116.html#section-2.5.5). Der HTTPS-Schutz gilt jeweils für den aufgerufenen Host. Prüfe vor einer Ausweitung auf alle Subdomains, dass jede davon dauerhaft HTTPS unterstützt.

KI-Apps erreichen MITTE OS über `https://mitte.de/mcp`. Die Website leitet die Anfragen zur Erkennung des Dienstes unter `/.well-known/` und zur Autorisierung unter `/oauth/` nur für die vorgesehenen Pfade weiter. Die Freigabe erfolgt im Browser. Anfragen mit dem Zugang einer KI-App erhalten keine Sitzungscookies. Die [Anleitung für KI-Apps](https://github.com/christianreber/mitte-os/tree/main/apps/mcp) beschreibt die Rechte und den Widerruf.

Für die geplante iPhone-App führt der Worker eine eigene Liste erlaubter Methoden und Pfade unter `/api/v1/`. Anfragen der App verwenden ein Bearer-Token und `X-Mitte-Build`. Der Worker entfernt Sitzungscookies in beiden Richtungen. Nur die Systemanmeldung unter `/api/v1/auth/authorize`, der Rücksprung unter `/api/v1/auth/callback` und der bestehende Browserablauf verwenden den Webzugang. Vor der Aktivierung beide Weiterleitungen lokal mit der passenden Fassung von MITTE OS prüfen. Die Zustimmung zur Veröffentlichung und zur Datenbankänderung getrennt einholen. Die Freigabe der API erfolgt im Dienst über `MITTE_IOS` und erfordert ein gemeinsames Geheimnis `MITTE_WEITERLEITUNG` mit mindestens 32 Zeichen pro Paar aus Worker und Backend. Für Tests nur isolierte Daten verwenden.

Cloudflare leitet den Arbeitsbereich, Anfragen an die Schnittstelle und die Kontofunktionen von mitte.de direkt an den Produktivdienst auf Render weiter. Der Produktivdienst liefert den Zweig `main` über die feste Adresse `mitte-os-staging-4ghk.onrender.com`. Das Wort „staging“ in dieser Adresse ist historisch bedingt. Der Testdienst liefert den Zweig `staging` über `mitte-os-test-4ghk.onrender.com` für staging.mitte.de. Beide haben eigene Sitzungen und nutzen dieselben Konten, Dateien und Projekte. Änderungen an Inhalten sind auf beiden Seiten sichtbar. Für die öffentliche Website bleibt Cloudflare zuständig. `/registrieren` führt zum Bewerbungsformular und nennt eine alternative Kontaktadresse. Die Kontoerstellung erfordert eine persönliche Freigabe und den Bestätigungscode unter `/einladung`. Die Tests dafür laufen im OS-Repository, die Weiterleitung prüft `node --test tests/zugang.test.mjs`. Nur bei erfolgreicher HTML-Antwort für einen Videoraum unter `/os/konferenz/<UUID>` übernimmt die Website die auf die eigene Herkunft begrenzte Gerätefreigabe von MITTE OS. Die Browserabfrage zur Freigabe bleibt erhalten.

| Einstellung | Wert |
| --- | --- |
| Worker und Einstiegspunkt | `mitte-de`, Modul `website/worker.mjs` |
| Routen | `mitte.de/*` und `www.mitte.de/*` |
| Kompatibilitätsdatum | `2026-12-19`, keine zusätzlichen Optionen |
| Statische Dateien | Nur `website/`, Bindung `ASSETS`, [Ausschlüsse](../website/.assetsignore) beachten |
| Reihenfolge | `run_worker_first = true` für alle Anfragen |
| Datenbank | D1-Bindung `AUFRUFE` mit der bestehenden Statistikdatenbank |
| Betriebsdaten | Protokolle und Ablaufverfolgung aktiviert, Stichprobe jeweils 1 % |

1. Den freigegebenen Stand auschecken und die Tests prüfen. Bei einem neuen System zuerst die [Tabelle](../auswertung/tageswerte.sql) in D1 anlegen. Bei einer Aktualisierung die bestehende Datenbank beibehalten.
2. Die statischen Dateien aus `website/` für dieselbe Version wie das Worker-Modul hochladen. Das Modul selbst und `.assetsignore` gehören nicht zu den öffentlichen Dateien. Zugangsdaten bleiben außerhalb des Projekts.
3. Die neue Worker-Version mit beiden Bindungen und den Einstellungen aus der Tabelle prüfen. Die bisherige Versionskennung für eine Rückkehr festhalten. Nach Freigabe die neue Version für den gesamten Verkehr aktivieren.
4. Die [Startseite](https://mitte.de/), [Bibliothek](https://mitte.de/bibliothek/), [Statistik](https://mitte.de/statistik/?stand) und den [CSV-Export](https://mitte.de/statistik/aufrufe.csv) aufrufen. Die Statistik muss aktuelle Tageswerte aus D1 liefern. Bei einem Fehler die vorherige Worker-Version wieder aktivieren.

## Späterer App-Download

Sobald eine geprüfte Version der App verfügbar ist, soll die Website eine geteilte Schaltfläche erhalten. Auf einem Mac führt der Hauptteil mit dem Plattformlogo und „Für macOS laden“ zur passenden Version. Der Pfeil daneben öffnet die Auswahl aller verfügbaren Plattformen. Bei unbekanntem System öffnet „App herunterladen“ zuerst diese Auswahl. Die Auswahl soll auch mit der Tastatur funktionieren. Ohne freigegebene Version bleibt der Download ausgeblendet.

## Öffentliche Updates

[Updates](https://mitte.de/updates/) übernimmt Texte, Reihenfolge, Versionsstatus, Filmkennungen, Mitwirkende und GitHub-Verweise aus [MITTE OS](https://github.com/christianreber/mitte-os/blob/main/apps/web/neuerungen.js). Pflege die Einträge dort. Nur ausdrücklich freigegebene Versionen erscheinen öffentlich. Ein Ausblick bleibt als „In Entwicklung“ erkennbar. Für das erste Video einer neuen Version kann die Website ein eigenes Titelbild ergänzen.

Der Worker lädt den öffentlichen Stand beim OS unter `/updates/stand.json` ohne Sitzungsdaten. Er speichert die geprüften Versionsdaten bis zu einem Tag und erneuert sie bei Aufrufen nach fünf Minuten im Hintergrund. Das Kontomenü entsteht für jeden Besuch separat. Die [Ausgabe](../website/updates/ausgabe.mjs) wird auch auf Staging verwendet.

Für jedes öffentliche GitHub-Konto verweist die Ausgabe auf `/updates/mitwirkende/<kennung>.webp`. MITTE OS prüft die Zuordnung zu einem aktiven Mitglied und liefert nur eine kleine Vorschau des aktuellen Profilfotos. Weder Originale noch Kontonummern stehen im HTML oder in Git. Bilder bleiben bis zu fünf Minuten zwischengespeichert. Fehlt ein Bild, bleiben Initialen und Name lesbar. Bei der ersten Mitwirkung die [Zuordnung und Prüfung in MITTE OS](https://github.com/christianreber/mitte-os/blob/main/CONTRIBUTING.md#changelog-und-öffentliche-updates) beachten.

Bei einer Störung ohne gespeicherten Stand zeigt die Website die [statische Reservefassung](../website/updates/index.html). Um sie bei einer Website-Veröffentlichung zu erneuern, lege das geprüfte Repository `mitte-os` neben `mitte` ab und führe nach dem Aufbau der Bibliothek `node updates/erstellen.mjs` aus. Die normalen Änderungen im Changelog brauchen keine zweite Veröffentlichung der Website. Beim Zurückziehen öffentlicher Inhalte auch die Reservefassung und den Zwischenspeicher aktualisieren.

## Titelbilder der Releasevideos

Für ein neues Video das freigegebene Titelbild unter `website/updates/` ablegen und in [der Ausgabe](../website/updates/ausgabe.mjs) der YouTube-ID zuordnen. Ohne Zuordnung erscheint die neutrale Landschaft. Mit dem aktuellen Stand von MITTE OS im Nachbarordner `mitte-os` die Reservefassung über `node updates/erstellen.mjs` erneuern. Mit `node --test tests/updates.test.mjs` Bild und Video prüfen. Auf schmalen und breiten Bildschirmen auf lesbaren Text unter der Wiedergabesteuerung achten.

Für reine Bildkorrekturen genügt die folgende Website-Freigabe. Der Webdienst von MITTE OS und die Desktop-Apps bleiben unverändert.

## Freigabe über GitHub

Bei Änderungen an Teilnahme oder Datenschutz die Sprungmarken für [politische Meinungen](https://mitte.de/datenschutz/#meinungen) und [Meldungen](https://mitte.de/datenschutz/#meldungen) sowie die Verweise auf Verhaltenskodex und Sicherheitsrichtlinien prüfen. Den freigegebenen Website-Stand auch in MITTE OS unter `quellen/mitte.de` aktualisieren.

1. Im Pull Request die betroffenen Anleitungen, den Kontozugang, die Trennung von Browser und MCP sowie die schmale und breite Ansicht prüfen. Die [Paketprüfung](../betrieb/website.mjs) läuft lokal mit `node betrieb/website.mjs` ohne Netzwerkzugriff.
2. In GitHub die Umgebung `produktion` auf `main` begrenzen. Dort `CLOUDFLARE_KONTO` und einen auf den Worker beschränkten Zugang `CLOUDFLARE_TOKEN` für die Veröffentlichung hinterlegen. Die Adresse im Impressum, die Weiterleitung und bestehende Geheimnisse bleiben bei Cloudflare. Die Statistikdatenbank wird anhand ihrer bestehenden Bindung übernommen.
3. Nach Freigabe von `main` den [Prüfablauf](../.github/workflows/pruefen.yml) für diesen Zweig manuell starten. Nur dieser Start veröffentlicht die aktuelle, erneut geprüfte Fassung. Der Ablauf nutzt den [direkten Upload](https://developers.cloudflare.com/workers/static-assets/direct-upload/) und ändert weder DNS noch die separate Apple-Route.
4. Bei einer gemeinsamen Umstellung zuerst die Website mit der neuen Weiterleitung, dann den OS-Dienst aktualisieren. Für beide Seiten eines Paars muss `MITTE_WEITERLEITUNG` übereinstimmen. Für Staging einen eigenen Wert verwenden. Auf dem Dienst erst nach erfolgreicher Prüfung des vorgeschalteten Workers aktivieren.
5. Startseite, fehlende Seite, Bibliothek, Statistik, Updates und `/gesundheit` prüfen. Bei einem Fehler die letzte funktionierende Version in Cloudflare aktivieren. Wenn die alte Weiterleitung die Herkunft noch nicht bestätigt, zuerst den dazu passenden Dienst wiederherstellen.
