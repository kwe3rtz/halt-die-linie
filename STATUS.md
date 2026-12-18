# Halt die Linie – Status

**Stand:** 18. Dezember 2026 · Bündel 2 (#130) auf `main`. Neu verteilt: HL-37 bis HL-42 (#131–#136), Ideen #137, #138 warten auf Maximilian.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** –
- **Geprüft, wartet aufs Bündel (18.12.):** PR #144 HL-37 Farbwähler (Codex), PR #147 HL-39 Zielen (Streuung noch 0, siehe PR). Bündel 3 bei 3 geprüften PRs.
- **Neu zum Prüfen (17.12.):** PR #122 Startfehler/Handy-Hinweis (Rückmeldung eines Testers), fürs nächste Bündel. HL-30 Zentrale (#123) auf `main`: https://kwe3rtz.github.io/halt-die-linie/zentrale/
- **Bündel 1 auf `main`** (17.12., #118): HL-28, HL-23, HL-07, HL-29, HL-32, HL-35, Bilder.
- **Wartet auf Test durch Maximilian:** – (nächstes Bündel sammelt)
- **Wartet auf Test durch S4MW:** –
- **Aufgabe für Maximilian:** Zweige `hl-04-grabenspaten`, `einstellungen-menue`, `hl-05-etappe`, `hl-11-gewicht` und `hl-12-grabenkaempfer`, `hl-20-cheats`, `hl-21-hardcore-nachladen`, `hl-22-nahkampf-sold`, `claude/cool-dirac-ruaq2w`, `chore/token-effizienz`, `hl-14-stacheldraht`, `hl-16-lager`, `hl-31-wertsachen`, `hl-30-zentrale`, `codex/66-projektuebersicht`, `buendel-1`, `hl-28-magazine-fallen`, `hl-07-zombie-koerper`, `codex/hl-23`, `codex/hl-29`, `codex/93-distanz`, `codex/102-etappendauer`, `claude/stoic-fermi-gzvdg4`, `hl-13-klettern-zucken`, `claude/cool-pasteur-er4lg5` auf GitHub löschen (Seite „Branches“).
- **Ideen zum Bewerten:** –
- **Offene Fragen an Maximilian:** –
- **Als Nächstes:** Claude für @kwe3rtz: Bündel 2 schnüren (#119, #120, #121, #122) und Texturen aus #106 übernehmen; für @S4MW: nichts zugewiesen, Maximilian muss ein Paket zuweisen.

## Arbeitsteilung (ab 14.12.2026)

Wer was baut, steht am Issue unter „Assignees“ (siehe `WORKFLOW.md` „Mitbauen“).

| Wer | Bereich | Pakete |
| --- | --- | --- |
| Claude für @S4MW (testet und gibt selbst frei) | Die Toten, Stellung, Plündern | HL-25, HL-27a (auf `main`) → HL-14 Stacheldraht/Leuchtraketen (#27, auf `main` #67) → HL-15 Plündern (#28, auf `main` #68) → HL-27b (#62, auf `main` #77) → HL-16 Gefundene Ausrüstung und Lager (#29, auf `main` #81) → HL-13 (#26, auf `main` #124) → HL-33 Trefferzonen (#100, auf `main` #125) → HL-34 Kriecher (#101) |
| Claude für @kwe3rtz | Waffen | HL-22 (#50, auf `main`) → HL-26 (#55, auf `main`) → HL-28 (#58) → HL-07 (#20, zum Testen) → HL-23 (#51) → HL-24 (#52) → HL-29 (#65) → HL-30 (#66) → HL-17 (#30) |
| Codex für @kwe3rtz | Bilder (`chatgpt`) und Pakete mit Label `codex` | – (Probelauf mit #72) |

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
| HL-18 | Konto | offen |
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
| 2026-12-18 | Chat Maximilian: Backlog V1.1 #139 Balance-Bot, #140 Smoke-Test, #141 Feedback-Knopf; #137/#138 angenommen für V1.1; HL-43 Nahkampf nur Platz 3 + Fäuste (#142, S4MW); HL-39 angepasst; HL-40 (#134) neu gefasst, wartet auf Ja (`frage`); ChatGPT A6 Umgebungs-Texturen (#143) |
| 2026-12-18 | Chat Maximilian: Bündel 2 „passt“ → gemergt. Aus dem Test neu: HL-37 Farbwähler (#131, Codex), HL-38 Hülsen (#132, Codex), HL-39 Zielen (#133, Claude), HL-40 Zombie-KI (#134, Claude), HL-41 Tempo nach Waffe (#135, S4MW), HL-42 Umgebungsgrafik (#136, Codex); Ideen Artillerie (#137) und Sperren (#138) zum Entscheiden |
| 2026-12-18 | Chat Maximilian: „jo“ → Bündel 2 geschnürt (#130): #120 HL-24, #121 HL-17, #119 HL-36, #122, #128, #129 (Texturen aus #106, #106 ohne Merge geschlossen); Konflikte in `src/render/index.ts` gelöst; `npm run check` grün |
| 2026-12-18 | Bau-Lauf S4MW (`/bauen` → #127): Codex-PRs geprüft – #119 (HL-36), #120 (HL-24), #121 (HL-17), #106 (Graben-Texturen, Naht behoben) alle `geprueft`; Hinweise fürs Bündel in den PRs (Konflikte #120/#121 mit `main` in `render/index.ts`, FPS-Messung zu HL-17 offen); #127 geschlossen |
| 2026-12-18 | Chat Maximilian: Zentrale-Ausbau → PR #128 (Spalte 3 mit allen PRs, Live-Changelog, Details/Checkliste, Lebenszeichen, Schnell-Ticket An wen/Meilenstein); Meilenstein „Version 1.1“ angelegt; Dependabot #10/#13 geschlossen (alt, Konflikte); #127 bleibt bei S4MW |
| 2026-12-17 | Chat S4MW: Freigabe („passt“) → #126 (HL-34) gemergt, Issue #101 geschlossen; Zweig `claude/cool-pasteur-er4lg5` muss von Hand gelöscht werden |
| 2026-12-17 | Bau-Lauf S4MW (`/bauen` → HL-34): Glieder haben eigene Trefferpunkte; Bein ab → Kriecher (langsam, niedrig, nur durch Lücken), Arm ab → weniger Schaden; Glied fällt zu Boden, Stumpf bleibt; ein Review (Tod im Sturz behoben); PR #126 zum Testen; Zweig `claude/cool-pasteur-er4lg5` |
| 2026-12-17 | Chat S4MW: Freigabe („Passt“) → #125 (HL-33) gemergt, Issue #100 geschlossen; Zweig `claude/cool-pasteur-er4lg5` muss von Hand gelöscht werden |

Ältere Läufe: `docs/archiv/LAEUFE-2026-12.md`.

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `main` nach HL-03: 393), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
