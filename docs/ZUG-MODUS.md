# Zug-Modus

Lokaler Testmodus. Das Spiel steht still. Ein Befehl läuft höchstens 2 Sekunden, dann friert es wieder ein.

## Start

Vite wie gewohnt. Dann:

`http://127.0.0.1:5173/?seed=1&zug=1`

Nach **In den Graben** ist die Maus nicht gefangen. Die Pause bleibt aus. Steuerung nur über Befehle.

Im Browser: `window.hdlZug.bereit()`, `window.hdlZug.sicht()`, `window.hdlZug.zug("…")`.

Für die Prüfung: `node tools/zug/sitzung.mjs NAME` und `node tools/zug/befehle.mjs "befehl" …`

## Befehle

- `drehen GRAD [NICKEN]` — links negativ, hoch positiv
- `zielen` / `zielen aus`
- `schiessen`
- `nachladen`
- `laufen vor|zurueck|links|rechts`
- `sprinten vor|zurueck|links|rechts`
- `waffe 1|2|3`
- `e`
- `warten [SEKUNDEN]`
- `stopp` beendet die Sitzung

Jeder Befehl wird in dieselben `InputCommand`-Werte übersetzt wie Maus und Tastatur. Spielregeln und Zahlen bleiben unverändert.

## Was die Sicht zeigt

Leben, Waffe, Munition, Welle, E-Hinweis, HUD-Text, Screenshot.

Töne kann dieser Test nicht hören. Richtungen in `sicht()` sind aus denselben Ortsdaten abgeleitet, die das Spiel für Stereo nutzt. Es stehen keine Weltkoordinaten der Toten in der Sicht. `tonSelbstGehoert` ist immer falsch.

## Grenzen

- Tab öffnet das Inventar auch ohne Mausfang, aber nur über die echte Taste, nicht als Befehl.
- Der Modus misst weder Spaß noch Schwierigkeit.
- Ein zweiter Schuss direkt nach dem ersten geht oft nicht: das M98 repetiert.
- Grüne Lebensbalken naher Toter können das HUD überdecken.
