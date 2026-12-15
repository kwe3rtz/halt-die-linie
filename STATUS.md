# Halt die Linie – Status

**Stand:** 15. Dezember 2026 · HL-26 (#63) auf `main`, HL-14 (#67) auf `main`, HL-28 (#70) bei Maximilian, HL-27b (#77) auf `main`.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** –
- **Wartet auf Test durch Maximilian:** HL-28 Magazine fallen lassen und aufheben (#70)
- **Wartet auf Test durch S4MW:** –
- **Aufgabe für Maximilian:** `docs/KI-KONTEXT.md` in ChatGPT und Gemini hinterlegen (Anleitung `docs/KI-HELFER.md`). Zweige `hl-04-grabenspaten`, `einstellungen-menue`, `hl-05-etappe`, `hl-11-gewicht` und `hl-12-grabenkaempfer`, `hl-20-cheats`, `hl-21-hardcore-nachladen`, `hl-22-nahkampf-sold`, `claude/cool-dirac-ruaq2w`, `chore/token-effizienz`, `hl-14-stacheldraht` auf GitHub löschen (Seite „Branches“).
- **Ideen zum Bewerten:** Am 15.12. um 13:31 hatte S4MW die Idee „Wertsachen später mehr wert“ (#75).
- **Offene Fragen an Maximilian:** Draht-Werte in #67 (Antwort 1, 2 oder 3); offen aus #45: Modell-Tabelle §16.3 ohne Dauer bei nicht haltbaren Etappen?
- **Als Nächstes:** für @kwe3rtz HL-07 → HL-23 → HL-24 → HL-29 → HL-30 → HL-16 → HL-17 (Reihenfolge von Maximilian, 15.12.); für @S4MW nach HL-27b nichts Freies. HL-07 nutzt die Konzepte aus #71 (`eingang/`), HL-24 die Vorlagen aus #72 (ChatGPT).

## Arbeitsteilung (ab 14.12.2026)

Wer was baut, steht am Issue unter „Assignees“ (siehe `WORKFLOW.md` „Mitbauen“).

| Wer | Bereich | Pakete |
| --- | --- | --- |
| Claude für @S4MW (testet und gibt selbst frei) | Die Toten, Stellung, Plündern | HL-25, HL-27a (auf `main`) → HL-14 Stacheldraht/Leuchtraketen (#27, auf `main` #67) → HL-15 Plündern (#28, auf `main` #68) → HL-27b (#62, auf `main` #77) |
| Claude für @kwe3rtz | Waffen | HL-22 (#50, auf `main`) → HL-26 (#55, auf `main`) → HL-28 (#58) → HL-07 (#20) → HL-23 (#51) → HL-24 (#52) → HL-29 (#65) → HL-30 (#66) → HL-16 (#29) → HL-17 (#30) |

## Version 1 – Pakete

| Nr. | Paket | Stand |
| --- | --- | --- |
| HL-01 | Aufräumen und Vorschau pro Pull Request | auf `main` (#33) |
| HL-02 | Der Grabenabschnitt bei Nacht | auf `main` (#36) |
| HL-03 | Treffer, die sich gut anfühlen | auf `main` (#37) |
| HL-04 | Der Grabenspaten | auf `main` (#39) |
| HL-05 | Die Etappe: vier Wellen, dann bricht sie | auf `main` (#41) |
| HL-06 | Die Brüstung | auf `main` (#42) |
| HL-07 | Die Toten bekommen Körper | offen |
| HL-08 | Stopp-Bildschirm und Vorrücken | auf `main` (#43) |
| HL-09 | Der Unterstand und der Spielstand | auf `main` (#44) |
| HL-10 | Erste Upgrades kaufen | auf `main` (#45) |
| HL-11 | Gewicht, Ausdauer, Stahlhelm | auf `main` (#46) |
| HL-12 | Der Grabenkämpfer | auf `main` (#47) |
| HL-13 | Klettern, Zucken, Fallen | offen |
| HL-14 | Stacheldraht und Leuchtraketen | auf `main` (#67) |
| HL-15 | Plündern und Brotbeutel | auf `main` (#68) |
| HL-16 | Gefundene Ausrüstung und Lager | offen |
| HL-17 | Atmosphäre | offen |
| HL-18 | Konto | offen |
| HL-20 | Cheat-Menü zum Testen (Wunsch 14.12., fliegt in HL-19 raus) | auf `main` (#54) |
| HL-21 | Hardcore-Nachladen (Wunsch 14.12.) | auf `main` (#57) |
| HL-22 | Nahkampf zahlt besser (Wunsch 14.12.) | auf `main` (#59) |
| HL-23 | Pistole und Dolch zugleich (Wunsch 14.12.) | offen (#51) |
| HL-24 | Waffen bekommen Gestalt (Wunsch 14.12.) | offen (#52) |
| HL-25 | Die Toten jagen – Zombie-KI (Wunsch 14.12.) | auf `main` (#60) |
| HL-26 | Durchschlag und Trefferzonen, Tankgewehr (Wunsch 14.12.) | auf `main` (#63) |
| HL-27 | Neue Arten von Toten, Panzerung (Wunsch 14.12.) | geteilt: HL-27a (#61, auf `main` #64), HL-27b (#62, auf `main` #77) |
| HL-28 | Magazine fallen lassen und aufheben (Wunsch 14.12.) | zum Testen (#70) |
| HL-29 | Hauptmenü und Einstellungen (Wunsch 15.12.) | offen (#65) |
| HL-30 | Projekt-Übersicht (Wunsch 15.12., Werkzeug) | offen (#66) |
| HL-19 | Abnahme Version 1 | offen |
| #38 | Einstellungen-Menü (Wunsch 10.12.) | auf `main` (#40) |

## Letzte Läufe

| Datum | Was |
| --- | --- |
| 2026-12-15 | Bau-Lauf S4MW (geplant, Nachmittag): HL-27b gebaut und von S4MW im Chat freigegeben, gemergt (Stahlhelm, Brustplatte, Grabenpanzer; 6 % je Etappe gepanzert, schluckt Schaden je Zone, bremst Durchschlag), PR #77; #67 wartet weiter auf Maximilians Antwort zum Draht; Zweig `hl-27b-gepanzerte-tote` |
| 2026-12-15 | Chat S4MW: Freigabe („Passt. Lohnt sich im Kampf.“) → #68 (HL-15) gemergt, Issue #28 geschlossen; Idee „Wertsachen später mehr wert“ als #75 (`idee`); Zweig `hl-15-pluendern` muss von Hand gelöscht werden |
| 2026-12-15 | Bau-Lauf Maximilian (geplant): HL-28 gebaut (Magazine fallen beim Nachladen, E hebt auf, Anzeige `3 · 43 · 8 Magazine`, Depot füllt auf volle), PR #70 zum Testen; Zweig `hl-28-magazine-fallen`; HL-23 ist als Nächstes dran |
| 2026-12-15 | Chat: Arbeitsweise umgestellt (#69): sparsame Regeln, Spielregeln für Aufgaben, Commands in `.claude/commands/`, Issue-Formulare, ChatGPT/Gemini-Helfer; geplante Aufgaben auf Sonnet; ältere Läufe ins Archiv |
| 2026-12-15 | Bau-Lauf S4MW (geplant, Mittag): HL-15 gebaut (3 Fundstellen je Etappe, E 1 s, Brotbeutel 4, Wertsachen werden beim Heimkehren Sold, Tod verliert alles, Brocken 5 %), PR #68 zum Testen; #67 wartet auf Maximilians Antwort zum Draht; Zweig `hl-15-pluendern` |
| 2026-12-15 | Chat S4MW: Draht auf „Mittel“ (4 m, −40 %/−55 %, 8/12 LP/s), Freigabe („Passt+“) → #67 (HL-14) gemergt, Issue #27 geschlossen |
| 2026-12-15 | Bau-Lauf S4MW (geplant): HL-14 gebaut (Drahtgürtel je Nische, −30 %/−45 % Tempo, 5 Schaden/s; Leuchtrakete auf G, 2 je Etappe, 20 s Licht über dem Vorfeld), PR #67 zum Testen; Zweig `hl-14-stacheldraht` |

Ältere Läufe: `docs/archiv/LAEUFE-2026-12.md`.

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `main` nach HL-03: 393), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
