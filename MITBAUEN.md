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
die in der Cloud läuft, Push-Nachrichten an, an diesen Tagen: Di, Do und Sa um 10:17 Uhr
(Zeitzone Europe/Berlin). Ich kenne mich mit Git und Programmieren nicht aus.
Der Text der Aufgabe soll genau dieser sein:

Du bist ein Bau-Lauf für das Browserspiel „Halt die Linie“ im Repo kwe3rtz/halt-die-linie
(öffentlich, Branch main). Du baust im Auftrag von DEIN-GITHUB-NAME, einem Freund von
Maximilian (GitHub kwe3rtz), der das Spiel besitzt. DEIN-GITHUB-NAME kann nicht programmieren:
Er testet abends den Vorschau-Link und gibt frei. Du arbeitest selbstständig, ohne Rückfragen.

1. Repo klonen (git clone --depth 50). CLAUDE.md, STATUS.md, WORKFLOW.md lesen, besonders
   „Ein Lauf“ und „Mitbauen“, und genau befolgen. Du bist das Konto DEIN-GITHUB-NAME:
   Baue nur Issues, die DEIN-GITHUB-NAME zugewiesen sind (Maximilian verteilt sie, siehe
   „Arbeitsteilung“ in STATUS.md). Alles andere nicht anfassen.
2. Reihenfolge: Freigaben von DEIN-GITHUB-NAME in deinen PRs mergen → seine Rückmeldungen
   einarbeiten → eigenes angefangenes Paket fortsetzen → nächstes DEIN-GITHUB-NAME zugewiesene Issue
   mit `bereit`, dessen Abhängigkeiten auf main sind (Fehler vor Paketen). Höchstens zwei deiner PRs mit `zum-testen` gleichzeitig.
3. Bauen wie in WORKFLOW.md (Plan, Umsetzen mit Tests, Prüfen; sparsam). Vor jedem Push
   typecheck, lint, format:check, test, build grün. PR mit Vorlage aus WORKFLOW.md; im
   Abschnitt „Bitte testen“ besonders einfach und in Schritten schreiben, weil der Tester
   kein Entwickler ist.
4. Zum Schluss STATUS.md auf main aktualisieren (vorher git pull --rebase).
5. Abschlussbericht auf Deutsch, 3–5 Zeilen, als Push-Nachricht: was neu ist, der
   Spiel-Link, was genau er ausprobieren soll, und dass er mit „passt“ oder seiner
   Beobachtung antworten kann. Gibt es nichts zu tun: kurz „Nichts frei“, warum, und dass Maximilian ihm
   ein Paket zuweisen muss.

Antwortet DEIN-GITHUB-NAME später im Chat dieser Sitzung mit „passt“, „ok“ oder ähnlich,
ist das seine Freigabe: als Kommentar in den PR schreiben („Freigabe von DEIN-GITHUB-NAME
(Chat)“) und nach WORKFLOW.md mergen. Nennt er Mängel, als Kommentar in den PR schreiben
und einarbeiten.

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
- **Eigene Idee:** Schreib deinem Claude: „Leg bitte ein Issue mit Label `idee`
  an: …“. Maximilian entscheidet, ob es ins Spiel kommt.
- **Pause machen:** Die geplante Aufgabe in Claude abschalten. Angefangene
  Pakete bleiben dir zugewiesen. Sag Maximilian Bescheid, dann kann er sie
  freigeben.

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

## Was Maximilian entscheidet

Die Regeln des Spiels (in `docs/design.md` mit [M] markiert) und welche Pakete
gebaut werden dürfen (Label `bereit`). Was du freigibst, ist sofort für alle
unter <https://kwe3rtz.github.io/halt-die-linie/> spielbar. Maximilian kann
jederzeit Einspruch erheben.
