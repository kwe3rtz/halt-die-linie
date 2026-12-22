# Halt die Linie – Status

**Stand:** 22. Dezember 2026, nachts · Bündel 8 (#222) auf `main`, **Bündel 9 (#230) zum Testen**.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Zum Testen (Maximilian): Bündel 9 (#230)** – HL-63 Steuerung (#226), HL-64 Wirkung der Upgrades (#227), Schlaghöhe und Traversen (#223), Jagd im Vorfeld (#224), Cheat-Menü (#228), Startblick (#229).
- **Läuft:** Codex: HL-62 Ideenimport (#208), HL-57 Kimme und Korn (#197).
- **HL-55a auf `main`** (22.12., #225, von S4MW freigegeben): Neue Bewegungen der Toten je Art.
- **HL-53 auf `main`** (22.12., #211, von S4MW freigegeben): Funde nach Ort, Munition als Fund, Munitionskiste einmal pro Welle.
- **Bündel 8 auf `main`** (22.12., #222): HL-61, HL-45, HL-47, HL-60, Fehler der Spiellogik, Zeitmess-Test.
- **Bündel 7 auf `main`** (22.12., #212, von Maximilian gemergt): HL-46 Zielen (#187, M98 ×1,5), Zentrale „Nicht ok“ je Paket (#205). HL-46 ist damit fertig.
- **Bündel 5 auf `main`** (21.12., #184): #176 Browser-Test, #181 Feedback-Knopf (Knopf unsichtbar, bis eine Zieladresse eingerichtet ist).
- **Bündel 4 auf `main`** (21.12., #159): #154 KI-Prompts, #155 Balance-Bot, #156 HL-38 Hülsen, #157 HL-42 Grafik. Rückmeldung zum Grabenlayout in #158.
- **Bündel 3 auf `main`** (20.12., #149): HL-39 Zielen (#145), HL-40 Zombie-KI (#148), HL-44 Treffer ehrlich (#152), HL-37 Farbwähler (#144).
- **Neu zum Prüfen (17.12.):** PR #122 Startfehler/Handy-Hinweis (Rückmeldung eines Testers), fürs nächste Bündel. HL-30 Zentrale (#123) auf `main`: https://kwe3rtz.github.io/halt-die-linie/zentrale/
- **Bündel 1 auf `main`** (17.12., #118): HL-28, HL-23, HL-07, HL-29, HL-32, HL-35, Bilder.
- **Bündel 6 nicht angenommen** (22.12., #201 geschlossen): Maximilian hat getestet, die Rückmeldungen stehen in #185, #187 und #200. HL-46 (#187) ist schon nachgebessert. Aus dem Test kam HL-60 Waffenplätze (#202).
- **Wartet auf Test durch S4MW:** –
- **Aufgabe für Maximilian:** Zweige `hl-04-grabenspaten`, `einstellungen-menue`, `hl-05-etappe`, `hl-11-gewicht` und `hl-12-grabenkaempfer`, `hl-20-cheats`, `hl-21-hardcore-nachladen`, `hl-22-nahkampf-sold`, `claude/cool-dirac-ruaq2w`, `chore/token-effizienz`, `hl-14-stacheldraht`, `hl-16-lager`, `hl-31-wertsachen`, `hl-30-zentrale`, `codex/66-projektuebersicht`, `buendel-1`, `hl-28-magazine-fallen`, `hl-07-zombie-koerper`, `codex/hl-23`, `codex/hl-29`, `codex/93-distanz`, `codex/102-etappendauer`, `claude/stoic-fermi-gzvdg4`, `hl-13-klettern-zucken`, `claude/cool-pasteur-er4lg5`, `claude/blissful-darwin-0ar6cr`, `claude/awesome-gauss-b4g4jh`, `buendel-4`, `werkzeug-geraeusche`, `geraeusche-fehler`, `geraeusche-2`, `geraeusche-waffen-zurueck`, `zentrale-zeitplan`, `hl-138-sperren`, `hl-137-artillerie`, `buendel-5` bis `buendel-8`, `hl-46-zielen-schwanken`, `zentrale-buendel-feedback`, `codex/171-magazin-flug`, `codex/173-geraeusche`, `codex/206-waffenmodelle`, `fix-182-zeitmess-test`, `hl-60-waffenplaetze`, `fix-173-ton-nachbesserung`, `fix-spiellogik`, `claude/wizardly-hopper-4tr9lk` auf GitHub löschen (Seite „Branches“).
- **Offene Fragen an Maximilian:** –. Bestandsaufnahme zur Abnahme steht in #32.
- **Zu tun für Maximilian:** Regel-PR #210 mergen, danach Prompt der Codex-Automation ersetzen. Die FPS-Lastprobe auf dem Mac ist erledigt (120 FPS, siehe #190), offen ist der Büro-Laptop. Nicht dringend: neuer ElevenLabs-Zugang.
- **Als Nächstes:** Claude für @kwe3rtz: Rückmeldungen zu Bündel 9, danach kein freies Paket mehr. Claude für @S4MW: nichts weiter `bereit`. HL-55b (#207) ist nach HL-55a jetzt möglich (Freigabe durch Maximilian, Codex). Codex: HL-62 (#208), HL-57 (#197); sobald HL-57 auf `main` ist, HL-54 (#194) (vorab freigegeben: `bereit` setzen und Codex rufen).

## Arbeitsteilung (ab 14.12.2026)

Wer was baut, steht am Issue unter „Assignees“ (siehe `WORKFLOW.md` „Mitbauen“).

| Wer | Bereich | Pakete |
| --- | --- | --- |
| Claude für @S4MW (testet und gibt selbst frei) | Die Toten, Stellung, Plündern | HL-25, HL-27a (auf `main`) → HL-14 Stacheldraht/Leuchtraketen (#27, auf `main` #67) → HL-15 Plündern (#28, auf `main` #68) → HL-27b (#62, auf `main` #77) → HL-16 Gefundene Ausrüstung und Lager (#29, auf `main` #81) → HL-13 (#26, auf `main` #124) → HL-33 Trefferzonen (#100, auf `main` #125) → HL-34 Kriecher (#101) → HL-41 Tempo nach Waffe (#135, auf `main` #146) → HL-43 Fäuste (#142, auf `main` #150) → Sperren im Graben (#138) → Artilleriefeuer (#137) → HL-49 Tote ziehen frei umher (#175) → HL-48 Toter mit Kampferfahrung (#174) → HL-53 Funde (#193, zum Testen #211) → HL-55a Bewegungen der Toten (#195) |
| Claude für @kwe3rtz | Waffen | HL-22 (#50, auf `main`) → HL-26 (#55, auf `main`) → HL-28 (#58) → HL-07 (#20, zum Testen) → HL-23 (#51) → HL-24 (#52) → HL-29 (#65) → HL-30 (#66) → HL-17 (#30) → HL-45 Magazin fliegt raus (#171) → HL-46 Schwanken/Luft anhalten (#172) → #182 Zeitmess-Test → HL-60 Waffenplätze (#202) |
| Codex | Bilder, **Grafik und Animation für alle** (seit 21.12., [M]) und Pakete mit Label `codex` | HL-45 (#171), HL-47 (#173) → HL-61 (#206) → HL-57 (#197) → HL-54 (#194) → HL-62 (#208) → HL-55b (#207) |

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
| HL-16 | Gefundene Ausrüstung und Lager | auf `main` (#81) |
| HL-17 | Atmosphäre | auf `main` (#121) |
| HL-18 | Konto | verschoben nach Version 2 (#31, 21.12.) |
| HL-20 | Cheat-Menü zum Testen (Wunsch 14.12., fliegt in HL-19 raus) | auf `main` (#54) |
| HL-21 | Hardcore-Nachladen (Wunsch 14.12.) | auf `main` (#57) |
| HL-22 | Nahkampf zahlt besser (Wunsch 14.12.) | auf `main` (#59) |
| HL-23 | Pistole und Dolch zugleich (Wunsch 14.12.) | auf `main` (#89, Bündel 1) |
| HL-24 | Waffen bekommen Gestalt (Wunsch 14.12.) | auf `main` (#120) |
| HL-25 | Die Toten jagen – Zombie-KI (Wunsch 14.12.) | auf `main` (#60) |
| HL-26 | Durchschlag und Trefferzonen, Tankgewehr (Wunsch 14.12.) | auf `main` (#63) |
| HL-27 | Neue Arten von Toten, Panzerung (Wunsch 14.12.) | geteilt: HL-27a (#61, auf `main` #64), HL-27b (#62, auf `main` #77) |
| HL-28 | Magazine fallen lassen und aufheben (Wunsch 14.12.) | auf `main` (#70, Bündel 1) |
| HL-29 | Hauptmenü und Einstellungen (Wunsch 15.12.) | auf `main` (#91, Bündel 1) |
| HL-30 | Projekt-Übersicht (Wunsch 15.12., Werkzeug) | auf `main` (#123) |
| HL-19 | Abnahme Version 1 | offen |
| HL-50 | Grabenlayout: Frontlinie und Wegenetz (#190, Idee #158, nach FPS-Lastprobe) | offen |
| HL-51 | Grabenlayout: Verbau und Deckung (#191) | offen |
| HL-52 | Grabenlayout: Boden und Feinschliff (#192, Codex) | offen |
| HL-53 | Funde und Währung (#193, Idee #160) | auf `main` (#211) |
| HL-54 | Animationen Spieler (#194, Idee #162) | offen |
| HL-55 | Animationen Tote (Idee #162) | geteilt: HL-55a (#195, Bewegungen, auf `main` #225), HL-55b (#207, Darstellung, Codex), offen |
| HL-56 | Soldat und Skins (#196, Version 2, Idee #163) | offen |
| HL-57 | Kimme und Korn je Modell (#197, Idee #164) | offen |
| HL-58 | Unterstand gestalten und bauen (#198, Version 2, Idee #168) | offen |
| HL-59 | Perks, Waffen, Gegenstände, Munition (#199, Version 2, Idee #169) | offen |
| HL-60 | Drei feste Waffenplätze (#202) | auf `main` (#215, Bündel 8) |
| HL-61 | Bessere Waffenmodelle (#206, Codex) | auf `main` (#213, Bündel 8) |
| HL-62 | Zentrale: Ideentext übernehmen (#208, Codex) | offen, `bereit` |
| HL-63 | Steuerung im Spiel zeigen (#218) | zum Testen (#226, Bündel 9) |
| HL-64 | Upgrades sagen, was sie bringen (#219) | zum Testen (#227, Bündel 9) |
| #38 | Einstellungen-Menü (Wunsch 10.12.) | auf `main` (#40) |

## Letzte Läufe

| Datum | Was |
| --- | --- |
| 2026-12-22 | Chat Maximilian („bündel 8 passt … weiter gehts“): Bündel 8 gemergt; HL-63 → #226, HL-64 → #227, #217 (Variante A) → #223 und #224, Cheat-Menü → #228, Startblick → #229; HL-57 (#197) an Codex. Bündel 9 → PR #230, `npm run check` grün (1466 Tests) |
| 2026-12-22 | Chat S4MW: HL-53 (#193) → PR #211 (Anteile je Fundstelle, Munition in die Reserve, Goldene Taschenuhr, Kiste einmal je Welle; ein Review, Plündern neben der Kiste behoben), `npm run check` grün (1393 Tests), getestet und gemergt. Balance-Bot als Schütze unverändert. Optionaler Browser-Smoke rot wegen Bildrate. Danach HL-55a (#195) → PR #225 (Bewegungen je Art, Füße rutschen kaum, ein Review, `npm run check` grün mit 1455 Tests; Balance-Bot 89/89 % statt 90/89 %), getestet und gemergt |
| 2026-12-22 | Chat Maximilian (abends, „bau was offen ist“, mehrere Agenten): #182 → #214, HL-60 → #215 gebaut; Codex-PR #213 (HL-61) geprüft; Fehlersuche: Ton → #220, Spiellogik #216 → #221, offen #217; Ideen #218, #219; Bestandsaufnahme zur Abnahme in #32; HL-62 (#208) an Codex. Bündel 8 → PR #222, `npm run check` grün (1384 Tests) |
| 2026-12-22 | Chat Maximilian (KI-Zusammenarbeit): #204 geschlossen (doppelt mit #202), `in-arbeit` von #172 entfernt, #182 `bereit`, Konflikt an #185 gemeldet. Neu: HL-61 Waffenmodelle (#206), HL-55b (#207), HL-62 Ideenimport (#208). #206 und #195 freigegeben, Bündel 7 → PR #212. Regel-PR #210 offen (Ideen mit allen KIs, Gemini als Berater, Zweitmeinungen) |
| 2026-12-22 | Bau-Lauf (Claude für @kwe3rtz): Codex-PR #200 (HL-47 Geräusche) geprüft → `geprueft` (`npm run check` grün, 1297 Tests); Bündel 6 geschnürt → PR #201 (#185 HL-45, #187 HL-46, #200 HL-47; zwei Konflikte gelöst: `src/render/index.ts`, `src/sim/index.ts`), `npm run check` grün (1333 Tests), `zum-testen`. Kein weiteres freies Paket für `kwe3rtz` (`bereit` nur noch `codex`) |

Ältere Läufe: `docs/archiv/LAEUFE-2026-12.md`.

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `main` nach HL-03: 393), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
