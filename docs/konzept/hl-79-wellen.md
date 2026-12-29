# HL-79: Wellen und Spielgefühl – Konzept

Stand 29.12.2026, zu #288. Nur ein Konzept, nichts davon ist gebaut. **[M]** = Entscheidung von Maximilian, **[C]** = Setzung von Claude.

## 1. Kurz

- **Der Eindruck stimmt, und man kann ihn messen.** In Etappe 1 ist 70 % der Zeit kein Toter näher als 15 m an der Brüstung oder am Spieler. Die längste Leere dauert im Schnitt 45 s, der erste Tote ist nach 34 s nah.
- **Ursache 1, die Leere:** Die nächste Welle wartet auf den letzten Toten und läuft dann noch einmal rund 30 s an.
- **Ursache 2, das Stehenbleiben:** Die Toten kommen dorthin, wo der Spieler steht. Von denen, die beim Schützen-Bot die Brüstung erreichen, landen in Etappe 1 bis 5 zwischen 57 und 95 % an seinem Segment.
- **Empfehlung für Version 1: Variante A.** Sie füllt die Leere, ohne das Spiel im Bot-Test messbar schwerer zu machen. Variante B (Grund zum Laufen) wird das erste Paket in Version 1.1.
- **Ehrlich dazu:** A löst Ursache 1. Ursache 2 löst erst B, und auch B vor allem ab Etappe 3.

## 2. Gemessen: So ist es heute

Bot „Mensch“ (Schütze mit Startausrüstung, siehe Abschnitt 9), 40 Startwerte je Etappe, unverwundbar, damit jede Etappe zu Ende läuft.

| Mittelwerte                                           | E1         | E2        | E3        | E4       | E5       |
| ----------------------------------------------------- | ---------- | --------- | --------- | -------- | -------- |
| Dauer der Etappe                                      | 147 s      | 148 s     | 165 s     | 201 s    | 219 s    |
| Kein Toter bis 15 m an Brüstung **oder** Spieler      | 70 %       | 69 %      | 62 %      | 38 %     | 27 %     |
| Kein Toter bis 15 m am Spieler                        | 90 %       | 91 %      | 86 %      | 58 %     | 41 %     |
| Längste Leere (Schnitt / schlimmster Lauf)            | 45/84      | 38/72     | 37/73     | 28/55    | 24/37    |
| Erster Toter nah nach                                 | 34 s       | 31 s      | 27 s      | 24 s     | 21 s     |
| Kein Ziel in Sicht (bis 38 m)                         | 56 %       | 52 %      | 46 %      | 31 %     | 21 %     |
| Lebende Tote zugleich (Schnitt / Spitze)              | 3/8        | 3/8       | 3/9       | 5/11     | 6/13     |
| Tote, die überhaupt bis zur Brüstung kommen           | 4 %        | 3 %       | 6 %       | 31 %     | 57 %     |
| Ankunft je Segment, West → Ost (Bot steht am dritten) | 31/11/57/0 | 14/3/81/3 | 17/1/82/0 | 5/2/92/1 | 3/1/95/1 |
| Bot bewegt sich                                       | 9 %        | 10 %      | 10 %      | 22 %     | 31 %     |
| Längste Zeit am selben Fleck (3 m)                    | 107 s      | 98 s      | 99 s      | 89 s     | 75 s     |

- **Weg vom Erscheinen bis zur Brüstung:** Ein Zuschauer, der nichts tut, sieht sie im Median nach 29 bis 32 s ankommen (schnellste 10 %: 18 bis 25 s, langsamste 10 %: ab 41 bis 48 s). Die „gut 20 s“ aus #288 sind zu knapp geschätzt.
- **Grabenkämpfer** (Bot nur mit Spaten): In Etappe 1 bis 3 ist 29, 23 und 19 % der Zeit kein Toter nah (Schütze: 70, 69, 62 %), die längste Leere dauert aber auch hier im Schnitt 22 bis 27 s. Er bewegt sich 31 bis 37 % der Zeit.
- **Ohne Unverwundbarkeit** hält der Bot mit Startausrüstung E1 100 %, E2 98 %, E3 95 %, E4 10 %, E5 0 %. Das passt zum Rechenmodell (hält 1 bis 3).
- **Rechenmodell:** Es sagt für Etappe 1 2:27 voraus, gemessen sind es 2:27.

## 3. Was andere Spiele machen

| Spiel               | Belegt                                                                                                                                                                                                                         | Was wir daraus nehmen                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Left 4 Dead [1][2]  | Ein Regisseur schätzt die Anspannung je Spieler. Aufbau, 3 bis 5 s Spitze, Abklingen, 30 bis 45 s Ruhe. Große Pulks alle 90 bis 180 s. Er ändert den Rhythmus, nicht die Schwierigkeit. Besondere Ereignisse kündigt Musik an. | Druck in Stößen, Ruhe mit Absicht, Ansage vor dem Großen                       |
| CoD Zombies [3][4]  | Höchstens 24 zugleich. 2 s zwischen zwei Toten, je Runde 5 % kürzer. **Die nächste Runde wartet, bis alle tot sind**, dann 10 s Pause. Runde 1 hat allein 6 Zombies.                                                           | Kurze Abstände, wachsender Takt. Überlappende Wellen kommen **nicht** von dort |
| Killing Floor 2 [5] | Harte Obergrenze lebender Gegner (allein 12 auf der höchsten Stufe), Gegner kommen in Gruppen                                                                                                                                  | Gruppen statt Einzelner                                                        |
| Vermintide 2 [6][7] | Anspannung steigt durch Kills und Schaden. Neue Horden warten, solange zu viel Bedrohung lebt.                                                                                                                                 | Grenze nach lebenden Toten statt nach Uhr                                      |

- **Zum Stehenbleiben:** Ein Beitrag bei Game Developer hält harte Eingriffe gegen Abwarten für riskant, weil sie eher ärgern [8]. Doom Eternal geht den anderen Weg und belohnt das Vorgehen mit Leben, Rüstung und Munition [9].
- **Zum Regisseur:** Ein weiterer Beitrag warnt, dass der Regisseur nur Feinschliff ist und das Level den Rhythmus tragen muss [10].
- **Güte der Quellen:** [1] und [2] stammen von Valve. [3] ist eine hochgeladene Skriptdatei unklarer Herkunft, [4] bis [7] sind Fan-Seiten und Modder. [8] bis [10] sind Meinungen. Darktide: nichts Brauchbares gefunden.

## 4. Gemini-Vorschläge gegen unser Spiel

| Vorschlag                             | Urteil               | Grund                                                                                                                   |
| ------------------------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Nächste Welle bei 25 % Rest           | **übernehmen**       | Wirkt am stärksten gegen die Leere                                                                                      |
| … und spätestens nach 28 s statt 45 s | **weglassen**        | Macht es schwerer: Mit Konzept 1 hält der Bot E3 nur noch zu 65 % (heute 95 %), E6 mit Vollausbau zu 60 % (heute 100 %) |
| Stöße: 4 Tote, dann 6 s Ruhe          | **ändern**           | Gut, aber in Trupps und mit 8 s Ruhe, sonst zu dicht                                                                    |
| Läufer schon in Etappe 1              | **weglassen**        | Neuer Typ in E2 und E4 ist als sichtbarer Sprung gesetzt [C]                                                            |
| Vorwarnung durch Ton und Licht        | **ändern, 1.1**      | Richtig, aber erst nötig, wenn etwas von woanders kommt (Variante B)                                                    |
| Jeder vierte kommt von der Seite      | **ändern, 1.1**      | Als Eigenschaft der Toten statt als Zuteilung, wegen HL-49 [M]                                                          |
| Nebel mit 12 m Sicht                  | **weglassen für v1** | Gegen „hell genug zum Zielen“ [M]. Die Toten sehen 18 m weit, der Spieler wäre blinder als sie                          |
| Leuchtkugel als Ereignis              | **später prüfen**    | Leuchtraketen sind ein Upgrade [M] und würden entwertet                                                                 |
| Fund als Köder in der Pause           | **gibt es schon**    | 3 Fundstellen je Etappe, meist abseits. Pausen lang genug lassen reicht                                                 |
| Stehenbleiben bestrafen (18 s)        | **weglassen**        | Siehe unten                                                                                                             |
| Patrone für Nahkampf-Kill             | **weglassen**        | Siehe unten                                                                                                             |
| Pause bei wenig Leben oder Munition   | **nur Variante C**   | Gegen „keine Steuerung im Hintergrund“ [M]                                                                              |
| Telefon lockt 2 Läufer an             | **weglassen**        | Kostet schon 150 Sold und den Weg nach hinten                                                                           |

**Stehenbleiben bestrafen? Nein.** Der Kern des Schützen ist Distanz [M], er soll an der Brüstung stehen. Er steht heute im Schnitt bis zu 107 s am selben Fleck, eine Grenze von 18 s würde ihn also ständig treffen. Ein Läufer „in seinen Rücken“ bricht außerdem die Regel, dass Tote nur über die Brüstung kommen [M]. Besser: Woanders passiert etwas, das er nicht ignorieren will.

**Patrone für Nahkampf? Nein.** Nahkampf ist schon belohnt: 3 statt 1 Sold [M], und er lockt nur im Umkreis von 3 m statt 40 m an. Der Schützen-Bot kommt in E1 bis E3 auf 0,5 bis 1,7 Nahkampf-Kills, dem Schützen hilft es also nicht. Der Bot mit Spaten schafft in E1 rund 23, das wäre fast die halbe Reserve der P08 geschenkt. Das weicht die harte Munition [M] genau dort auf, wo sie niemandem fehlt.

## 5. Drei Varianten

### Variante A (klein): „Kein Loch mehr“

**Idee:** Die ersten Toten stehen schon im Niemandsland, und die nächste Welle kommt, sobald die alte fast erledigt ist. Innerhalb der Welle kommen sie in Stößen statt im gleichmäßigen Takt.

| Regel                  | heute                       | neu                                                                                 |
| ---------------------- | --------------------------- | ----------------------------------------------------------------------------------- |
| Aufbau bis Welle 1     | 5 s                         | 1 s                                                                                 |
| Welle 1, erster Trupp  | hinter dem Erdwall (z 61,5) | alte Frontlinie (z 44), rund 20 m vor der Brüstung                                  |
| Welle 2 und 3 beginnen | 4 s nach dem letzten Toten  | 4 s, nachdem höchstens 25 % der Welle leben (mindestens 1)                          |
| Welle 4 beginnt        | 4 s nach dem letzten Toten  | unverändert: Erst alle tot, das ist die Atempause vor dem Finale                    |
| Spätestens             | 45 s                        | unverändert, sonst wird es schwerer                                                 |
| Takt                   | 2,5 s je Toter              | Stoß aus 4 bis 6 Toten in Trupps zu 1 bis 3 (0,8 s je Toter), dann 8 s Ruhe (±25 %) |
| Platz                  | zufällig                    | nie zweimal hintereinander derselbe                                                 |
| Tempo beim Schlurfen   | 60 %                        | 70 %                                                                                |

**Etappe 1 (gerundet aus Bot-Läufen, 114 s statt 147 s):**

| Zeit      | Was passiert                            | Was der Spieler tut                      |
| --------- | --------------------------------------- | ---------------------------------------- |
| 0:00–0:10 | Pfiff, 3 Tote stehen schon im Feld      | Sofort zielen statt warten               |
| 0:10–0:30 | Welle 2: 4 Tote von einem anderen Platz | Seite wechseln, nachladen                |
| 0:30–0:45 | Welle 3: erster Stoß aus 4 bis 6        | Entscheiden, wer zuerst fällt            |
| 0:45–1:05 | Rest von Welle 3, dann wird es still    | Flicken, Kiste, Fund: Hier lohnt der Weg |
| 1:05–1:55 | Welle 4: 10 Tote in zwei Stößen         | Finale                                   |

- **Betroffen:** `src/sim/wave.ts`, `src/data/wirtschaft.ts`, `src/data/wahrnehmung.ts`, ein Startplatz in `src/data/sektor.ts`, `ANMARSCH_FIX_S` in `src/data/rechenmodell.ts`, die Wellen-Tests, `docs/design.md` §5, §6, §16.
- **Aufwand:** S bis M. Der Prototyp waren etwa 40 Zeilen, die Tests kommen dazu.
- **Risiken:** Etappe 1 liegt mit 1:54 knapp unter dem Ziel von 2 bis 2,5 Minuten. Steht der Spieler zu Beginn erhöht, sähe er Tote im Feld erscheinen; dann nimmt der Trupp den alten Platz hinter dem Wall.
- **[M]-Regeln:** Zahl der Toten und Wellen als Takt bleiben. „Außer Sicht am Rand“ (§5, [C]) ändert sich für den ersten Trupp. Das Dauer-Ziel (§4, [M]/[C]) wird knapp unterschritten (Frage 2).

### Variante B (mittel): „Es passiert auch woanders“

**Idee:** Wie A, dazu lassen sich manche Tote nicht vom Spieler ablenken und reißen dort an der Brüstung, wo sie ankommen. Ein Signal sagt vorher an, von welcher Seite der nächste große Stoß kommt.

| Regel                            | Startwert                                                                                                       |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Neue Eigenschaft „stur“          | 35 % der Toten. Draußen lenkt ihn weder Lärm noch Sicht zu einem anderen Grabenteil. Im Graben jagt er wie alle |
| Unbewachte Seite beim Erscheinen | Gewicht +3 statt +1 (`DRUCK_UNBEWACHT`)                                                                         |
| Signal vor einem Stoß ab 4 Toten | 4 s vorher, aus der Richtung des Platzes (Ton, später Licht)                                                    |

- **Etappe 1:** Ablauf wie A. In Welle 3 und 4 zieht ein Teil zur leeren Seite, nach 0:30 ertönt das erste Signal.
- **Was der Spieler tut:** Er hört, dass es links ernst wird, und muss wählen: hinlaufen, von hier aus schießen oder die Sandsäcke opfern.
- **Betroffen:** zusätzlich `src/sim/ki.ts`, `src/sim/wesen.ts`, `src/sim/ereignisse.ts` (neues Ereignis), Ton und Licht in `src/audio`, `src/render`.
- **Aufwand:** M. **Risiken:** Ohne gutes Signal wirkt ein Durchbruch hinten unfair. Mit Vollausbau hält der Bot E6 noch zu 88 % statt 100 %.
- **[M]-Regeln:** HL-49 sagt „keine Steuerung im Hintergrund, keine Nischen-Zuteilung“. „Stur“ hält sich daran, denn der Tote wählt weiter selbst nach seiner Lage, und „Arten mit eigenem Wesen“ ist gewollt [M]. Das stärkere Gewicht dehnt den „leichten Schubs“ (Frage 3).

### Variante C (groß): „Der Graben-Regisseur“

**Idee:** Wie B, dazu misst das Spiel die Anspannung und wählt danach Zeitpunkt, Größe und Seite des nächsten Stoßes. Die vier festen Wellen werden zu einem Bogen aus Aufbau, Spitze und Ruhe.

| Regel                    | Startwert (Schätzung, nicht gemessen)                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------ |
| Anspannung 0 bis 100     | steigt durch Schaden, Tote bis 10 m, offene Segmente; fällt um 5 je Sekunde, wenn nichts nah ist |
| Spitze ab 70             | noch 4 s weiter, dann kein neuer Stoß, bis sie unter 30 fällt                                    |
| Ruhe                     | 10 bis 15 s, höchstens zweimal je Etappe                                                         |
| Zahl der Toten je Etappe | bleibt gleich                                                                                    |

- **Etappe 1:** nicht mehr fest. Etwa 0:00 erster Trupp, 0:20 bis 0:50 Aufbau, 0:50 bis 1:05 Ruhe, 1:05 bis 2:00 zweiter Bogen mit Finale.
- **Was der Spieler tut:** wie B, dazu nutzt er die Ruhe für Kiste, Telefon und Funde.
- **Betroffen:** neue Datei `src/sim/regie.ts`, großer Umbau von `wave.ts`, Munitionskiste (hängt heute am Wellenbeginn), Rechenmodell, HUD.
- **Aufwand:** L. **Risiken:** Schwer abzustimmen. Wer schlecht spielt, bekommt Pausen, das kann sich ausnutzen lassen.
- **[M]-Regeln:** bricht „keine Steuerung im Hintergrund“ (HL-49) und „die Wellen bleiben als Takt“ (HL-40). Nur mit neuer Entscheidung.

## 6. Prototyp: Was A und B messbar ändern

Gleiche Messung wie in Abschnitt 2, 40 Startwerte. Von B sind nur „stur“ und das Gewicht enthalten, nicht das Signal. C ist nicht gemessen.

| Schütze, heute → A → B                      | E1              | E2              | E3              | E5              |
| ------------------------------------------- | --------------- | --------------- | --------------- | --------------- |
| Dauer (s)                                   | 147 → 114 → 117 | 148 → 121 → 121 | 165 → 135 → 140 | 219 → 192 → 204 |
| Längste Leere (s)                           | 45 → 24 → 23    | 38 → 22 → 20    | 37 → 22 → 21    | 24 → 13 → 11    |
| Erster Toter nah nach (s)                   | 34 → 6 → 6      | 31 → 6 → 6      | 27 → 6 → 6      | 21 → 4 → 4      |
| Kein Ziel in Sicht (%)                      | 56 → 43 → 43    | 52 → 41 → 40    | 46 → 34 → 33    | 21 → 14 → 16    |
| Tote an fremdem Segment oder im Graben¹ (%) | 2 → 4 → 7       | 1 → 5 → 8       | 2 → 3 → 13      | 10 → 10 → 44    |

¹ Toter an der Brüstung vor einem anderen Segment als dem des Spielers, oder im Graben über 6 m von ihm entfernt.

| Überleben, heute → A → B | Start E3       | Start E4     | Vollausbau E6    | Vollausbau E8 |
| ------------------------ | -------------- | ------------ | ---------------- | ------------- |
| Bot                      | 95 → 98 → 93 % | 10 → 5 → 5 % | 100 → 100 → 88 % | 18 → 5 → 0 %  |

- **Schlechterer Schütze** (schießt erst ab 25 m statt 38 m): Die längste Leere in E1 sinkt mit A von 32 auf 22 s. Überleben in E3: 73 → 63 → 57 %. Für schwächere Spieler wird es also etwas härter.
- **Grabenkämpfer:** längste Leere in E1 27 → 17 → 17 s, Bewegung 31 → 36 → 43 %.
- **Grenze von A:** Der Schützen-Bot bewegt sich in E1 kaum mehr als heute (9 → 12 %).

**Folgen für Wirtschaft und Modell:** Sold je Etappe bleibt gleich, weil Zahl der Toten und Kill-Sold gleich bleiben. Die Etappen werden kürzer, also gibt es in E1 etwa 29 % mehr Sold je Minute. Die Zahl der Etappen bis zum Vollausbau (21) hängt im Modell nicht an der Dauer. Die Spielzeit sinkt überschlagen von 63 auf etwa 51 Minuten. `ANMARSCH_FIX_S` müsste von 75 auf etwa 42 s. Das Modell kennt die dichtere Folge nicht, deshalb prüft der Bot das Überleben. HL-75 (#271, Preise) erst danach.

## 7. Empfehlung und Pakete

**Version 1: Variante A.** Sie ändert vor allem Zahlen und eine Regel in `wave.ts`, nimmt die Leere etwa zur Hälfte weg und lässt die Schwierigkeit im Bot-Test stehen. B ist der bessere Hebel gegen das Stehenbleiben, braucht aber ein gutes Signal, eine neue KI-Eigenschaft und einen Spieltest. Das ist zu viel für das letzte Paket vor dem Einfrieren.

| Paket  | Wer    | Inhalt                                                                                                                              | Version                  |
| ------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| HL-79a | Claude | Variante A, Rechenmodell, Design, Mess-Werkzeug als `npm run pacing`                                                                | 1                        |
| HL-79b | Codex  | Kurzer Ton zu Beginn der Wellen 2 bis 4, vor dem Finale deutlicher. Das Ereignis `welleStart` gibt es schon, heute tönt nur Welle 1 | 1, kann nachkommen       |
| HL-79c | Claude | Variante B: „stur“, Gewicht, neues Ereignis für das Signal                                                                          | 1.1                      |
| HL-79d | Codex  | Signal mit Richtung (Ton, Lichtschein). Tote, die aus Trichtern aufstehen                                                           | 1.1, mit 79c             |
| offen  | –      | Variante C, Nebelschwaden                                                                                                           | erst nach dem Test von B |

Tote direkt vor der Brüstung erscheinen zu lassen, geht ohne die Aufsteh-Bewegung nicht: Geprüft im 1-m-Raster gibt es näher als die Erdwälle fast keinen Platz, den man von den Feuertritten aus nicht sieht.

## 8. Testplan

**Fragen beim Spielen (Etappe 1 bis 3, zwei Einsätze):**

1. Gab es einen Moment, in dem du gewartet hast und dir langweilig war? In welcher Welle?
2. War die Ruhe vor der letzten Welle eine Atempause oder ein Loch?
3. Hast du gemerkt, dass die Toten in Stößen kommen?
4. Bist du von deiner Stelle weggegangen? Warum?
5. War die letzte Welle spürbar härter als die erste?
6. Wolltest du nach Etappe 1 weiterspielen, und war sie dir zu kurz?

**Automatisch (Bot, 40 Startwerte, Mittelwerte):**

| Zielwert                      | heute            | Ziel                                  |
| ----------------------------- | ---------------- | ------------------------------------- |
| Längste Leere in E1 bis E3    | 37 bis 45 s      | höchstens 25 s                        |
| Erster Toter nah in E1        | 34 s             | höchstens 10 s                        |
| Dauer Etappe 1                | 147 s            | 110 bis 150 s                         |
| Überleben mit Startausrüstung | E3 95 %, E4 10 % | E3 mindestens 90 %, E4 höchstens 20 % |

## 9. So wurde gemessen

- Echte Simulation ohne Grafik, `createSim` mit den Optionen aus `src/app.ts` (Wellen, Streuung, Schwanken an), 30 Schritte je Sekunde, Startwerte 1 bis 40, jede Etappe einzeln über `etappe` gestartet. Startausrüstung, wo nichts anderes steht. Vollausbau = `allesFreigeschaltet` aus `src/cheats.ts`. Der Prototyp lief in einer Kopie des Projekts.
- **„Leer“:** kein lebender Toter bis 15 m (waagerecht) an einer Brüstungslinie oder am Spieler, und keiner im Graben. Gezählt ab Etappenbeginn. **Ankunft:** bis 1,8 m an der Linie oder im Graben.
- **Bot „Mensch“:** steht am dritten Segment auf dem Feuertritt, schießt aus der Hüfte auf den nächsten Toten bis 38 m, lädt leer geschossen nach, holt Munition, wenn alles weg ist, und flickt, wenn nichts lebt. Unter 3,5 m im Graben oder ganz ohne Munition nimmt er den Spaten.
- Er baut auf dem Balance-Bot (#155) auf. Dessen Profil „Gemischt“ hat zwei Lücken: Es erkennt schlagende Tote im Graben nicht und bleibt leer geschossen an der leeren Kiste stehen. Der Balance-Bot schaltet außerdem Streuung und Schwanken nicht ein.
- **Was die Zahlen nicht zeigen:** Der Bot reagiert sofort, erschrickt nie, plündert nicht, telefoniert nicht und wechselt seine Stelle nie freiwillig. „Bewegt sich“ heißt deshalb nur: Er musste. Ob es spannend ist, unfair wirkt oder ruckelt, sagt nur der Spieltest. Einen Grabenkämpfer mit P08 gibt es als Bot nicht. Bei 40 Läufen sind Unterschiede von wenigen Prozentpunkten Zufall.

## 10. Fragen an Maximilian

1. **Variante A für Version 1?** Vorschlag: Ja, B danach in 1.1.
2. **Darf Etappe 1 knapp 2 statt 2,5 Minuten dauern?** Bei gleicher Zahl an Toten heißt weniger Leere immer: kürzer. Vorschlag: Ja.
3. **Dürfen in 1.1 manche Tote „stur“ sein und die leere Seite stärker drücken?** Das dehnt deine Regel aus HL-49. Vorschlag: Ja, als Eigenschaft, nicht als Steuerung.
4. **Kein Bestrafen fürs Stehenbleiben und keine Patrone für Nahkampf?** Vorschlag: Beides weglassen.

## 11. Quellen

Abgerufen am 29.12.2026, gelesen über Zusammenfassungen der Seiten.

1. [Valve, Mike Booth: The AI Systems of Left 4 Dead](https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf)
2. [Valve, GDC 2009: Replayable Cooperative Game Design](https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ReplayableCooperativeGameDesign_Left4Dead.pdf)
3. [Skriptdatei `_zombiemode.gsc` auf Pastebin](https://pastebin.com/049Pqb0B)
4. [The Math of COD Zombies](https://jackhanke.github.io/posts/zombies)
5. [Killing Floor 2, Wiki zu „Controlled Difficulty“](https://w.atwiki.jp/kf2_cd/pages/43.html)
6. [Vermintide 2, Beitrag eines Modders mit Kommentar zur Anspannung](https://r.enesgenc.dev/r/Vermintide/comments/aj9fvx/the_events_of_vermintide_2_and_their_inner)
7. [Vermintide 2: Deconstructing Hordes](https://axebps-redlib.hf.space/r/Vermintide/comments/1e9jtbk/deconstructing_hordes_the_simple_version)
8. [Game Developer: What's wrong with turtles?](https://www.gamedeveloper.com/design/what-s-wrong-with-turtles-)
9. [Game Developer: Pushing „Push Forward“ Combat](https://www.gamedeveloper.com/game-platforms/pushing-push-forward-combat-with-gameplay)
10. [Game Developer: Structure or AI Director?](https://gamedeveloper.com/design/structure-or-ai-director-)
