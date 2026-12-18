# Zentrale (Projekt-Übersicht, HL-30)

Adresse: https://kwe3rtz.github.io/halt-die-linie/zentrale/ (Vorschau eines
PRs: `…/pr-<nr>/zentrale/`). Code: `zentrale/index.html`, `src/zentrale/`
(`logik.ts` wertet aus, `app.ts` zeigt an). Liest beim Öffnen die öffentliche
GitHub-API, nichts wird gespeichert außer einem optionalen Token im Browser.

## Was sie zeigt

| Bereich                      | Inhalt                                                                                                                                                                                                                  | Woher                                                                                                                  |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Kopfleiste                   | Version 1 in % (x von y auf `main`), Knopf Live-Spiel, Knopf aktuelles Test-Bündel                                                                                                                                      | Meilenstein „Version 1“ (ohne „nicht geplant“); offener PR `buendel-*` bzw. `zum-testen`                               |
| Radar: Wartet auf Maximilian | offene `idee`/`frage` ohne Antwort von `kwe3rtz`; Bündel/PRs mit `zum-testen`                                                                                                                                           | Antwort = Kommentar von `kwe3rtz`, der mit ja/nein/passt/angenommen/abgelehnt beginnt oder „(Maximilian im …)“ enthält |
| Radar: Mitbauer & KIs        | **Leerlauf:** S4MW, weitere Mitbauer oder Codex ohne Issue mit `bereit`/`in-arbeit`. **Wartet:** Zeile „Abhängig von:“ nennt ein offenes Issue – rot = Vorgänger offen, gelb = Vorgänger geprüft, aber nicht auf `main` | Assignees, Label `codex`, Issue-Text                                                                                   |
| Radar: Stau                  | Dependabot-PRs; PRs und Issues (`in-arbeit`, `frage`, `idee`, `zum-testen`, `geprueft`, `bug`) seit 2 Tagen still                                                                                                       | `updated_at`                                                                                                           |
| Brett                        | Entscheidung offen · Bereit & In Arbeit · Prüfung & Bündel (Zähler „X von 3“, Vorschau-Link, „im Bündel #n“) · Fertig auf `main` (letzte 10)                                                                            | Labels; ein Issue mit geprüftem PR steht als PR in Spalte 3                                                            |
| KI-Radar-Export              | `<pre id="ki-radar-summary">`, ≤ 15 Zeilen; Knöpfe Markdown/JSON                                                                                                                                                        | aus derselben Auswertung                                                                                               |

Badges: `kwe3rtz` + `codex` → Codex, `kwe3rtz` → Claude, `S4MW` → @S4MW, andere → @login.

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

## Schreiben (optional, mit Token)

Zahnrad → eigener GitHub-Token, bleibt nur im Browser (`localStorage`).

- Nur `kwe3rtz`: Knöpfe Ja / Ja + Bereit / Nein an Ideen. Postet
  `ja … (Maximilian im Watcher-Chat)`; „Ja + Bereit“ setzt zusätzlich `bereit`.
- Jeder mit Schreibrecht: Schnell-Ticket mit **Art** (Idee, Aufgabe, Bug),
  **An wen** und **Meilenstein** (`Version 1`, `Version 1.1`, ohne):
  - Verwalter: kein Assignee; Idee → `idee`, Bug → `bug`, Aufgabe ohne Label
    (der Verwalter sortiert ein).
  - Claude / @S4MW: Assignee `kwe3rtz` bzw. `S4MW`; Idee → `idee`, sonst
    `bereit` (Bug zusätzlich `bug`).
  - Codex: `bereit` + `codex`, Assignee `kwe3rtz`, Kommentar mit
    `@codex`-Auftrag.
- Token für `kwe3rtz`: Fine-grained, nur dieses Repo, Issues „Read and write“.
  Mitbauer (fremdes Repo) können keinen Fine-grained Token dafür anlegen –
  sie brauchen keinen: Tickets und Ideen weiter über ihren Claude oder die
  Formulare auf GitHub.

Ohne Token: 60 GitHub-Abrufe pro Stunde, ein Laden braucht 4. Deshalb lädt
die Seite ohne Token nur alle 5 Minuten selbst neu, mit Token jede Minute;
im Hintergrund-Tab gar nicht.
