# Halt die Linie – Status

**Stand:** 15. Dezember 2026 · HL-26 (#63) auf `main`, HL-14 (#67) auf `main`, HL-28 (#70) und HL-07 (#80) bei Maximilian, HL-27b (#77) auf `main`, HL-16 (#81) auf `main`.

Ein Blick für Menschen und frische Claude-Sitzungen. Ablauf in `WORKFLOW.md`,
Spec in `docs/design.md`, Plan in
`docs/superpowers/plans/2026-12-08-version-1.md`. Der alte Stand (Konzept v0.3,
Ticket-Loop, AP1 bis AP6) steht im Tag `konzept-v0.3`,
die alten Dokumente liegen ab HL-01 unter `docs/archiv/`.

## Jetzt

- **Läuft:** –
- **Bündel 1 sammelt** (`geprueft`): HL-28 (#70), HL-23 (#89, Codex); HL-07 (#80, Kopfhöhe korrigiert 16.12.). Codex: HL-29 (#91 zur Prüfung), HL-30 (#66), Waffen-Bilder (#72), HL-32 Geschoss- und Schadensabfall (#93), Bilder A3–A7 (#94–#98), HL-35 Modell-Tabelle (#102).
- **Wartet auf Test durch Maximilian:** Bündel 1 (spätestens Fr., 18.12.)
- **Wartet auf Test durch S4MW:** –
- **Aufgabe für Maximilian:** Zweige `hl-04-grabenspaten`, `einstellungen-menue`, `hl-05-etappe`, `hl-11-gewicht` und `hl-12-grabenkaempfer`, `hl-20-cheats`, `hl-21-hardcore-nachladen`, `hl-22-nahkampf-sold`, `claude/cool-dirac-ruaq2w`, `chore/token-effizienz`, `hl-14-stacheldraht`, `hl-16-lager` auf GitHub löschen (Seite „Branches“).
- **Ideen zum Bewerten:** –
- **Offene Fragen an Maximilian:** –
- **Als Nächstes:** Claude für @kwe3rtz: HL-24 → HL-17 (HL-23, HL-29, HL-30, HL-32 baut Codex); für @S4MW HL-31 Wertsachen (#82) → HL-13 Klettern (#26) → HL-33 Trefferzonen (#100) → HL-34 Kriecher (#101) (ab HL-13 erst, wenn Bündel 1 auf `main` ist; zugewiesen 16.12.). HL-24 die Vorlagen aus #72 (ChatGPT).

## Arbeitsteilung (ab 14.12.2026)

Wer was baut, steht am Issue unter „Assignees“ (siehe `WORKFLOW.md` „Mitbauen“).

| Wer | Bereich | Pakete |
| --- | --- | --- |
| Claude für @S4MW (testet und gibt selbst frei) | Die Toten, Stellung, Plündern | HL-25, HL-27a (auf `main`) → HL-14 Stacheldraht/Leuchtraketen (#27, auf `main` #67) → HL-15 Plündern (#28, auf `main` #68) → HL-27b (#62, auf `main` #77) → HL-16 Gefundene Ausrüstung und Lager (#29, auf `main` #81) |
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
| HL-07 | Die Toten bekommen Körper | zum Testen (#80) |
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
| 2026-12-16 | Chat Maximilian: HL-07 (#80) Kopfhöhe korrigiert (Brocken kleiner, Schlurfer weniger gebeugt), `geprueft`; #72, #94–#98 `bereit` für Codex |
| 2026-12-16 | Verwalter: Idee #75 („Wertsachen später mehr wert“) von Maximilian mit „ja“ angenommen → Paket HL-31 (#82, größe-S, noch nicht bereit), #75 geschlossen |
| 2026-12-15 | Chat S4MW: Freigabe („Passt“) → #81 (HL-16) gemergt, Issue #29 geschlossen; Zweig `hl-16-lager` muss von Hand gelöscht werden |
| 2026-12-15 | Bau-Lauf S4MW (Chat, `/bauen 29`): HL-16 gebaut – gefundene P08, Dolche und Helme am Stopp anlegen („wirkt zu 75 % einer gekauften“), daheim Lager mit 12 Plätzen: anlegen, instand setzen (bis 90 %), verkaufen; getragene Funde sind beim Tod weg; ein Review, eine Nachbesserung; PR #81 zum Testen; Zweig `hl-16-lager` |
| 2026-12-15 | Bau-Lauf Maximilian (Chat, `/bauen 20`): HL-07 gebaut – Kapseln durch animierte Low-Poly-Tote ersetzt (Schlurfer mit Helm, Läufer im Hemd, Brocken mit Gasmaske; gehen, rennen, schlagen, klettern, zucken, sterben), per Skript erzeugt statt Mixamo; Konzepte aus #71 abgeholt, #71 geschlossen; PR #80 zum Testen (#79 ersetzt); Zweig `hl-07-zombie-koerper`; als Nächstes HL-23 |
| 2026-12-15 | Bau-Lauf S4MW (geplant, Nachmittag): HL-27b gebaut und von S4MW im Chat freigegeben, gemergt (Stahlhelm, Brustplatte, Grabenpanzer; 6 % je Etappe gepanzert, schluckt Schaden je Zone, bremst Durchschlag), PR #77; #67 wartet weiter auf Maximilians Antwort zum Draht; Zweig `hl-27b-gepanzerte-tote` |

Ältere Läufe: `docs/archiv/LAEUFE-2026-12.md`.

## Code in Zahlen

Stand `konzept-v0.3`: rund 8.800 Zeilen in `src/`, 303 Tests (nach #35: 341 Tests, auf `main` nach HL-03: 393), Bundle rund
1,5 MB gzip. TypeScript, Vite, Vitest, Babylon.js 9.23.0.
