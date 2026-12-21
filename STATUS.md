# Halt die Linie – Status

**Stand:** 21. Dezember 2026 · Bündel 4 (#159) auf `main`, Bündel 5 (#184) auf `main`.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** Codex: HL-38 Hülsen (#132), HL-42 Umgebung mit Texturen aus #143 (#136), #140 Smoke-Test, #141 Feedback-Knopf (alle 18.12. 22:5x angestoßen). #139 Balance-Bot als PR #155 zum Prüfen (`geprueft`).
- **Bündel 5 auf `main`** (21.12., #184): #176 Browser-Test, #181 Feedback-Knopf (Knopf unsichtbar, bis eine Zieladresse eingerichtet ist).
- **Bündel 4 auf `main`** (21.12., #159): #154 KI-Prompts, #155 Balance-Bot, #156 HL-38 Hülsen, #157 HL-42 Grafik. Rückmeldung zum Grabenlayout in #158.
- **Bündel 3 auf `main`** (20.12., #149): HL-39 Zielen (#145), HL-40 Zombie-KI (#148), HL-44 Treffer ehrlich (#152), HL-37 Farbwähler (#144).
- **Neu zum Prüfen (17.12.):** PR #122 Startfehler/Handy-Hinweis (Rückmeldung eines Testers), fürs nächste Bündel. HL-30 Zentrale (#123) auf `main`: https://kwe3rtz.github.io/halt-die-linie/zentrale/
- **Bündel 1 auf `main`** (17.12., #118): HL-28, HL-23, HL-07, HL-29, HL-32, HL-35, Bilder.
- **Geprüft, warten auf Bündel 6** (erst nach Abnahme von Bündel 5): HL-45 Magazin fliegt raus (#185, Codex), HL-46 Zielen als Handwerk (#187) · Vorschau `…/pr-187/`
- **Wartet auf Test durch S4MW:** –
- **Aufgabe für Maximilian:** Zweige `hl-04-grabenspaten`, `einstellungen-menue`, `hl-05-etappe`, `hl-11-gewicht` und `hl-12-grabenkaempfer`, `hl-20-cheats`, `hl-21-hardcore-nachladen`, `hl-22-nahkampf-sold`, `claude/cool-dirac-ruaq2w`, `chore/token-effizienz`, `hl-14-stacheldraht`, `hl-16-lager`, `hl-31-wertsachen`, `hl-30-zentrale`, `codex/66-projektuebersicht`, `buendel-1`, `hl-28-magazine-fallen`, `hl-07-zombie-koerper`, `codex/hl-23`, `codex/hl-29`, `codex/93-distanz`, `codex/102-etappendauer`, `claude/stoic-fermi-gzvdg4`, `hl-13-klettern-zucken`, `claude/cool-pasteur-er4lg5`, `claude/blissful-darwin-0ar6cr`, `claude/awesome-gauss-b4g4jh`, `buendel-4`, `werkzeug-geraeusche`, `geraeusche-fehler`, `geraeusche-2`, `geraeusche-waffen-zurueck`, `zentrale-zeitplan` auf GitHub löschen (Seite „Branches“).
- **Ideen zum Besprechen:** #160 Funde/Währung (zuerst), #162 Animationen, #163 Skins, #164 Kimme und Korn, #168 Unterstand, #169 Perks/Waffen/Gegenstände, #158 Grabenlayout (vorher FPS-Lastprobe auf dem Mac). Je mit Vorschlag im Issue.
- **Offene Fragen an Maximilian:** –
- **Als Nächstes (alle `bereit` seit 21.12.):** Codex baut HL-45 (#171) und HL-47 (#173, Wiedergabe; Dateien kommen über „Geräusche erzeugen“), Claude für @kwe3rtz baut HL-46 (#172) im nächsten Bau-Lauf, Claude für @S4MW: HL-49 auf `main` (#179), HL-48 auf `main` (#183); als Nächstes Sperren im Graben (#138). Codex an #140/#141 erinnert.

## Arbeitsteilung (ab 14.12.2026)

Wer was baut, steht am Issue unter „Assignees“ (siehe `WORKFLOW.md` „Mitbauen“).

| Wer | Bereich | Pakete |
| --- | --- | --- |
| Claude für @S4MW (testet und gibt selbst frei) | Die Toten, Stellung, Plündern | HL-25, HL-27a (auf `main`) → HL-14 Stacheldraht/Leuchtraketen (#27, auf `main` #67) → HL-15 Plündern (#28, auf `main` #68) → HL-27b (#62, auf `main` #77) → HL-16 Gefundene Ausrüstung und Lager (#29, auf `main` #81) → HL-13 (#26, auf `main` #124) → HL-33 Trefferzonen (#100, auf `main` #125) → HL-34 Kriecher (#101) → HL-41 Tempo nach Waffe (#135, auf `main` #146) → HL-43 Fäuste (#142, auf `main` #150) → Sperren im Graben (#138) → Artilleriefeuer (#137) → HL-49 Tote ziehen frei umher (#175) → HL-48 Toter mit Kampferfahrung (#174) |
| Claude für @kwe3rtz | Waffen | HL-22 (#50, auf `main`) → HL-26 (#55, auf `main`) → HL-28 (#58) → HL-07 (#20, zum Testen) → HL-23 (#51) → HL-24 (#52) → HL-29 (#65) → HL-30 (#66) → HL-17 (#30) → HL-45 Magazin fliegt raus (#171) → HL-46 Schwanken/Luft anhalten (#172) → HL-47 Geräusche (#173) |
| Codex | Bilder, **Grafik und Animation für alle** (seit 21.12., [M]) und Pakete mit Label `codex` | – (Probelauf mit #72) |

## Version 1 – Pakete

| Nr. | Paket | Stand |
| --- | --- | --- |
| HL-01 | Aufräumen und Vorschau pro Pull Request | auf `main` (#33) |
| HL-02 | Der Grabenabschnitt bei Nacht | auf `main` (#36) |
| HL-03 | Treffer, die sich gut anfühlen | auf `main` (#37) |
| HL-04 | Der Grabenspaten | auf `main` (#39) |
| HL-05 | Die Etappe: vier Wellen, dann bricht sie | auf `main` (#41) |
| HL-06 | Die Brüstung | auf `main` (#42) |
| HL-07 | Die Toten bekommen Körper | auf `main` (#80, Bündel 1) |
| HL-08 | Stopp-Bildschirm und Vorrücken | auf `main` (#43) |
| HL-09 | Der Unterstand und der Spielstand | auf `main` (#44) |
| HL-10 | Erste Upgrades kaufen | auf `main` (#45) |
| HL-11 | Gewicht, Ausdauer, Stahlhelm | auf `main` (#46) |
| HL-12 | Der Grabenkämpfer | auf `main` (#47) |
| HL-13 | Klettern, Zucken, Fallen | auf `main` (#124) |
| HL-14 | Stacheldraht und Leuchtraketen | auf `main` (#67) |
| HL-15 | Plündern und Brotbeutel | auf `main` (#68) |
| HL-16 | Gefundene Ausrüstung und Lager | offen |
| HL-17 | Atmosphäre | offen |
| HL-18 | Konto | verschoben nach Version 2 (#31, 21.12.) |
| HL-20 | Cheat-Menü zum Testen (Wunsch 14.12., fliegt in HL-19 raus) | auf `main` (#54) |
| HL-21 | Hardcore-Nachladen (Wunsch 14.12.) | auf `main` (#57) |
| HL-22 | Nahkampf zahlt besser (Wunsch 14.12.) | auf `main` (#59) |
| HL-23 | Pistole und Dolch zugleich (Wunsch 14.12.) | auf `main` (#89, Bündel 1) |
| HL-24 | Waffen bekommen Gestalt (Wunsch 14.12.) | offen (#52) |
| HL-25 | Die Toten jagen – Zombie-KI (Wunsch 14.12.) | auf `main` (#60) |
| HL-26 | Durchschlag und Trefferzonen, Tankgewehr (Wunsch 14.12.) | auf `main` (#63) |
| HL-27 | Neue Arten von Toten, Panzerung (Wunsch 14.12.) | geteilt: HL-27a (#61, auf `main` #64), HL-27b (#62, auf `main` #77) |
| HL-28 | Magazine fallen lassen und aufheben (Wunsch 14.12.) | auf `main` (#70, Bündel 1) |
| HL-29 | Hauptmenü und Einstellungen (Wunsch 15.12.) | auf `main` (#91, Bündel 1) |
| HL-30 | Projekt-Übersicht (Wunsch 15.12., Werkzeug) | auf `main` (#123) |
| HL-19 | Abnahme Version 1 | offen |
| #38 | Einstellungen-Menü (Wunsch 10.12.) | auf `main` (#40) |

## Letzte Läufe

| Datum | Was |
| --- | --- |
| 2026-12-21 | Verwalter (Chat Maximilian): HL-18 Konto (#31) nach Version 2 verschoben, Meilenstein „Version 2“ angelegt, #32 benachrichtigt |
| 2026-12-21 | Chat Maximilian: HL-46 Rückmeldung (zu zittrig → weicher, ca. 8 % stärker) eingearbeitet; Bündel 5 (#184) freigegeben und gemergt, #140/#141/#176/#181 geschlossen |
| 2026-12-21 | Bau-Lauf (Claude für @kwe3rtz): HL-46 → PR #187 (Schwanken beim Zielen, Luft anhalten mit Umschalt, genauer hinschauen mit F; Balance-Bot unverändert, Trefferquoten im PR), Codex-PR #185 (HL-45) geprüft → `geprueft`; `npm run check` grün (1237 Tests); Bündel 6 erst nach Abnahme von Bündel 5 |
| 2026-12-21 | Bau-Lauf (S4MW): HL-48 → PR #183 (Veteran ab Etappe 3, 2 % je Totem, Zeichen nach 1,5 s Zielen, weicht ab 2 s gezielt 1–2× aus, Cheat „Veteran schicken“; Balance-Bot unverändert; ein Review, nur Kleinigkeiten), `npm run check` grün. Rückmeldung S4MW (Cheat-Veteran nicht zu sehen) → taucht jetzt 18 m vor der Brüstung auf, lila Marke; „Passt“ → gemergt, #174 geschlossen |
| 2026-12-21 | Bau-Lauf (S4MW): HL-49 → PR #179 (keine Nischen-Zuteilung mehr, Ziel aus der eigenen Lage, Geräusch lockt nur Nahe, Schubs beim Spawnplatz; Balance-Bot Etappe 1 87 % wie vorher; ein Review, Kommentar berichtigt), `npm run check` grün (1205 Tests). Rückmeldung S4MW (Lastprobe: nach Schuss liefen alle zum Spieler) → nur die innere Hälfte der Hörweite kommt; „Passt“ → gemergt, #175 geschlossen |
| 2026-12-21 | Verwalter (außerplanmäßig): Ideen #161/#165/#166/#167 → HL-45 bis HL-48 (#171–#174), Rest mit Vorschlag; #158 als Idee; Codex an #140/#141 erinnert |

Ältere Läufe: `docs/archiv/LAEUFE-2026-12.md`.

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `main` nach HL-03: 393), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
