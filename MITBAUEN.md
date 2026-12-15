# Mitbauen an „Halt die Linie“

Für Freunde, die mit ihrem eigenen Claude-Abo helfen wollen. Du musst nichts
programmieren und nichts von Git wissen. Dein Claude baut selbstständig, du
spielst abends einen Link und sagst „passt“ oder was nicht stimmt.

So läuft es danach jede Woche:

1. Dein Claude startet zu festen Zeiten von allein, nimmt sich ein freies
   Paket, baut es und meldet sich mit einer Push-Nachricht.
2. In der Nachricht steht ein Spiel-Link. Du spielst und schaust, ob das Neue
   funktioniert.
3. Du antwortest deinem Claude im Chat: „passt“ oder was komisch ist. Den Rest
   (einarbeiten, freischalten) macht Claude.

---

## Teil A – einmal einrichten (etwa 20 Minuten)

### Was du brauchst

- Ein Claude-Abo, in dem Claude Code dabei ist (Pro oder Max).
- Eine E-Mail-Adresse für ein kostenloses GitHub-Konto.

### Schritt 1: GitHub-Konto anlegen (du)

GitHub ist die Seite, auf der der Code des Spiels liegt.

1. Öffne <https://github.com/signup>.
2. E-Mail, Passwort und einen Benutzernamen eingeben, z. B. `tom-spielt`. Den
   Namen brauchst du gleich.
3. Den Code aus der Bestätigungsmail eingeben. Den Plan „Free“ wählen.
   Fragebögen kannst du überspringen.

### Schritt 2: Maximilian Bescheid geben (du)

Schick Maximilian deinen GitHub-Benutzernamen.

### Schritt 3: Einladen (Maximilian)

1. Auf <https://github.com/kwe3rtz/halt-die-linie> oben **Settings** öffnen.
2. Links **Collaborators** → **Add people** → den Benutzernamen eingeben →
   hinzufügen.

### Schritt 4: Einladung annehmen (du)

Du bekommst eine E-Mail von GitHub („invited you to collaborate“). Auf
**View invitation** und dann **Accept invitation** klicken.

### Schritt 5: Claude mit GitHub verbinden (du)

1. Öffne Claude (App oder <https://claude.ai>) und starte eine neue
   **Claude-Code-Sitzung** in der Cloud. Fragt Claude nach GitHub, mit deinem
   neuen Konto anmelden und den Zugriff erlauben.
2. Als Repository `kwe3rtz/halt-die-linie` auswählen.
3. Den ganzen Text aus dem grauen Kasten unten einfügen und abschicken. Vorher
   ersetzt du `DEIN-GITHUB-NAME` durch deinen Benutzernamen.
4. Claude richtet dir daraufhin die geplante Aufgabe ein und fragt dich höchstens
   nach den Wochentagen. Bestätigen, fertig.

Meldet Claude, dass es keinen Zugriff auf das Repository hat, schick die
Meldung an Maximilian. Meist fehlt dann Schritt 3 oder 4.

```text
Richte mir bitte eine geplante Aufgabe „Halt die Linie – Bau-Lauf (DEIN-GITHUB-NAME)“ ein,
die in der Cloud läuft, mit dem Modell Sonnet, Push-Nachrichten an, an diesen Tagen:
Di, Do und Sa um 10:17 Uhr (Zeitzone Europe/Berlin). Ich kenne mich mit Git und
Programmieren nicht aus. Der Text der Aufgabe soll genau dieser sein:

Bau-Lauf für „Halt die Linie“ (Repo kwe3rtz/halt-die-linie) im Auftrag von
DEIN-GITHUB-NAME. Repo klonen (git clone --depth 50), dann
.claude/commands/bauen.md lesen und genau befolgen.

Wenn die Aufgabe eingerichtet ist, starte bitte gleich den ersten Lauf.
```

---

## Teil B – im Alltag

- **Push-Nachricht kommt:** Link öffnen, spielen, das ausprobieren, was in der
  Nachricht steht. Der Link funktioniert im Browser am PC (Maus und Tastatur).
- **Alles gut:** Öffne die Sitzung, aus der die Nachricht kam, und schreib
  „passt“.
- **Etwas ist komisch:** Schreib es einfach so hin, wie du es erlebt hast,
  z. B. „Beim Nachladen ist die Waffe kurz verschwunden“. Claude bessert nach
  und meldet sich wieder.
- **Eigene Idee oder Fehler:** Auf GitHub unter
  <https://github.com/kwe3rtz/halt-die-linie/issues> auf **New issue** und
  dann **Idee** oder **Fehler melden** wählen, Felder ausfüllen. Oder deinem
  Claude sagen: „Leg bitte eine Idee an: …“. Maximilian entscheidet, ob eine
  Idee ins Spiel kommt. Beim Ausformulieren helfen ChatGPT oder Gemini, siehe
  `docs/KI-HELFER.md`.
- **Neue Aufgabe:** Für jede Aufgabe eine neue Claude-Sitzung starten, nicht
  im alten Chat weiterschreiben. Das spart Kontingent.
- **Du bist unsicher, wie etwas abläuft** (z. B. „Darf ich schon die nächste
  Aufgabe anfangen, obwohl Claude noch eine Frage hat?“): Frag deinen Claude
  in einer Sitzung mit dem Spiel. Er kennt die Regeln und antwortet dir.
- **Pause machen:** Die geplante Aufgabe in Claude abschalten. Angefangene
  Pakete bleiben dir zugewiesen. Sag Maximilian Bescheid, dann kann er sie
  freigeben.

## Teil C – Umstellung vom 15.12.2026 (einmal, wer schon mitbaut)

Wir arbeiten jetzt sparsamer, damit die Claude-Kontingente länger reichen. Für
dich ändert sich fast nichts. Einmal in einer **neuen** Claude-Sitzung mit dem
Spiel diesen Satz schicken:

```text
Lies MITBAUEN.md, Abschnitt „Einrichtung für Claude“, und stell meine geplante Aufgabe
darauf um. Wenn du sie nicht selbst ändern kannst, sag mir Schritt für Schritt, was ich
klicken muss.
```

### Einrichtung für Claude

Für den Claude eines Mitbauers, wenn er die Umstellung macht:

1. Konto feststellen: `gh api user --jq .login`. Den Bereich des Mitbauers aus
   `STATUS.md` „Arbeitsteilung“ nennen (ein Satz).
2. Die geplante Bau-Lauf-Aufgabe des Mitbauers auf das Modell **Sonnet** stellen
   und ihren Text ersetzen durch den Text aus Teil A, Schritt 5 (ab „Bau-Lauf
   für …“), mit seinem GitHub-Namen. Tage und Uhrzeit bleiben. Geht das mit
   deinen Werkzeugen nicht: dem Mitbauer in einfachen Schritten sagen, wo er
   klicken und was er einfügen muss.
3. Keinen Verwalter-Lauf einrichten, der läuft nur bei Maximilian.
4. Dem Mitbauer in drei kurzen Sätzen ohne Fachbegriffe sagen, was sich ändert:
   Ideen und Fehler über die Formulare, pro Aufgabe eine neue Sitzung, Fragen
   zum Ablauf einfach an Claude.

## Wie doppelte Arbeit verhindert wird

- Jedes Paket ist ein Issue auf GitHub. Wer es baut, steht im Feld
  **Assignees**. Dein Claude trägt dich ein, bevor es anfängt, und Maximilians
  Claude rührt es dann nicht an. Umgekehrt genauso.
- Übersicht für alle: <https://github.com/kwe3rtz/halt-die-linie/issues>. Rechts
  neben jedem Issue sieht man das Bild dessen, der es baut. Zusätzlich steht in
  `STATUS.md` unter „Jetzt“, wer gerade was baut.
- Maximilian verteilt die Pakete: Er trägt dich als Assignee ein. Dein Claude
  baut nur, was dir zugewiesen ist. Ist nichts mehr da, meldet er „Nichts frei“
  – dann Maximilian Bescheid sagen.
- Die genauen Regeln (Rückfragen, Pausen, Übernahme) stehen in `WORKFLOW.md`
  „Spielregeln für Aufgaben“. Lesen musst du sie nicht, dein Claude kennt sie.

## Was Maximilian entscheidet

Die Regeln des Spiels (in `docs/design.md` mit [M] markiert) und welche Pakete
gebaut werden dürfen (Label `bereit`). Was du freigibst, ist sofort für alle
unter <https://kwe3rtz.github.io/halt-die-linie/> spielbar. Maximilian kann
jederzeit Einspruch erheben.
