# HL-79: Das Drehbuch – Umbau der Wellen

Stand 29.12.2026, zu #288. **Von Maximilian im Chat freigegeben.** Die Regeln stehen in `docs/design.md` §5, §6, §13, §14 und §16.1. Hier stehen Gründe, Messung, Töne und Spieltest. Noch nichts gebaut. **[M]** = Entscheidung von Maximilian, **[C]** = Setzung von Claude.

Fassung mit Bildern: <https://claude.ai/artifact/SwkQNKj7Pqb1pah5jQT3eX>

## 1. Die Idee

Jede Etappe läuft nach einem Drehbuch in vier Akten: Kontakt, Seitenwechsel, Zange, Krise. Vor der Krise wird es still, dann zieht Nebel auf. Im Nebel lässt sich die Linie nicht mehr von einer Nische aus halten. Man hört, wo sie kommen, und entscheidet, welche Brüstung man rettet.

## 2. Warum es heute statisch ist

Geprüft auf `main` (Commit 92b1743, `src/` seitdem unverändert):

1. **Man sieht zu weit.** Von Nische 2 aus lässt sich das Vorfeld aller vier Nischen beschießen (West → Ost: 87, 79, 97, 87 %). Bei 22 m Sicht bleiben 87, 79, 97 und 0 %.
2. **Ein Durchbruch kostet nichts.** Er kostet keinen Sold, und die Toten laufen einzeln durch den Graben zum Spieler.
3. **Man hört nicht, wo es brennt.** Der Durchbruch klingt ohne Richtung. Zombie-Laute an der Brüstung enden bei 18 m. Welle 2 bis 4 beginnen ohne Signal.
4. **Eine Seite ist keine Seite.** Ein Trupp vom linken Startplatz zielt nur zu 54 % auf Nische 1 und zu 39 % auf Nische 2. Ein Heulen von links wäre also oft falsch.

## 3. Messung

Zwei Bots mit Startausrüstung, 30 % Fehlschüsse, Spaten im Notfall, 200 Startwerte je Zelle, Sicht 38 m, im Nebel 22 m. Der eine bleibt an Nische 3, der andere läuft im Nebel dorthin, wo er etwas hört und nichts sieht. „Ganze Linie“ = überlebt, und kein Segment war je offen.

| Etappe 1                        | Überstanden (steht) | Ganze Linie: steht | Ganze Linie: wechselt | Erster Toter nah¹ |
| ------------------------------- | ------------------- | ------------------ | --------------------- | ----------------- |
| Heute                           | 99 %                | 72 %               | 70 %                  | 33 s              |
| Nur wechselnde Seiten (ChatGPT) | 100 %               | 64 %               | 63 %                  | –                 |
| Konzept 1 von Gemini            | 94 %                | 25 %               | 22 %                  | –                 |
| Drehbuch, Start wie heute       | 100 %               | 40 %               | 68 %                  | 31 s              |
| **Drehbuch mit Start im Feld**  | **100 %**           | **45 %**           | **61 %**              | **5 s**           |

¹ Bis 15 m an einer Brüstung oder am Spieler, ab Etappenbeginn.

- **Dauer Etappe 1:** 158 s (steht), 146 s (wechselt), heute 148 s.
- **Etappe 3 ist offen.** Überstanden: 96 % (steht) und 93 % (wechselt), heute 91 %. Die ganze Linie hält der wechselnde Bot dort aber seltener: 16 gegen 23 %. Das klärt der Spieltest, zuerst über den Abstand der zwei Stöße.
- **Längste Leere in Etappe 1:** 31 s statt 39 s. Das ist jetzt vor allem die gewollte Stille mit dem Anmarsch danach.
- **Zu viel Sicht hebt die Wirkung auf:** Bei 26 m im Nebel sinkt der Vorteil des Wechselns auf 7 Punkte (ohne Start im Feld, 100 Läufe).
- Unterschiede unter etwa 10 Punkten sind Rauschen. Der Bot erschrickt nicht, verhört sich nicht und verläuft sich nicht. Nicht gemessen: Fund, Sold für die Linie, Flanken als Seite, Reihenfolge von Läufer und Brocken, Leuchtrakete im Nebel, Obergrenze der Stille.

Nachstellen: `hl-79-messung/duell.ts.txt` (Bots) und `hl-79-messung/drehbuch.diff` (Regeln). Beides ist Wegwerf-Code zum Nachmessen, keine Vorlage zum Übernehmen.

## 4. Töne

| Ton                    | Bedeutung                                                    | Stand im Code                                         |
| ---------------------- | ------------------------------------------------------------ | ----------------------------------------------------- |
| Heulen von einer Seite | Dort beginnt ein Stoß                                        | Dateien `tote-schrei` da, bisher nur bis 18 m         |
| Draht rasselt          | Sie hängen im Draht vor dieser Nische (nur mit Stacheldraht) | Datei `stacheldraht` da, wird nirgends abgespielt     |
| Dumpfe Schläge         | Sie reißen an dieser Brüstung                                | Fehlt, lässt sich im Code erzeugen                    |
| Holz bricht            | Brüstung offen                                               | Da, aber ohne Richtung, obwohl das Ereignis sie nennt |
| Wind setzt aus         | Gleich kommt die Krise                                       | Windschleife da                                       |

Neue Tondateien sind nicht nötig. Warntöne müssen auch neben Schüssen und Artillerie zu hören sein.

## 5. Verhältnis zu den früheren Vorschlägen

Die Vorstudie mit den Varianten A bis C liegt auf dem Zweig `hl-79-konzept`. Entschieden ist dieses Dokument.

- **Aus Variante A übernommen [C]:** Aufbau 1 s, erster Trupp steht im Feld. Sähe man ihn vom Feuertritt aus erscheinen, nimmt er den alten Platz hinter dem Erdwall.
- **Statt „sturer“ Tote (Variante B):** Der Stoß zielt zu Beginn auf seine Seite, danach gilt „frei umherziehen“ unverändert.
- **Nebel:** Die Vorstudie riet für Version 1 ab, weil der Spieler bei 12 m blinder wäre als die Toten (18 m). Mit 22 m sieht er weiter als sie. Der Nebel kürzt nur die Weite, nicht die Helligkeit.
- **Leuchtrakete im Nebel [C]:** Sie zeigt Umrisse bis etwa 35 m. Sonst wäre das Upgrade in der Krise wertlos.
- **Nicht übernommen:** Regisseur, Strafe fürs Stehenbleiben, Patrone je Nahkampf-Kill, Stöße zu 4 bis 6 mit fester Wellenzeit von 28 s, Läufer in Etappe 1.
- **Später:** Das Feldtelefon lockt zwei Läufer an (Idee für 1.1).

## 6. Pakete

| Paket         | Wer    | Inhalt                                                                      | Abhängig von |
| ------------- | ------ | --------------------------------------------------------------------------- | ------------ |
| HL-79a (#291) | Claude | Drehbuch in der Sim, Ereignisse für Ton und Nebel, Bot-Profil, Rechenmodell | –            |
| HL-79b (#292) | Codex  | Warntöne mit Richtung, blinkender Brüstungs-Balken                          | HL-79a       |
| HL-79c (#293) | Codex  | Nebel in der Krise                                                          | HL-79a       |
| HL-79d (#294) | Claude | Sold je gehaltenem Segment, Fund des letzten Toten von Welle 3              | HL-79a       |

**HL-79a, b und c kommen in dasselbe Bündel.** Allein ändert das Drehbuch wenig, ohne Töne wirkt es unfair. Damit das geht, bauen b und c auf dem Zweig von a auf. Das ist der Stapel-Modus aus `WORKFLOW.md`, den nur Maximilian ausruft. HL-75 (#271, Preise) stellt die Zahlen erst nach HL-79d ein.

## 7. Spieltest

Zuerst die alte, dann die neue Fassung, je bis Etappe 3. Danach fünf Fragen:

1. Wie oft hast du in der Krise die Nische gewechselt? Ziel: mindestens einmal je Etappe, ohne dass es sich nach Pflicht anfühlt.
2. Woher kam der Tote, der dich erwischt hat? Weiß das jeder Dritte nicht, sind die Töne zu undeutlich.
3. Was hast du in der Stille gemacht? Machen alle dasselbe, ist es keine Entscheidung.
4. Hast du den Fund geholt? Fast nie oder fast immer heißt: Risiko oder Lohn anpassen.
5. Welchen Moment würdest du jemandem erzählen? Fällt keinem etwas ein, ist das Ziel verfehlt.

**Erste Stellschrauben:** Zu schwer → mehr Abstand zwischen den zwei Stößen. Zu blind → Sicht im Nebel auf höchstens 24 m. Alle bleiben stehen → zuerst die Töne prüfen, dann den Sold für die Linie erhöhen.

## 8. Nachmessung mit dem fertigen Drehbuch (HL-79a, 30.12.2026)

Der Linien-Bot (`neuerLinienBot` in `tools/playtest-lauf.ts`, Profile `linie-laeuft` und `linie-steht`) und das Messwerkzeug `tools/duell.ts` sind jetzt Teil des Repos: `npx vite-node tools/duell.ts -- --bot laeuft|steht --etappe 1 --n 200`. Gleiche Saaten ergeben dieselben Zahlen. Der Bot ist wie in Abschnitt 3 (30 % Fehlschüsse, Spaten im Notfall, Sicht 38 m, im Nebel 22 m, Stammplatz Nische 3), läuft nur in der Krise und hört die Ereignisse `stossBeginn` und `segmentSchlag`.

| 200 Saaten                                  | Überstanden     | Ganze Linie   |
| ------------------------------------------- | --------------- | ------------- |
| Etappe 1, bleibt stehen                     | 100 %           | 53,5 %        |
| Etappe 1, läuft zum Geräusch                | 99,5 %          | **66,5 %**    |
| Etappe 3, bleibt stehen                     | 98,5 %          | 26,0 %        |
| Etappe 3, läuft zum Geräusch                | 96,5 %          | 27,5 %        |
| Etappe 3, alter Takt (`main`), gleicher Bot | 81,5 % / 74,0 % | 6,0 % / 7,0 % |

- Das Laufen bringt in Etappe 1 **13 Punkte** (Ziel: mindestens 10). Der Prototyp lag bei 45 gegen 61 %; der Bot hier ist anders gebaut, das Verhältnis passt.
- Etappe 3 wird überstanden: mindestens 96,5 % (Ziel: so oft wie heute, 91 %). Dass der alte Takt hier schlechter aussieht, liegt am Bot: Er sieht im Nebel nur 22 m, den es auf `main` noch nicht gibt, und zählt die Krise trotzdem.
- Die Dauer von Etappe 1 liegt bei rund 155 s (vorher 148 s); `ANMARSCH_FIX_S` ist deshalb von 75 auf 85 gestiegen.
- Offen für den Spieltest wie bisher: Abstand der zwei Stöße in Etappe 3.
