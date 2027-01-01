# Zentrale (Projekt-Übersicht, HL-30)

Adresse: https://kwe3rtz.github.io/halt-die-linie/zentrale/ (Vorschau eines
PRs: `…/pr-<nr>/zentrale/`). Code: `zentrale/index.html`, `src/zentrale/`
(`logik.ts` wertet aus, `app.ts` zeigt an). Liest beim Öffnen die öffentliche
GitHub-API, nichts wird gespeichert außer einem optionalen Token im Browser.

## Was sie zeigt

| Bereich               | Inhalt                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Woher                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Kopfleiste            | Version 1 in % (x von y auf `main`), Knopf Live-Spiel, Knopf Version 1 (gesperrt, bis `/v1/` veröffentlicht ist), Knopf Test-Bündel, Links auf `docs/design.md` und `CHANGELOG.md`, „Letzte Claude-Aktivität vor X“ (gelb ab 24 Std.), Auto-Aktualisieren mit Pause                                                                                                                                                                                                                                                            | Meilenstein „Version 1“ (ohne „nicht geplant“); offener PR `buendel-*`; jüngster Kommentar mit Claude-Code-Fußzeile |
| Was ist zu tun?       | **Wer muss was tun?** (je Person/KI ihre offenen Schritte; geprüfte PRs gesammelt als „Bündel n schnüren“) · **Wo hängt es?** (Vorgänger offen: rot; geprüft, aber nicht auf `main`: gelb; > 2 Tage ohne Bewegung; Dependabot) · **Luft & Anstoßen** (Leerlauf, Bündel möglich, Prüfung > 1 Tag, sofort baubare Tickets) – jeweils mit ⧉-Befehl                                                                                                                                                                                | Labels, Assignees, „Abhängig von:“, `updated_at`                                                                    |
| Aktueller Stand       | **Offen** (Entscheidung nötig · Bereit zum Bauen · Wartet auf Vorgänger · Geplant) · **In Bearbeitung** (`in-arbeit`, Entwurfs-PR, Codex-Auftrag) · **Prüfung & Zusammenführung** (fertig gebaut – wartet auf Prüfung · geprüft – kommt in Bündel n · Bündel n wartet auf Abnahme) · **Fertig auf `main`** (letzte 10 geschlossenen Tickets mit Datum). Jede Karte: „Dran: …“ und „→ nächster Schritt“. Ein Ticket mit PR erscheint nur als PR. Filter: Alle, Nur meine, Codex, @S4MW, Nur Blocker, Assets (`codex`/`chatgpt`) | Labels, PR-Status; Codex-PRs (auch Bilder) prüft Claude von Maximilian (`PRUEFER_CODEX`)                            |
| Karte                 | Klick → Details: Beschreibung, „Bitte testen“ als Checkliste (Haken bleiben im Browser), Links GitHub und Vorschau. ⧉ kopiert einen Einzeiler für den Claude-Chat („Prüfe PR #120“, „Baue #52“, „Bündel bauen“, „Bündel #118 ist ok“)                                                                                                                                                                                                                                                                                          | Text von Issue bzw. PR                                                                                              |
| Was ist neu im Spiel? | die 12 neuesten Einträge aus `CHANGELOG.md` (Abschnitt „Version 1“, auch Bündel-Unterpunkte), je höchstens 2 Sätze, mit Datum (Merge des PRs, sonst Datum der Bündel-Zeile)                                                                                                                                                                                                                                                                                                                                                    | `raw.githubusercontent.com` (zählt nicht zum Limit)                                                                 |
| KI-Radar-Export       | `<pre id="ki-radar-summary">`, ≤ 15 Zeilen; Knöpfe Markdown/JSON (JSON mit Phase, Verantwortlichem und nächstem Schritt je Ticket)                                                                                                                                                                                                                                                                                                                                                                                             | aus derselben Auswertung                                                                                            |

Personen: `kwe3rtz` + `codex` → Codex, `kwe3rtz` → Claude (Maximilian), `S4MW` → @S4MW, andere → @login.

## Damit die Zentrale stimmt (für jede KI)

- Labels und Assignees so pflegen, wie `WORKFLOW.md` es sagt – die Zentrale
  liest nur diese.
- Abhängigkeiten im Issue als eine Zeile `**Abhängig von:** HL-13 (#26)`.
- Bündel-PR: Zweig `buendel-<n>`, im Text je enthaltenem PR eine Zeile `- #<nr> …`.
- PRs schließen ihr Issue mit `Closes #<nr>` im Text.

## Für KIs: Lage schnell lesen

Statt vieler Abrufe kann eine KI mit Browser die Zentrale öffnen und
`#ki-radar-summary` lesen. Ohne Browser bleibt `STATUS.md` plus ein
gefilterter REST-Abruf (`CLAUDE.md`).

## Rückmeldung geben (mit Token)

In den Details jeder offenen Karte (Klick auf den Titel; bei Bündeln und
Abnahmen auch „Testen & Rückmeldung →“):

- **✓ Passt** (nur `kwe3rtz`): Kommentar „passt … (Maximilian über die
  Zentrale)“ + Label `freigegeben` → nächster Claude-Lauf merged (`freigabe.md`).
- **✗ Nicht ok** (nur `kwe3rtz`): bei **Bündeln** gibt es je enthaltenem Paket
  ein eigenes Feld mit Häkchen „soll nachbessern“. Mit Häkchen geht der Text
  an den PR (Kommentar + `nacharbeiten`, `geprueft` weg; bei Codex mit
  `@codex`). Ohne Häkchen ist es nur eine Notiz, der PR bleibt `geprueft`.
  Das Häkchen schlägt sich beim Tippen selbst vor („passt erstmal“ → aus);
  „✓ Passt“ geht nicht, solange irgendwo eins gesetzt ist. Das obere Feld „Allgemein / neue Wünsche“ bleibt am Bündel; Claude
  macht daraus im nächsten Lauf Tickets und schließt das Bündel. Bei einzelnen
  PRs: „nicht ok – …“ + `nacharbeiten`.
- **Nur kommentieren** (jeder mit Token), mit Häkchen „… soll nachbessern“ →
  Label `nacharbeiten`. Gehört der PR Codex, beginnt der Kommentar mit
  `@codex`.
- **Codex startet dadurch nicht sofort** (Aufruf auf GitHub „currently
  unavailable“, Stand 29.12.2026). Er holt `nacharbeiten` um 09:15, 13:15 und
  18:15 Uhr ab; schneller geht es mit „leg los“ im Codex-Chat.
- Bei Fragen/Ideen: „Antwort senden“; zählt als beantwortet.
- Was danach passiert und wann: `WORKFLOW.md` „Zentrale und fester Takt“.

## Tickets steuern (mit Token, nur `kwe3rtz`)

In den Details jedes offenen Tickets, „Freigeben“ und „Befehl für Codex“ auch
direkt an der Zeile bzw. Karte:

| Knopf              | Was auf GitHub passiert                                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| ▶ Freigeben        | Label `bereit`, ohne Bearbeiter zusätzlich Zuweisung an `kwe3rtz`, Kommentar „freigegeben zum Bauen“; bei `codex`-Tickets mit `@codex`-Auftrag |
| ⧉ Befehl für Codex | nichts; kopiert den Auftrag und öffnet Codex, dort einfügen                                                                                    |
| ⏸ Zurückstellen    | `bereit` weg, Kommentar „zurückgestellt“; Ticket bleibt offen                                                                                  |
| ✎ Bearbeiten       | Titel und Text ändern; wurde das Ticket inzwischen geändert, wird nichts überschrieben                                                         |
| ✗ Ablehnen         | Kommentar „nein, abgelehnt“, Ticket als „nicht geplant“ geschlossen (fragt einmal nach)                                                        |

Claude lässt sich von hier nicht starten: Er holt Freigaben im nächsten Lauf
ab, sofort geht es mit ⧉ im Claude-Chat. Regel-PRs (Text beginnt mit
„Regel-PR: merged Maximilian“) stehen bei Maximilian: „✓ Passt – jetzt mergen“
mergt sie mit seinem Token (braucht zusätzlich „Contents: Read and write“, sonst
sagt die Zentrale, wo man auf GitHub klickt), „✗ Nicht ok“ gibt sie an Claude.

**💡 Idee reinkippen** (Kopfleiste): Freitext, erste Zeile wird der Titel;
Text im Ideenformat wird erkannt. Legt ein Issue nur mit `idee` an.

**Später, hängt nicht** (HL-85): Tickets einer späteren Version, Klammern
(Text enthält „nur die Klammer“, Teile als `- [ ] #<nr>`) und die Abnahme
stehen ruhig in einer eigenen Gruppe unter „Offen“, ohne Ampel und nicht unter
„Wo hängt es?“. Jedes sagt, worauf es wartet. Vorziehen: Details → ▶ Freigeben.
Ist vor der Abnahme nichts mehr offen, steht sie bei Maximilian.

**Ampel:** Rot = Maximilian ist dran, offener Bug oder seit 4 Tagen keine
Bewegung. Gelb = seit 2 Tagen keine Bewegung oder wartet auf Vorgänger. Die
Kacheln oben filtern das Brett. Regeln: `dringlichkeit` in `logik.ts`.

## Schreiben (optional, mit Token)

Zahnrad → eigener GitHub-Token, bleibt nur im Browser (`localStorage`).

- Nur `kwe3rtz`: Knöpfe Ja / Ja + Bereit / Nein an Ideen. Postet
  `ja … (Maximilian im Watcher-Chat)`; „Ja + Bereit“ setzt zusätzlich `bereit`.
- Jeder mit Schreibrecht: Schnell-Ticket mit **Art** (Idee, Aufgabe, Bug),
  **An wen** und **Meilenstein** (`Version 1`, `Version 1.1`, ohne):
  - **Idee:** unabhängig vom Empfänger nur das Label `idee`, niemals automatisch
    `bereit` oder `codex`, kein Auftrag an Codex. Maximilian entscheidet
    später wie bisher.
  - Verwalter: kein Assignee; Bug → `bug`, Aufgabe ohne Label
    (der Verwalter sortiert ein).
  - Claude / @S4MW: Assignee `kwe3rtz` bzw. `S4MW`; bei Aufgabe/Bug
    `bereit` (Bug zusätzlich `bug`).
  - Codex: Assignee `kwe3rtz`; nur bei Aufgabe/Bug `bereit` + `codex`,
    Kommentar mit `@codex`-Auftrag (Bug zusätzlich `bug`).
- Token für `kwe3rtz`: Fine-grained, nur dieses Repo, „Issues“ und „Pull
  requests“ je „Read and write“.
  Mitbauer (fremdes Repo) können keinen Fine-grained Token dafür anlegen –
  sie brauchen keinen: Tickets und Ideen weiter über ihren Claude oder die
  Formulare auf GitHub.

### Schnell-Ticket: Ideentext aus einem KI-Chat übernehmen (HL-62)

1. Art „Idee“ wählen, einen Ideentext aus ChatGPT, Claude oder Gemini in
   „Ideentext aus KI-Chat einfügen“ kopieren.
2. „Text übernehmen“ drücken. Die Zentrale füllt Titel, Änderung, Zahlen und
   Begriffe, Fertig-Kriterien, Abhängigkeit und „Besprochen mit“. Fett
   geschriebene Überschriften, Markdown-Rauten und Text-Codeblöcke werden
   erkannt; nicht erkannte Abschnitte bleiben im Änderungsfeld. Es wird
   nichts an eine KI gesendet.
3. Felder kontrollieren und ändern, Empfänger und Meilenstein wählen, dann
   „Anlegen“. Eine Abhängigkeit erscheint als `**Abhängig von:** #123`; bei
   „nichts bekannt“ fehlt die Zeile. Erwähnungen werden mit einem lesbaren,
   aber nicht auslösenden At-Zeichen (＠) übernommen, auch wenn sie in
   Ideenfeldern nachträglich eingetragen werden. Die Idee bekommt nur `idee`.

Die Eingabefelder bleiben auch ohne Import von Hand ausfüllbar. Aufgaben und
Bugs behalten die bisherige Kurzbeschreibung und das bisherige Verhalten.

Ohne Token: 60 GitHub-Abrufe pro Stunde, ein Laden braucht 4. Deshalb lädt
die Seite ohne Token nur alle 5 Minuten selbst neu, mit Token jede Minute;
im Hintergrund-Tab gar nicht.

## Wann passiert was?

Abschnitt unter „Was ist zu tun?“: alle automatischen Läufe mit Uhrzeit, wer und was, der nächste ist gelb markiert. Darunter der Weg eines Pakets von `bereit` bis `main`. Daten in `src/zentrale/zeitplan.ts` – ändert sich eine Uhrzeit in `WORKFLOW.md` „Zentrale und fester Takt“, dort mitziehen.
