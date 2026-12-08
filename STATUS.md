# Halt die Linie – Status

**Stand:** 8. Dezember 2026 · HL-01 gebaut, wartet auf Test (PR #33).

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) kommt in den Tag `konzept-v0.3` (setzt Maximilian),
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** –
- **Wartet auf Test durch Maximilian:** HL-01 – [PR #33](https://github.com/kwe3rtz/halt-die-linie/pull/33), Vorschau https://kwe3rtz.github.io/halt-die-linie/pr-33/
- **Aufgabe für Maximilian:** Settings → Pages → Source „Deploy from a branch“, Branch `gh-pages`, Ordner `/ (root)` (Anleitung im PR #33). Erst danach gehen die Vorschau-Links.
- **Aufgabe für Maximilian:** Tag `konzept-v0.3` setzen und pushen (fehlt noch auf GitHub; aus der Cloud nicht möglich).
- **Offene Fragen an Maximilian:** –
- **Als Nächstes:** [#34](https://github.com/kwe3rtz/halt-die-linie/issues/34) Fehler: Linksklick schießt oft nicht (`bug`, `bereit`, vor HL-02), danach HL-02 Der Grabenabschnitt bei Nacht (`bereit`, hängt an HL-01 → startet nach dem Merge von #33)

## Version 1 – Pakete

| Nr. | Paket | Stand |
| --- | --- | --- |
| HL-01 | Aufräumen und Vorschau pro Pull Request | zum Testen (#33) |
| HL-02 | Der Grabenabschnitt bei Nacht | bereit |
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
| 2026-12-08 | Bau-Lauf (von Hand): nichts bereit – HL-01 wartet in #33 auf Test, HL-02 bis HL-04 hängen daran; fehlender Tag `konzept-v0.3` notiert |
| 2026-12-08 | Bau-Lauf: HL-01 gebaut (Archiv, Kompass/Lagekarte geparkt, MP 18 nur über `?mp18`, Vorschau pro PR auf `gh-pages`), PR #33 zum Testen; `gh-pages` mit `main`-Stand vorbefüllt |
| 2026-12-08 | Phase 4: `arbeitspaket-6` nach `main`, Tag `konzept-v0.3`, Design und Plan ins Repo, `WORKFLOW.md`/`STATUS.md` neu, Issues HL-01 bis HL-19, geplanter Bau-Lauf |

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests, Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
