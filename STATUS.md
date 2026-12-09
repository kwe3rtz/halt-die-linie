# Halt die Linie – Status

**Stand:** 9. Dezember 2026 · Fehler #34 (PR #35) und HL-02 (PR #36) warten auf Test.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) kommt in den Tag `konzept-v0.3` (setzt Maximilian),
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** –
- **Wartet auf Test durch Maximilian:**
  - Fehler #34 Linksklick – [PR #35](https://github.com/kwe3rtz/halt-die-linie/pull/35), Vorschau https://kwe3rtz.github.io/halt-die-linie/pr-35/
  - HL-02 Der Grabenabschnitt bei Nacht – [PR #36](https://github.com/kwe3rtz/halt-die-linie/pull/36), Vorschau https://kwe3rtz.github.io/halt-die-linie/pr-36/
- **Hinweis:** #35 und #36 überschneiden sich in `src/render/index.ts` und `src/sim/sim.test.ts`. Nach dem Merge des einen bringt der nächste Lauf den anderen auf den neuen Stand.
- **Aufgabe für Maximilian:** Zweig `hl-01-aufraeumen` auf GitHub löschen (Branches → Mülleimer); Zweige löschen ist aus der Cloud gesperrt.
- **Offene Fragen an Maximilian:** In #36: Auge auf dem Feuertritt genau auf Kronenhöhe – passt das oder höher stehen (sonst in HL-06)?
- **Als Nächstes:** zwei PRs warten auf Test (Höchstgrenze erreicht). Danach HL-03 Treffer, die sich gut anfühlen (`bereit`, hängt an HL-02).

## Version 1 – Pakete

| Nr. | Paket | Stand |
| --- | --- | --- |
| HL-01 | Aufräumen und Vorschau pro Pull Request | auf `main` (#33) |
| HL-02 | Der Grabenabschnitt bei Nacht | zum Testen (#36) |
| HL-03 | Treffer, die sich gut anfühlen | bereit |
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
| 2026-12-09 | Zusatzlauf: HL-02 gebaut (kompakter Feuergraben, 4 Nischen, Niemandsland, Schlurfer/Läufer/Brocken, helleres Nachtlicht; Home-Line, Uhr, Probe geparkt), PR #36 zum Testen |
| 2026-12-09 | Bau-Lauf: #33 (HL-01) gemergt; Fehler #34 gebaut – Ursache war Babylons automatisches `attachControl`, das Linksklicks schluckte; dazu Klick-Merker und 0,2 s Vormerkung; PR #35 zum Testen |
| 2026-12-08 | Bau-Lauf (von Hand): nichts bereit – HL-01 wartet in #33 auf Test, HL-02 bis HL-04 hängen daran; fehlender Tag `konzept-v0.3` notiert |
| 2026-12-08 | Bau-Lauf: HL-01 gebaut (Archiv, Kompass/Lagekarte geparkt, MP 18 nur über `?mp18`, Vorschau pro PR auf `gh-pages`), PR #33 zum Testen; `gh-pages` mit `main`-Stand vorbefüllt |
| 2026-12-08 | Phase 4: `arbeitspaket-6` nach `main`, Tag `konzept-v0.3`, Design und Plan ins Repo, `WORKFLOW.md`/`STATUS.md` neu, Issues HL-01 bis HL-19, geplanter Bau-Lauf |

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
