# ChatGPT und Gemini als Helfer

Im Repo bauen Claude und Codex (siehe `AGENTS.md`). Der ChatGPT-Chat und
Gemini helfen beim **Vordenken**, damit Claude weniger nachdenken muss und unser
Claude-Kontingent länger reicht. Das Ergebnis landet immer als Issue auf
GitHub oder als kurzer Auftrag an Claude.

## Einmal einrichten

1. Auf GitHub `docs/KI-KONTEXT.md` öffnen, oben rechts „Copy raw file“.
2. **ChatGPT:** In den Einstellungen bei den benutzerdefinierten Anweisungen
   einfügen und speichern. Ab dann kennt jeder neue Chat das Spiel.
3. **Gemini:** Neuen Chat „HL Kontext“ anlegen, den Text als erste Nachricht
   schicken. Für Spielfragen immer in diesem Chat weiterschreiben.
4. Ändert sich `docs/KI-KONTEXT.md` (steht dann im CHANGELOG), Schritt 2 und 3
   wiederholen.

## Wer macht was

| Aufgabe                                                                | Wer     |
| ---------------------------------------------------------------------- | ------- |
| Idee ausdenken, Zahlen und Balancing durchrechnen, Akzeptanzkriterien  | ChatGPT |
| Stimmungsbilder und Referenzen (keine fertigen Spiel-Grafiken)         | ChatGPT |
| Langen Text prüfen: Widersprüche im Design, Fehlerbeschreibung ordnen  | Gemini  |
| Kleine Frage zu einer einzelnen Datei oder einem Babylon-Grundprinzip  | Gemini  |
| Alles, was mehrere Dateien betrifft, Code, Tests, GitHub               | Claude  |
| Pakete und Bilder mit Label `codex` (läuft über GitHub, nicht im Chat) | Codex   |

Faustregel: Kopieren lohnt sich nur bei kleinen, abgeschlossenen Fragen.
Betrifft etwas mehrere Dateien oder das Zusammenspiel im Spiel, direkt Claude.

## Anwendungsfälle mit Vorlagen

### 1. Neue Idee zu einem fertigen Issue machen (ChatGPT)

> Ich habe eine Idee für Halt die Linie: <Idee in eigenen Worten>. Stell mir
> höchstens 5 Rückfragen zu Spielgefühl und Zahlen. Danach gib mir das
> ausgefüllte Formular „Idee“.

Ergebnis auf GitHub unter Issues → New issue → **Idee** einfügen. Maximilian
entscheidet; bei Ja setzt Claude `bereit` und baut es ohne eigenes Brainstorming.

### 2. Balancing durchrechnen (ChatGPT)

> Die Toten kommen in 4 Wellen je Etappe. Wie viel Sold sollte ein
> Kopfschuss bringen, wenn ein Upgrade 120 Sold kostet und man es nach etwa
> 2 Etappen kaufen können soll? Rechne es vor und gib eine Tabelle mit 3
> Varianten (leicht, normal, hart).

Die gewählte Variante ins Feld „Zahlen und Begriffe“ eines Issues oder als
Kommentar ins bestehende Issue.

### 3. Spieltest-Eindrücke in Fehler und Wünsche sortieren (Gemini)

> Hier meine Notizen vom Spieltest: <Stichpunkte, so wie sie sind>. Trenne in
> Fehler und Wünsche. Fehler als Formular „Fehler“, Wünsche als Formular
> „Idee“. Fasse Doppeltes zusammen.

Jedes Formular als eigenes Issue anlegen. Kleine Rückmeldungen zu einem
offenen PR stattdessen direkt im PR oder an Claude im Chat.

### 4. Fehlerbeschreibung klarer machen (Gemini)

> Mein Freund schreibt: „<seine Nachricht>“. Mach daraus eine Fehlermeldung
> mit nummerierten Schritten zum Nachstellen. Frag nach, was fehlt.

### 5. Widersprüche im Design finden (Gemini)

`docs/design.md` auf GitHub öffnen, den betroffenen Abschnitt kopieren:

> Prüfe diesen Abschnitt auf Widersprüche und Lücken, vor allem bei Munition,
> Sold und Wellen. Liste nur echte Probleme, je mit einem Satz Vorschlag.

Echte Funde als Kommentar ins passende Issue oder als `idee`-Issue.

### 6. Eine Stelle im Code verstehen (Gemini)

Datei auf GitHub öffnen, „Copy raw file“:

> Erkläre mir ohne Fachbegriffe, was diese Datei macht und wo die Zahl für
> <z. B. Nachladezeit> herkommt.

Nur zum Verstehen. Ändern lässt du es von Claude mit einem Satz („Nachladezeit
der P08 auf 1,8 s, Issue #…“).

### 7. Stimmung und Referenzen sammeln (ChatGPT)

> Beschreibe 5 Bildideen für die Atmosphäre eines nächtlichen Grabens 1916:
> Licht, Farben, Geräusche. Kurz, als Stichpunkte für ein Issue.

Ergebnis ins Atmosphäre-Issue (z. B. HL-17) als Kommentar. Fertige Grafiken
oder Texturen aus ChatGPT nicht ins Spiel übernehmen.

### 8. Frage zu einer Babylon-Technik (Gemini)

> Wie funktioniert in Babylon.js grundsätzlich Nebel, der nur im Graben liegt?
> Nur das Prinzip, kein fertiger Code.

Das Prinzip als Hinweis ins Issue. Den Code schreibt Claude passend zu unserem
Stand.

## Aufgaben von Claude an ChatGPT (nur mit ChatGPT Plus)

Claude legt Aufgaben für ChatGPT selbst an: ein Issue mit Label `chatgpt` und
einen kleinen PR „ChatGPT: …“, der den Auftrag in `docs/chatgpt/AUFGABEN.md`
einträgt. Dieser PR weckt ChatGPT automatisch.

**Einmal einrichten (ChatGPT, Bereich „Work“ bzw. „Scheduled“):** Neue Aufgabe
anlegen, Auslöser „GitHub: Pull Request geöffnet“ im Repo
`kwe3rtz/halt-die-linie`, Bedingung „Titel beginnt mit ChatGPT:“, Name
„HL – Aufträge“, Benachrichtigung an. Anweisung:

```text
Ein neuer Auftrag für „Halt die Linie“ ist da. Lies im Repo kwe3rtz/halt-die-linie zuerst
docs/KI-KONTEXT.md, dann im geöffneten Pull Request den neuen Eintrag in
docs/chatgpt/AUFGABEN.md. Führe ihn genau aus (Bilder erzeugen bzw. Text schreiben).
Schicke mir die Ergebnisse mit einem Satz: „Bitte in den Ordner eingang/ hochladen
(Dateiname beginnt mit <Issue-Nummer>-) und in #<Issue> ‚fertig‘ schreiben.“ Erfinde nichts dazu, kein „im Stil von …“.
```

**Danach musst du nur noch:** die Bilder ansehen und herunterladen, auf GitHub
in den Ordner `eingang/` wechseln, **Add file → Upload files**, Bilder
hineinziehen (Dateiname mit Issue-Nummer vorne, z. B. `72-holz.png`),
**Commit changes**, dann im Issue „fertig“ schreiben. Nicht als
Kommentar-Anhang: den kann Claude nicht herunterladen. Gefällt dir ein Bild nicht, sag es ChatGPT im selben
Chat, bevor du hochlädst. Claude holt die Bilder beim nächsten Lauf ab, baut
sie ein und schließt das Issue.

**Falls die Aufgabe nichts liefert** (z. B. keine Bilder): im ChatGPT-Projekt
„nächste Aufgabe“ schreiben, dann nimmt ChatGPT den obersten offenen Eintrag.
Ohne Plus geht dasselbe mit Gemini: Auftrag aus `AUFGABEN.md` kopieren.

## Was nicht über ChatGPT oder Gemini läuft

- Code ins Repo kopieren: Den schreiben Claude oder Codex, nie per Kopieren.
- Fragen zum Ablauf (wer nimmt was, darf ich schon …): die beantwortet dein
  eigener Claude in einer Sitzung mit dem Repo.
- Freigaben und Rückmeldungen zu einem PR: direkt im PR oder an Claude.
