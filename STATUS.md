# Halt die Linie – Status

**Stand:** 1. Januar 2027 · **Zentrale (#270) und Regeln (#210) auf `main`**; **HL-51 (#265) auf `main`**; **Bündel 12 (#260) auf `main`**; HL-68 (#243) auf `main`.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Bündel 20 auf `main`** (2.1., #322, von Maximilian über die Zentrale freigegeben): HL-90 Schüsse locken die Toten an (#324), HL-89 einheitliche Icons und Schrift (#321), HL-86 Icons (#318), HL-79b Warntöne (#303). HL-89 und HL-90 sind von Maximilian beauftragte Ausnahmen vom Feature-Stopp [M].
- **HL-88 auf `main`** (2.1., #326, von Maximilian im Chat freigegeben): Stopp-Bildschirm mit Feldbericht und klarer Wahl. Ebenso Aufräumen (#325).
- **Wartet auf Maximilians Test:** HL-92 Hauptmenü mit Bild (#331, `geprueft`, von ihm beauftragte Ausnahme vom Feature-Stopp [M]).
- **Browser-Test repariert** (2.1.): Er scheiterte seit Bündel 19 schon beim Pistolenkauf (Nebenwaffe im neuen Unterstand doppelt gefunden), nicht an der Bildrate. Bei rotem „Browser-Smoke und FPS“ immer das Log lesen: Nur „Leistungs- und Speichergrenzen“ ist das bekannte Messrauschen.
- **Bündel 19 auf `main`** (1.1., #319, von Maximilian über die Zentrale freigegeben): HL-87 (#316), HL-83 (#312), HL-79c (#304), HL-79d (#305), HL-84 (#309), HL-85 (#310). Regel-PR #311 ist ebenfalls gemergt.
- **Stopp für neue Features in Version 1** (Maximilian, 29.12.2026): v1 wird ein stabiler Startpunkt für uns, Checkliste in #32. Es kommt nur noch: offene PRs, #277, #281, #282, HL-79 Wellen und Spielgefühl (#288), HL-75 Tempo (#271, Zahlen erst nach #288), HL-80 Link /v1/ (#289), Fehlerbehebungen. Neue Ideen bekommen den Meilenstein „Version 1.1“ oder „Version 2“. **#288 ist entschieden** (29.12., Drehbuch mit Stille und Krise im Nebel, `docs/konzept/hl-79-drehbuch.md`) und in #291 bis #294 geteilt. **Alle vier sind seit 30.12. `bereit`** [M]: zuerst #291 (Claude), darauf im **Stapel-Modus** #292 und #293 (Codex, sobald der PR zu #291 kein Entwurf mehr ist), alle drei in ein Bündel. #294 erst, wenn #291 auf `main` ist.
- **Bündel 17 auf `main`** (31.12., #302, von Maximilian über die Zentrale freigegeben): HL-80 (#301), HL-79a (#298), Sammelstück-Icons (#296). Issues #289, #277, #291 geschlossen. Als Nächstes #292 und #293 (Codex). **HL-79d (#294) ist `geprueft`** (PR #305, 31.12.): Linie gehalten und Fund des Letzten, wartet auf Bündel. `/v1/` wird erst bei der Abnahme (#32) veröffentlicht.
- **HL-80 (#301) `geprueft`** (30.12.): fester Link `/v1/` mit eigenem Spielstand, kommt ins nächste Bündel. Probe: https://kwe3rtz.github.io/halt-die-linie/v1-test/ . Veröffentlicht wird `/v1/` erst bei der Abnahme, Schritte in #32. **FPS-Test:** seit 29.12. mittags in allen Läufen auf `main` rot, je nach Runner etwa 420, 615 oder 775 ms (Grenze 416,5), sagt also gerade nichts über einen PR aus.
- **Bündel 16 auf `main`** (30.12., #297, von Maximilian über die Zentrale freigegeben): #273 Grabenlayout, #286 Escape-Menü, #290 Inventar; Issues #192, #281, #282 geschlossen. **HL-79a (#298) `geprueft`** (30.12.): Drehbuch in der Sim, Bot +13 Punkte beim Laufen; kommt mit #292 und #293 ins nächste Bündel, Codex kann #292 und #293 jetzt auf dem Zweig `hl-79a-drehbuch` bauen (Stapel-Modus).
- **Bündel 15 auf `main`** (30.12., #287, von Maximilian über die Zentrale freigegeben): #274 Nahkampfmodelle, #275 HL-67 Stoff und Fell, #283 HL-58 Erdnische im Unterstand-Menü, #284 HL-71b Waffenmodelle. Issues #198, #256, #257 geschlossen.
- **Zentrale #270 auf `main`** (28.12., von Maximilian freigegeben): Tickets steuern, Ideen reinkippen, Ampel. **Regeln #210 auf `main`**, von Maximilian gemergt; Codex arbeitet im Chat alle freigegebenen Aufgaben nacheinander ab. HL-67 Texturen (#266) auf `main` (von Maximilian freigegeben, noch einzubauen). Bilder aus #267 und #269 geprüft und in #272 übernommen (`geprueft`, #267/#269 ohne Merge geschlossen); Maximilian wählt dort das Konzept für HL-58 (#198). Browser-/FPS-Check am 28.12. rot (420,8 ms bei Grenze 416,5 ms): bekanntes Messrauschen der Runner, siehe #261.
- **Bündel 13 auf `main`** (27.12., #264, von Maximilian freigegeben): FPS-Test nimmt das beste von drei Messfenstern (#262, Fix #261), HL-55b Tote mit runderen Gelenken und weichem Sterben (#263, Codex). Offen für Codex: HL-67 (#241), HL-70 (#247), #253.
- **HL-51 auf `main`** (26.12., #265, von S4MW freigegeben): Verbau aus Bohlen, Flechtwerk und Wellblech, Säcke im Verband, Durchbruch sichtbar. FPS-Check im PR rot (#261); direkter Vergleich mit 30 Toten: gleich schnell wie vorher.
- **Bündel 12 auf `main`** (25.12., #260, von Maximilian freigegeben und gemergt): HL-54 (#244), HL-69 Unterstand-Menü (#252), HL-72 Nahkampf (#255), HL-71 neue Waffen (#258), HL-73 Perks (#259), HL-74 Sammelstücke (#254), HL-56 Doku (#245). Offen: 12 Upgrades statt „8–10“ im Design; FPS-Check rot (#261). Codex-Aufträge #247, #253, #256, #257.
- **HL-68 auf `main`** (24.12., #243, von Maximilian freigegeben): Zweiter Graben, Variante C.
- **Läuft:** Für Codex `bereit`: HL-67 Texturen (#241), HL-70 Unterstand-Bilder (#247), Icons (#253). Der Aufruf per Kommentar in Issues geht seit 23.12. nicht („currently unavailable“), die Aufträge holt die Codex-Automation.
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
- **Aufgabe für Maximilian:** Zweige `hl-79-drehbuch-konzept`, `hl-79-konzept`, `claude/compassionate-sagan-1akkn7`, `hl-04-grabenspaten`, `einstellungen-menue`, `hl-05-etappe`, `hl-11-gewicht` und `hl-12-grabenkaempfer`, `hl-20-cheats`, `hl-21-hardcore-nachladen`, `hl-22-nahkampf-sold`, `claude/cool-dirac-ruaq2w`, `chore/token-effizienz`, `hl-14-stacheldraht`, `hl-16-lager`, `hl-31-wertsachen`, `hl-30-zentrale`, `codex/66-projektuebersicht`, `buendel-1`, `buendel-16`, `buendel-17`, `buendel-19`, `buendel-20`, `hl-88-stopp`, `hl-89-einheitlich`, `hl-90-schuss-lockt`, `hl-83-hud`, `hl-84-nahkampf`, `hl-87-unterstand`, `hl-80-link-v1`, `hl-79a-drehbuch`, `codex/277-sammelstueck-icons`, `codex/192-grabenboden`, `codex/281-escape-menue`, `codex/282-inventar`, `buendel-15`, `hl-67-stoff-und-fell`, `codex/256-nahkampfmodelle`, `codex/198-unterstand-hintergrund`, `codex/257-waffenmodelle`, `hl-28-magazine-fallen`, `hl-07-zombie-koerper`, `codex/hl-23`, `codex/hl-29`, `codex/93-distanz`, `codex/102-etappendauer`, `claude/stoic-fermi-gzvdg4`, `hl-13-klettern-zucken`, `claude/cool-pasteur-er4lg5`, `claude/blissful-darwin-0ar6cr`, `claude/awesome-gauss-b4g4jh`, `buendel-4`, `werkzeug-geraeusche`, `geraeusche-fehler`, `geraeusche-2`, `geraeusche-waffen-zurueck`, `zentrale-zeitplan`, `hl-138-sperren`, `hl-137-artillerie`, `buendel-5` bis `buendel-8`, `hl-46-zielen-schwanken`, `zentrale-buendel-feedback`, `codex/171-magazin-flug`, `codex/173-geraeusche`, `codex/206-waffenmodelle`, `fix-182-zeitmess-test`, `hl-60-waffenplaetze`, `fix-173-ton-nachbesserung`, `fix-spiellogik`, `claude/wizardly-hopper-4tr9lk` auf GitHub löschen (Seite „Branches“).
- **Offene Fragen an Maximilian:** –. Bestandsaufnahme zur Abnahme steht in #32.
- **Zu tun für Maximilian:** Prompt der Codex-Automation ersetzen (`docs/KI-PROMPTS.md`), `docs/KI-KONTEXT.md` neu in ChatGPT und Gemini einfügen, Token in der Zentrale hinterlegen. Zweige `regeln-ki-zusammenarbeit`, `zentrale-steuern-ampel`, `zentrale-aktionen` löschen. Die FPS-Lastprobe auf dem Mac ist erledigt (120 FPS, siehe #190), offen ist der Büro-Laptop. Nicht dringend: neuer ElevenLabs-Zugang.
- **Zum Testen (Maximilian):** –
- **Als Nächstes:** Claude für @kwe3rtz: HL-79d (#294), sobald #291 auf `main` ist; Texturen (#266 auf `main`) und Sammelstück-Icons (#272) sind zum Einbauen da. Nach Konzeptwahl in #272 kann HL-58 (#198) `bereit` werden. HL-52 (#192, Codex) ist seit 28.12. `bereit`.

## Arbeitsteilung (ab 14.12.2026)

Wer was baut, steht am Issue unter „Assignees“ (siehe `WORKFLOW.md` „Mitbauen“).

| Wer | Bereich | Pakete |
| --- | --- | --- |
| 2027-01-01 | Prüf-Lauf: keine Freigabe offen; #318 (Icons, Codex) und #303 (Töne, nachgebessert) geprüft → `geprueft`; kein neues Bündel (Bündel 19 offen, erst 2 neue PRs) |
| Claude für @S4MW (testet und gibt selbst frei) | Die Toten, Stellung, Plündern | HL-25, HL-27a (auf `main`) → HL-14 Stacheldraht/Leuchtraketen (#27, auf `main` #67) → HL-15 Plündern (#28, auf `main` #68) → HL-27b (#62, auf `main` #77) → HL-16 Gefundene Ausrüstung und Lager (#29, auf `main` #81) → HL-13 (#26, auf `main` #124) → HL-33 Trefferzonen (#100, auf `main` #125) → HL-34 Kriecher (#101) → HL-41 Tempo nach Waffe (#135, auf `main` #146) → HL-43 Fäuste (#142, auf `main` #150) → Sperren im Graben (#138) → Artilleriefeuer (#137) → HL-49 Tote ziehen frei umher (#175) → HL-48 Toter mit Kampferfahrung (#174) → HL-53 Funde (#193, zum Testen #211) → HL-55a Bewegungen der Toten (#195) → HL-51 Verbau (#191, auf `main` #265) → HL-75 Tempo und Preise (#271) |
| Claude für @kwe3rtz | Waffen | HL-22 (#50, auf `main`) → HL-26 (#55, auf `main`) → HL-28 (#58) → HL-07 (#20, zum Testen) → HL-23 (#51) → HL-24 (#52) → HL-29 (#65) → HL-30 (#66) → HL-17 (#30) → HL-45 Magazin fliegt raus (#171) → HL-46 Schwanken/Luft anhalten (#172) → #182 Zeitmess-Test → HL-60 Waffenplätze (#202) → **HL-79a Drehbuch (#291)** → HL-80 Link /v1/ (#289, `geprueft` #301) → HL-79d Linie und Fund (#294, erst nach #291 auf `main`) |
| Codex | Bilder, **Grafik und Animation für alle** (seit 21.12., [M]) und Pakete mit Label `codex` | HL-45 (#171), HL-47 (#173) → HL-61 (#206) → HL-57 (#197) → HL-54 (#194) → HL-62 (#208) → HL-55b (#207) → #256 Nahkampfmodelle → HL-71b (#257) |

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
| HL-50 | Grabenlayout: Frontlinie und Wegenetz (#190, Idee #158, nach FPS-Lastprobe) | auf `main` (#233, Bündel 10) |
| HL-51 | Grabenlayout: Verbau und Deckung (#191) | auf `main` (#265) |
| HL-52 | Grabenlayout: Boden und Feinschliff (#192, Codex) | offen |
| HL-53 | Funde und Währung (#193, Idee #160) | auf `main` (#211) |
| HL-54 | Animationen Spieler (#194, Idee #162) | offen |
| HL-55 | Animationen Tote (Idee #162) | geteilt: HL-55a (#195, Bewegungen, auf `main` #225), HL-55b (#207, Darstellung, Codex, auf `main` #263) |
| HL-56 | Soldat und Skins (#196, Version 2, Idee #163) | offen |
| HL-57 | Kimme und Korn je Modell (#197, Idee #164) | offen |
| HL-58 | Unterstand gestalten und bauen (#198, Version 2, Idee #168) | offen |
| HL-59 | Perks, Waffen, Gegenstände, Munition (#199, Version 2, Idee #169) | offen |
| HL-60 | Drei feste Waffenplätze (#202) | auf `main` (#215, Bündel 8) |
| HL-61 | Bessere Waffenmodelle (#206, Codex) | auf `main` (#213, Bündel 8) |
| HL-62 | Zentrale: Ideentext übernehmen (#208, Codex) | auf `main` (#231, Bündel 10) |
| HL-63 | Steuerung im Spiel zeigen (#218) | auf `main` (#226, Bündel 9) |
| HL-64 | Upgrades sagen, was sie bringen (#219) | auf `main` (#227, Bündel 9) |
| HL-65 | Umschalt beim Zielen: ruhig und näher heran (#235) | auf `main` (#238, Bündel 11) |
| HL-66 | Gegenstände bekommen Gestalt (#236) | auf `main` (#239, Bündel 11) |
| HL-67 | Texturen für Stoff und Fell (#241, Codex) | offen, `bereit` |
| HL-68 | Zweiter Graben hinter der Linie, Variante C (#242) | zum Testen (#243) |
| #38 | Einstellungen-Menü (Wunsch 10.12.) | auf `main` (#40) |

## Letzte Läufe

| Datum | Was |
| --- | --- |
| 2027-01-01 | Chat Maximilian: Unterstand HL-87 (#316) gebaut, #312 nachgearbeitet, #304 geprüft, „Passt“ an Regel-PRs (#310), #314 und #317 angelegt, Bündel 19 (#319) geschnürt |
| 2027-01-01 | Verwalter: nichts Neues außer #271 – Erinnerung an S4MW (drei Tage ohne Zweig/PR); keine `idee`-, `ablauf`- oder `chatgpt`-Issues offen |
| 2026-12-31 | Chat Maximilian: #303 und #304 geprüft, HL-83 bis HL-85 (#306 bis #308) gebaut, Bündel 18 (#313) geschnürt, Regel-PR #311 geöffnet |
| 2026-12-30 | Chat Maximilian: HL-81 (#299) bleibt bis zur Abnahme gesperrt; HL-80 (#289) gebaut als #301 (`geprueft`), Probelauf nach `v1-test` erfolgreich |
| 2026-12-30 | Bau-Lauf (Maximilian, „jetzt laufen“): Bündel 15 gemergt (Freigabe über die Zentrale), Bündel 16 (#297) mit #273, #286, #290 geschnürt; HL-79a (#291) gebaut als #298 (`geprueft`), Review: ein Fehler (Krise bei einem Hauptspawnpunkt) behoben |

Ältere Läufe: `docs/archiv/LAEUFE-2026-12.md`.

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `main` nach HL-03: 393), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
