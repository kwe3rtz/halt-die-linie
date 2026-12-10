# Halt die Linie – Status

**Stand:** 10. Dezember 2026 · HL-02 (#36) und HL-03 (#37) auf `main`.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** –
- **Wartet auf Test durch Maximilian:** –
- **Aufgabe für Maximilian:** Zweige `hl-01-aufraeumen`, `fix-34-linksklick`, `hl-02-grabenabschnitt` und `hl-03-treffer` auf GitHub löschen (Seite „Branches“ → Mülleimer-Symbol); Zweige löschen ist aus der Cloud gesperrt.
- **Offene Fragen an Maximilian:** –
- **Als Nächstes:** HL-04 Der Grabenspaten (`bereit`, Abhängigkeit HL-03 ist auf `main`). Vorgabe aus dem Spieltest: jede Waffe bekommt ihr eigenes Rückstoß-Muster (design.md §13, „Rückstoß je Waffe“).

## Version 1 – Pakete

| Nr. | Paket | Stand |
| --- | --- | --- |
| HL-01 | Aufräumen und Vorschau pro Pull Request | auf `main` (#33) |
| HL-02 | Der Grabenabschnitt bei Nacht | auf `main` (#36) |
| HL-03 | Treffer, die sich gut anfühlen | auf `main` (#37) |
| HL-04 | Der Grabenspaten | bereit |
| HL-05 | Die Etappe: vier Wellen, dann bricht sie | offen |
| HL-06 | Die Brüstung | offen |
| HL-07 | Die Toten bekommen Körper | offen |
| HL-08 | Stopp-Bildschirm und Vorrücken | offen |
| HL-09 | Der Unterstand und der Spielstand | offen |
| HL-10 | Erste Upgrades kaufen | offen |
| HL-11 | Gewicht, Ausdauer, Stahlhelm | offen |
| HL-12 | Der Grabenkämpfer | offen |
| HL-13 | Klettern, Zucken, Fallen | offen |
| HL-14 | Stacheldraht und Leuchtraketen | offen |
| HL-15 | Plündern und Brotbeutel | offen |
| HL-16 | Gefundene Ausrüstung und Lager | offen |
| HL-17 | Atmosphäre | offen |
| HL-18 | Konto | offen |
| HL-19 | Abnahme Version 1 | offen |

## Letzte Läufe

| Datum | Was |
| --- | --- |
| 2026-12-10 | Chat: Freigabe von Maximilian → #36 und #37 gemergt (Merge-Commits), Issues #15/#16 geschlossen; Rückstoß je Waffe als [M] in design.md |
| 2026-12-10 | Chat: Spieltest von Maximilian eingearbeitet – #36 Feuertritt +10 cm, #37 Rückstoß streut je Schuss, Tote fallen in gewürfelte Richtung |
| 2026-12-09 | Lauf (Stapel-Modus, nur HL-03): Nav-Golden-Anker in #36 neu gesetzt; HL-03 gebaut (Sim-Ereignisse statt `lastShot`, Kopftreffer ×2, Leichen 4 s, Mündungslicht, Kamerastoß, Zucken, Umfallen, Splitter, synthetische Töne), PR #37 zum Testen |
| 2026-12-09 | Zusatzlauf: #35 (Fehler #34) war inzwischen gemergt → in #36 zusammengeführt; HL-02 gebaut (kompakter Feuergraben, 4 Nischen, Niemandsland, Schlurfer/Läufer/Brocken, helleres Nachtlicht; Home-Line, Uhr, Probe geparkt), PR #36 zum Testen |
| 2026-12-09 | Bau-Lauf: #33 (HL-01) gemergt; Fehler #34 gebaut – Ursache war Babylons automatisches `attachControl`, das Linksklicks schluckte; dazu Klick-Merker und 0,2 s Vormerkung; PR #35 zum Testen |
| 2026-12-08 | Bau-Lauf (von Hand): nichts bereit – HL-01 wartet in #33 auf Test, HL-02 bis HL-04 hängen daran; fehlender Tag `konzept-v0.3` notiert |
| 2026-12-08 | Bau-Lauf: HL-01 gebaut (Archiv, Kompass/Lagekarte geparkt, MP 18 nur über `?mp18`, Vorschau pro PR auf `gh-pages`), PR #33 zum Testen; `gh-pages` mit `main`-Stand vorbefüllt |
| 2026-12-08 | Phase 4: `arbeitspaket-6` nach `main`, Tag `konzept-v0.3`, Design und Plan ins Repo, `WORKFLOW.md`/`STATUS.md` neu, Issues HL-01 bis HL-19, geplanter Bau-Lauf |

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `main` nach HL-03: 393), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
