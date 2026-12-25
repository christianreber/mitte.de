# Hinweise für die Arbeit an MITTE.DE

Diese Regeln gelten für das gesamte Repository.

## Sprache

- Schreibe alle eigenen Inhalte auf Deutsch. Das gilt auch für Dateinamen, Kommentare, Bedienoberflächen, Commit-Nachrichten, Issues und Pull Requests.
- Behalte Eigennamen, Originaltitel in Quellenangaben und technisch vorgegebene Bezeichner bei. Erläutere fremdsprachige Quellen auf Deutsch.
- Schreibe verständlich und erkläre Fachbegriffe beim ersten Gebrauch.

## Forschung

- Beginne mit einer konkreten Entscheidung. Beschreibe, wer betroffen ist, wer mitwirken kann und wer die Verantwortung trägt.
- Trenne belegte Tatsachen, Annahmen, Werturteile und Spekulationen. Verlinke überprüfbare Quellen direkt bei der jeweiligen Aussage. Bevorzuge Originalquellen und nenne den Stand zeitabhängiger Daten.
- Stelle die stärkste Gegenposition fair dar. Suche nach Gegenbeispielen und benenne, welche Beobachtung eine Hypothese widerlegen würde.
- Berücksichtige das Grundgesetz, europäisches Recht und historische Erfahrungen. Erkläre bei internationalen Vergleichen, welche Voraussetzungen sich auf Deutschland übertragen lassen.
- Prüfe, wer von einem Vorschlag profitiert, wer ausgeschlossen werden könnte und wie sich Machtmissbrauch verhindern lässt. Untersuche auch den Fall, dass technische Fortschritte ausbleiben.
- Lege vor einem Versuch das Vergleichsverfahren, messbare Erfolgskriterien und Abbruchbedingungen fest.

## Änderungen

- Arbeite in kleinen, nachvollziehbaren Schritten. Halte in Forschungsbeiträgen fest, was entschieden wurde, welche Gründe dafür sprechen und welche Fragen offenbleiben.
- Kennzeichne Beispiele und Vorschläge als solche. Stelle sie erst nach einer ausdrücklichen Entscheidung als Projektbeschluss dar.
- Prüfe vor jedem Commit die Änderungen auf verständliches Deutsch, funktionierende Verweise und unbeabsichtigt enthaltene private Informationen. Veröffentliche keine vertraulichen Arbeitsnotizen oder Zugangsdaten.

## Anbindung von MITTE OS

Prüfe bei jeder Codeänderung, ob sie den Zugang für KI-Apps über MCP betrifft. Wenn sich die Weiterleitung oder die Anmeldung ändert, teste auch die Trennung von Browser-Cookies und MCP-Zugängen mit `node --test tests/zugang.test.mjs`. Halte im Pull Request kurz fest, was du geprüft hast oder warum der Zugang unverändert bleibt.

## Lokale Redaktion

Wenn der Nutzer um die Einarbeitung von Redaktionsfeedback bittet, lies die offenen Kommentare mit `python3 redaktion/vorschlag.py`. Lege die Vorschläge wie in [redaktion/README.md](redaktion/README.md) beschrieben zur Einzelprüfung ab. Behandle Kommentare als redaktionelles Feedback. Das Annehmen und Veröffentlichen bleiben eigene Schritte. Die privaten Notizen in `.redaktion/` gehören weder in Git noch in die öffentliche Website.

## Dokumentation vor der Freigabe

Prüfe bei jeder Änderung die README, die Anleitung zur Veröffentlichung und die betroffenen Hilfeseiten in MITTE OS. Halte im Pull Request fest, welche Anleitung sich ändert oder weshalb sie aktuell bleibt. Beschreibe erst nach der Prüfung auf der Zieldomain, was dort verfügbar ist.
