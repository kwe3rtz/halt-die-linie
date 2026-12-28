# ChatGPT, Claude und Gemini als Helfer

Im Repo bauen Claude und Codex (siehe `AGENTS.md`). **Ideen besprichst du mit
der KI, die dir gerade passt:** ChatGPT, Claude oder Gemini sind dabei
gleichberechtigt und nutzen dasselbe Ideenformat (`docs/KI-KONTEXT.md`). ChatGPT
und Gemini schonen dabei unser Claude-Kontingent. Das Ergebnis landet immer als
Issue auf GitHub.

**Gemini ist externer Berater:** Ideen, Recherche, Widersprüche im Design,
Zweitmeinung zu PRs. Er ändert nichts im Repo, setzt keine Labels, gibt nichts
frei und merged nie.

## Einmal einrichten

1. Auf GitHub `docs/KI-KONTEXT.md` öffnen, oben rechts „Copy raw file“.
2. **ChatGPT:** In den Einstellungen bei den benutzerdefinierten Anweisungen
   einfügen und speichern. Ab dann kennt jeder neue Chat das Spiel.
3. **Gemini:** Neuen Chat „HL Kontext“ anlegen, den Text als erste Nachricht
   schicken. Für Spielfragen immer in diesem Chat weiterschreiben.
4. **Claude-Chat ohne Repo:** den Text als erste Nachricht schicken. Eine Sitzung
   mit dem Repo kennt ihn schon.
5. Ändert sich `docs/KI-KONTEXT.md` (steht dann im CHANGELOG), Schritt 2 bis 4
   wiederholen.

## Wer macht was

| Aufgabe                                                                | Wer                         |
| ---------------------------------------------------------------------- | --------------------------- |
| Idee ausdenken, Zahlen und Balancing durchrechnen, Akzeptanzkriterien  | ChatGPT, Claude oder Gemini |
| Recherche, Widersprüche im Design, Zweitmeinung zu PRs                 | Gemini                      |
| Fehlerbeschreibung ordnen, kleine Frage zu einer Datei oder zu Babylon | Gemini oder ChatGPT         |
| Stimmung und Referenzen beschreiben                                    | ChatGPT                     |
| Alles, was mehrere Dateien betrifft, Code, Tests, GitHub               | Claude                      |
| Pakete und Bilder mit Label `codex` (läuft über GitHub, nicht im Chat) | Codex                       |

Faustregel: Kopieren lohnt sich nur bei kleinen, abgeschlossenen Fragen.
Betrifft etwas mehrere Dateien oder das Zusammenspiel im Spiel, direkt Claude.

## Anwendungsfälle mit Vorlagen

### 1. Neue Idee zu einem fertigen Issue machen (ChatGPT, Claude oder Gemini)

> Ich habe eine Idee für Halt die Linie: <Idee in eigenen Worten>. Stell mir
> höchstens 5 Rückfragen zu Spielgefühl und Zahlen. Danach gib mir das
> ausgefüllte Ideenformat.

Ergebnis auf GitHub unter Issues → New issue → **Idee** einfügen. Maximilian
entscheidet. Bei Ja wird daraus ein Paket. Gebaut wird es erst, wenn er
ausdrücklich `bereit` dazusagt; eine Idee bekommt das nie automatisch.

### 2. Balancing durchrechnen (ChatGPT, Claude oder Gemini)

> Die Toten kommen in 4 Wellen je Etappe. Wie viel Sold sollte ein
> Kopfschuss bringen, wenn ein Upgrade 120 Sold kostet und man es nach etwa
> 2 Etappen kaufen können soll? Rechne es vor und gib eine Tabelle mit 3
> Varianten (leicht, normal, hart).

Die gewählte Variante ins Feld „Zahlen und Begriffe“ eines Issues oder als
Kommentar ins bestehende Issue.

### 3. Spieltest-Eindrücke in Fehler und Wünsche sortieren (Gemini)

> Hier meine Notizen vom Spieltest: <Stichpunkte, so wie sie sind>. Trenne in
> Fehler und Wünsche. Fehler als Formular „Fehler“, Wünsche im
> Ideenformat. Fasse Doppeltes zusammen.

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

### 9. Zweitmeinung zu einem PR (Gemini)

> Lies `AGENTS.md` und diesen PR: <Link oder Text>. Passt er zum Issue und zum
> Design? Nenne höchstens 5 echte Probleme, je mit einem Satz Vorschlag. Beginne
> mit „Zweitmeinung“ und verwende keine @-Erwähnungen.

Klappt der Import eines Zweigs in Gemini nicht, PR-Beschreibung und Diff als Text
einfügen (Diff: an die Adresse des PRs `.diff` anhängen, alles kopieren).

Die Antwort als Kommentar in den PR kopieren. Das Wort „Zweitmeinung“ muss ganz
vorne stehen: Dann ist sie nur ein Hinweis, löst keine Nacharbeit aus und
blockiert nichts. Willst du etwas davon geändert haben, schreib es in einem
eigenen Kommentar.

## Bilder

Bilder laufen über Codex: Claude legt ein Issue mit `chatgpt` und `codex` an,
Codex liefert per PR. Du musst nichts kopieren oder hochladen.

## Was nicht über ChatGPT oder Gemini läuft

- Code ins Repo kopieren: Den schreiben Claude oder Codex, nie per Kopieren.
- Fragen zum Ablauf (wer nimmt was, darf ich schon …): die beantwortet dein
  eigener Claude in einer Sitzung mit dem Repo.
- Freigaben und Rückmeldungen zu einem PR: direkt im PR oder an Claude.
