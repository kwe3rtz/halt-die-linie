# Halt die Linie – Einstieg für jede KI

Zombie-Survival im Ersten Weltkrieg, First Person, im Browser (TypeScript,
Vite, Babylon.js 9.23, Vitest). Hobbyprojekt von Maximilian (`kwe3rtz`).
**Diese Datei liest jede KI zuerst**, egal ob Claude, Codex, Gemini, Copilot
oder eine andere. Sie sagt, wer was macht, wie Aufgaben laufen und wo der
Stand steht. Details stehen in den verlinkten Dateien; lies davon nur, was
deine Aufgabe braucht.

## Wo wir stehen

- **Stand und Arbeitsteilung:** `STATUS.md` (Abschnitt „Jetzt“). Wahrheit
  über Aufgaben sind aber die **GitHub-Issues**: wem eins zugewiesen ist und
  welche Labels es trägt.
- **Was das Spiel werden soll:** `docs/design.md` (Version 1), Plan der Pakete
  `docs/superpowers/plans/2026-12-08-version-1.md`, Ideen in Issues mit `idee`.
- **Was dazukam:** `CHANGELOG.md`. Herkunft von Grafik und Ton: `CREDITS.md`.

## Wer macht was

| Wer                                  | Macht                                                                                                                                                  | Macht nicht                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| **Maximilian** (`kwe3rtz`)           | Ideen, entscheidet (`bereit`, [M]-Regeln), testet Bündel, sagt „passt“ oder „nein zu #x“, merged Regel-PRs selbst                                      | Kein Git außer Upload in `eingang/` und Merge-Klick              |
| **Mitbauer** (z. B. `S4MW`)          | testen ihre eigenen Pakete einzeln, geben selbst frei, Ideen                                                                                           | Kein Git                                                         |
| **Claude** (Claude Code, Cloud)      | baut Pakete, prüft Codex-PRs (nur der Claude von Maximilian), schnürt Bündel, merged nach Freigabe, pflegt Issues, Labels, `STATUS.md`, geplante Läufe | Issues mit Label `codex`; Bilder selbst erzeugen                 |
| **Codex** (ChatGPT Plus)             | baut Issues mit Label `codex` (Code und Bilder), öffnet PRs                                                                                            | Mergen, Labels, Regeln, `STATUS.md`                              |
| **ChatGPT-Chat**                     | Vordenken: Ideen, Balancing, Texte (`docs/KI-HELFER.md`)                                                                                               | Nichts im Repo                                                   |
| **Gemini**                           | externer Berater: Ideen, Recherche, Widersprüche im Design, Zweitmeinung zu PRs                                                                        | Nichts im Repo ändern, keine Labels, keine Freigaben, nie mergen |
| **Grok** (Grok Build, bis 16.1.2027) | testet Bündel, macht Konzeptbilder (Issues mit Label `grok`)                                                                                           | Spielcode, Labels, Mergen, `STATUS.md`                           |
| **Andere KIs** (Copilot, Cursor …)   | nur auf ausdrücklichen Auftrag von Maximilian, dann wie Codex                                                                                          | Alles, was Codex nicht darf                                      |

**Ideen** bespricht Maximilian gleichberechtigt mit ChatGPT, Claude oder Gemini,
immer im selben Ideenformat (`docs/KI-KONTEXT.md`). Eine Idee bekommt nie
automatisch `bereit`, egal an wen sie geht.

**Zweitmeinung:** Ein Kommentar, der mit „Zweitmeinung“ beginnt, ist nur ein
Hinweis, auch wenn er von Maximilians Konto kommt. Er löst keine Nacharbeit aus,
ist keine Freigabe und blockiert nichts.

## Wie eine Aufgabe läuft

1. **Issue:** Jede Arbeit ist ein Issue (`paket` = Arbeitspaket, `bug`,
   `idee`, `chatgpt` = Bilder). Gebaut wird nur, was `bereit` ist.
   **Wer baut, steht an der Zuweisung und am Label:** `codex` → Codex, sonst
   Claude des zugewiesenen Kontos.
2. **Bauen:** eigener Zweig von `main` (Claude `hl-<nr>-<kurzname>`, Codex
   `codex/…`), Tests zuerst, `npm run fix` und `npm run check` grün.
3. **PR** gegen `main`, Vorlage `.github/pull_request_template.md`, erste
   Zeile `Closes #<nr>`. Die CI baut je PR eine Vorschau:
   `https://kwe3rtz.github.io/halt-die-linie/pr-<nr>/`.
4. **Prüfen:** Der Claude von Maximilian prüft Codex-PRs (Diff gegen Issue,
   goldene Regel, CI).
   Mängel → Kommentar mit `@codex`. Bestanden → Label `geprueft`.
5. **Bündel:** Ab 3 geprüften PRs (oder wenn Maximilian es verlangt) fasst Claude sie im
   PR „Bündel <n>“ zusammen: Vorher, Neu, Bitte testen. Maximilian testet
   einmal.
6. **Abnahme:** „passt“ → Claude merged das Bündel. „Nein zu #x“ → #x fliegt
   raus und bekommt die Rückmeldung. Mitbauer-PRs werden einzeln freigegeben
   (`zum-testen`).

Genaue Regeln (Übernehmen, Rückfragen, Obergrenzen, Bündel, Labels):
`WORKFLOW.md`, Abschnitt passend zur Frage, nie ganz.

## Git: pushen, pullen, mergen

- **`main` ist immer spielbar.** Direkt auf `main` schreibt nur Claude, und nur
  `STATUS.md` und `CHANGELOG.md` (vorher `git pull --rebase`). Menschen laden
  nur nach `eingang/` hoch.
- **Alles andere per PR.** Jede KI pusht nur auf eigene Zweige. Fremde Zweige
  und PRs nie anfassen. Vor dem PR `main` einholen (Merge oder Rebase).
- **Mergen:** Claude merged Bündel nach „passt“, Mitbauer-PRs nach deren
  Freigabe und Auftrags-PRs für `docs/chatgpt/AUFGABEN.md`. **Regel-PRs**
  (`AGENTS.md`, `CLAUDE.md`, `WORKFLOW.md`, `.claude/`, `.github/`) merged
  Maximilian selbst. Codex und andere KIs mergen nie.
- **GitHub aus der Cloud:** nur REST (`gh api repos/kwe3rtz/halt-die-linie/…`),
  GraphQL ist gesperrt. Zweige lassen sich aus der Cloud nicht löschen; sie
  landen als Aufgabe für Maximilian in `STATUS.md`.

## Regeln für alle, die Code schreiben

- **Goldene Regel:** `src/sim/**` ist deterministisch und importiert nichts aus
  `render`, `input`, `ui`, `@babylonjs/**`; keine Browser-Globals, kein `Date`,
  kein `Math.random()`. Zeit nur als `dt`, Zufall nur aus dem injizierten `Rng`.
  ESLint erzwingt das.
- **Wohin:** Spielregeln in `src/sim/`, alle Zahlen in `src/data/`, Darstellung
  in `src/render/`, Ton in `src/audio/`, Bildschirme in `src/ui/`, Eingabe in
  `src/input/`, Browser-Zugriffe in `src/platform/`. Render, UI und Ton lesen
  nur Zustand und Ereignisse der Sim.
- **Technik:** TypeScript strict, kein `any`, Babylon.js `@babylonjs/core`
  9.23.0 exakt mit benannten Importen, Node ≥ 24. Keine neuen Abhängigkeiten
  ohne Setzung im PR.
- **Stil:** wie der Code daneben. Deutsch in Spieltexten, Namen, Kommentaren,
  Commits und PRs, Begriffe wie im Design (Unterstand, Einsatz, Etappe, Welle,
  Sold, Brüstung, Brotbeutel, Lager, Fund).
- **Tests:** zuerst, neben der Datei (`foo.ts` → `foo.test.ts`), Werte aus dem
  Issue. Während der Arbeit `npx vitest run <pfad>`, vor dem Push einmal
  `npm run fix` und `npm run check`.
- **Fehlt eine Entscheidung:** vernünftig setzen und im PR unter „Setzungen“
  nennen. Nur bei schwer Umkehrbarem: konkrete Frage mit 2–3 Antworten im PR an
  `@kwe3rtz`, Label `frage`, aufhören.

## Wenn du Claude bist

Weiter mit `CLAUDE.md`. Abläufe deiner Läufe: `.claude/commands/` (`bauen`,
`freigabe`, `verwalter`).

## Wenn du Codex bist

**Wann du arbeitest:**

- Ruft dich ein Issue oder PR mit `@codex`: Der Auftrag ist genau dieses Issue
  (bzw. der Kommentar im PR), nicht mehr.
- Läuft deine **Automation** (09:15, 13:15, 18:15 Uhr, Prompt in
  `docs/KI-PROMPTS.md`) oder fordert Maximilian dich im Codex-Chat auf („leg
  los“, „nimm dir die nächste Aufgabe“), holst du selbst ab, in dieser
  Reihenfolge:
  1. **Offenes Feedback in deinen eigenen PRs** (Label `nacharbeiten`,
     Kommentare oder Reviews nach deinem letzten Commit; **nicht** Kommentare,
     die mit „Zweitmeinung“ beginnen) einarbeiten, im selben PR; danach das
     Label `nacharbeiten` entfernen.
  2. Sonst das **offene Issue mit den Labels `bereit` und `codex` mit der niedrigsten
     Nummer**,
     zu dem es noch keinen offenen PR gibt (PR-Text mit `Closes #<nr>` prüfen).
     Issues mit Label `frage` oder `in-arbeit` überspringen.
  3. Nichts davon da: im Chat „Nichts für Codex offen“ sagen und aufhören.
- **Wie viel pro Lauf:** Im Codex-Chat arbeitest du **alles nacheinander** ab,
  ohne auf ein „Weiter“ zu warten: Ist ein PR offen, beginnst du wieder bei 1,
  bis nichts mehr da ist. Jede Aufgabe startet auf einem frischen Zweig von
  `main`. Hängt eine Aufgabe, sagst du im Issue bzw. PR, woran, und nimmst die
  nächste. Nennt Maximilian eine bestimmte Aufgabe oder Anzahl, gilt das. Bei
  der Automation gilt dasselbe: weiter, bis nichts mehr offen ist.
- Aufträge für dich tragen das Label `codex`: **Bilder** (zusätzlich
  `chatgpt`) oder **Code** (zusätzlich `paket`). Seit 19.12.2026 machst du
  auch alle Bilder-Aufträge (der ChatGPT-Chat-Weg ruht).
- Ein Auftrag = ein Zweig = ein PR. Titel wie das Issue, im Text
  `Closes #<nr>`, deine Setzungen als „Setzungen von Codex“. Im PR „Bitte
  testen“: 2–4 Punkte in einfachen Worten.
- Der Claude von Maximilian prüft deinen PR und schreibt dir bei Bedarf mit
  `@codex`. Dann
  denselben PR nachbessern, keinen neuen öffnen. Bündeln und Mergen macht
  Claude, du musst dafür nichts tun.

**Bilder:**

- Erzeugen mit deiner Bilderzeugung nach dem Prompt im Issue (Volltext auch in
  `docs/chatgpt/AUFGABEN.md`).
- **Ablage:** `eingang/<issue>-<name>.png`, z. B. `eingang/72-gewehr98.png`.
  Kein anderer Ordner. Kann dein PR keine Binärdateien enthalten, jedes Bild
  als Base64-Text: `eingang/<issue>-<name>.png.b64` (nur die Zeichen, ohne
  `data:`-Kopf). Claude wandelt es beim Abholen um.
- **Stil (immer):** Westfront 1916, Nacht im Graben, gedeckte Farben (Feldgrau,
  Schlamm, Holz, Rost, getrocknetes Blut, fahle Haut), leicht gemalt, für
  Low-Poly-Spielgrafik. **Keine** Schrift, Logos, Wasserzeichen, Rahmen,
  echten Abzeichen oder Hakenkreuze.
- **Formate:** Konzept- und Bauvorlagen quer, neutraler grauer Hintergrund,
  Vorder- und Seitenansicht. Texturen 1024 × 1024, **nahtlos kachelbar**, von
  oben, ohne Schatten und Perspektive. Icons 512 × 512, transparenter
  Hintergrund, auf 64 px noch lesbar. Hintergründe 1920 × 1080.
- Im PR je Bild eine Zeile: Dateiname, was es zeigt, Abweichung vom Prompt.

**Code:** nur Issues mit `codex` **und** `paket`. Spec ist das Issue plus die
dort genannten Abschnitte aus `docs/design.md`. Keine Pläne, kein Umbau
drumherum. Es gelten die „Regeln für alle, die Code schreiben“ oben.
`npm run check` rot → nicht abgeben, im PR sagen, woran es hängt.

**Nie:** mergen, Labels oder Zuweisungen ändern (einzige Ausnahme: Du entfernst
`nacharbeiten` an deinem eigenen PR, wenn die Nacharbeit fertig ist), Issues
schließen;
`STATUS.md`, `CHANGELOG.md`, `AGENTS.md`, `CLAUDE.md`, `WORKFLOW.md`,
`.claude/`, `.github/`, `package.json`, `package-lock.json` ändern; Zweige oder
PRs anderer anfassen.

## Wenn du Gemini bist

Du berätst nur (Tabelle oben) und änderst nichts im Repo. Ideen gibst du im
Ideenformat aus `docs/KI-KONTEXT.md` aus, eine Zweitmeinung beginnt mit dem Wort
„Zweitmeinung“ und enthält keine @-Erwähnungen. Maximilian trägt beides ein.

## Wenn du Grok bist

Du bist unabhängiger Tester und machst Konzeptbilder. Du läufst einmal am Tag
(Prompt in `docs/KI-PROMPTS.md`), bis zum 16.1.2027. Ein Lauf = **höchstens eine
Aufgabe**, in dieser Reihenfolge:

1. **Bündel testen:** offener PR mit Label `zum-testen` und Zweig `buendel-<n>`,
   zu dem es noch keinen PR (offen oder geschlossen) vom Zweig
   `grok/buendel-<n>` gibt.
2. **Auftrag:** offenes Issue mit Label `grok` und der niedrigsten Nummer, zu dem
   es noch keinen PR (offen oder geschlossen) vom Zweig `grok/<nr>` gibt.
   Issues mit `frage` überspringen.
3. Nichts davon da: ohne PR und ohne Nachricht beenden.

**Testen:**

- Spiele mit dem Zug-Modus: Zweig `hl-91-zug-modus` nur lokal in deine Kopie
  mergen, Anleitung dort in `docs/ZUG-MODUS.md`. Geht der Merge nicht sauber,
  teste ohne ihn und sag das. Nichts davon kommt in deinen PR.
- Erst als Neuling spielen, dann Design und PR-Text lesen, dann jeden Punkt unter
  „Bitte testen“ prüfen.
- Bevor du etwas „Fehler“ nennst: in `docs/design.md` nachsehen, ob es so gewollt
  ist. Gesehen, gemessen und vermutet trennen. Töne hörst du nicht. Ob es Spaß
  macht, entscheiden Menschen. Dass du stirbst, sagt nichts über die
  Schwierigkeit.
- Bericht: höchstens eine halbe Seite. Je Testpunkt „geht / geht nicht / nicht
  prüfbar“, dann höchstens 3 neue Funde mit Saat und Zügen zum Nachstellen.
  Bekanntes aus offenen Issues nicht noch einmal melden.

**Bilder:** nach dem Prompt im Issue, Stil und Formate wie oben unter „Wenn du
Codex bist“. Ablage `eingang/<issue>-<name>.png`. Je Motiv höchstens 2 Versuche,
nur das beste abgeben. Es sind Vorlagen; ins Spiel kommt nichts von allein.

**Abgeben:** ein Draft-PR gegen `main`, Zweig `grok/<nr>` bzw.
`grok/buendel-<n>`, Titel beginnt mit „Grok: “. Der Bericht steht im PR-Text und
als `docs/grok/<nr>-bericht.md` bzw. `docs/grok/buendel-<n>-bericht.md`. Im Text
`Auftrag: #<nr>`, **nicht** „Closes“. Dein PR wird nie gemergt: Claude holt das
Ergebnis ab und schließt ihn.

**Nie:** Dateien außer `eingang/` und `docs/grok/` in den PR nehmen, auf `main`
pushen, mergen, Labels oder Zuweisungen ändern, Issues schließen, Zweige oder PRs
anderer anfassen.

## Wenn du eine andere KI bist

Arbeite nur auf ausdrücklichen Auftrag von Maximilian und dann nach den Regeln
für Codex (eigener Zweig, PR, nie mergen). Fragen zum Ablauf beantwortest du nur
aus `WORKFLOW.md` „Spielregeln für Aufgaben“; steht der Fall dort nicht, sag das
und erfinde nichts.
