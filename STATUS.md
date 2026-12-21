# Halt die Linie – Status

**Stand:** 21. Dezember 2026 · Bündel 4 (#159) auf `main`.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** Codex: HL-38 Hülsen (#132), HL-42 Umgebung mit Texturen aus #143 (#136), #140 Smoke-Test, #141 Feedback-Knopf (alle 18.12. 22:5x angestoßen). #139 Balance-Bot als PR #155 zum Prüfen (`geprueft`).
- **Bündel 4 auf `main`** (21.12., #159): #154 KI-Prompts, #155 Balance-Bot, #156 HL-38 Hülsen, #157 HL-42 Grafik. Rückmeldung zum Grabenlayout in #158.
- **Bündel 3 auf `main`** (20.12., #149): HL-39 Zielen (#145), HL-40 Zombie-KI (#148), HL-44 Treffer ehrlich (#152), HL-37 Farbwähler (#144).
- **Neu zum Prüfen (17.12.):** PR #122 Startfehler/Handy-Hinweis (Rückmeldung eines Testers), fürs nächste Bündel. HL-30 Zentrale (#123) auf `main`: https://kwe3rtz.github.io/halt-die-linie/zentrale/
- **Bündel 1 auf `main`** (17.12., #118): HL-28, HL-23, HL-07, HL-29, HL-32, HL-35, Bilder.
- **Wartet auf Test durch Maximilian:** –
- **Wartet auf Test durch S4MW:** –
- **Aufgabe für Maximilian:** Zweige `hl-04-grabenspaten`, `einstellungen-menue`, `hl-05-etappe`, `hl-11-gewicht` und `hl-12-grabenkaempfer`, `hl-20-cheats`, `hl-21-hardcore-nachladen`, `hl-22-nahkampf-sold`, `claude/cool-dirac-ruaq2w`, `chore/token-effizienz`, `hl-14-stacheldraht`, `hl-16-lager`, `hl-31-wertsachen`, `hl-30-zentrale`, `codex/66-projektuebersicht`, `buendel-1`, `hl-28-magazine-fallen`, `hl-07-zombie-koerper`, `codex/hl-23`, `codex/hl-29`, `codex/93-distanz`, `codex/102-etappendauer`, `claude/stoic-fermi-gzvdg4`, `hl-13-klettern-zucken`, `claude/cool-pasteur-er4lg5`, `claude/blissful-darwin-0ar6cr`, `claude/awesome-gauss-b4g4jh`, `buendel-4`, `werkzeug-geraeusche` auf GitHub löschen (Seite „Branches“).
- **Ideen (21.12., Maximilian):** angenommen, Verwalter macht Pakete: #161 Magazin fliegt raus, #165 Schwanken/Luft anhalten, #166 Geräusche, #167 Toter weicht aus. Erst besprechen: #160 Funde/Währung, #162 Animationen, #163 Skins, #164 Kimme und Korn (nach Modellen), #168 Unterstand, #169 Perks/Waffen/Gegenstände
- **Offene Fragen an Maximilian:** HL-40: Sollen Tote, die nur etwas hören, auch zu deiner Nische kommen (siehe #148)?
- **Als Nächstes:** Claude für @kwe3rtz: Bündel 2 schnüren (#119, #120, #121, #122) und Texturen aus #106 übernehmen; für @S4MW: – (Maximilian muss ein Paket zuweisen).

## Arbeitsteilung (ab 14.12.2026)

Wer was baut, steht am Issue unter „Assignees“ (siehe `WORKFLOW.md` „Mitbauen“).

| Wer | Bereich | Pakete |
| --- | --- | --- |
| Claude für @S4MW (testet und gibt selbst frei) | Die Toten, Stellung, Plündern | HL-25, HL-27a (auf `main`) → HL-14 Stacheldraht/Leuchtraketen (#27, auf `main` #67) → HL-15 Plündern (#28, auf `main` #68) → HL-27b (#62, auf `main` #77) → HL-16 Gefundene Ausrüstung und Lager (#29, auf `main` #81) → HL-13 (#26, auf `main` #124) → HL-33 Trefferzonen (#100, auf `main` #125) → HL-34 Kriecher (#101) → HL-41 Tempo nach Waffe (#135, auf `main` #146) → HL-43 Fäuste (#142, auf `main` #150) → Sperren im Graben (#138) → Artilleriefeuer (#137) |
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
| 2026-12-21 | Chat Maximilian: #170 Werkzeug „Geräusche erzeugen“ (ElevenLabs, Firmen- dann Privatschlüssel) auf `main`; wartet auf Geheimnisse und den ersten Lauf |
| 2026-12-21 | Chat Maximilian: Bündel 4 (#159) freigegeben und gemergt, #154–#157 geschlossen; 10 Ideen als #160–#169 angelegt, #161/#165/#166/#167 mit „ja“ |
| 2026-12-20 | Bau-Lauf (kwe3rtz): keine Freigabe, kein baubares Paket (offene `bereit`-Issues sind `codex` oder bei S4MW). Codex-PRs #156 (HL-38 Hülsen) und #157 (HL-42 Grafik) geprüft (CI grün, keine Sim-Änderung) → `geprueft`; Bündel 4 (#159) geschnürt aus #154, #155, #156, #157, `npm run check` grün (1194 Tests). Offen: FPS-Lastprobe auf dem Mac (#158) |
| 2026-12-19 | Bau-Lauf (kwe3rtz): #139 Balance-Bot → PR #155 (`npm run playtest`, Schütze und Nahkämpfer je 500 Einsätze in ~90 s, `--json`, Test mit Kurzlauf), `npm run check` grün; ohne Freigaben/Rückmeldungen |
| 2026-12-19 | Chat Maximilian: #153 auf `main` – Zentrale mit Passt/Nicht ok/Nachbessern, Labels `freigegeben`/`nacharbeiten`, `docs/KI-PROMPTS.md`; Bilder macht Codex (ChatGPT-Weg ruht); Prüf-Lauf wieder an (19:43); #143 geschlossen |
| 2026-12-18 | Chat Maximilian („Hitboxen überarbeiten“, Variante 1, „anstoßen was offen ist“): Messung – Hüftstreuung HL-39 zu groß (M98 20 m Brust 60 %, P08 23 %), Kapseln 7–12 % zu knapp; HL-44 (#151) → PR #152 (Streuung ⅓, Fadenkreuz öffnet sich, neue Kapseln, Strahlenraster-Test; ein Review, 5 Befunde behoben) in Bündel 3 gemergt; `main` (HL-41, HL-43) ins Bündel geholt, Konflikt HL-39 ↔ HL-43 gelöst; Codex für #132, #136 erneut und #140, #141 neu angestoßen; #139 `bereit` |
| 2026-12-18 | Chat S4MW („Nimm #142“, Rückmeldung „ablegen fehlt“, dann „passt“): HL-43 Nahkampf nur über Platz 3, sonst Fäuste → PR #150 (Taste V weg, Fäuste 15 Schaden/0,6 s/1,2 m, P08 + Dolch sticht weiter, „ablegen“ für Spaten und Dolch im Unterstand), gemergt, #142 geschlossen; Zweig `claude/awesome-gauss-b4g4jh` |

Ältere Läufe: `docs/archiv/LAEUFE-2026-12.md`.

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `main` nach HL-03: 393), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
