# Synopse der vier Evangelien

Statische Website zum parallelen Lesen und Vergleichen von Ereignissen aus Matthäus, Markus, Lukas und Johannes in Anlehnung an Kurt Alands *Synopsis Quattuor Evangeliorum*.

## Projektstruktur

- `index.html`: die ganze App auf einer Seite – der erste Bildschirm zeigt nur Titel, Suchfeld (Bibelstelle oder Geschichte), ein Motiv (Jesus am Kreuz mit den drei letzten Worten, `portraits/motive/`, freigestellt mit `scripts/cutout_sticker.swift`) und einen Pfeil; darunter folgen die Karten «Zum Ausprobieren» (die erste ist die Synopse des Tages); Ereignisse öffnen sich im Vergleichsfenster
- `liste/index.html`: Weiterleitung auf `/` (alte Links wie `/liste/?p=123` funktionieren weiter)
- `404.html`: Kurzlinks wie `synopse.ch/lk8,10` oder `/joh3,16` leiten zur passenden Stelle weiter; sonst «Seite nicht gefunden»
- `sources/index.html`: Hinweise zu Datengrundlagen, Texten und Lizenzen
- `data/parallels_data.js`: Laufzeitdaten der Synopse für die Website
- `data/translations/...`: Bibeltexte und Sprachfassungen für den Vergleich
- `data/insights.json`: «Achte auf»-Hinweise pro Ereignis (Text, hervorgehobene Verse, optionale Karte); Arbeitsdossiers mit `scripts/build_insight_dossiers.js <ordner>`, Prüfung mit `scripts/check_insights.js`

## JavaScript

- `js/synopse.js`: Bootstrap und Hauptsteuerung der Suchseite und Vergleichsansicht
- `js/synopse.config.js`: zentrale Konfiguration für Kapitelstruktur, Filtergruppen und Übersetzungen
- `js/synopse.refs.js`: erkennt Bibelstellen in freier Schreibweise (`lk8,10`, `Joh 3,16`, `Luke 8:10`) für Startseite, Liste und Kurzlinks
- `js/synopse.discover.js`: Karten «Zum Ausprobieren» im Leerzustand (ausgewählte Karten mit Texten in `js/i18n/de.js` / `en.js` unter `home.discover`, danach die Karten aus `data/insights.json`) und der Hinweis «Achte auf» im Vergleichsfenster
- `js/synopse.search.js`: Hilfen für Suchfeld, Bibelstellen-Erkennung und Deduplizierung
- `js/synopse.share.js`: Teilen, Link-Erzeugung und Share-Feedback
- `js/synopse.shell.js`: App-Rahmen – Hauptmenü (Entdecken, Lesen, Suche, Merkliste; am Desktop oben, am Handy schwebend unten), Kreuz im Suchfeld, Kapitelpfeile und Wischen zwischen Kapiteln; die Wirkung der Aktionen legt `js/synopse.js` über Callbacks fest
- `js/synopse.align.js`: ordnet die Verse paralleler Texte einander zu (Heuristik über gemeinsame Wörter, ohne DOM), damit die Synopse am Handy abschnittsweise untereinander stehen kann
- `js/synopse.parallel.js` – Synopse als Fliesstext in Spalten (Desktop) oder zugeordnete Zeilen (Handy), Unterschiede markieren, fast wortgleiche Verse einklappen
- `js/synopse.picker.js`: Buch- und Kapitelwahl der Leseansicht (Fenster mit den vier Evangelien, Kapitel als Raster)
- `data/daily_synopsis.js`: feste Jahresliste für die «Synopse des Tages» auf der Entdecken-Seite (eine Aland-Nummer pro Kalendertag)
- `js/synopse.translations.js`: Übersetzungszustand, Caches, Quick-Strip und Sprachpicker
- `js/compare_text.js`: Auflösung der Stellenangaben und Aufbau der Vergleichstexte
- `js/theme-head.js`: frühe Theme-Initialisierung vor dem Rendern
- `js/theme.js`: Theme-Schalter und Persistenz
- `js/plausible-init.js`: lokale Einbindung des Plausible-Snippets

## CSS

- `css/synopse.css`: zentrale Einstiegdatei, lädt die Teilstyles
- `css/base.css`: Grundlayout, Theme, Suche, Filter und Listenbasis
- `css/translations.css`: Übersetzungswahl, Sprachpicker und textbezogene UI
- `css/shared.css`: geteilte Footer-, Sources-, FAB- und Feedback-Styles
- `css/compare.css`: Vergleichsfenster und Vergleichs-Responsive-Logik
- `css/pages.css`: Seiten-spezifische Bereiche für Landing, Suche und Kapitelwahl
- `css/redesign.css`: Erscheinungsbild der Suchseite (grauer Grund, weisse Karten, Pillen, Hauptmenü, Leseansicht, abschnittsweise Handy-Synopse); wird nach `synopse.css` geladen und gilt nur für `body.liste-page`

## Lokal verwenden

Die Website sollte über einen lokalen Webserver geöffnet werden, nicht direkt über `file://`, damit Daten und Übersetzungen zuverlässig geladen werden.

Zum Beispiel:

- `python3 -m http.server 3000`
- oder `python3 .claude/devserver.py 3000` (ohne Browser-Cache und mit 404-Seite wie auf GitHub Pages, zum Testen der Kurzlinks)
- danach `http://localhost:3000` öffnen

## Hinweise

- `data/parallels_data.js` ist laut Dateikopf ein Build-Artefakt und sollte nicht manuell bearbeitet werden.
- Übersetzungen liegen unter `data/translations/...`.
- Die Seite verwendet keinen Build-Schritt; alle Dateien werden statisch direkt im Browser geladen.
- Markierungen im Vergleich: Der Knopf «Ähnliche Verse markieren» blendet die farbigen Querverweis-Marker aus `data/cross_references/<aland>.json` ein (standardmässig aus; `localStorage`: `synopse-similar-verses`). Eine Legende erklärt die Farben.
- Auf dem Handy (bis 720 px) stehen zwei Evangelien nebeneinander; bei drei oder vier wählt man das Paar über die Knöpfe über dem Text (`synopse-compare-pair`).
- Die Textsuche ist fehlertolerant (Tippfehler, Umlaute, Wortformen, zusammengesetzte Wörter, einige gebräuchliche Namen wie «Speisung der 5000» in `SEARCH_SYNONYMS` in `js/synopse.js`).
