# Browser-Smoke und FPS (#140)

## Starten

```sh
npm ci
npx playwright install chromium
npm run test:e2e
```

Unter Linux ggf. `npx playwright install --with-deps chromium`. Der Test baut
zuerst das Spiel und startet die Vite-Vorschau auf Port 4174. Falls der
Browser-Download lokal nicht möglich ist, kann `E2E_CHROMIUM_PFAD` auf ein
kompatibles Chromium-Programm zeigen. In CI wird das Playwright-Chromium genutzt.
Der Browser läuft ohne Fenster, mit SwiftShader (Software-3D) bei 960 × 540 Pixeln.

## Was geprüft wird

- Aufruf mit `?seed=1`, damit Startplatz und Wellen in jedem Lauf gleich sind.
- Hauptmenü → Spielen → Unterstand → In den Graben. Die Pistole wird vorher
  einmal gekauft; die Test-Cheats liefern Sold und Unverwundbarkeit.
- Fünf Schüsse mit dem M98 und fünf mit der P08, jeweils mit nachgewiesener
  Munitionsabnahme, zwei vollständige Nachladevorgänge; Waffenplätze 1, 2 und 3.
- Über die bestehende Lastprobe werden 30 lebende Tote erzeugt. Nach zehn
  Sekunden Aufwärmzeit werden 20 Sekunden lang echte Frame-Abstände gemessen.
  Die mittlere Frame-Zeit darf höchstens 20 % über `richtwert.json` liegen.
- Nach 10 und 60 Sekunden ab Lastprobenbeginn wird der lebende JS-Heap nach
  einer Speicherbereinigung per Chromium-CDP gemessen. Der zweite Wert darf
  maximal 50 % größer sein. Das ist keine GPU- oder Gesamt-RAM-Messung.
- Die Sim muss fortschreiten, die Welle laufen und die Maus gefangen bleiben.
  Konsolenfehler, Seitenfehler und fehlgeschlagene Ladevorgänge schlagen fehl.

Der Test schreibt die Messwerte in die Konsole und als Anhang in
`playwright-report/`. Bei Fehlern gibt es zusätzlich Screenshot und Trace in
`test-results/e2e/`. Der eigene CI-Job ist nicht blockierend; ein roter Test
bleibt im Bericht erkennbar. `npm run check` startet keinen Browser.

## Richtwert

Die Datei enthält den gepoolten Mittelwert zweier initialer Software-3D-
Messungen desselben unveränderten Spielstands (Summe der Zeiten geteilt durch
die Summe der Frame-Intervalle). Die Einzelmessungen bleiben nachvollziehbar. Auf
unterschiedlichen Rechnern kann SwiftShader erheblich schwanken. Nur auf
vergleichbarer Hardware und bei gleichem Browser, gleicher Auflösung und
Lastprobe vergleichen. Einen Richtwert nicht allein deshalb anheben, weil ein
neuer Test fehlschlägt. Reale Performance auf einer Grafikkarte wird separat
im Spiel geprüft.
