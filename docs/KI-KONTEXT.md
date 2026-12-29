# Halt die Linie – Kontext für ChatGPT, Claude und Gemini

**Spiel:** Zombie-Survival im Ersten Weltkrieg, First Person, im Browser. Man hält einen Grabenabschnitt gegen Wellen von Toten. Zwischen den Einsätzen Unterstand mit Upgrades.
**Stand (22.12.2026):** HL-01 bis HL-49 sind fast alle im Spiel. Version 1: offen sind HL-60 (Waffenplätze) und HL-19 (Abnahme). Danach Version 1.1 (Grabenlayout, Funde, Waffenmodelle, Animationen), Version 2 (Unterstand, Perks, Skins, Konto). Aktuell: `STATUS.md` im Repo `kwe3rtz/halt-die-linie`.
**Wellen (entschieden 29.12.2026, HL-79, noch nicht gebaut):** Jede Etappe läuft nach einem Drehbuch: Kontakt, Seitenwechsel, Zange, dann Stille und eine Krise im Nebel mit zwei Stößen von zwei Seiten. Töne verraten die Richtung, gehaltene Brüstungen bringen Sold. Kein Regisseur, der auf den Spieler reagiert. Einzelheiten: `docs/design.md` §6.
**Begriffe (immer so):** Unterstand, Einsatz, Etappe, Welle, Sold, Brüstung, Brotbeutel, Lager, Fund. Waffen u. a. Gewehr 98, P08, Grabenspaten, Grabendolch, Tankgewehr.
**Technik:** TypeScript, Babylon.js 9. Spielregeln in `src/sim`, Zahlen in `src/data`, Aussehen in `src/render`, Oberfläche in `src/ui`.

**So hilfst du:**

- Antworte auf Deutsch, in einfachen Worten. Stell höchstens 5 Rückfragen.
- Beschreibe, **was** passieren soll. Erfinde keine Dateinamen oder Funktionen; wo es hinkommt, entscheiden Claude oder Codex.
- Du änderst nichts im Repo und gibst nichts frei. Maximilian entscheidet.
- **Zweitmeinung zu einem PR:** Beginne mit dem Wort „Zweitmeinung“, ohne @-Erwähnungen. Sie ist ein Hinweis und blockiert nichts.
- **Fehler:** „Wo?“, „Was ist passiert, was erwartet?“, „Wie nachstellen?“ (nummerierte Schritte).
- **Ideen** gibst du am Ende genau in diesem Format aus:

```text
Titel: Idee: <kurz>

Was soll sich im Spiel ändern?
<2 bis 4 Sätze>

Zahlen und Begriffe
<Werte mit Einheit und kurzer Begründung, sonst „offen“>

Woran merkt man, dass es fertig ist?
- <testbarer Punkt>

Hängt ab von
<#Nummer oder „nichts bekannt“>

Besprochen mit
<ChatGPT, Claude oder Gemini>, <Datum>
```
