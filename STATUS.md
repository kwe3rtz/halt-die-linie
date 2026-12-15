# Halt die Linie – Status

**Stand:** 15. Dezember 2026 · HL-26 (#63) auf `main`, HL-14 (#67) und HL-15 (#68) zum Testen bei S4MW.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** –
- **Wartet auf Test durch Maximilian:** –
- **Wartet auf Test durch S4MW:** HL-14 Stacheldraht und Leuchtraketen (#67, Draht-Werte warten auf Antwort von Maximilian) und HL-15 Plündern und Brotbeutel (#68) – Claude für @S4MW
- **Aufgabe für Maximilian:** Zweige `hl-04-grabenspaten`, `einstellungen-menue`, `hl-05-etappe`, `hl-11-gewicht` und `hl-12-grabenkaempfer`, `hl-20-cheats`, `hl-21-hardcore-nachladen`, `hl-22-nahkampf-sold`, `claude/cool-dirac-ruaq2w` auf GitHub löschen (Seite „Branches“).
- **Offene Fragen an Maximilian:** Draht-Werte in #67 (Antwort 1, 2 oder 3); offen aus #45: Modell-Tabelle §16.3 ohne Dauer bei nicht haltbaren Etappen?
- **Als Nächstes:** für @kwe3rtz HL-28 Magazine → HL-23 → HL-24; für @S4MW HL-27b (#62), sobald einer der beiden PRs gemergt ist (Grenze zwei `zum-testen`). HL-07/HL-13 (Zombie-Modelle) brauchen Assets.

## Arbeitsteilung (ab 14.12.2026)

Wer was baut, steht am Issue unter „Assignees“ (siehe `WORKFLOW.md` „Mitbauen“).

| Wer | Bereich | Pakete |
| --- | --- | --- |
| Claude für @S4MW (testet und gibt selbst frei) | Die Toten, Stellung, Plündern | HL-25, HL-27a (auf `main`) → HL-14 Stacheldraht/Leuchtraketen (#27, PR #67 zum Testen) → HL-15 Plündern (#28, PR #68 zum Testen) → HL-27b (#62) |
| Claude für @kwe3rtz | Waffen | HL-22 (#50, auf `main`) → HL-26 (#55, auf `main`) → HL-28 (#58) → HL-23 (#51) → HL-24 (#52) |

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
| HL-14 | Stacheldraht und Leuchtraketen | zum Testen (#67) |
| HL-15 | Plündern und Brotbeutel | zum Testen (#68) |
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
| HL-27 | Neue Arten von Toten, Panzerung (Wunsch 14.12.) | geteilt: HL-27a (#61, auf `main` #64), HL-27b (#62) |
| HL-28 | Magazine fallen lassen und aufheben (Wunsch 14.12.) | offen (#58) |
| HL-29 | Hauptmenü und Einstellungen (Wunsch 15.12.) | offen (#65) |
| HL-30 | Projekt-Übersicht (Wunsch 15.12., Werkzeug) | offen (#66) |
| HL-19 | Abnahme Version 1 | offen |
| #38 | Einstellungen-Menü (Wunsch 10.12.) | auf `main` (#40) |

## Letzte Läufe

| Datum | Was |
| --- | --- |
| 2026-12-15 | Bau-Lauf S4MW (geplant, Mittag): HL-15 gebaut (3 Fundstellen je Etappe, E 1 s, Brotbeutel 4, Wertsachen werden beim Heimkehren Sold, Tod verliert alles, Brocken 5 %), PR #68 zum Testen; #67 wartet auf Maximilians Antwort zum Draht; Zweig `hl-15-pluendern` |
| 2026-12-15 | Bau-Lauf S4MW (geplant): HL-14 gebaut (Drahtgürtel je Nische, −30 %/−45 % Tempo, 5 Schaden/s; Leuchtrakete auf G, 2 je Etappe, 20 s Licht über dem Vorfeld), PR #67 zum Testen; Zweig `hl-14-stacheldraht` |
| 2026-12-15 | Chat: Wunsch Hauptmenü und Einstellungen als [M] in design.md §14 und HL-29 (#65, `bereit`); HL-30 Projekt-Übersicht (#66) angelegt, wartet auf `bereit` |
| 2026-12-15 | Chat: Freigabe → #63 (HL-26) gemergt; HL-27b für S4MW frei |
| 2026-12-15 | Chat: Tankgewehr in #63 nachgebessert (sofort schussbereit nach dem Nachladen, 4 s laden, Rückstoß 3× M98); HL-14 und HL-15 für S4MW freigegeben |
| 2026-12-14 | Bau-Lauf S4MW (geplant): nichts gebaut – HL-27b (#62) hängt an HL-26 (#63, wartet auf Test durch Maximilian), kein eigener PR offen, keine Fehler |
| 2026-12-14 | Chat S4MW: Freigabe („Passt Chef“) → #64 (HL-27a) gemergt, Issue #61 geschlossen; Zweig `claude/cool-dirac-ruaq2w` muss von Hand gelöscht werden |
| 2026-12-14 | Bau-Lauf S4MW (geplant): HL-27a gebaut (Aggression 0,7–1,4 für Gedächtnis und Jagdtempo, Sinne 0,8–1,25, 8 % feine Nase mit 30 m; eigener Zufallsstrom), PR #64 zum Testen; Zweig `claude/cool-dirac-ruaq2w` |
| 2026-12-14 | Chat: HL-26 gebaut (Trefferzonen, Durchschlag, höchstens 2 bzw. 3 Tote je Schuss, Tankgewehr über `?tankgewehr`), PR #63 zum Testen; HL-27 geteilt in HL-27a (#61) und HL-27b (#62), beide S4MW; Ideen von Mitbauern erst nach Bewertung durch Maximilian |
| 2026-12-14 | Bau-Lauf S4MW (geplant): nichts gebaut – HL-27 (#56) hängt an HL-26 (#55, nicht auf `main`), keine Fehler, Teilung in #56 vorgeschlagen |
| 2026-12-14 | Chat S4MW: Freigabe → #60 (HL-25) gemergt; Zweig `claude/cool-dirac-py3fe6` muss von Hand gelöscht werden (Proxy erlaubt kein Löschen) |
| 2026-12-14 | Bau-Lauf S4MW (von Hand): HL-25 gebaut (Sicht/Gehör/Geruch, Jagen und Streifen im Graben, Schleichen auf C, Druck auf unbewachte/beschädigte Segmente mit Trupps, Nachdrücken; Nav-Golden-Anker neu), PR #60 zum Testen |
| 2026-12-14 | Chat: HL-22 gebaut (Kill-Sold Schuss 1, Kopf 2, Nahkampf 3; Modell 20 %/10 %), PR #59 zum Testen |
| 2026-12-14 | Chat: S4MW als Mitbauer; Arbeitsteilung Gegner (S4MW) / Waffen (kwe3rtz), Issues zugewiesen |
| 2026-12-14 | Chat: Mitbauen eingeführt (`MITBAUEN.md`, WORKFLOW.md „Mitbauen“: Zuweisung am Issue = Reservierung, Label `idee`) |
| 2026-12-14 | Chat: HL-28 Magazine fallen lassen angelegt (#58, [M] in design.md §8); Kleiner Lauf Mi/Fr nur für S-Pakete (WORKFLOW.md) |
| 2026-12-14 | Chat: Freigabe → #57 (HL-21) gemergt |
| 2026-12-14 | Bau-Lauf (geplant): HL-21 gebaut (5er-Streifen, Rest geht beim Nachladen verloren, Reserve in Streifen/Magazinen, Rechenmodell mit 5 % Verlust), PR #57 zum Testen |
| 2026-12-14 | Chat: Freigabe → #54 (HL-20, Cheat-Menü auf Ü) gemergt; größere Welt kommt in Version 2 (Entscheidung Maximilian); HL-25 bis HL-27 aus dem Gespräch |
| 2026-12-14 | Chat: Freigabe → #47 (HL-12) gemergt; Wünsche von Maximilian als [M] in design.md und als HL-20 bis HL-25 angelegt; HL-20 Cheat-Menü gebaut, PR #54 zum Testen |
| 2026-12-14 | Chat: HL-12 gebaut (P08, Grabendolch, Nahkampfdrill, Waffenwechsel 1/2/3 und Mausrad mit Sperre), PR #47 zum Testen |
| 2026-12-14 | Chat: Freigabe → #46 (HL-11) gemergt; HL-12 begonnen |
| 2026-12-14 | Chat: HL-11 gebaut (Ausdauer, Gewicht/Tempo, vier Ausrüstungsplätze, Langwaffe ablegen, Stahlhelm und Ausdauer kaufbar, Spielstand v2), geprüft und nachgebessert, PR #46 zum Testen |
| 2026-12-14 | Chat: Freigabe → #45 (HL-10) gemergt; HL-11 begonnen |
| 2026-12-13 | Chat: HL-10 gebaut (10 Upgrades im Unterstand, Spitzgeschoss/Ladedrill/Brüstung kaufbar, Rechenmodell mit Korridor-Test und `npm run modell`, „empfohlen“ am Stopp); Monotonie als Toleranz (Entscheidung Maximilian); PR #45 zum Testen |
| 2026-12-13 | Chat: Freigabe → #44 (HL-09) gemergt; HL-10 begonnen |
| 2026-12-13 | Chat: HL-09 gebaut (Unterstand als Start, Spielstand im Browser mit Sicherung, Abbruch-Regel beim Neuladen), geprüft und nachgebessert, PR #44 zum Testen |
| 2026-12-13 | Chat: Freigabe → #43 (HL-08) gemergt; HL-09 begonnen |
| 2026-12-11 | Chat: HL-08 gebaut (Sold, Stopp-Bildschirm, Atempause, Vorrücken mit Nachzüglern, neu gewürfelter Abschnitt, Gefallen-Bildschirm, neuer Einsatz ohne Neuladen), geprüft und nachgebessert, PR #43 zum Testen |
| 2026-12-11 | Chat: Freigabe → #42 (HL-06) gemergt; HL-08 begonnen |
| 2026-12-11 | Chat: HL-06 Brüstung abschließend geprüft und nachgebessert (Kletterbahn über die Krone, Schlag über die Brüstung nur in Spatenreichweite, Flicken nur von der Grabenseite), PR #42 zum Testen |
| 2026-12-11 | Chat: Freigabe → #39 (HL-04) und #41 (HL-05) gemergt, Konflikte beim zweiten Merge aufgelöst |
| 2026-12-11 | Chat: schiefes Bild in #39 war der Up-Vektor der Kamera nach dem Spatenruck (behoben in 7bd4f34); HL-05 (#41) abschließend geprüft, `?etappe` geklemmt, zum Testen |
| 2026-12-10 | Bau-Lauf (geplant): nichts gebaut – HL-05 wird gerade in der Chat-Sitzung gebaut (#41, nicht doppelt anfassen), #39 wartet auf Test, kein Issue mit `bereit`, keine offenen Fehler |
| 2026-12-10 | Chat: #40 freigegeben und gemergt; Spieltest #39 eingearbeitet (Spaten 2,2 m, kein Schlag beim Nachladen, Sprint bricht Nachladen ab); Vormerkung: Waffen später auf „zu casual?“ prüfen |
| 2026-12-10 | Chat: #38 Einstellungen-Menü gebaut (Pause bei Esc, Empfindlichkeit, Y-Achse, Lautstärke, Sichtfeld; Klick zum Mausfang schießt nicht mehr), PR #40 zum Testen |
| 2026-12-10 | Chat: HL-04 gebaut (Spaten: Schlag, Wucht, Betäubung, Schwung/Ruck/Ton; Rückstoß je Waffe aus den Daten mit Klettern), PR #39 zum Testen; Issue #38 Einstellungen-Menü angelegt |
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
