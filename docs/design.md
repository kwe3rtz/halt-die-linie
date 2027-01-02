# Halt die Linie – Design Version 1

**Stand:** 8. Dezember 2026 · **Status:** von Maximilian freigegeben am 8. Dezember 2026 („wir starten und schauen, wie es sich entwickelt“)
**Löst ab:** `KONZEPT.md` (v0.3, wandert nach `docs/archiv/`)
**Quellen:** Projektstand „First Game“ (Richtungs-Interview, 12 Fragen, 8. Dezember 2026), Code auf Branch `arbeitspaket-6`, Rechenmodell `tools/rechenmodell.ts` (Entwurf im Anhang)

**Kennzeichnung:** **[M]** bedeutet „von Maximilian entschieden“. **[C]** bedeutet „Claudes Setzung“: Sie gilt, bis Maximilian oder ein Spieltest sie ändert. Zahlen ohne Kennzeichnung sind Startwerte für das Balancing und werden nach Spieltests nachgezogen.

---

## 1. Absicht und Warum

Halt die Linie ist ein Zombie-Survival im Ersten Weltkrieg. Es läuft im Browser und ist sofort spielbar, so wie krunker.io oder cryzen.io. Übernommen wird das Format, nicht PvP. **[M]**

Version 1 ist ein **Einzelspieler-Spiel, das man von vorn bis hinten spielen kann**. Du rüstest dich im Unterstand aus, hältst im Einsatz Etappe um Etappe einen Grabenabschnitt gegen die Toten und entscheidest nach jeder Etappe: Beute sichern oder vorrücken. Zwischen den Einsätzen kaufst du dauerhafte Upgrades, wie bei Earn to Die. Jedes Upgrade bringt dich ein Stück tiefer. **[M]**

**Warum das Projekt:** Es ist ein Hobby ohne Geldziel. Das eigentliche Ziel ist auszuprobieren, wie weit man mit KI kommt. **[M]** Das erste Halt die Linie stand still, weil die Motivation fehlte, weil Maximilian jede Sitzung selbst anstoßen musste und weil die sichtbaren Sprünge zu klein waren. **[M]** Daraus folgen drei Anforderungen an jedes Arbeitspaket:

- Jedes Paket bringt einen **sichtbaren oder spürbaren Sprung**: neuer Effekt, neues Upgrade, neuer Gegnertyp.
- Der Bau läuft **in der Cloud ohne Anstoßen**. Maximilian testet abends über einen Vorschau-Link und gibt frei.
- Der Kern ist **schlank genug**, dass Version 1 fertig wird.

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele Version 1**

- Kern-Schleife komplett: Unterstand → Einsatz in Etappen → Stopp mit Wahl → zurück oder tiefer → Upgrades kaufen. **[M]**
- Zwei **spürbar verschiedene Spielweisen**: Schütze und Grabenkämpfer. **[M]**
- Bis alles aus Version 1 gekauft ist, vergehen **20 bis 25 gehaltene Etappen** **[M]** (Tempo, am 8. Dezember bestätigt). Laut Modell sind das rund 60 bis 75 Minuten reine Spielzeit (Abschnitt 16). Den ersten Kauf gibt es nach dem ersten Einsatz.
- **Waffengefühl** mit Gegnerreaktion trägt schon auf Kapseln (Reihenfolge der Lebendigkeit, Abschnitt 13). **[M]**
- Läuft mit **60 Bildern pro Sekunde** in Chrome oder Edge auf einem Büro-Laptop mit integrierter Grafik. **[M]**
- Spielstand bleibt erhalten: lokal im Browser. Das Konto über alle Rechner kommt in Version 2 (§22). **[M]**

**Nicht-Ziele Version 1** (kommen später oder nie)

- Koop und Mehrspieler (Version 2). **[M]**
- Mehrere verschiedene Abschnitte, feindliche Soldaten, Gas und Gasmaske, Grabenpanzer, Wandwaffen, Skins. **[M]**/**[C]**
- Handy, Tablet, Gamepad. **[M]**
- Begehbarer Unterstand: In Version 1 ist er ein Menü-Bildschirm. **[M]** Ab HL-58 (Entscheidung 25.12.2026): zuerst ein im Stil des Ersten Weltkriegs gestaltetes Menü (Papier, Stempel, Karten), danach ein Raum im Hintergrund (Waffengestell, Tisch, Kiste) hinter dem Menü; begehbar bleibt er später. Konzeptbilder durch Codex.
- Ranglisten mit anderen Spielern. **[C]**
- Ideen aus Konzept v0.3: Zermürbungs-Uhr, Home-Line, Lagekarte, Kompass, Klassen, Nationen. **[M]**

**Skins und Soldat** **[M]** (HL-56, Entscheidung 25.12.2026): Zuerst nur das Konzept, kein Code, Bau nach Version 1. Offen bleiben, was man anpassen kann (Uniform, Helm, Gesicht, Abzeichen), woher Skins kommen (Rekord, Sold, Sammelstücke) und ob man den Soldaten sieht (Ich-Perspektive zeigt nur Hände und Ärmel; sichtbar erst im umgebauten Unterstand oder im Koop). Skins bleiben eine Belohnung (Abschnitt 22).

**Umfang von HL-59 (Perks, Waffen, Gegenstände, Sammelstücke)** **[M]** (Entscheidung 25.12.2026): In Version 1 kommen neue Waffen, Nahkampfwaffen, Perks und Sammelstücke, je Gruppe ein eigenes Paket. Aufsätze, Munitionsarten und Gegenstände (Verbrauchsgüter) kommen später. Grundlage: `WAFFEN.md` und `BACKLOG.md`.

**Anti-Ziele** (Version 1 ist gescheitert, auch wenn alles technisch läuft, wenn …)

- … sich Treffen nicht befriedigend anfühlt. Upgrades retten kein totes Spielgefühl.
- … ein Spieler stundenlang dieselbe Etappe grinden muss, oder wenn nach 30 Minuten schon alles gekauft ist.
- … eine Spielweise die andere klar schlägt. Dann gibt es nur noch eine Meta.
- … ein Tod den Fortschritt löscht. Upgrades gehen **nie** verloren. **[M]**
- … es auf dem Büro-Laptop ruckelt.
- … Maximilian wieder anstoßen und weiterreichen muss, damit es vorangeht.

## 3. Rahmen

- **Technik:** TypeScript, Vite, Vitest, Babylon.js, so wie bisher. Die CI mit Pages-Deploy bleibt. **[M]**
- **Goldene Regel:** Die Simulation (`src/sim`) ist deterministisch und läuft ohne Babylon. Zeit kommt nur als `dt`, Zufall nur aus dem injizierten `Rng`. Wirtschaft und Fortschritt gehören ebenfalls in die Simulation. **[M]** (bestehend)
- **Repo:** `kwe3rtz/halt-die-linie`. `main` ist immer spielbar, Features laufen auf eigenen Zweigen mit Pull Request und Vorschau-Link über GitHub Pages. **[M]**
- **Eingabe:** nur Maus und Tastatur. **[M]**
- **Grafikstil:** Mid-Poly, also erkennbare Körper mit Gliedmaßen und Gesicht, aber wenig Details. **[M]**
- **Veröffentlichung:** kein itch.io. Vorschau über GitHub Pages, später vielleicht Maximilians eigene Webseite. **[M]**
- **Rhythmus:** Maximilian testet Mo, Di und Do. Rückfragen müssen innerhalb eines Tages beantwortbar sein. **[M]**
- **Cloud-Ablauf** (Wer startet Sitzungen, darf auf ungeprüften Paketen weitergebaut werden, wer merged, Vorschau-Links pro Pull Request): Das regelt `WORKFLOW.md` in Fahrplan-Schritt 4, nicht dieses Dokument. Der Plan muss nur so schneiden, dass jedes Paket allein testbar ist. **[M]**/**[C]**

## 4. Kern-Schleife

```
 ┌──────────── Unterstand (Menü) ────────────┐
 │ Upgrades kaufen · Ausrüsten · Funde         │
 │ instand setzen/verkaufen · Rekord           │
 └───────────────┬─────────────────────────────┘
                 │ „In den Graben“
                 ▼
        Etappe 1 ──► Welle bricht ──► Stopp-Bildschirm
                                         │
                   ┌─────────────────────┴───────────────────┐
           „Zurück in den Unterstand“                  „Vorrücken“
           Sold und Funde gesichert              Verbindungsgraben mit
                   │                             Nachzüglern → Etappe n+1
                   ▼                                         │
               Unterstand ◄──── gefallen: Funde weg, ────────┘
                                halber Einsatz-Sold weg
```

- **Jeder Einsatz beginnt bei Etappe 1.** **[M]** (Wahl A am 8. Dezember) Mit Upgrades mähst du die frühen Etappen schneller weg. Die Welle bricht dann früher, und genau das macht den Fortschritt spürbar.
- **Etappe** = einen Abschnitt halten, bis die Welle bricht. Ziel: 3 bis 4 Minuten an der Leistungsgrenze, 2 bis 2,5 Minuten bei klarer Überlegenheit. **[M]**/**[C]**
- **Stopp** nach jeder Etappe: zurück oder vorrücken. **[M]** Vorrücken bringt mehr Sold pro Etappe und mehr Risiko.
- **Was bleibt und was verloren geht:** **[M]**
  - Gekauftes und Freigeschaltetes bleibt immer.
  - Sold und Funde aus dem Einsatz sind erst sicher, wenn du in den Unterstand zurückkehrst.
  - Wer fällt, verliert alle Funde aus diesem Einsatz und **50 % des in diesem Einsatz verdienten Solds**. **[C]** (Höhe)
- **Rekord** = tiefste gehaltene Etappe. Er wird im Unterstand und auf dem Stopp-Bildschirm angezeigt. **[M]**
- **Abbruch:** Wer den Tab während eines Einsatzes schließt oder neu lädt, gilt als gefallen. Sonst ließe sich der Tod umgehen. Grundlage ist der Einsatzstand vom letzten Stopp-Bildschirm (Abschnitt 15): Funde aus dem Brotbeutel und getragene Funde sind weg, die Hälfte des bis dahin verdienten Einsatz-Solds wird gutgeschrieben. **[C]**

## 5. Der Abschnitt

**Ein einziger, kompakter Grabenabschnitt in Version 1** **[M]**. Vorlage ist der gezähnte Feuergraben aus dem bestehenden Sektor: 4 Feuernischen, Erd-Traversen dazwischen, Laufgang dahinter. Er wird aus dem Baukasten `data/module.ts` gebaut. `data/sektor.ts` wird auf diesen Abschnitt zurückgeschnitten. **[M]**

- **Gebrochener Graben** **[M]** (Entscheidung 23.12.2026, HL-50, Variante B): Der Laufweg knickt sechsmal, man sieht im Graben höchstens etwa 25 m weit (vorher 63). Die vier Nischen springen verschieden weit vor (Innenwand z 24,4 · 25,2 · 23,6 · 24,8), die drei Traversen sind 4,6, 5,5 und 4,0 m dick. Die Brüstungen bleiben 7 m breit. **[C]** Die Form steht als Daten in `src/data/graben.ts`, alles andere ist daraus abgeleitet.
- **Zweiter Graben** **[M]** (Entscheidung 23.12.2026, HL-68, Variante C): Hinter der vorderen Linie liegt ein zweiter Graben (z 7,2…12,4) mit drei Verbindungen nach vorn (West, Mitte, Ost). So gibt es zwei Rundwege: Man kann ausweichen, aber auch von hinten überrascht werden. Munitionskiste und Feldtelefon liegen hinten, ebenso fünf der Fundplätze. Wer nachfüllt, telefoniert oder sucht, lässt die Brüstung allein. **[C]** Alle Gänge sind 2,2 m breit und an drei Stellen versetzt, auch hinten sieht man höchstens etwa 25 m weit. Der Stummel zum nächsten Abschnitt geht hinten ab. Von hinten kommt nichts Neues: Tote gelangen nur über die Brüstung in den Graben. Die Erdinseln zwischen den Gräben sind oben gesperrt (siehe „Nicht betretbare Kronen“). **Wegweiser** aus verwittertem Holz (FRONT, MUNITION, TELEFON) hängen dezent an allen Einmündungen, mit matter Schrift statt leuchtender Tafeln. Laternen stehen vorn neben jeder Einmündung und hinten an der Kiste.
- **Verbau** **[M]** (Entscheidung 21.12.2026, Idee #158, HL-51): Die Grabenwände sind mit Bohlen, Flechtwerk und Wellblech verbaut, davor Stützpfosten, in den schmalen Gängen Stützrahmen mit Balken über Kopf. Die Sandsäcke liegen in drei Lagen im Verband. **[C]** Jede Nische hat ihren eigenen Verbau an der Brustwehr (West → Ost: Flechtwerk, Bohlen, Wellblech, Flechtwerk), daran erkennt man, wo man steht. Die übrigen Wände sind zusammenhängend mit eng liegenden Holzbohlen verbaut; keine wechselnden Metall- und Flechtwerkfelder im Laufgang. Reißen die Toten eine Sandsack-Lage herunter, liegen ihre Säcke auf dem Feuertritt und draußen auf dem Feld, bis der Spieler sie wieder auflegt. Alles nur Optik: Niemand bleibt daran hängen, und die Regeln der Brüstung bleiben, wie sie sind.
- **Grabenboden** **[M]** (Idee #158, HL-52): Unregelmäßige Bohlen, kleine Lücken, Schlammmulden und auslaufende Erdwände lassen den Graben von Hand gegraben und benutzt wirken. **[C]** Die Unebenheiten bleiben nur sichtbar, im Zentimeterbereich; Laufhöhe, Kamera, Kollision und Wege bleiben gleich. Die Schlammschicht wird zusammen mit der statischen Erde gezeichnet.
- **Traversen sind Wege** **[M]** (Entscheidung zu #217, HL-50): Der Spieler springt vom Feuertritt hinauf. Die Toten im Graben klettern ihm nach (1,5 s, dabei verwundbar wie an der Brüstung), schlagen oben zu und lassen sich wieder hinunterfallen. Steht er im Vorfeld, kommen sie über eine Traverse auch dort hinaus. **[C]** Je Traverse vier Kletterstellen (zwei Flanken, zwei hinten), an jeder klettert einer zugleich. Von draußen kommt keiner über die Traversen in den Graben, dafür bleibt die Brüstung.

- **Nacht, Tote** **[M]**. Das Licht muss hell genug sein, um zu zielen (Erkenntnis aus dem Spieltest vom 8. September). Die Leuchtrakete ist ein Upgrade, keine Pflicht. **Nebel in der Krise** **[M]** (Entscheidung 29.12.2026, HL-79): In der letzten Welle jeder Etappe zieht Nebel auf (§6). Er kürzt die Weite, nicht die Helligkeit: Bis etwa 22 m bleibt alles zum Zielen hell genug **[C]**.
- **Vor dem Graben:** ein schmales Niemandsland mit Trichtern, aus dem die Toten in die Nischen anrennen. Spawnpunkte liegen außer Sicht am Rand des Niemandslands. **[C]**
- **Brüstung als Barrikade** **[M]** (ersetzt die Breschen aus `sim/front`):
  - 4 Segmente, eins pro Feuernische, jedes mit **300 Haltepunkten** (Sandsäcke). **[C]**
  - Ein Toter an der Brüstung schlägt mit 20 Punkten pro Sekunde darauf ein. Bei 0 ist das Segment offen, und die Toten klettern in den Graben. Klettern dauert 1,5 s, in dieser Zeit ist der Tote verwundbar. **[C]**
  - **Kampf über die intakte Brüstung** (Prinzip der Barrikaden aus CoD Zombies) **[C]**: Steht der Spieler direkt an einem Segment (höchstens 1,6 m), schlagen die Toten dort über die Brüstung nach ihm statt auf die Sandsäcke. Der Spieler trifft sie mit Nahkampf über die Brüstungskrone hinweg, dabei reicht jede Waffe mindestens 2,2 m (HL-84). Folge: Der Grabenkämpfer arbeitet an den Segmenten entlang, der Schütze im Vorfeld. Brüstung und Stacheldraht helfen beiden Spielweisen.
  - **Instand setzen:** Taste E am Segment halten legt alle 1,2 s eine Sandsack-Lage nach (+60 Punkte). Unter Druck geht das nicht. Dafür gibt es keinen Sold, sonst ließe es sich ausnutzen. **[C]**
  - Zu Beginn jeder Etappe sind alle Segmente wieder voll. **[C]**
- **Sperre im Graben** **[M]** (Idee Maximilian 18.12.2026, #138, „ja, für später“, am 20.12. freigegeben): Einmal pro Etappe ab Etappe 2 stellt der Spieler eine Sperre (Spanischer Reiter bzw. Sandsack-Sperre) quer in den Graben. **B halten** zeigt den Platz vor ihm (grün = passt, rot = kein Platz). Wer 3 s stillsteht, hat sie gebaut. Sie hält 200 Schaden. Die Toten im Graben laufen davor halb so schnell, bleiben an ihr hängen und schlagen sie kaputt (20 Punkte pro Sekunde je Totem, wie an der Brüstung). Wo es geht, gehen sie außen herum, etwa durch eine Nische. Am Ende der Etappe verschwindet sie. Abgrenzung zum Stacheldraht: Der liegt vor der Brüstung und bleibt, die Sperre steht _im_ Graben und ist taktisch. **[C]** Setzungen: Sie reicht von Wand zu Wand (1 bis 3 m breit), ist 0,6 m tief und 1,2 m hoch und steht 1,4 m vor dem Spieler, quer zur Blickrichtung. Der Spieler steigt hinüber, Schüsse gehen hindurch. Wo ein Toter steht oder der Boden nicht eben ist (Stufen, Treppe), lässt sie sich nicht bauen. Ein Toter, der sie nur streift, gleitet vorbei; wer hineingestoßen wird oder hineinklettert, kommt auf der Feindseite heraus. Zahlen in `src/data/sperre.ts`.
- **Artilleriefeuer** **[M]** (Idee Maximilian 18.12.2026, #137, „ja, für später“, am 20.12. freigegeben): Am Knick im Osten des hinteren Grabens hängt ein **Feldtelefon** (HL-68, vorher in der dritten Nische). **E** dort fordert Artillerie an, einmal pro Etappe, für **150 Sold** aus dem Einsatz-Sold. Nach **4 s** schlagen **6 Granaten** im Vorfeld ein, Radius 6 m: Schlurfer und Läufer sind tot, Brocken verlieren 60 % ihrer vollen Lebenspunkte. Keine Granate fällt näher als **8 m** an der Brüstung oder am Spieler, damit man sich nicht selbst trifft. **[C]** Setzungen: Die Granaten kommen im Abstand von 0,4 s, jede auf die dichteste Gruppe draußen (1,5 m Streuung), ohne Ziel irgendwo am Anmarsch. Tote im Graben und Nachzügler trifft sie nicht. Ein Artillerie-Kill zahlt Kill-Sold wie ein Schuss (wie der Draht). Endet die Etappe vorher, fallen die übrigen Granaten aus. Zu wenig Sold: Das Telefon sagt, wie viel fehlt. Zahlen in `src/data/artillerie.ts`.
- **Munitionskiste** im hinteren Graben, gegenüber dem Stummel (HL-68, vorher in der zweiten Nische), füllt die Reserve auf, seit HL-53 nur noch **einmal pro Welle** **[M]** (Gespräch 22.12.2026). Mit Beginn jeder Welle ist sie wieder voll; Auffüllungen sammeln sich nicht an. Danach steht dort „Leer bis zur nächsten Welle“. **[C]** Eine Füllung gilt für alle getragenen Schusswaffen. Ist die Reserve schon voll, verbraucht E sie nicht. Plündern geht an der Kiste vor. Munition über dem Maximum bleibt erhalten.
- **3 Fundstellen pro Etappe** (Leiche, Kiste, Tornister), zufällig verteilt aus festen Kandidaten-Plätzen. Plündern: E 1 s halten, höchstens 1,5 m entfernt. Steht man zugleich an einer Fundstelle und an der Brüstung, geht Plündern vor. Loslassen oder Weggehen setzt die Sekunde zurück. **[C]** Der Ort verrät den Inhalt (HL-53, Abschnitt 10). **[M]** Ab HL-79d liegen zwei davon von Anfang an, die dritte lässt der letzte Tote von Welle 3 fallen, dort, wo er stirbt (§6). **[C]**
- **Vorrücken (Übergang):** Ein Pfiff, dann 20 bis 30 s Weg durch ein kurzes Stück Verbindungsgraben mit 3 bis 5 Nachzüglern (Schlurfer). Danach steht der Spieler im „nächsten“ Abschnitt: dieselbe Geometrie, aber neu gewürfelte Requisiten, Fundstellen und Lichtstimmung. **[C]** Für Version 1 reicht das. Echte neue Abschnitte kommen in Version 2.
- **Nicht betretbare Kronen** **[M]** (Entscheidung 22.12.2026, #217): Auf den Parados, die Erdinseln zwischen den beiden Gräben (HL-68) und die hohen Ruinen im Niemandsland kommt der Spieler nicht, dort käme kein Toter hin. Eine unsichtbare Sperre hält ihn ab, Schüsse und Blicke gehen hindurch. Die Traversen waren bis HL-50 ebenso gesperrt. **[C]** Ins Vorfeld und zurück geht es aus jeder Nische mit einem Sprung über das eigene Brüstungs-Segment.
- Aus dem alten Sektor fallen weg: Home-Line, Hinterland und Verbindungsgräben als begehbare Zonen, Lagekarte, Kompass. **[M]**

## 6. Gegner

**Verhalten** **[M]** (Gespräch 14.12.2026): Die Toten sind keine Bots, die zur Brüstung laufen. Vorbild ist **CoD Zombies**: dynamische Wellen, die übers Schlachtfeld anrennen, nicht herumstehende Tote wie in DayZ. Es soll **schon relativ schwer** sein und in höheren Etappen mit vielen Toten wirklich drücken.

- **Im Graben jagen oder streifen:** Wer drin ist, jagt den Spieler, solange er ihn wahrnimmt, über den ganzen Graben und um die Traversen herum. Verliert er ihn, streift er den Graben entlang, bis er ihn wieder sieht, hört oder riecht. Tote im Graben reißen die Brüstung nicht von innen auf. **[M]**
- **Wahrnehmung:** Sicht (mit Licht), Gehör und Geruch. Schüsse locken an, die Reichweite hängt von der Waffe ab. Nahkampf ist leise, aber nicht stumm. **[M]** Startwerte **[C]**: M98 etwa 40 m, P08 25 m, Sprinten 8 m, Gehen 4 m, Nahkampf 3 m.
- **Schleichen** **[M]**: Eine Schleichtaste macht langsam und fast lautlos, für Spieler, die auf Stealth gehen wollen.
- **Umsetzung HL-25** **[C]**: Schleichen auf Taste C, halbes Gehtempo, Schritte 1 m hörbar, geht vor dem Sprint. Sicht 18 m in einem Blickwinkel von 140°, nur mit freier Sichtlinie (die Traversen verdecken). Geruch 2,5 m rundum, auch durch Wände. Nach dem letzten Wahrnehmen jagt ein Toter noch 5 s zur letzten bekannten Stelle, danach streift er zu zufälligen Stellen im Graben. Alle Reichweiten wachsen je Etappe um 8 %. Druck: Gewicht je Nische `1 + 1 (unbewacht, über 10 m vom Spieler) + 2 × Schaden-Anteil`. Ein Trupp aus 3 Toten geht zur Nische am weitesten vom Spieler, Chance 6 % je Spawn, +2 % je Etappe, höchstens 20 %. Gedränge: Wer auf einen anderen aufläuft, schiebt ihn mit der Hälfte seines Tempos vor sich her. Zahlen in `src/data/wahrnehmung.ts`.
- **Suchen im verwinkelten Graben** (HL-50) **[C]**: Verliert ein Toter die Fährte unterwegs, sieht er zuerst an der letzten bekannten Stelle nach und streift erst dann. Wer 40 s vergeblich gestreift ist, sucht als Nächstes dort, wo der Spieler ist; ist der auf einer Traverse oder im Vorfeld, folgt er ihm bis zu 45 s. Draußen gehen Jagende einer Spur im Vorfeld ebenfalls bis zu 45 s nach. So bleibt auch ein stiller Spieler nirgends auf Dauer unbehelligt. Zahlen in `src/data/wahrnehmung.ts`.
- **Den Weg abschneiden** **[M]** (HL-68): Im Graben mit seinen zwei Rundwegen laufen die Jagenden nicht nur als Schlange hinterher. **[C]** Von je drei Jagenden geht einer außen herum und kommt dem Spieler von der anderen Seite entgegen, höchstens drei zugleich und höchstens 70 m weit; es sind die hintersten der Schlange. Sie gehen zur zuletzt bekannten Stelle und verlieren die Spur dabei bis zu 30 s nicht. Im Graben zählt der kürzeste Weg nach Metern. Die Toten suchen auch im hinteren Graben und im Stummel. Zahlen in `src/data/wahrnehmung.ts`.
- **Zombie-KI im Niemandsland** **[M]** (Wunsch 18.12.2026, HL-40, „passt erstmal so, wir schauen beim Test“): Die Toten haben einen Ablauf statt eines Stroms zum Graben. Jeder ist in einem von vier Zuständen: **Schlurfen** (nichts bemerkt: langsam, grob Richtung Graben, bleibt ab und zu stehen und dreht sich um), **Aufmerksam** (hat etwas gehört: kommt zügig und ohne Pausen; im Graben: sucht ihn ab), **Jagen** (hat den Spieler gesehen oder gerochen und geht direkt auf ihn zu; ruft dabei die anderen in 10 m Umkreis mit), **Belagern** (an der Brüstung, beim Klettern oder im Graben am Spieler). Verliert er ihn, geht er nach dem Gedächtnis (5 s × Aggression) zurück: draußen ins Schlurfen, im Graben ins Absuchen. Wer jagt, wechselt zur Nische am Spieler. Steht der Spieler selbst im Vorfeld, geht er bei freier Sicht direkt auf ihn zu (#217). Seit HL-49 (siehe „Frei umherziehen“) hat keiner mehr eine feste Nische: Wer etwas gehört hat, geht zum Grabenteil am Geräusch; wer den Spieler verliert, schlurft von dort aus zum Grabenteil vor ihm weiter. Sie kommen vom feindlichen Graben einzeln oder in kleinen Trupps zu 1 bis 3 nebeneinander, ein Trupp geht geschlossen zur selben Nische; ab Etappe 3 kommt ein Trupp mit 10 % Chance aus den Ecken der Feindseite (x ±30, hinter eigenen Erdwällen außer Sicht) über die Flanken-Trichter. Die Wellen bleiben als Takt, die Zahl der Toten je Etappe bleibt gleich. **[C]** Werte: Schlurfen 60 % Tempo, Pause mit Chance 12 % je Sekunde für 1 bis 2,5 s, Aufmerksam 100 %, Jagen wie im Graben (nach Aggression). Sicht, Gehör und Geruch wie in HL-25, jetzt auch draußen. Im Cheat-Menü (Ü) zeigt „Was die Toten denken“ über jedem Toten eine Farbe (grau schlurft, gelb aufmerksam, rot jagt, orange belagert). Zahlen in `src/data/wahrnehmung.ts`. Noch nicht drin: Tote, die an Leichen hocken.
- **Der Veteran** **[M]** (Idee #167, angenommen 21.12.2026, HL-48): Ein seltener Toter mit Kampferfahrung, in dem noch etwas Mensch steckt – ein gruseliges Easter Egg. Hat der Spieler ihn lange **gezielt** im Visier, bleibt er kurz stehen und schaut her (das Zeichen, damit es fair wirkt). Drückt der Spieler dann ab, duckt er sich oder macht einen Seitschritt, und der Schuss geht vorbei. Das passiert höchstens ein- bis zweimal, danach ist er normal treffbar. Aus der Hüfte weicht er nie aus. **[C]** Werte: ab Etappe 3, 2 % je neuem Toten (etwa jede zweite Etappe einer), weicht 1- oder 2-mal aus (gewürfelt); das Visier zählt, wenn das Fadenkreuz höchstens 0,6 m neben seiner Brust liegt und nichts dazwischen ist; Zeichen nach 1,5 s Zielen (0,6 s stehen und herschauen), Ausweichen ab 2 s; Seitschritt 1,1 m in 0,3 s quer zum Spieler, Ducken 0,75 m tief für 0,7 s. Im Cheat-Menü (Ü) schickt „Veteran schicken“ sofort einen, gut sichtbar 18 m vor der Brüstung auf Höhe des Spielers; bei „Was die Toten denken“ trägt ein Veteran eine lila Marke. Zahlen in `src/data/veteran.ts`.
- **Frei umherziehen** **[M]** (Entscheidung 21.12.2026, HL-49, ersetzt „Druck verteilen“ aus HL-25): Die Toten sollen umherziehen statt festen Bahnen zu folgen. Es gibt keine Steuerung im Hintergrund und keine Nischen-Zuteilung mehr. Jeder sucht sich den Grabenteil aus seiner Lage: meist den nächsten, von weit draußen mit mehr Streuung, sodass auch die Nachbarn drankommen. Hört er etwas, wird er aufmerksam; nur wer in der inneren Hälfte der Hörweite steht (beim M98 20 m), geht zur Stelle des Geräuschs, die übrigen werden zügig, behalten aber ihren Weg (Test S4MW 21.12.: sonst liefen nach einem Schuss alle zum Spieler) – für Schüsse seit HL-90 anders, siehe „Schüsse locken an“; sieht oder riecht er den Spieler, jagt er; verliert er ihn, schlurft er von dort aus weiter. Ein Trupp geht geschlossen zum Ziel seines ersten. Übrig bleibt nur ein leichter Schubs beim Erscheinen: Spawnplätze vor der unbewachten Seite (seitlich über 10 m vom Spieler) oder vor einem beschädigten Segment kommen etwas häufiger dran; die Trupps über die Flanken ab Etappe 3 bleiben. **[C]** Werte: Streuung 4 m (ein Grabenteil, der d m weiter weg ist, hat das Gewicht e^(−d/4)); Gewicht eines Spawnplatzes 1 + 1 (unbewacht) + bis 2 (Schaden eines Segments bis 12 m seitlich davor). Zahlen in `src/data/wahrnehmung.ts`. **Gelockert** **[M]** (Entscheidung 29.12.2026, HL-79): Das Drehbuch legt für jeden Stoß die Startseite und das erste Ziel fest. Danach ziehen die Toten frei umher wie bisher. Der Schubs beim Erscheinen entfällt damit.
- **Schüsse locken an** **[M]** (Entscheidung 2.1.2027, HL-90, ändert HL-49): Wer einen Schuss hört, stockt kurz und dreht sich sichtbar hin. Etwa zwei Drittel der Trupps gehen dann zu dem Grabenteil, an dem geschossen wurde, nicht zum Spieler selbst. So kann er sie weglocken und die Seite wechseln. Die übrigen Trupps sind stur: Sie werden nur zügig und behalten ihren Weg, damit nicht alle beim Spieler landen. Pistolen locken weniger weit als Gewehre, Nahkampf fast gar nicht. Wer angelockt ist, bleibt dabei, auch wenn er den Schuss vergisst. **[C]** Stur ist ein Trupp für immer (Chance 1/3). Stocken 0,4 bis 0,9 s, nur beim ersten Schuss. Wer schon höchstens 20 m vor seinem Grabenteil steht, lässt sich nicht mehr weglocken. Aus der inneren Hälfte der Hörweite kommen alle, auch Sture. Gemessen mit dem Linien-Bot, Etappe 1: Von den Toten mit anderem Ziel drehen 51 % statt 2 % zum Schuss ab. Die Linie bleibt ganz in 67 % (läuft) und 57 % (steht) der Läufe, vorher 65 % und 50 %. Ohne die 20-m-Grenze wären es 73 % und 72 %, Stehenbleiben lohnte sich also genauso.
- **Gedränge:** Die Toten schieben sich gegenseitig, stauen sich in engen Gängen und an offenen Segmenten, und die hinteren drücken nach. **[M]**
- **Arten mit eigenem Wesen** **[M]**: Neben dem Typ (Schlurfer, Läufer, Brocken) bekommt jeder Tote gewürfelte Eigenschaften: mehr oder weniger aggressiv, feinere Sinne (manche riechen den Spieler schon auf 30 m) und Panzerung (siehe unten). So fühlt sich jede Welle anders an.
- **Umsetzung HL-27a** **[C]**: Jeder Tote würfelt beim Spawn drei Eigenschaften aus einem eigenen Zufallsstrom. **Aggression** 0,7 bis 1,4: so viel länger jagt er der Fährte nach (Gedächtnis 5 s × Aggression, also 3,5 bis 7 s), und beim Jagen läuft er um `0,25 × (Aggression − 1)` schneller oder langsamer (−7,5 % bis +10 %). **Sinne** 0,8 bis 1,25 als Faktor auf Sicht- und Lärm-Reichweite. **Feine Nase**: 8 % der Toten riechen den Spieler auf 30 m statt 2,5 m, auch durch Wände. Alles wirkt nur im Graben, das Rechenmodell bleibt unverändert. Zahlen in `src/data/wahrnehmung.ts`.
- **Gepanzerte Tote** **[M]**: Manche tragen, was damals da war, zum Beispiel Metallstücke aus einem zerschossenen Tank, Stahlhelm, Grabenpanzer oder Brustplatten. Panzerung schluckt Schaden je Trefferzone und bremst den Durchschlag (§8). Sie wird dynamisch gewürfelt und nimmt mit der Etappe zu. **[C]**

Version 1 hat drei Typen von Toten. Sie übernehmen die Werte der drei bestehenden Varianten in `data/gegner.ts` und bekommen nur Nacht-Namen und -Verhalten (Nahkampf, kein Fernkampf). **[C]**

| Typ           | HP (Etappe 1) | Tempo         | Schaden pro Treffer | ab Etappe | Gewicht in der Mischung |
| ------------- | ------------- | ------------- | ------------------- | --------- | ----------------------- |
| **Schlurfer** | 100           | 1,0 × 2,6 m/s | 10                  | 1         | 60                      |
| **Läufer**    | 60            | 1,5 ×         | 7                   | 2         | 25                      |
| **Brocken**   | 180           | 0,65 ×        | 16                  | 4         | 15                      |

- Ein neuer Typ in Etappe 2 und 4 ist selbst ein sichtbarer Sprung. **[C]**
- Ein Nahkampfschlag kommt alle 1,1 s, so wie bisher. Er trifft nur, wenn der Höhenunterschied höchstens **2,2 m** beträgt (#217): vom Laufgang bis auf den Feuertritt, nicht bis auf eine Krone. **[C]** (`SCHLAG_HOEHE_M` in `src/data/gegner.ts`)
- **Kopf** ist eine eigene Trefferzone. Kopftreffer mit Schusswaffen machen **×2 Schaden** und haben einen eigenen Effekt. **[M]**/**[C]**
- **HP-Faktor je Etappe:** `1 + 0,20 × (n − 1)`. Im Code bisher je Welle +12 %, jetzt je Etappe +20 %. **[C]**
- Feindliche Soldaten, Gas-Tote und weitere Typen kommen später. **[M]**

**Wellen innerhalb einer Etappe: das Drehbuch** **[M]** (Entscheidung 29.12.2026, HL-79), alle Werte **[C]**. Gründe, Messung und Töne: `docs/konzept/hl-79-drehbuch.md`. Das Drehbuch läuft seit HL-79a (#291) in der Sim; Töne und Nebel folgen mit HL-79b und HL-79c, der Sold für die Linie mit HL-79d.

- **Ziel:** Stehenbleiben darf nicht die beste Taktik sein. Der Spieler hört, wo sie kommen, und entscheidet, welche Brüstung er rettet. Fair ist, was er hätte hören können: kein Angriff ohne Ton, kein Ton ohne Ursache.
- Gegner pro Etappe: `G(n) = 24 + 6 × (n − 1)`. Sie kommen in 4 Wellen mit 15 / 20 / 30 / 35 % der Gegner, in Trupps zu 1 bis 3, 2,5 s je Toter (±25 % Streuung).
- **Stoß** = Trupps, die nacheinander von derselben Seite kommen (links, Mitte, rechts; ab Etappe 3 auch die Flanken). Die Seite wird gewürfelt, nie zweimal dieselbe nacheinander. Das erste Ziel ist die Nische, die seitlich am nächsten liegt. Ein Heulen aus dieser Richtung kündigt jeden Stoß an.
- **Welle 1, Kontakt:** ein Stoß. Der erste Trupp steht nach 1 s schon im Feld, rund 20 m vor der Brüstung.
- **Welle 2, Seitenwechsel:** ein Stoß von einer anderen Seite. Welle 2 und 3 beginnen, sobald alle Toten der vorigen Welle erschienen sind und höchstens einer noch lebt, spätestens 45 s nach deren Beginn.
- **Welle 3, Zange:** zwei Stöße von beiden Außenseiten, 5 s versetzt.
- **Stille:** 10 s, sobald Welle 3 tot ist, spätestens 65 s nach ihrem Beginn. Der Wind setzt aus, Nebel zieht auf (6 s). Die Zeit reicht für ein oder zwei Dinge: Munition, Flicken oder den Fund des letzten Toten.
- **Welle 4, Krise im Nebel:** zwei Stöße mit je der Hälfte der Toten von zwei verschiedenen Seiten, Umrisse nur bis etwa 22 m. Der zweite beginnt, wenn vom ersten höchstens einer lebt, frühestens nach 4 s, spätestens nach 30 s (jeweils nach dem letzten Spawn des ersten). **[C]** Kommt der erste von einer Außenseite, kommt der zweite von der gegenüber, kommt er aus der Mitte, kommt der zweite von einer Außenseite (so wurde gemessen). Eine Leuchtrakete zeigt Umrisse auch im Nebel bis etwa 35 m.
- **Spätere Etappen:** ab 2 kommen Läufer im zweiten Stoß der Krise, Welle 2 und 3 können tauschen. Ab 4 führt ein Brocken den ersten Stoß der Krise an.
- **Linie gehalten:** Jedes Brüstungs-Segment, das in der Etappe nie offen war, zahlt 10 % des Etappen-Grundsolds (§16.1). Flicken holt den Sold nicht zurück.
- **„Die Welle bricht“**, wenn die 4. Welle komplett tot ist. Dann reißt der Nebel auf, das Signalhorn ertönt, und der Stopp-Bildschirm erscheint.
- Kein Regisseur: Das Drehbuch reagiert nicht auf Leben, Munition oder Standort des Spielers. Gleicher Startwert, gleicher Ablauf.
- Die Zermürbungs-Uhr fällt weg. **[M]**

## 7. Der Mann

- **Lebenspunkte:** 100. Im Kampf gibt es keine Selbstheilung. Am Stopp-Bildschirm kommt eine **Atempause** dazu: +30 LP, höchstens bis 100. **[C]**
- **Bewegung:** Gehen 4,5 m/s, Sprint 7,0 m/s, Sprung wie bisher (`sim/player`).
- **Ausdauer:** Sprint geht 6 s, Erholung in 4 s. Die Ausdauer läuft bei Gewicht schneller ab (siehe unten). **[C]**
- **Gewicht** **[M]** (bremst, damit die Spielweisen sich unterscheiden):
  - Tempo-Faktor = `clamp(1,10 − 0,03 × Gewicht in kg, 0,80, 1,10)`. Er gilt für Gehen und Sprint. **[C]**
  - Der Ausdauerverbrauch steigt um 4 % pro kg über 3 kg. **[C]**
  - Gewichte: M98 4,1 kg · P08 0,9 kg · Grabenspaten 1,4 kg · Grabendolch 0,3 kg · Grabenkeule 1,8 kg · Geschärfter Spaten 1,4 kg · Stahlhelm 1,3 kg. **[C]**
  - Beispiele: Start (M98 und Spaten) 5,5 kg ergibt 0,94. Schütze voll (M98, P08, Dolch, Helm) 6,6 kg ergibt 0,90. Grabenkämpfer (P08, Dolch, Helm) 2,5 kg ergibt 1,03.
  - Der schnellste Läufer (bis 4,5 m/s) holt einen gehenden Schützen (4,05 m/s) ein, einen sprintenden aber nicht. Das ist gewollt, denn Gewicht hat einen Preis. **[C]**
  - **Hand-Faktor** (HL-41, Wunsch 18.12.2026) **[M]**: Was man in der Hand hat, bremst zusätzlich. Er wird mit dem Tempo-Faktor malgenommen und gilt für Gehen und Sprint, ein Waffenwechsel wirkt sofort. Nahkampfwaffe (auch die Fäuste bei leerem Platz) ×1,08 · P08 ×1,00 · Langwaffe ×0,92. **[C]** Beispiel Start (5,5 kg): mit Spaten 1,01, mit M98 0,86. Zahlen in `src/data/mann.ts` (`HAND_TEMPO`).
  - Der Unterstand zeigt neben dem Gewicht das Tempo je Hand, z. B. „Gewicht 5,5 kg · Tempo mit Spaten 1,01 / M98 0,86“.

## 8. Waffen

| Waffe                                          | Platz      | Schaden | Takt                              | Magazin / Nachladen             | Reserve | Besonderes                                                                                                                                    |
| ---------------------------------------------- | ---------- | ------- | --------------------------------- | ------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Langgewehr M98** (Start)                     | Langwaffe  | 85      | 50 Schuss/min inkl. Kammerstängel | 5 / Ladestreifen 1,6 s          | 45      | sehr präzise; bewusst langsam als Lernkurve **[M]**                                                                                           |
| **Pistole P08** (Kauf)                         | Nebenwaffe | 34      | Halbauto, höchstens 3 Schuss/s    | 8 / Magazin 1,6 s               | 48      | schnell ziehen                                                                                                                                |
| **Enfeld-Kurzgewehr Mk III** (Kauf)            | Langwaffe  | 74      | 58 Schuss/min                     | 10 / zwei Ladestreifen je 1,6 s | 50      | mehr Schuss am Stück, dafür langes Nachladen; zu früh geladen fallen bis zu 9 Patronen heraus (HL-71) **[C]**                                 |
| **Karabiner M98** (Kauf)                       | Langwaffe  | 80      | 54 Schuss/min                     | 5 / Ladestreifen 1,6 s          | 45      | handlich: in 0,4 s gezogen, Hand-Faktor 0,98 statt 0,92; voller Schaden nur bis 35 m, streut mehr (HL-71) **[C]**                             |
| **Webbley-Revolver Mk VI** (Kauf)              | Nebenwaffe | 58      | Halbauto, 130 Schuss/min          | 6 / einzeln je 0,5 s            | 36      | wuchtiger als die P08, langsam; Laden jederzeit abbrechbar und ohne Verlust (HL-71) **[C]**                                                   |
| **Grabenflinte M97** (Kauf)                    | Langwaffe  | 9 × 16  | 60 Schuss/min                     | 5 / einzeln je 0,6 s            | 25      | neun Schrote je Schuss: nah verheerend, ab etwa 10 m matt, ab 24 m nichts; Panzerung hält sie gut aus (HL-93) **[C]**                         |
| **Tankgewehr M1918** (Testwaffe `?tankgewehr`) | Langwaffe  | 200     | 1 Schuss, dann nachladen          | 1 / einzeln 4 s                 | 20      | Durchschlagskraft 300: durch zwei Rümpfe zum dritten Toten (höchstens 3); 15,9 kg, starker Rückstoß; Kauf später **[C]**                      |
| **Grabenspaten** (Start)                       | Nahkampf   | 70      | 1 Schlag / 0,8 s, 2,4 m           | –                               | –       | **Wucht:** stößt den Gegner 1,5 m zurück und betäubt ihn kurz (0,4 s) **[M]**/**[C]**                                                         |
| **Grabendolch** (Kauf)                         | Nahkampf   | 35      | 1 Stich / 0,32 s, 1,8 m           | –                               | –       | am schnellsten und leicht, kurz und genau, keine Wucht **[C]**                                                                                |
| **Grabenkeule** (Kauf)                         | Nahkampf   | 120     | 1 Schlag / 1,2 s, 2,1 m           | –                               | –       | langsam und wuchtig: trifft bis zu 3 Tote, erschlägt einen Schlurfer in Etappe 1 mit einem Schlag, stößt 2 m zurück und betäubt 0,6 s **[C]** |
| **Geschärfter Spaten** (Kauf)                  | Nahkampf   | 60      | 1 Schlag / 0,6 s, 2,2 m           | –                               | –       | weiter Bogen: trifft bis zu 2 Tote, stößt nur 0,5 m zurück, ohne Betäubung **[C]**                                                            |
| **Fäuste** (Platz leer)                        | Nahkampf   | 20      | 1 Schlag / 0,5 s, 1,7 m           | –                               | –       | Notbehelf: stößt den Gegner 0,5 m zurück, ohne Betäubung; kein Gewicht (HL-43) **[C]**                                                        |

- Werte des M98 wie in `data/waffen.ts`. Andere Zahlen sind Startwerte. **[C]**
- **Neue Waffen für Version 1** **[C]** (HL-71, Auftrag 25.12.2026): Enfeld, Karabiner und Webbley sind Waffen zur Wahl, kein Ausbau: Jede belegt denselben Platz wie M98 bzw. P08 und liegt im Rechenmodell im Schnitt höchstens 5 % darüber und 12 % darunter. Der Kauf legt die Waffe gleich in den Platz (ein getragener Fund bleibt); im Unterstand nimmt man sie direkt von der Waffenwand (HL-87). Ziehzeit und Hand-Faktor gelten je Platz, der Karabiner hat eigene Werte. Schusslärm: Gewehre 40 m, Webbley 30 m. **[C]** (HL-71b): Enfeld, Karabiner und Webbley haben eigene facettierte Modelle mit eigenen Händen, ohne Änderung ihrer Spielwerte. Beim Webbley klappt der Lauf mit der Trommel ab und die linke Hand führt pro Ladeblock eine Patrone zu.
- **Grabenflinte M97** **[M]** (Idee #329, 2.1.2027, HL-93) / **[C]** (alle Werte, im Spieltest nachstellen): Ein Schrot fliegt auf die Zielmitte, acht streuen im Kegel (halber Winkel 0,055 rad: 16 cm auf 3 m, 1,1 m auf 20 m), auch beim Zielen. Voller Schaden bis 4 m, danach fallend auf 15 % bei 24 m. So fällt ein Schlurfer der ersten Etappe auf 3 m mit einem Schuss, auf 20 m nicht. Alle Schrote an einem Toten zählen als ein Treffer, als Kopftreffer ab der Hälfte des Schadens am Kopf. Blei ist weich: Ein Schrot trifft nur einen Toten, und Panzerung schluckt zusätzlich (Brustplatte: es bleibt rund ein Sechstel statt der Hälfte). Geladen wird Patrone für Patrone; was im Rohr ist, bleibt. Wer das Laden abbricht (Feuern, Sprint, Waffenwechsel), lässt die Patrone aus der Hand fallen und kann sie aufheben. 3,3 kg, Schusslärm 40 m. Spitzgeschoss und Ladedrill gelten nicht für sie, Bandelier und Schnelllader schon.
- Die Sturm-MP 18 bleibt als Testwaffe nur im Debug-Pfad. Als Wandwaffe kommt sie in Version 2. **[C]**
- **Streng drei Plätze** **[M]** (Wunsch 22.12.2026, HL-60): Taste 1 = Langwaffe, Taste 2 = Nebenwaffe (Pistole), Taste 3 = Nahkampf (Dolch, Keule, Spaten oder Fäuste). Auf Taste 2 liegt nur die Nebenwaffe (P08 oder Webbley), auch mit Dolch im Gepäck: Der Rechtsklick zielt über Kimme und Korn wie beim M98, es gibt keinen Stich und keinen Dolch in der linken Hand.
- **Nahkampf nur über Platz 3** **[M]** (Wunsch 18.12.2026, HL-43): Mit M98 oder P08 in der Hand gibt es keinen Nahkampf; die Taste V entfällt, und Rechtsklick mit Schusswaffe zielt (HL-39). Auf Taste 3 nimmt man Spaten oder Dolch und schlägt mit Links- oder Rechtsklick. Ist der Nahkampf-Platz leer, boxt man mit den Fäusten. Die frühere Ausnahme für P08 mit Dolch entfällt mit HL-60. **[C]** Gestartet wird mit dem Spaten im Platz.
- **Nahkampf mit Rollen** **[M]** (Wunsch 31.12.2026, HL-84: Reichweite, Klicktempo und Schaden je Waffe überarbeiten). **[C]** Jeder Schlag holt erst aus und trifft dann, wohin man in dem Moment schaut: Dolch und Fäuste nach 0,05 s, Geschärfter Spaten 0,1 s, Grabenspaten 0,15 s, Keule 0,3 s. Fächer (halber Winkel): Dolch 25°, Fäuste 30°, Grabenspaten 40°, Keule 50°, Geschärfter Spaten 60°. Der Nächste bekommt den vollen Schaden, der zweite und dritte 60 %. Schneller klicken als der Takt bringt nichts, aber ein Klick bis 0,2 s zu früh wird gemerkt; Halten schlägt im Takt weiter. Waffenwechsel oder Tod brechen den Schlag ab.
- **Wer dich trifft, den triffst du auch** **[C]** (HL-84): Jede Waffe reicht weiter als der Schlag der Toten (1,6 m). An der Brüstung reicht jede so weit wie die Toten dort (2,2 m), auch wenn nur der Kopf über die Säcke ragt. Höhenunterschied bis 2,2 m wie bei den Toten, vorher 1 m.
- **Hardcore-Nachladen** **[M]** (Gespräch 14.12.2026): Das M98 lädt mit **5er-Ladestreifen**. Wer nachlädt, solange noch Patronen im Gewehr sind, verliert sie (sie müssen erst heraus). Pistole und MP: Das alte Magazin fällt weg, samt den Patronen darin. Die Reserve zählt in Ladestreifen bzw. Magazinen. **[C]** Der Verlust fällt am Ende des Nachlade-Blocks an (Patronen heraus, Streifen bzw. Magazin hinein); wer vorher abbricht (Sprint, Klick), verliert nichts. Dauer unverändert (M98-Streifen 1,6 s, P08-Magazin 1,6 s, MP 2,2 s). Die Anzeige zeigt Kugeln im Magazin · Kugeln gesamt · Streifen bzw. Magazine („5 · 50 · 9 Streifen“, „8 · 56 · 6 Magazine“; seit HL-28). Das Rechenmodell nimmt an, dass der Durchschnittsspieler mit 5 % Rest im Magazin nachlädt und ihn verliert.
- **Magazine fallen lassen** **[M]** (Gespräch 14.12.2026, ergänzt das Hardcore-Nachladen): Beim Nachladen fällt der Ladestreifen, das Magazin oder die Trommel zu Boden, samt den Kugeln darin. Leere fallen genauso. Ein Magazin mit Rest ist nicht verloren: Man hebt es auf und kann es wieder benutzen. Das HUD zeigt Kugeln im Magazin, Kugeln gesamt und Magazine gesamt. **[C]** Setzungen (HL-28): Die Reserve besteht aus vollen und angebrochenen Magazinen; Nachladen nimmt das vollste. Das alte Magazin fällt am Ende des Nachlade-Blocks (wer vorher abbricht, lässt nichts fallen) 0,7 m vor den Spieler und liegt bis zum Ende der Etappe. Mit E hebt man es innerhalb 1,8 m auf (geht dem Depot vor); leere Magazine liegen nur da und lassen sich nicht aufheben. Das Depot füllt auf volle Magazine auf. „Kugeln gesamt“ zählt Magazin plus Reserve. Einzeln ladende Waffen (Tankgewehr) lassen nichts fallen, ihre Anzeige zeigt nur „Kugeln im Gewehr · gesamt“.
- **Sichtbarer Magazinauswurf** **[M]** (Gespräch 21.12.2026, Idee #161, HL-45): Beim Nachladen fällt das P08-Magazin unten aus dem Griff, der leere M98-Ladestreifen springt oben seitlich weg. Flug, Aufprall und Abprallen wie bei den Hülsen; das Teil bleibt nach dem Abprallen am tatsächlichen optischen Landepunkt liegen (Rückmeldung 22.12.2026). Der Sim-Punkt für die Aufnahme bleibt unverändert; der Auswurf ist auf dessen Nähe ausgelegt. **[C]** Der Auswurf beginnt erst am abgeschlossenen Nachlade-Block wie in HL-28. Der Ladedrill wirkt damit auch auf seinen Zeitpunkt; bei Abbruch gibt es keinen Abwurf. Höchstens 20 Teile fliegen gleichzeitig, liegende Magazine bleiben wie bisher bis zur Aufnahme bzw. zum Etappenende.
- **Entfernung (HL-32)** **[C]** Im Spiel sinkt der Treffpunkt um 0,5 × 9,81 × (Entfernung / muendungsV)². Bis zur optimalen Reichweite gilt voller Schaden, danach sinkt er linear bis zum Mindestanteil an der maximalen Reichweite. Bei der P08 liegen die Grenzen bei 22 und 55 m. Dieser Faktor gilt pro Ziel zusätzlich zur Restkraft. Spielwerte für Geschwindigkeit und Mindestanteil sind M98 420 m/s und 80 %, P08 und Debug-MP 170 m/s und 50 %, Tankgewehr 380 m/s und 90 %.
- **Durchschlag** **[M]** (Gespräch 14.12.2026): Ein Geschoss kann durch einen Toten hindurch den nächsten treffen. Wie weit, hängt von der Waffe ab. Das M98 schießt durch einen Kopf und trifft den Toten dahinter. Die P08 kommt höchstens durch einen Arm. Ein schweres, langsames **Tankgewehr** trifft auch 2 bis 3 Tote hintereinander. Dazu kommen Trefferzonen (Kopf, Rumpf, Arme, Beine) mit eigener Dicke, und Panzerung bremst. **[C]** Das Modell ist eine Durchschlagskraft je Waffe, die jede durchschlagene Zone verbraucht. Der Schaden nimmt mit der Restkraft ab. **[C]** Setzungen: Zonen nach Trefferhöhe und seitlichem Abstand (Kopf ab 1,55 m, Beine unter 0,8 m, Arm bei Abstand ≥ 0,6 × Radius, sonst Rumpf); Dicke Kopf 40, Rumpf 120, Arm 30, Bein 60; Schadensfaktor Kopf ×2, sonst ×1. Durchschlagskraft M98 100, P08 35, MP 18 30, Tankgewehr 300. Höchstens so viele Tote je Schuss: Tankgewehr 3, alle anderen 2. Ein Treffer gelingt, solange die Restkraft > 0; er kostet die Zonendicke, der Schaden ist Basis × Zonenfaktor × (Restkraft vor dem Treffer ÷ Durchschlagskraft). Die Kette endet an der Level-Geometrie, Leichen sind kein Ziel, jeder getötete Tote gibt seinen Kill-Sold. Das Rechenmodell rechnet ohne Durchschlag (vorsichtig).
- **Pistole und Dolch zugleich** **[M]** (Gespräch 14.12.2026, HL-23; **abgeschaltet** mit HL-60, 22.12.2026): Im Spiel gibt es die Kombi nicht mehr. Der Code bleibt hinter dem Schalter `pistoleMitDolch` (`SimOptions`, Standard aus) und wird weiter getestet; gedacht ist er für einen späteren kaufbaren Perk (#199). Mit eingeschaltetem Schalter gilt: Mit P08 im Nebenwaffen-Platz und Dolch im Nahkampf-Platz nimmt Taste 2 beides: Pistole rechts, Dolch links, beide im Bild. Linksklick schießt, Rechtsklick sticht sofort ohne Ziehen, auch im Sprint; gezielt wird dann nicht.
- **Zielen über Kimme und Korn** **[M]** (Wunsch 18.12.2026, HL-39): Mit M98 oder P08 in der Hand zielt der Rechtsklick über Kimme und Korn, die Waffe wandert in die Bildmitte. Einstellung „Zielen“: _Halten_ (Standard) oder _Umschalten_. Nachladen und Waffenwechsel beenden das Zielen; beim Zielen kann man nicht sprinten (HL-65). Geschlagen wird nach HL-43 nur mit dem Nahkampf in der Hand (Links- oder Rechtsklick); die Taste V gibt es nicht mehr. **[C]** Werte: Einblenden 0,2 s; Sichtfeld beim Zielen −25 % (Langwaffen) bzw. −15 % (P08); Streuung ×0,4; Gehtempo ×0,6; Fadenkreuz aus (die Trefferbestätigung bleibt). Jeder Schuss streut aus der Hüfte gleichmäßig im Kegel mit dem Winkel `handling.streuung` ÷ 6 rad (M98 ≈ 0,29°, P08 ≈ 0,57°), vorher war jeder Schuss punktgenau. HL-44 (Spieltest 18.12., „drauf, aber kein Treffer“): Der erste Wert (× 0,5) war dreimal so groß; jetzt trifft das M98 aus der Hüfte auf 20 m die Brust zu ≥ 95 %, die P08 auf 15 m zu ≥ 90 %. Das Fadenkreuz öffnet sich um den Streukreis, man sieht also, wie weit ein Schuss fallen kann. Die Trefferkörper decken die Modelle genauer ab: Rumpf aus zwei Kapseln (breiter als tief) und einer Schulterkapsel, Helmkrempe, Gasmaske, Uniformrock (zählt als Bein) und Stiefel. Ein Dauertest (`tools/trefferkoerper.test.ts`) prüft per Strahlenraster in Ruhe und im Gehen: von vorn < 4 %, von der Seite < 6 % der sichtbaren Fläche nicht treffbar. Das gilt für die P08 auch mit Dolch im Gepäck (HL-60). Beim Halten geht das Zielen nach dem Nachladen mit gehaltener Taste von selbst weiter, beim Umschalten erst nach einem neuen Druck. Das Rechenmodell rechnet ohne Streuung.
- **Prüfliste für Kimme und Korn je Waffenmodell** **[M]** (Idee #164, angenommen 21.12.2026, HL-57): Für jedes neue oder geänderte Schusswaffenmodell prüfen, ob die Kornspitze in der freien Kimmenkerbe mittig auf der Zielachse sitzt und vor dunkler Erde und Holz gut erkennbar ist. Bei 10, 25 und 50 m muss der Schuss ohne zusätzlichen Versatz des Visiers auf dieser Achse liegen; der beabsichtigte Geschossabfall, die Streuung und das Schwanken bleiben bestehen. **[C]** Das Korn ist bei beiden Modellen hell und matt, Korn und Kimmenbacken sind schmal und stehen etwas über dem Verschluss, damit das Ziel dahinter sichtbar bleibt (Rückmeldung 23.12.2026); der bisherige Zoom bleibt unverändert. Kein leuchtendes Fadenkreuz auf der Waffe. Die automatischen Tests in `src/render/waffenmodelle.test.ts` prüfen die projizierte Kornspitze, die freie Kimmenkerbe, den Materialkontrast und den Spieltreffer auf den drei Entfernungen. Für jedes neue Modell dieselben Tests ergänzen und im Spiel prüfen:

  | Modell                                   | Korn mittig und Kerbe frei | Korn vor dunklem Grund lesbar     | Freies Sichtfeld beim Zielen und Zusatzzoom | Treffer bei 10 / 25 / 50 m ohne Visier-Versatz |
  | ---------------------------------------- | -------------------------- | --------------------------------- | ------------------------------------------- | ---------------------------------------------- |
  | M98                                      | automatisch geprüft        | Kontrast geprüft; Spieltest offen | Projektion geprüft; Spieltest offen         | automatisch geprüft                            |
  | P08                                      | automatisch geprüft        | Kontrast geprüft; Spieltest offen | Projektion geprüft; Spieltest offen         | automatisch geprüft                            |
  | Enfeld, Karabiner, Webbley (Platzhalter) | automatisch geprüft        | Kontrast geprüft; Spieltest offen | Projektion geprüft; Spieltest offen         | automatisch geprüft                            |
  | MP 18 / Tankgewehr                       | nach Modellbau             | nach Modellbau                    | nach Modellbau                              | nach Modellbau                                 |
  | Neues Modell                             | prüfen                     | prüfen                            | prüfen                                      | prüfen                                         |

- **Zielen als Handwerk** **[M]** (Idee #165, Chat 21.12.2026, HL-46): Beim Zielen schwankt der Zielpunkt leicht (langsame Atmung plus kleiner Zufall); der Schuss geht genau dorthin, die Kamera zeigt es. Aus der Hüfte unverändert (Streuung aus HL-44). Das Schwanken ist stärker mit schwerer Waffe, direkt nach dem Sprint und bei wenig Ausdauer; das Upgrade „Ausdauer“ dämpft es. **Ruhig zielen** **[M]** (23.12.2026, HL-65; ersetzt „Luft anhalten“ und „Genauer hinschauen“ auf F, die Taste F ist frei): Wer beim Zielen Umschalt hält, zielt ganz ruhig und sieht näher heran (Sichtfeld −30 % zusätzlich). Das kostet Ausdauer wie der Sprint, mit demselben Gewicht und Upgrade; solange es wirkt, erholt sie sich nicht. Eine Zeitgrenze gibt es nicht. Ist die Ausdauer leer, endet es mit 1,5 s Nachzittern und geht erst wieder nach dem Loslassen und mit Ausdauer (ab 25 % nach dem Leerlaufen, sonst ab 10 %). Loslassen führt ohne Nachzittern in 0,2 s zurück. **[C]** Zielen geht dem Sprint vor: Wer Umschalt vom Sprint noch hält und zielt, zielt sofort ruhig; wer das Zielen beendet und Umschalt hält, sprintet. Beginnt man beim ruhigen Zielen das Nachladen, bricht das noch gehaltene Umschalt es nicht ab; erst neu gedrückt sprintet man (HL-39 „Halten“: solange der Rechtsklick gehalten ist, gar nicht). **[C]** Werte: Ausschlag 0,0038 rad (≈ 0,22°, 15 cm auf 40 m) bei voller Ausdauer; Langwaffen (M98) ×1,5 darauf, die Pistole bleibt (Rückmeldungen 21.12. und 22.12.; die Pistole wird erst nach eigenem Test angepasst) bei voller Ausdauer; Atmung 0,27 Hz (Yaw) und 0,41 Hz (Pitch); Zufall ±0,35, wandert weich (Smoothstep) alle 1,1 s zu einem neuen Wert, kein Zittern; +6 % je kg Waffe über 2 kg; unter 50 % Ausdauer bis +100 %; nach dem Sprint +80 %, in 3 s abklingend; ruhig zielen ×0, Ein- und Ausblenden 0,2 s, mit der Startausrüstung (M98, Spaten) 5,5 s lang, mit Ausdauer I 7,6 s, mit II 9,8 s; Nachzittern +100 %, in 1,5 s abklingend. Beim Beginn hört man das Einatmen, beim Loslassen das Ausatmen (HL-47), nach dem Leerlaufen das Keuchen. Das Rechenmodell rechnet ohne Schwanken.
- **Regeln** **[M]** (Spieltest 10.12.2026): Während des Nachladens kann man nicht schlagen. Sprinten (Sprinttaste und Bewegung) bricht das Nachladen ab, bereits geladene Patronen bleiben; im Sprint beginnt kein Nachladen. Spatenreichweite 1,8 → 2,2 m (HL-84: 2,4 m).

**Waffengefühl** (erste Priorität der Lebendigkeit) **[M]**: Schuss-Sound pro Waffe, Mündungsfeuer mit Lichtblitz, Rückstoß als Kamerastoß, Treffer-Zucken am Gegner, Umfallen statt Verschwinden, eigener Kopftreffer-Effekt (Ton und Partikel), Spatenwucht (Rückstoß, kurzer Bildschirmruck, dumpfer Ton), Trefferanzeige am Fadenkreuz mit Ton. **[C]** (Liste im Einzelnen)

**Rückstoß je Waffe** **[M]** (Spieltest 10.12.2026): Jede Waffe hat ihr eigenes, zufällig streuendes Rückstoß-Muster, so wie man es von der Waffe kennt. Kein Schuss ruckt genau gleich; großkalibrige Waffen stoßen deutlich stärker als kleinkalibrige. Tote fallen in gewürfelte Richtung (meist weg vom Schützen, manchmal seitlich oder nach vorn).

## 9. Ausrüstung und Inventar

**Feste Plätze statt Raster** **[M]**:

| Bereich                           | Plätze                                   | Wo                              |
| --------------------------------- | ---------------------------------------- | ------------------------------- |
| **Ausrüstung** (getragen)         | Langwaffe · Nebenwaffe · Nahkampf · Kopf | Unterstand und Stopp-Bildschirm |
| **Brotbeutel** (Funde im Einsatz) | 4                                        | nur im Einsatz                  |
| **Lager**                         | 12                                       | Unterstand                      |

- Jeder Platz darf leer bleiben. Grabenkämpfer lassen die Langwaffe weg und sind dadurch leicht. **[M]**/**[C]**
- **Gekaufte** Ausrüstung ist freigeschaltet. Sie liegt immer im Lager bereit, hat 100 % Zustand und geht nie verloren. Sie belegt keinen Lagerplatz. **[C]**
- **Gefundene** Ausrüstung kommt in den Brotbeutel. Am Stopp-Bildschirm kannst du umrüsten. Geht ein Fund mit dir sicher heim, liegt er im Lager. Gefundene Ausrüstung, die du trägst, ist bei einem Tod weg. **[M]**/**[C]**
- Der Platz „Körper“ (Grabenpanzer) folgt in Version 2. **[C]**
- **Inventar im Einsatz** **[M]** (HL-78): Tab halten öffnet die Inventartafel im Stil des Ersten Weltkriegs, Loslassen schließt sie. **[C]** Waffen auf ihren Plätzen, geladene und Reservemunition einschließlich Ladestreifen/Magazinen, Brotbeutel (vier Plätze), aktive Perks und Sammelstücke des laufenden Einsatzes mit vorhandenen Bildern. Nur Anzeige, keine Pause, kein Umsortieren oder Wegwerfen; Tab im Menü bleibt der normalen Tastaturbedienung vorbehalten.

## 10. Funde und Zustand

**Nur wenige Fundsorten in Version 1** **[M]**:

| Fund                                              | Anteil im Schnitt | Zustand | Nutzen                                                                                                       |
| ------------------------------------------------- | ----------------- | ------- | ------------------------------------------------------------------------------------------------------------ |
| **Wertsachen** (Taschenuhr, Feldpostbrief, Orden) | 58 %              | –       | Werden zu Sold, wenn du heimkehrst: 5–10 % des Etappen-Grundsolds der Fund-Etappe, später mehr (siehe unten) |
| **Munition**                                      | 20 %              | –       | Geht sofort in die Reserve                                                                                   |
| **Pistole P08**                                   | 8 %               | 30–70 % | Früher Vorgeschmack auf den Grabenkämpfer                                                                    |
| **Grabendolch**                                   | 5 %               | 30–70 % | dto.                                                                                                         |
| **Stahlhelm (verbeult)**                          | 8 %               | 30–70 % | Schutz vor dem Kauf                                                                                          |

**Der Ort verrät den Inhalt** **[M]** (HL-53, Gespräch 22.12.2026), Anteile **[C]**; jede Art von Fundstelle ist gleich häufig:

| Fundstelle | Wertsache | Munition | Ausrüstung |
| ---------- | --------- | -------- | ---------- |
| Gefallener | 90 %      | –        | 10 %       |
| Kiste      | 35 %      | 60 %     | 5 %        |
| Tornister  | 50 %      | –        | 50 %       |

- **Eine Währung** **[M]** (HL-53): Es bleibt bei Sold. Eine zweite Währung („Material“) kommt frühestens später.
- **Ausrüstung** **[C]:** P08, Grabendolch und Stahlhelm liegen im Verhältnis 15 : 10 : 15.
- **Munition** **[M]** (HL-53) / **[C]** (Mengen): 2 Ladestreifen (10 Schuss) fürs M98, dazu 1 Magazin (8 Schuss), wenn eine P08 getragen wird; andere Schusswaffen etwa ein Fünftel ihrer Reserve in ganzen Magazinen. Sie geht auch über das Maximum hinaus in die Reserve, braucht keinen Platz im Brotbeutel und lässt sich auch bei vollem Brotbeutel nehmen. Wer keine Schusswaffe trägt, findet dort eine Wertsache.
- **Seltener Fund** **[M]** (HL-53) / **[C]** (Werte): 5 % aller Wertsachen sind eine „Goldene Taschenuhr“ mit dreifachem Wert, etwa eine in 11 Etappen. Keine Farbstufen.
- **Sammelstücke** **[M]** (Entscheidung 25.12.2026, HL-74) / **[C]** (Liste, Werte): 10 % aller Wertsachen sind eines von 12 Sammelstücken, etwa eines in 6 Etappen. Jedes liegt nur an einer Art von Fundstelle:
  - Gefallener: Erkennungsmarke, Soldbuch, Mundharmonika, Taschenkompass, Koppelschloss, Vergilbte Fotografie
  - Tornister: Liederbuch, Skatblatt, Tabakdose, Bemalte Feldpostkarte
  - Kiste: Verzierte Granathülse, Fliegerpfeil

  Sie bringen Sold wie jede andere Wertsache, auch doppelte. Wer eines heimbringt, hat es dauerhaft in der Sammlung (eigene Seite im Unterstand, Unbekanntes zeigt nur den Fundort). Wer vorher fällt, verliert es.

- **Verkaufsübersicht [M]** (HL-36): Nach der Heimkehr zeigt der Unterstand unter der Summe jede verkaufte Wertsache mit Name und Sold in einer eigenen Zeile. Ohne Wertsachen und beim Tod entfällt die Liste.
- **Wertsachen später mehr wert** **[M]** (Idee #75, 15.12.2026) / **[C]** (Steigerung, HL-31): Etappe 1 zahlt 5–10 % des Grundsolds, jede weitere Etappe +1 Prozentpunkt, höchstens +10 (Etappe 5: 9–14 %, ab Etappe 11: 15–20 %). Eine Wertsache aus Etappe 8 bringt so im Schnitt 28 statt 14 Sold.
- **Quellen:** Es gibt 3 Fundstellen pro Etappe. Ein Brocken lässt mit 5 % Chance zusätzlich etwas fallen, verteilt wie bei einem Gefallenen. **[C]**
- **Zustand wirkt auf Werte:** Schaden bzw. Schutz × `(0,5 + 0,5 × Zustand)`. Ein Fund ist also immer schwächer als Gekauftes. **[M]**/**[C]**
- **Instand setzen** im Unterstand auf höchstens 90 % kostet `0,4 × Kaufpreis × fehlender Zustand`. **[M]** (Idee) / **[C]** (Formel)
- **Verkaufen** bringt `0,25 × Kaufpreis × Zustand`. Damit lohnt es sich, Funde heimzubringen, auch wenn du das Teil schon gekauft hast. **[C]**

## 11. Upgrades

Drei Stränge (**Waffe**, **Stellung**, **Mann**). Version 1 hat 12 Upgrades mit 20 Stufen (bis HL-72: 10 mit 18). **[M]** (Stränge, Umfang 8–10, Inhalte aus Frage 5) / **[C]** (Stufen, Werte, Preise)

| Upgrade                 | Strang                | Stufen | Wirkung je Stufe                                                                                   | Preise (Sold)  |
| ----------------------- | --------------------- | ------ | -------------------------------------------------------------------------------------------------- | -------------- |
| **Spitzgeschoss**       | Waffe · Schütze       | 3      | M98, Enfeld, Karabiner +15 % Schaden (M98: 85 → 98 → 110 → 123)                                    | 50 · 120 · 220 |
| **Ladedrill**           | Waffe · Schütze       | 2      | M98, Enfeld, Karabiner +12 % Takt, −20 % Nachladezeit                                              | 90 · 190       |
| **Pistole P08**         | Waffe · Grabenkämpfer | 1      | schaltet die P08 frei                                                                              | 40             |
| **Grabendolch**         | Waffe · Grabenkämpfer | 1      | schaltet den Dolch frei                                                                            | 50             |
| **Grabenkeule**         | Waffe · Grabenkämpfer | 1      | schaltet die Keule frei (HL-72)                                                                    | 70             |
| **Geschärfter Spaten**  | Waffe · Grabenkämpfer | 1      | schaltet den Geschärften Spaten frei (HL-72)                                                       | 60             |
| **Nahkampfdrill**       | Waffe · Grabenkämpfer | 2      | Nahkampf +20 % Schaden und +15 % Tempo, Nebenwaffe −20 % Nachladezeit                              | 90 · 200       |
| **Brüstung verstärken** | Stellung              | 3      | Brüstung +30 % Haltepunkte                                                                         | 40 · 110 · 200 |
| **Stacheldraht**        | Stellung              | 2      | Draht vor der Brüstung (4 m tief): Gegner −40 % / −55 % Tempo, 8 / 12 Schaden/s (Spieltest 15.12.) | 80 · 170       |
| **Leuchtraketen**       | Stellung              | 1      | 2 Raketen pro Etappe (Taste G), erhellen das Vorfeld 20 s                                          | 80             |
| **Stahlhelm**           | Mann                  | 1      | −25 % erlittener Schaden                                                                           | 100            |
| **Ausdauer**            | Mann                  | 2      | +40 % Dauer für Sprint und ruhiges Zielen (HL-65), Erholung −20 %, weniger Schwanken (HL-46)       | 50 · 120       |

Summe aller Preise: **2.130 Sold**. Grabenkeule und Geschärfter Spaten (130 Sold, HL-72) sind eine Wahl statt des Dolchs, keine weitere Stufe: Der Referenzspieler (16.2) kauft sie nicht. **[C]**

**Waffen zur Wahl** **[C]** (HL-71): Enfeld-Kurzgewehr Mk III 110, Karabiner M98 70, Webbley-Revolver Mk VI 80 Sold, dazu die Grabenflinte M97 100 Sold (HL-93). Sie stehen im Strang Waffe, zählen aber nicht zu den 10 Upgrades und nicht zu „alles gekauft“ im Rechenmodell (§16); die Empfehlung am Stopp nennt sie nie.

- Upgrades gelten für den **Waffentyp**, also auch für eine gefundene P08. **[C]**
- **Wirkung im Unterstand** **[M]** (HL-64, 22.12.2026): Unter jedem Upgrade steht in einer Zeile, was die nächste Stufe bringt, als „vorher → nachher“ („M98: 50 → 56 Schuss je Minute, nachladen 1,6 → 1,3 s“), auf der Höchststufe die aktuelle Wirkung. Die Zahlen rechnet `src/ui/upgradetext.ts` aus `kampfwerte`/`simOptionen`, nie von Hand. **[C]** Der Nahkampfdrill nennt die Waffe im Nahkampf-Platz, Ausdauer rechnet mit dem getragenen Gewicht (Start 5,5 s Sprint statt 6 s), M98 und P08 zählen auch abgelegt. Der Dolch vergleicht vor dem Kauf mit dem Spaten.
- **Perks** **[M]** (Entscheidung 25.12.2026, HL-73; Wirkungen aus `WAFFEN.md`) / **[C]** (Preise, Plätze, Geltung): Perks kauft man einmal im Unterstand, sie bleiben für immer und gehen auch beim Tod nicht verloren. Wirken tut nur, was in einem **Perk-Platz** liegt; gewechselt wird nur im Unterstand. Es gibt einen Platz, ab Rekord Etappe 5 einen zweiten (verdient, nicht gekauft). Ein neuer Perk kommt gleich in einen freien Platz. Die Wirkung steht wie bei den Upgrades als „vorher → nachher“.

  | Perk             | Wirkung                                                                                                                     | Preis (Sold) |
  | ---------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------ |
  | **Bandelier**    | +50 % Reservemunition der Langwaffe, gerundet auf ganze Streifen oder Magazine (M98: 45 → 70); auch die Kiste füllt so weit | 90           |
  | **Ruhiger Atem** | −40 % Schwanken beim Zielen mit der Langwaffe                                                                               | 110          |
  | **Schnelllader** | −30 % Nachladezeit aller Schusswaffen, zusätzlich zu Ladedrill und Nahkampfdrill                                            | 150          |

  Die Perks (350 Sold) zählen nicht zu den 2.000 Sold der Upgrades; der Referenzspieler im Rechenmodell kauft keine. Gasmaske, Schwerlast, Beutegänger und Handgranaten-Gurt kommen später.

- „Empfohlen“-Hinweise statt Sperren **[M]**: Der Stopp-Bildschirm zeigt vor dem Vorrücken einen Hinweis, wenn das Rechenmodell die nächste Etappe für die aktuelle Ausrüstung als zu schwer einschätzt, zum Beispiel „Etappe 5: empfohlen Stahlhelm oder Brüstung II“. **[C]**

## 12. Spielweisen

Spielweisen entstehen nur durch echte Abwägung. Die Grenze, die bleibt, auch wenn alles gekauft ist, sind **Plätze und Gewicht**. **[M]**

|                                        | **Schütze**                             | **Grabenkämpfer**                          |
| -------------------------------------- | --------------------------------------- | ------------------------------------------ |
| Ausrüstung                             | M98 · P08 · Dolch oder Spaten · Helm    | ohne Langwaffe · P08 · Dolch · Helm        |
| Kern                                   | Distanz, Kopftreffer, One-Hits **[M]**  | Tempo, Nahkampf im Graben, Pistole **[M]** |
| Tempo-Faktor                           | 0,90                                    | 1,03                                       |
| Upgrades, die zählen                   | Spitzgeschoss, Ladedrill, Leuchtraketen | Nahkampfdrill, Ausdauer, Stahlhelm         |
| Tiefste Etappe bei Vollausbau (Modell) | 8                                       | 9                                          |

Beide liegen im Modell nur eine Etappe auseinander. Ab etwa einer Etappe Abstand im Spieltest wird nachjustiert. Granaten und weitere Spielweisen kommen später. **[M]**

**Grabenflinte statt M98** **[C]** (HL-93): eine Langwaffe für den Nahkampf im Graben, für den Grabenkämpfer wie für den Schützen. Sie belegt Platz 1, wiegt 0,8 kg weniger als das M98 und gibt die Distanz auf. Im Modell liegt sie ohne Ausbau gleichauf mit dem M98 (beide halten Etappe 3); weil Spitzgeschoss und Ladedrill nicht für sie gelten, bleibt sie hinter einem voll ausgebauten M98 zurück. Der Referenzspieler (§16.2) kauft sie nicht.

## 13. Darstellung, Ton und Leistung

- **Reihenfolge der Lebendigkeit** **[M]**: (1) Waffengefühl mit Gegnerreaktion, (2) animierte Mid-Poly-Zombies statt Kapseln, (3) Atmosphäre (Licht, Nebel, Leuchtrakete, Geräuschkulisse).
- **Waffenmodelle** **[M]** (Gespräch 14.12.2026): M98, P08, Dolch und Spaten baut Codex nach den Bauvorlagen #72 als durchgehende, facettierte Code-Modelle (Entscheidung 22.12.2026, HL-61). Die Bewegung, Auswurfpunkte und Sichtlinie bleiben erhalten; höchstens etwa 3.000 Dreiecke pro Waffe **[C]**, ohne zusätzliche Downloads. Hände/Ärmel und weitere Visierprüfung folgen getrennt (HL-54, HL-57).
- **Spieleranimationen** **[M]** (Idee #162, HL-54, Entscheidung 22.12.2026): Sichtbare Hände und feldgraue Ärmel an M98, P08, Dolch und Spaten, selbst im Code gebaut statt Mixamo. Die Hände führen das Modell beim Ziehen, Zielen, Repetieren, Nachladen und Schlagen/Stich mit; die rechte Hand des M98 geht an den Verschluss und Ladestreifen, die linke der P08 begleitet den Magazinwechsel. **[C]** Geschwindigkeitsabhängiges, weich ein- und ausblendendes Wippen nur am Viewmodel, beim vollständigen Zielen (auch ruhiges Zielen/Umschalt) kein zusätzliches Wippen und freie Kimme/Korn. Kamera, Schuss- und Nachladezeit bleiben unverändert. Zwei Meshes je neuem Arm, höchstens 3.000 zusätzliche Dreiecke pro sichtbarem Waffenmodell; keine Downloads.
- **Gegenstände** **[M]** (Rückmeldung 23.12.2026, HL-66): Feldtelefon, Sturmlaternen, Munitionskiste, Fundstellen, Requisiten, Sperre (Spanischer Reiter) und abgeworfene Magazine sind Code-Modelle im Stil der Waffen, ohne neue Bilddateien. **[C]** Höchstens etwa 6.000 Dreiecke und drei Meshes je Stück, Materialien geteilt. Mit Inhalt: Munitionskiste mit Ladestreifen, Vorratskiste verschnürt, Tornister gepackt, der Gefallene mit dem Helm über dem Gesicht (kein Blut). Ohne Inhalt: Kisten offen und leer, Tornister ausgeleert, der Gefallene unter seiner Zeltbahn. Plünderbares hat eine leichte Eigenhelligkeit, in Reichweite mehr, geplündert fast keine. Gegenstände stehen mit dem Rücken zur nächsten Wand und rücken in der Darstellung höchstens 0,75 m, damit nichts in Wand oder Feuertritt steckt.
- **Zombie-Modelle:** höchstens etwa 4.000 Dreiecke pro Modell, eine Textur, Animationen für Gehen, Rennen, Schlagen, Klettern, Treffer-Zucken und Sterben. **[C]**
- **Bewegungen der Toten** **[M]** (Entscheidung 21./22.12.2026, Idee #162, HL-55a): selbst im Code gebaut, ohne Mixamo. Schon am Gang erkennt man die Art: Der Schlurfer hinkt, zieht das rechte Bein nach und streckt einen Arm nach vorn; der Läufer hetzt weit vorgebeugt mit hohen Knien; der Brocken wankt breitbeinig und stampft. Auch Schlagen (ein Arm, zwei schnelle Hiebe, beide Fäuste), Klettern und Kriechen unterscheiden sich. Beim Sterben sackt der Körper erst in die Knie und schlägt dann hin. Die Füße rutschen im Marschtempo nicht über den Boden. **[C]** Winkel und Längen stehen in `src/sim/zombie-pose.ts`; Schlagtakt, Kletterzeit, Tempo und Schaden bleiben unverändert. Die Trefferkörper folgen den Bewegungen. **[C]** HL-55b: gerundete Knie- und Ellenbogenanschlüsse für stark gebeugte Glieder. Lebende Modelle übernehmen die Gelenke und Übergänge weiterhin exakt aus dem Körperbild. Beim Sterben werden die letzte Haltung und die Fallrichtung zeitbasiert über 0,14 s weich überblendet; die Fallbahn bleibt die der Sim. GLB-Clips nutzen dieselbe Pose und mindestens 30 Stützstellen pro Sekunde, werden im laufenden Spiel aber nicht zusätzlich je Figur kopiert.
- **Asset-Quellen** **[C]** (auf Grundlage von Teil 1):
  - Nur kostenlose Quellen, kein Geld für Assets.
  - Bevorzugt CC0 (Quaternius, Kenney, Sonniss).
  - CC-BY ist erlaubt, mit Nennung in `CREDITS.md`.
  - Mixamo-Animationen sind erlaubt. Dafür braucht Maximilian ein kostenloses Adobe-Konto, Claude sagt rechtzeitig Bescheid.
  - KI-erzeugte Modelle und Texturen sind erlaubt, solange nichts veröffentlicht wird. Hunyuan3D ist ausgeschlossen, weil es in der EU nicht lizenziert ist.
  - Fehlt eine Animation wie Klettern, darf sie aus vorhandenen zusammengesetzt oder in Blender (Blender-MCP) nachgebaut werden.
  - Jede Herkunft wird in `CREDITS.md` festgehalten.
- **Leistung** **[M]**: 60 Bilder pro Sekunde in Chrome oder Edge auf einem Büro-Laptop mit integrierter Grafik. Budget **[C]**:
  - höchstens 30 lebende Gegner gleichzeitig. Mehr hält der Spawner zurück.
  - Gegner werden instanziert bzw. ihre Skelette geteilt.
  - höchstens 1 Schatten werfende Lichtquelle.
  - Bundle ohne Assets höchstens 2 MB gzip. Assets werden nachgeladen.
  - Eine Leistungsanzeige (FPS, Draw Calls) bleibt im Debug-Overlay.
- **Ton:** Signalhorn und Pfiff für Etappenbeginn und -ende, je Waffe Schuss, Nachladen und Leer-Klick, Treffer- und Kopftreffer-Ton, Zombie-Laute nach Typ. **[C]** **Warntöne mit Richtung** **[M]** (Entscheidung 29.12.2026, HL-79): Heulen (dort beginnt ein Stoß), dumpfe Schläge (sie reißen an dieser Brüstung), brechendes Holz (dort sind sie durch). Alle drei sind im ganzen Graben zu hören und kommen aus der richtigen Richtung. Wer ohne Ton spielt, sieht den Balken der betroffenen Brüstung blinken. **[C]**
- **Echte Geräusche** **[M]** (Gespräch 21.12.2026, Idee #166, HL-47): Waffen, Tote, Spieler und Umgebung bekommen echte ElevenLabs-Geräusche für das nicht-kommerzielle Projekt, mit Nennung im Hauptmenü. Varianten wechseln zufällig; die leisen Wind-, Artillerie- und Regenschleifen laufen im Einsatz. Effekte und Umgebung sind getrennt regelbar. **[C]** Die MP3s werden erst im Einsatz bzw. bei Bedarf nachgeladen; fehlende oder nicht lesbare Dateien behalten die bisherigen Platzhalter, wo vorhanden. T schaltet weiterhin alles stumm. **[M]** Nacharbeit 22.12.2026: leise, weniger häufige Schritte, kraftvoller M98-Klang mit kurzem Hall, kürzerer P08-Klang; Luftzug beim Nahkampfschwung, Trefferton nur beim tatsächlichen Treffer. Wenn nach einem Schuss noch genau eine Patrone geladen ist, erklingt ein kurzer Warnhinweis.

## 14. Bildschirme

**Einheitlicher Look** **[M]** (1.1.2027, HL-89): Alle Anzeigen nutzen dieselbe Schrift, alle Icons denselben Farbton wie die Waffenbilder. Farbe steht nur, wo sie etwas bedeutet (Blut, Warnung, Zustand, eine verbesserte Waffe), nie weil ein einzelnes Bild bunt ist. Was getragen wird, hat einen hellen Rahmen. **[C]** Schreibmaschine als Schrift, Knochenton für Icons; beides steht in `src/ui/stil.ts`, neue Bilder werden beim Anzeigen angepasst.

**Unterstand** (Menü) **[M]**

**[M]** (HL-58, #198): Hinter dem Papiermenü aus HL-69 ist die ausgewählte Erdnische (#247) als fester Raumhintergrund zu sehen. Kein begehbarer Raum; Aufbau und Bedienung des Menüs bleiben. **[C]** Das Bild füllt den Bildschirm ohne Verzerrung, die dunkle Tafel und die Papiere halten die Schrift lesbar.

```
┌ UNTERSTAND ───────────────────── Sold 340 · Rekord: Etappe 6 ┐
│ AUSRÜSTUNG     │[Waffen · 2 kaufbar][Ausbau · 3 kaufbar][Lager 5/12]
│ Langwaffe  M98 │ je Waffe eine Karte an der Bretterwand:      │
│ Nebenwaffe P08 │ Bild, Schaden, Tempo, Magazin bzw. Reichweite,│
│ Nahkampf Dolch │ Gewicht, Knopf „nehmen“ oder „110 Sold“      │
│ Kopf       –   │                                              │
│ Gewicht, Tempo │                                              │
│ Feldpost       │                                              │
│ [Einstellungen] [Sammlung 3/12] [       IN DEN GRABEN       ]│
└──────────────────────────────────────────────────────────────┘
```

**Geordneter Unterstand** **[M]** (Auftrag 1.1.2027, HL-87: nicht karg, nicht unorganisiert). **[C]** Alles passt ab etwa 1190 × 600 ohne Rollen auf den Bildschirm. Links steht immer, was man trägt. **Waffen**: jede Waffe und der Helm als Karte, noch nicht Gekauftes hängt als Schatten an der Wand; die Werte zählen gekaufte Upgrades mit, die Balken vergleichen im selben Platz. Kaufen und Nehmen geht direkt an der Karte, das Durchschalten reihum (HL-71, HL-72) entfällt. **Ausbau**: die sieben Upgrades nach Waffe, Stellung, Mann, die Perks beim Mann. **Lager**: zwölf Fächer. Der Reiter sagt, wie viel man sich dort gerade leisten kann, und bleibt nach einem Kauf offen.

**Hauptmenü und Einstellungen** **[M]** (Wunsch 15.12.2026): Ein richtiges Hauptmenü vor dem Unterstand (Spielen, Einstellungen, Was ist neu). Eine Einstellungsseite, in der man alles Mögliche einstellt, mindestens: Fadenkreuz (Form, Größe, Farbe, Dicke, Abstand, Punkt in der Mitte), Farben der Oberfläche, Größe der Oberfläche (Skalierung), dazu die bestehenden Werte (Empfindlichkeit, Y-Achse, Lautstärke, Sichtfeld). Einstellungen gelten sofort und bleiben gespeichert. **[M]** Für Fadenkreuz, Akzent und HUD gibt es einen eingebauten Farbwähler mit Farbfeld, Farbtonregler und Hex-Eingabe (HL-37). Die Vorschau folgt jeder gültigen Änderung direkt. **[M]** Escape öffnet ein Spielmenü mit Grafik, Fadenkreuz und weiteren Einstellungen; Tab bleibt dem Inventar. **[C]** Pause-Startseite: Weiterspielen, Einstellungen, Steuerung und Einsatz verlassen (mit Rückfrage nach der Abbruch-Regel). Hauptmenü und Pause teilen die Reiter Grafik (Auflösungsstufen 50/75/100 %, Standard 100 %, und Sichtfeld), Fadenkreuz, Oberfläche, Ton und Maus. Die Auflösung betrifft nur den Renderer; HUD und Menüs bleiben scharf.

**Steuerung** **[M]** (HL-63, 22.12.2026): Eine Übersicht aller Tasten (Bewegen, Waffen, Graben, Sonstiges), erreichbar aus Hauptmenü und Pause. Beim ersten Einsatz erscheinen kurze Hinweise unter der Wellen-Tafel, einer nach dem anderen und passend zur Lage: laufen, zielen und schießen, nachladen, Nahkampf, Brüstung flicken. **[C]** Jeder steht höchstens 8 s und verschwindet, sobald es getan ist; was gezeigt oder getan wurde, kommt auf diesem Gerät nicht wieder. Was nie gepasst hat, kann in einem späteren Einsatz noch kommen. Alte Spielstände bekommen keine Hinweise; „Hinweise erneut zeigen“ setzt sie zurück. Esc wirkt in den Menüs wie „Zurück“.

**Im Einsatz (HUD):** Verletzungen statt LP-Balken: Blut am Bildrand, bei schweren Verletzungen Atem und Herzschlag; die Bildmitte bleibt frei. Waffen und Munition im Stil des Ersten Weltkriegs, bei Einnahme eines Brüstungs-Segments eine deutliche Meldung. **[M]**

Ausdauer, Munition (Magazin/Reserve), Etappe und Welle („Etappe 3 · Welle 2/4“), Sold des Einsatzes, Zustand der 4 Brüstungs-Segmente als kleine Balken und Brotbeutel-Belegung bleiben ablesbar. Verletzungsstufen ab 70, 40 und 20 LP (Atem ab 40, Herzschlag ab 20), weiche Übergänge bei Schaden und Heilung. Option „Lebenspunkte als Zahl zeigen“, standardmäßig aus. Geräusche folgen der Effektlautstärke. **[C]**

**Aufgeräumtes HUD** **[M]** (Wunsch 31.12.2026, HL-83: weniger Bildfläche, bessere Brüstungsanzeige, dramatischere Verletzung mit Blut statt brauner Flecken, unterscheidbare Waffen). **[C]** Keine Kästen um Daueranzeigen. Oben die Etappe und je Welle ein Kreidestrich (vorbei blass, laufend rot); wie viele Tote noch kommen, sagt das Spiel nicht **[M]** (Rückmeldung #312, 1.1.2027). Darunter die Linie: vier Reihen Sandsäcke von West nach Ost, die mit dem Schaden verschwinden (ab 60 % gelb, ab 30 % rot, offen rot leuchtend), ▲ zeigt, vor welchem Segment man steht. Unten links Sold und Brotbeutel, die Ausdauer nur, wenn sie nicht voll ist. Unten rechts die Waffen als Bild, der Name nur bei der in der Hand, die Kugeln im Lauf groß. Die Waffenbilder rechnet `tools/waffenbilder.ts` aus den 3D-Modellen. Jeder Treffer schlägt am Rand kurz rot aus; bei jeder Verletzungsstufe kommen Blutspritzer dazu, unter 20 LP rückt der Rand näher und pulsiert.

**Stopp-Bildschirm** nach „Die Welle bricht“ **[M]** (neu mit HL-88, Rückmeldung 1.1.2027: „sehr statische Fakten … wie soll das den Spielspaß fördern“; Inhalt **[C]**):

```
┌ ETAPPE 3 GEHALTEN ────────────────── Rekord: Etappe 3 ┐
│ Links der Mitte gab die Brüstung in der dritten Welle  │
│ nach. Jetzt liegen dort neue Säcke. 36 Tote liegen     │
│ jetzt still.                                           │
│               Heimkehren oder vorrücken?               │
│ ┌ SICHER ───────────────┐ ┌ WARTET AUF DICH ─────────┐ │
│ │ 291 Sold              │ │ Etappe 4                 │ │
│ │ +118 in dieser Etappe │ │ Neu: Brocken · ~169 Sold │ │
│ │ [Orden] [P08 (55 %)]  │ │ Wenn du fällst, sind     │ │
│ │                       │ │ 146 Sold und Funde weg.  │ │
│ │ [ZUM UNTERSTAND]      │ │ [VORRÜCKEN]              │ │
│ └───────────────────────┘ └──────────────────────────┘ │
│ Umrüsten: P08 (55 %) [Anlegen]      ▸ Einzelheiten     │
└────────────────────────────────────────────────────────┘
```

- **Feldbericht:** zwei bis drei Sätze, mehrere Fassungen je Lage. Er nennt nur, was die Sim als Ereignis gemeldet hat (Durchbruch mit Ort und Welle, Flicken, Nahkampf, Kopftreffer, Artillerie), dazu knappes Überleben bis 35 LP. Gleiche Etappe, gleicher Text.
- **Abrechnung:** Der Sold zählt hoch, die Funde erscheinen nacheinander. Jede Taste und jeder Klick überspringt das. Umrüsten wiederholt es nicht.
- Alle bisherigen Zahlen stehen unter „Einzelheiten“.

**Gefallen-Bildschirm:** Was verloren ging (Funde, halber Sold), was bleibt (alle Upgrades), erreichte Etappe und Rekord. **[C]**

## 15. Spielstand und Konto

- **Gast** spielt sofort, sein Fortschritt liegt lokal im Browser. **[M]**
- **Konto:** kommt in Version 2 (§22, Entscheidung Maximilian 29.12.2026). Vorschlag dann: Anmeldung per Klick über Google, Discord oder GitHub über einen fertigen Dienst (Supabase, kostenlose Stufe), keine eigenen Passwörter, der Gast-Fortschritt wird beim Anlegen übernommen. **[M]**
- Der Spielstand liegt **von Anfang an hinter einer Schnittstelle** `SpielstandSpeicher` (laden, speichern). Version 1 hat nur die lokale Umsetzung, das Konto folgt in Version 2. **[M]**
- **Inhalt** (nur das Nötigste) **[C]**: Formatversion, Sold, Upgrade-Stufen, Perks (gekauft und angelegt, HL-73), Lager mit Zustand, Rekord, Einstellungen und, solange ein Einsatz läuft, der Einsatzstand (für die Abbruch-Regel).
- Gespeichert wird beim Betreten des Unterstands, beim Kauf, beim Start eines Einsatzes und an **jedem Stopp-Bildschirm**. Dort wird der Einsatzstand gesichert: Etappe, Einsatz-Sold, Brotbeutel und getragene Funde. Während einer Etappe wird nichts gespeichert. **[C]**
- Bevor jemand außer Maximilian und eingeladenen Testern spielt, braucht es **Datenschutzerklärung und Impressum**. **[M]**

## 16. Wirtschaft und Rechenmodell

### 16.1 Sold **[C]**

```
Etappen-Grundsold  S(n) = 40 × 1,25^(n−1)
Kill-Sold          1 je Kill, 2 bei Kopftreffer-Kill, 3 bei Nahkampf-Kill  [M] (Gespräch 14.12.2026)
Wertsachen         3 Fundstellen × 58 % Wertsachen × 1,1 (seltener Fund) × Ø (7,5 % + 1 % je Etappe ab 2, höchstens +10 %) von S(n)
                   ≈ +14 % von S(n) in Etappe 1, +34 % ab Etappe 11  (HL-31, HL-53)
Linie gehalten     10 % von S(n) je Segment, das nie offen war  (HL-79d; Modell: 2 von 4 Segmenten)
Etappen-Sold       S(n) + Kill-Sold + Wertsachen     (gerundet; Tabelle 16.3)
Tod                −50 % des im Einsatz verdienten Solds, Funde weg
```

Weil der Sold mit der Tiefe wächst, lohnt sich das Vorrücken (Push your luck). Etappe 6 zahlt fast das Dreifache von Etappe 1. **[C]** Modell (HL-22): 20 % der Kills sind Kopfschüsse, 10 % Nahkampf.

**Wofür Sold, wenn alles gekauft ist?** In Version 1 bleibt nur das Instandsetzen von Funden. Danach geht es um den Rekord. Was übrig bleibt, wird in Version 2 für neue Inhalte gebraucht. Das ist gewollt und keine Lücke. **[C]**

### 16.2 Druck gegen Leistung **[C]**

Das Modell rechnet grob, mit Absicht. Es entscheidet, ob eine Etappe „haltbar“ ist:

```
Druck D(n)     = Gegner-HP der Etappe / Haltezeit
                 Gegner-HP = G(n) × Ø-HP der Mischung × HP-Faktor(n)
                 Haltezeit = 120 s × (1 + 0,10·Brüstung + 0,12·Draht
                                       + 0,12·Stahlhelm + 0,04·Ausdauer)
Leistung L(n)  = Kills/s der Spielweise × Ø-HP × Licht (+6 % mit Leuchtraketen) × Können
                 Kills/s je Waffe = Schuss/s (inkl. Nachladen) × Trefferquote × Risiko
                                    / erwartete Treffer bis zum Kill (Kopfanteil, Überschuss verfällt)
                 Schütze        = M98 + 0,25 × beste Nebenwaffe/Nahkampf
                 Grabenkämpfer  = (0,55 × P08 + 0,55 × Nahkampf) × (1 + 0,04·Ausdauer)
haltbar        wenn L/D ≥ 1; „knapp“ wenn 1 ≤ L/D < 1,2
Dauer T(n)     = 85 s + max(G(n) × 2,5 s, Gegner-HP / L)   (85 s seit HL-79a, vorher 75 s)
```

Nicht haltbar → keine Dauer.

Annahmen für einen Durchschnittsspieler (Können 1,0): Trefferquote M98 70 % mit 25 % Kopftreffern, P08 60 % mit 20 % Kopftreffern, Nahkampf 85 %. Weil Nahkampf den Spieler aussetzt, fließen Spaten, Keule und Geschärfter Spaten nur zu 55 %, der Dolch nur zu 60 % und die Fäuste (schwächste Nahkampfwaffe, HL-43) nur zu 50 % in die Rechnung ein. Geometrie, Gewicht und Laufwege bildet das Modell nicht ab. Dafür gibt es die Spieltests.

**Referenzspieler:** Er rückt vor, solange die nächste Etappe bequem haltbar ist. Eine knappe Etappe wagt er noch, dort fällt er mit 25 % Wahrscheinlichkeit. Danach kehrt er um und kauft in fester Reihenfolge (P08 → Brüstung I → Spitzgeschoss I → Dolch → Helm → Ausdauer I → Draht I → Spitzgeschoss II → …). Gerechnet wird mit Erwartungswerten, deshalb ist das Ergebnis deterministisch.

### 16.3 Ergebnis

| Etappe | Gegner | HP-Faktor | Sold | Start: L/D | Dauer Start | Vollausbau: L/D      | Dauer voll |
| ------ | ------ | --------- | ---- | ---------- | ----------- | -------------------- | ---------- |
| 1      | 24     | 1,0       | 87   | 1,67       | 2:37        | 7,11 (Schütze)       | 2:25       |
| 2      | 30     | 1,2       | 110  | 1,56       | 2:42        | 5,88 (Schütze)       | 2:40       |
| 3      | 36     | 1,4       | 136  | 1,25       | 3:01        | 4,21 (Grabenkämpfer) | 2:55       |
| 4      | 42     | 1,6       | 169  | 0,84       | –           | 2,98 (Grabenkämpfer) | 3:10       |
| 5      | 48     | 1,8       | 206  | 0,61       | –           | 2,41 (Schütze)       | 3:25       |
| 6      | 54     | 2,0       | 251  | 0,53       | –           | 2,07 (Schütze)       | 3:40       |
| 7      | 60     | 2,2       | 306  | 0,46       | –           | 1,59 (Schütze)       | 3:55       |
| 8      | 66     | 2,4       | 374  | 0,40       | –           | 1,37 (Schütze)       | 4:10       |
| 9      | 72     | 2,6       | 458  | 0,33       | –           | 1,06 (Schütze)       | 4:42       |
| 10     | 78     | 2,8       | 562  | 0,26       | –           | 0,96 (Schütze)       | –          |
| 11     | 84     | 3,0       | 690  | 0,24       | –           | 0,87 (Schütze)       | –          |
| 12     | 90     | 3,2       | 843  | 0,23       | –           | 0,80 (Schütze)       | –          |

- **Start** (M98 und Spaten) hält Etappe 1 bis 3. Der Repetierer bleibt zäh, so wie gewollt. **[M]**
- **Vollausbau** hält etwa Etappe 8 bis 9, das ist der erwartbare Rekord in Version 1.

**Verlauf des Referenzspielers (Können 1,0):**

| Einsatz | erreicht         | Sold (Erwartung) | Käufe danach                                                                      |
| ------- | ---------------- | ---------------- | --------------------------------------------------------------------------------- |
| 1       | Etappe 3         | +291             | P08, Brüstung I, Spitzgeschoss I, Dolch, Stahlhelm                                |
| 2       | Etappe 4         | +434             | Ausdauer I, Draht I, Spitzgeschoss II, Nahkampfdrill I                            |
| 3       | Etappe 6 (knapp) | +714             | Brüstung II, Ladedrill I, Leuchtraketen, Draht II, Spitzgeschoss III, Ausdauer II |
| 4       | Etappe 8 (knapp) | +1.198           | Nahkampfdrill II, Brüstung III, Ladedrill II                                      |

| Können          | Etappen bis alles gekauft | Spielzeit   | Einsätze | Rekord |
| --------------- | ------------------------- | ----------- | -------- | ------ |
| 0,8 (schwächer) | 23                        | ~75 min     | 5        | 7      |
| **1,0**         | **21**                    | **~66 min** | **4**    | **8**  |
| 1,2 (stärker)   | 18                        | ~58 min     | 3        | 8      |

Das liegt im Zielkorridor von 20 bis 25 Etappen. Gute Spieler sind schneller fertig, schwächere brauchen länger, aber nie mehr als 25 Etappen.

**Was man wissen sollte:**

- **Eingekauft wird im Block.** Pro Rückkehr kauft man 3 bis 6 Sachen, im Schnitt also gut ein Kauf pro gehaltener Etappe. Der Unterstand ist der Laden, und auch bei Earn to Die kauft man zwischen den Läufen mehrere Upgrades auf einmal. **[C]**
- **Folge von Wahl A:** Ein Rekordlauf bis Etappe 8 oder 9 dauert am Stück etwa 25 Minuten. Ist das in Spieltests zu lang, kommen Sprungpunkte (Wahl B) in Version 2.

### 16.4 Werkzeug und Regeln **[C]** (Weg A, Abschnitt 18)

- Formeln und Tabellen stehen **an einer Stelle**: Daten in `src/data/` (`upgrades.ts`, `funde.ts`, Wirtschaftskonstanten), Rechnung in `src/sim/wirtschaft.ts`. Spiel und Modell importieren beide dieselben Funktionen.
- `tools/rechenmodell.ts` gibt die Tabellen aus 16.3 aus. Ein Vitest-Test prüft:
  - Bei Können 1,0 sind es 20 bis 25 Etappen, bei Können 0,8 höchstens 28.
  - Mehr Können braucht höchstens 3 Etappen mehr als die nächstniedrigere Können-Stufe (Schritte von 0,1). **[M]** (13.12.2026: strenge Monotonie geht mit den Preisen und dem Sold nicht auf, weil bessere Spieler tiefer gehen und öfter knapp fallen; Feintuning nach Spieltest.)
  - Beide Spielweisen liegen bei Vollausbau innerhalb von ±1 Etappe.
  - Die Startausrüstung hält Etappe 2, aber nicht Etappe 4.
    Bricht eine Preisänderung den Korridor, wird die CI rot.
- Nach jedem Spieltest wird **Können** kalibriert: die tatsächlich erreichte Etappe gegen die Vorhersage. Danach werden Preise und Sold angepasst, nicht das Modell verbogen.
- Der Entwurf des Skripts aus dieser Design-Runde liegt bei, ist aber nur zum Kalibrieren gedacht und nicht als Code-Vorlage.

## 17. Was aus dem alten Code wird

Die Sortierung wurde am 8. Dezember freigegeben. **[M]**

- **Bleibt:** Stack, CI und Pages-Deploy, goldene Regel, `sim/math`, `sim/rng`, `sim/player`, `sim/collision`, `sim/navgraph`, `sim/weapon`, `sim/enemies`, `input`, `audio` (Basis), Teile von `ui/hud` und der Graben-Baukasten `data/module.ts`.
- **Wird umgebaut:**
  - `sim/wave`: 4 Wellen pro Etappe, „Welle bricht“.
  - `sim/einsatz`: Etappen-Stopp mit Zurück oder Vorrücken, Tod, Abbruch.
  - `data/sektor`: kompakter Abschnitt.
  - `sim/front`: Brüstung mit 4 Segmenten.
  - `data/waffen`, `data/gegner`.
  - `render`: Kapseln raus, Modelle und Effekte rein.
- **Geparkt** (bleibt in der Git-Historie): Zermürbungs-Uhr, Home-Line, Hinterland, Lagekarte, Kompass, `probe-graben`, `testlevel`, AP6-03 bis 05.
- **Weg:** Sparring-, Audit- und Ticket-Dateien wandern nach `docs/archiv/`, `KONZEPT.md` wird von diesem Dokument abgelöst.
- **Vorgehen:** `arbeitspaket-6` nach `main`, Tag `konzept-v0.3`, dann Aufräumen im ersten Paket.
- **Golden-Anker** (deterministische Referenzläufe) werden während des Umbaus übersprungen (`skip`, mit Verweis aufs Paket) und danach neu gesetzt. Die CI bleibt grün. **[C]**

## 18. Ansätze

**Etappenstart** (am 8. Dezember entschieden, **[M]**):

- **A, immer ab Etappe 1** (gewählt): einfach, Fortschritt direkt spürbar. Nachteil: Rekordläufe werden lang.
- **B, Sprungpunkte alle 3 Etappen:** ohne Leerlauf, aber mehr Bau und eine Regel mehr. Vorgemerkt für Version 2.

**Wie Sold, Preise und Tempo gebaut werden** (am 8. Dezember entschieden, **[M]**):

- **A, gemeinsame Formeln für Spiel und Rechenskript** (gewählt): Die Zahlen können nicht auseinanderlaufen, jede Änderung ist sofort nachgerechnet. Nachteil: Das Können des Spielers wird nur grob geschätzt, Spieltests bleiben der Maßstab.
- **B, das Modell nur als Tabelle im Dokument:** am schnellsten, aber nach wenigen Anpassungen stimmen Spiel und Tabelle nicht mehr überein.
- **C, ein Bot spielt die echte Simulation:** am genauesten, aber ein eigenes Projekt. Vorgemerkt für Version 2 (Agent „balancing-sim“), wenn das Spielgefühl steht.

## 19. Fertig, wenn … (Abnahme Version 1)

1. Ein neuer Gast kommt ohne Erklärung vom Unterstand in den Einsatz und zurück.
2. Alle 12 Upgrades (20 Stufen) lassen sich kaufen und wirken spürbar. Funde lassen sich finden, heimbringen, instand setzen und verkaufen.
3. Beide Spielweisen sind spielbar und fühlen sich verschieden an. Maximilian bestätigt das im Spieltest.
4. Der Rechenmodell-Test ist grün (Abschnitt 16.4).
5. 60 Bilder pro Sekunde auf dem Referenz-Laptop bei 30 Gegnern.
6. Der Spielstand übersteht Neuladen (lokal im Browser). Das Konto mit Rechnerwechsel kommt in Version 2.
7. Kapseln sind durch animierte Mid-Poly-Zombies ersetzt, Waffengefühl und Ton nach Abschnitt 8 und 13 sind vorhanden.
8. Tor aus Teil 1: Tester spielen es freiwillig ein zweites Mal.

## 20. Dem Bauenden überlassen

- Paketschnitt und Reihenfolge der Arbeit (Plan). Vorgabe: jedes Paket ein sichtbarer Sprung, Reihenfolge der Lebendigkeit beachten, Spielstand-Schnittstelle früh.
- Struktur von Modulen und Typen innerhalb der goldenen Regel, Tastenbelegung außer E (Interagieren) und G (Leuchtrakete), UI-Gestaltung im Rahmen der Skizzen.
- Wahl der Asset-Quellen innerhalb der Lizenzregeln und konkrete Effekt-Umsetzung.
- Feinwerte (Partikel, Kamerastoß, Lautstärken).

## 21. Offen (nicht blockierend)

- Tester für Version 1 benennen. **[M]** offen
- Referenz-Laptop festlegen. Bis dahin gilt ein Laptop mit integrierter Intel- oder AMD-Grafik aus den Jahren 2020 bis 2022, in Chrome. **[C]**
- Vor dem ersten öffentlichen Link: Datenschutzerklärung und Impressum (§15). Der Konto-Dienst wird erst mit Version 2 gewählt.
- Schreibzugriff für Claude auf das Repo und `WORKFLOW.md` für den Cloud-Ablauf (Fahrplan Schritt 4).

## 22. Später (Version 2 und danach)

**Kern von Version 2: die größere Welt** **[M]** (Entscheidung 14.12.2026): Statt eines Abschnitts eine größere Karte mit prozedural erzeugten Gräben und Gebieten, durch die man weiter vorrückt, mit Dörfern oder einer Stadt, Händler, Gasthaus und Gebieten zum Plündern. Das Vorrücken aus §5 ist das Gerüst. Version 1 bleibt kompakt.

Konto (Anmeldung, Spielstand auf jedem Rechner) · Koop · weitere Abschnitte mit eigener Geometrie und Sprungpunkten · feindliche Soldaten · Gas-Tote, Gasgranate und Gasmaske · Grabenpanzer (Platz „Körper“) · Wandwaffen (Sturm-MP 18 u. a.) · Granaten als weitere Spielweise · Skins als Rekord-Belohnung · begehbarer Unterstand · Bot-Simulation fürs Balancing · Konzept v0.3 als eigener Modus.
