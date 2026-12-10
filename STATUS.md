# Halt die Linie – Status

**Stand:** 10. Dezember 2026 · Stapel-Modus: HL-02 (#36) und HL-03 (#37, baut auf #36 auf) warten auf Test; HL-05 baut ein paralleler Lauf.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** –
- **Wartet auf Test durch Maximilian:**
  - HL-02 Der Grabenabschnitt bei Nacht – [PR #36](https://github.com/kwe3rtz/halt-die-linie/pull/36), Vorschau https://kwe3rtz.github.io/halt-die-linie/pr-36/ (Nav-Golden-Anker neu gesetzt statt übersprungen)
  - HL-03 Treffer, die sich gut anfühlen – [PR #37](https://github.com/kwe3rtz/halt-die-linie/pull/37), Vorschau https://kwe3rtz.github.io/halt-die-linie/pr-37/ (enthält HL-02)
- **Aufgabe für Maximilian:** Zweige `hl-01-aufraeumen` und `fix-34-linksklick` auf GitHub löschen (Seite „Branches“ → Mülleimer-Symbol); Zweige löschen ist aus der Cloud gesperrt.
- **Offene Fragen an Maximilian:** – (Spieltest 10.12. eingearbeitet: Feuertritt 10 cm höher in #36, Rückstoß-Streuung und gewürfelte Fallrichtung in #37; bitte kurz nachprüfen und freigeben)
- **Als Nächstes:** HL-04 Der Grabenspaten (`bereit`, hängt an HL-03 → im Stapel-Modus auf `hl-03-treffer`). Merge-Reihenfolge nach Freigabe: #36, dann #37 (Merge-Commit).

## Version 1 – Pakete

| Nr. | Paket | Stand |
| --- | --- | --- |
| HL-01 | Aufräumen und Vorschau pro Pull Request | auf `main` (#33) |
| HL-02 | Der Grabenabschnitt bei Nacht | zum Testen (#36) |
| HL-03 | Treffer, die sich gut anfühlen | zum Testen (#37) |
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
| 2026-12-10 | Chat: Spieltest von Maximilian eingearbeitet – #36 Feuertritt +10 cm, #37 Rückstoß streut je Schuss, Tote fallen in gewürfelte Richtung |
| 2026-12-09 | Lauf (Stapel-Modus, nur HL-03): Nav-Golden-Anker in #36 neu gesetzt; HL-03 gebaut (Sim-Ereignisse statt `lastShot`, Kopftreffer ×2, Leichen 4 s, Mündungslicht, Kamerastoß, Zucken, Umfallen, Splitter, synthetische Töne), PR #37 zum Testen |
| 2026-12-09 | Zusatzlauf: #35 (Fehler #34) war inzwischen gemergt → in #36 zusammengeführt; HL-02 gebaut (kompakter Feuergraben, 4 Nischen, Niemandsland, Schlurfer/Läufer/Brocken, helleres Nachtlicht; Home-Line, Uhr, Probe geparkt), PR #36 zum Testen |
| 2026-12-09 | Bau-Lauf: #33 (HL-01) gemergt; Fehler #34 gebaut – Ursache war Babylons automatisches `attachControl`, das Linksklicks schluckte; dazu Klick-Merker und 0,2 s Vormerkung; PR #35 zum Testen |
| 2026-12-08 | Bau-Lauf (von Hand): nichts bereit – HL-01 wartet in #33 auf Test, HL-02 bis HL-04 hängen daran; fehlender Tag `konzept-v0.3` notiert |
| 2026-12-08 | Bau-Lauf: HL-01 gebaut (Archiv, Kompass/Lagekarte geparkt, MP 18 nur über `?mp18`, Vorschau pro PR auf `gh-pages`), PR #33 zum Testen; `gh-pages` mit `main`-Stand vorbefüllt |
| 2026-12-08 | Phase 4: `arbeitspaket-6` nach `main`, Tag `konzept-v0.3`, Design und Plan ins Repo, `WORKFLOW.md`/`STATUS.md` neu, Issues HL-01 bis HL-19, geplanter Bau-Lauf |

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `hl-03-treffer`: 387), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
