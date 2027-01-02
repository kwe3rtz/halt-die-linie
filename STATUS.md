# Halt die Linie – Status

**Stand:** 2. Januar 2027 · **Bündel 20 (#322) und HL-88 (#326) auf `main`**; Version 1 wartet auf die Abnahme (#32).

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Bündel 20 auf `main`** (2.1., #322, von Maximilian über die Zentrale freigegeben): HL-90 Schüsse locken die Toten an (#324), HL-89 einheitliche Icons und Schrift (#321), HL-86 Icons (#318), HL-79b Warntöne (#303). HL-89 und HL-90 sind von Maximilian beauftragte Ausnahmen vom Feature-Stopp [M].
- **HL-88 auf `main`** (2.1., #326, von Maximilian im Chat freigegeben): Stopp-Bildschirm mit Feldbericht und klarer Wahl. Ebenso Aufräumen (#325).
- **Wartet auf Maximilians Test:** HL-92 Hauptmenü mit Bild (#331, `geprueft`, von ihm beauftragte Ausnahme vom Feature-Stopp [M]).
- **HL-93 auf `main`** (2.1., #336, von Maximilian im Chat freigegeben): Grabenflinte, Spielregeln. Spitzgeschoss und Ladedrill gelten nicht für sie, das lässt sich später ändern [M]. Aussehen und Ton: HL-94 (#333, Codex, jetzt `bereit`).
- **Browser-Test repariert** (2.1.): Er scheiterte seit Bündel 19 schon beim Pistolenkauf (Nebenwaffe im neuen Unterstand doppelt gefunden), nicht an der Bildrate. Bei rotem „Browser-Smoke und FPS“ immer das Log lesen: Nur „Leistungs- und Speichergrenzen“ ist das bekannte Messrauschen.
- **Bündel 19 auf `main`** (1.1., #319, von Maximilian über die Zentrale freigegeben): HL-87 (#316), HL-83 (#312), HL-79c (#304), HL-79d (#305), HL-84 (#309), HL-85 (#310). Regel-PR #311 ist ebenfalls gemergt.
- **Stopp für neue Features in Version 1** (Maximilian, 29.12.2026): v1 wird ein stabiler Startpunkt für uns, Checkliste in #32. Es kommt nur noch: offene PRs, #277, #281, #282, HL-79 Wellen und Spielgefühl (#288), HL-75 Tempo (#271, Zahlen erst nach #288), HL-80 Link /v1/ (#289), Fehlerbehebungen. Neue Ideen bekommen den Meilenstein „Version 1.1“ oder „Version 2“. **#288 ist entschieden** (29.12., Drehbuch mit Stille und Krise im Nebel, `docs/konzept/hl-79-drehbuch.md`) und in #291 bis #294 geteilt. **Alle vier sind seit 30.12. `bereit`** [M]: zuerst #291 (Claude), darauf im **Stapel-Modus** #292 und #293 (Codex, sobald der PR zu #291 kein Entwurf mehr ist), alle drei in ein Bündel. #294 erst, wenn #291 auf `main` ist.
- **Abnahme Version 1 (#32)** wartet auf Maximilian. Danach werden #299 und #300 (Codex, Zentrale) und #327 (HL-91 Zug-Modus) `bereit`.
- **Angenommen** (2.1., Maximilian „ja“): Schrotflinte (#329) als HL-93 (#332, auf `main`) und HL-94 (#333, Codex, `bereit`); Handgranaten (#328) als HL-95 (#334) und HL-96 (#335, Codex), beide erst nach der Abnahme.
- **Ältere Einträge** (Bündel 1 bis 17, Zentrale, HL-51/53/55a/68): `docs/archiv/STATUS-2026-12.md`.
- **Wartet auf Test durch S4MW:** –
- **Aufgabe für Maximilian:** Zweige `hl-79-drehbuch-konzept`, `hl-79-konzept`, `claude/compassionate-sagan-1akkn7`, `hl-04-grabenspaten`, `einstellungen-menue`, `hl-05-etappe`, `hl-11-gewicht` und `hl-12-grabenkaempfer`, `hl-20-cheats`, `hl-21-hardcore-nachladen`, `hl-22-nahkampf-sold`, `claude/cool-dirac-ruaq2w`, `chore/token-effizienz`, `hl-14-stacheldraht`, `hl-16-lager`, `hl-31-wertsachen`, `hl-30-zentrale`, `codex/66-projektuebersicht`, `buendel-1`, `buendel-16`, `buendel-17`, `buendel-19`, `buendel-20`, `hl-88-stopp`, `hl-93-schrotflinte`, `hl-19-aufraeumen`, `hl-89-einheitlich`, `hl-90-schuss-lockt`, `hl-83-hud`, `hl-84-nahkampf`, `hl-87-unterstand`, `hl-80-link-v1`, `hl-79a-drehbuch`, `codex/277-sammelstueck-icons`, `codex/192-grabenboden`, `codex/281-escape-menue`, `codex/282-inventar`, `buendel-15`, `hl-67-stoff-und-fell`, `codex/256-nahkampfmodelle`, `codex/198-unterstand-hintergrund`, `codex/257-waffenmodelle`, `hl-28-magazine-fallen`, `hl-07-zombie-koerper`, `codex/hl-23`, `codex/hl-29`, `codex/93-distanz`, `codex/102-etappendauer`, `claude/stoic-fermi-gzvdg4`, `hl-13-klettern-zucken`, `claude/cool-pasteur-er4lg5`, `claude/blissful-darwin-0ar6cr`, `claude/awesome-gauss-b4g4jh`, `buendel-4`, `werkzeug-geraeusche`, `geraeusche-fehler`, `geraeusche-2`, `geraeusche-waffen-zurueck`, `zentrale-zeitplan`, `hl-138-sperren`, `hl-137-artillerie`, `buendel-5` bis `buendel-8`, `hl-46-zielen-schwanken`, `zentrale-buendel-feedback`, `codex/171-magazin-flug`, `codex/173-geraeusche`, `codex/206-waffenmodelle`, `fix-182-zeitmess-test`, `hl-60-waffenplaetze`, `fix-173-ton-nachbesserung`, `fix-spiellogik`, `claude/wizardly-hopper-4tr9lk` auf GitHub löschen (Seite „Branches“).
- **Offene Fragen an Maximilian:** –. Bestandsaufnahme zur Abnahme steht in #32.
- **Zu tun für Maximilian:** Prompt der Codex-Automation ersetzen (`docs/KI-PROMPTS.md`), `docs/KI-KONTEXT.md` neu in ChatGPT und Gemini einfügen, Token in der Zentrale hinterlegen. Zweige `regeln-ki-zusammenarbeit`, `zentrale-steuern-ampel`, `zentrale-aktionen` löschen. Die FPS-Lastprobe auf dem Mac ist erledigt (120 FPS, siehe #190), offen ist der Büro-Laptop. Nicht dringend: neuer ElevenLabs-Zugang.
- **Zum Testen (Maximilian):** –
- **Als Nächstes:** Maximilian: Abnahme #32, Test von #331. Claude für @kwe3rtz: nichts `bereit`. Codex: HL-94 (#333); #299, #300 und #327 starten nach der Abnahme. @S4MW: #271 wartet auf Spieleinsätze (Zahlen erst nach dem Wellen-Umbau #288).

## Arbeitsteilung (ab 14.12.2026)

Wer was baut, steht am Issue unter „Assignees“ (siehe `WORKFLOW.md` „Mitbauen“).

| Wer | Bereich | Pakete |
| --- | --- | --- |
| Claude für @S4MW (testet und gibt selbst frei) | Die Toten, Stellung, Plündern | Alles bis HL-51 auf `main`. Offen: HL-75 Tempo und Preise (#271, wartet auf Einsätze) |
| Claude für @kwe3rtz | Waffen | Alles gebaut und auf `main`. Offen: #288 (nur Klammer, HL-79a bis d sind auf `main`), Abnahme #32 |
| Codex | Bilder, **Grafik und Animation für alle** (seit 21.12., [M]) und Pakete mit Label `codex` | Alles gebaut. Nach der Abnahme: HL-81 (#299), HL-82 (#300); Version 2 bei „ja“: Darstellung zu #328 und #329 |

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
| HL-19 | Abnahme Version 1 | offen (#32) |
| HL-50 | Grabenlayout: Frontlinie und Wegenetz (#190, Idee #158, nach FPS-Lastprobe) | auf `main` (#233, Bündel 10) |
| HL-51 | Grabenlayout: Verbau und Deckung (#191) | auf `main` (#265) |
| HL-52 | Grabenlayout: Boden und Feinschliff (#192, Codex) | auf `main` (#273, Bündel 16) |
| HL-53 | Funde und Währung (#193, Idee #160) | auf `main` (#211) |
| HL-54 | Animationen Spieler (#194, Idee #162) | auf `main` (#244, Bündel 12) |
| HL-55 | Animationen Tote (Idee #162) | geteilt: HL-55a (#195, Bewegungen, auf `main` #225), HL-55b (#207, Darstellung, Codex, auf `main` #263) |
| HL-56 | Soldat und Skins (#196, Version 2, Idee #163) | erledigt (#196 geschlossen, Doku #245) |
| HL-57 | Kimme und Korn je Modell (#197, Idee #164) | erledigt (#197 geschlossen) |
| HL-58 | Unterstand gestalten und bauen (#198, Idee #168) | auf `main` (#283, Bündel 15) |
| HL-59 | Perks, Waffen, Gegenstände, Munition (#199, Idee #169) | erledigt (#199 geschlossen) |
| HL-60 | Drei feste Waffenplätze (#202) | auf `main` (#215, Bündel 8) |
| HL-61 | Bessere Waffenmodelle (#206, Codex) | auf `main` (#213, Bündel 8) |
| HL-62 | Zentrale: Ideentext übernehmen (#208, Codex) | auf `main` (#231, Bündel 10) |
| HL-63 | Steuerung im Spiel zeigen (#218) | auf `main` (#226, Bündel 9) |
| HL-64 | Upgrades sagen, was sie bringen (#219) | auf `main` (#227, Bündel 9) |
| HL-65 | Umschalt beim Zielen: ruhig und näher heran (#235) | auf `main` (#238, Bündel 11) |
| HL-66 | Gegenstände bekommen Gestalt (#236) | auf `main` (#239, Bündel 11) |
| HL-67 | Texturen für Stoff und Fell (#241, Codex) | auf `main` (#275, Bündel 15) |
| HL-68 | Zweiter Graben hinter der Linie, Variante C (#242) | auf `main` (#243) |
| #38 | Einstellungen-Menü (Wunsch 10.12.) | auf `main` (#40) |
| HL-69 bis HL-90 | Unterstand, Waffen, Wellen, HUD, Icons u. a. | alle auf `main` (Bündel 12 bis 20), Einzelheiten in den geschlossenen Issues |
| HL-75 | Tempo der Kampagne (#271) | offen, bei @S4MW |
| HL-93 | Grabenflinte, Spielregeln (#332) | auf `main` (#336) |
| HL-91 | Zug-Modus, KIs spielen selbst (#327) | nach der Abnahme |

## Letzte Läufe

| Datum | Was |
| --- | --- |
| 2027-01-02 | Chat Maximilian: Aufräumen für die Abnahme (#325, HL-19), HL-93 Grabenflinte (#336) gebaut, geprüft und gemergt |
| 2027-01-02 | Verwalter (Chat Maximilian): Ideen #328 Handgranaten und #329 Schrotflinte angelegt, `STATUS.md` aufgeräumt (alte Einträge nach `docs/archiv/STATUS-2026-12.md`); Ideen #328 und #329 von Maximilian angenommen, Pakete HL-93 bis HL-96 (#332 bis #335) angelegt |
| 2027-01-01 | Chat Maximilian: Unterstand HL-87 (#316) gebaut, #312 nachgearbeitet, #304 geprüft, „Passt“ an Regel-PRs (#310), #314 und #317 angelegt, Bündel 19 (#319) geschnürt |
| 2027-01-01 | Verwalter: nichts Neues außer #271 – Erinnerung an S4MW (drei Tage ohne Zweig/PR); keine `idee`-, `ablauf`- oder `chatgpt`-Issues offen |
| 2026-12-31 | Chat Maximilian: #303 und #304 geprüft, HL-83 bis HL-85 (#306 bis #308) gebaut, Bündel 18 (#313) geschnürt, Regel-PR #311 geöffnet |

Ältere Läufe: `docs/archiv/LAEUFE-2026-12.md`.

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `main` nach HL-03: 393), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
