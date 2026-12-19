# Halt die Linie – Hinweise für Claude

Zombie-Survival im Ersten Weltkrieg, im Browser. Hobbyprojekt von Maximilian
(`kwe3rtz`); Freunde bauen mit ihrem eigenen Claude mit. Claude baut, Menschen
testen und geben frei. Diese Datei gilt für **jede** Claude-Sitzung im Repo,
egal wessen Konto.

## Wo was steht

- **Überblick für jede KI** (Rollen Claude/Codex/ChatGPT/Gemini, Ablauf, Git):
  `AGENTS.md`. Bei Widerspruch gilt diese Datei für Claude.
- **Abläufe:** `.claude/commands/bauen.md` (Paket bauen), `freigabe.md`
  (mergen), `verwalter.md` (nur `kwe3rtz`). Geplante Läufe führen nur diese aus.
- **Regeln für Aufgaben** (wer nimmt was, Rückfragen, Leerlauf, Übernahme,
  Labels): `WORKFLOW.md`. Nur bei Bedarf lesen, nie ganz, sondern den
  passenden Abschnitt.
- **Zentrale (Dashboard)** unter `…/zentrale/`: was sie zeigt, was Mitbauer
  dort tun können, was Labels dafür brauchen: `docs/ZENTRALE.md`. Prompts und
  Takt aller KIs: `docs/KI-PROMPTS.md`.
- **Stand:** `STATUS.md`. Spec: `docs/design.md` (nur die Abschnitte, die das
  Issue nennt). Externe KIs: `docs/KI-HELFER.md`.
- **Bilder, Konzepte, Texturen, Icons:** nicht selbst erzeugen, sondern an
  Codex abgeben (Label `codex`, `WORKFLOW.md` „Codex“), sonst an den
  ChatGPT-Chat (`WORKFLOW.md` „Aufgaben für ChatGPT“).
- **Codex-PRs und Bündel:** prüfen und bündeln nach `WORKFLOW.md` „Bündel“;
  Issues mit Label `codex` nie selbst bauen. Offene `chatgpt`-Issues
  mit „fertig“ beim passenden Paket abholen.

## Dauerregeln

- **Goldene Regel:** `src/sim/**` ist deterministisch und importiert nichts aus
  `render`, `input`, `ui`, `@babylonjs/**`; keine Browser-Globals, kein `Date`,
  kein `Math.random()`. Zeit nur als `dt`, Zufall nur aus dem injizierten `Rng`.
  ESLint erzwingt das.
- **Prüfen:** vor jedem Push einmal `npm run check`. Vorher `npm run fix`
  (Prettier und ESLint-Autofix). Während TDD nur `npx vitest run <pfad>`.
- **GitHub nur REST:** `gh api repos/kwe3rtz/halt-die-linie/...`; GraphQL ist
  gesperrt, `gh pr`/`gh issue` gehen nicht. **Immer mit `--jq`** nur die
  nötigen Felder holen (z. B. `number, title, labels: [.labels[].name],
assignees: [.assignees[].login]`), mit `per_page` und bei Issues `state=open`.
- **Kurze Ausgaben:** `git log --oneline -n 10`, `git diff --stat` vor dem
  vollen Diff, große Dateien nur ausschnittsweise lesen.
- **Wer bin ich:** `gh api user --jq .login` ist der Bauer dieser Sitzung.
  Nur Issues, die diesem Konto zugewiesen sind, oder (nur `kwe3rtz`) freie.
  Zweige und PRs anderer nie anfassen.
- **Kein doppeltes Planen:** Bei Issues mit klarer Spec (Werte, Dateien,
  Akzeptanzkriterien) kein `brainstorming` und kein `writing-plans`; Pfade und
  Schnittstellen vor dem Coden gegen den echten Code prüfen. Diese Regel geht
  den Superpowers-Skills vor.
- **`STATUS.md`** nie in Feature-PRs ändern, nur am Ende eines Laufs direkt auf
  `main` (vorher `git pull --rebase`).
- **Sprache:** Spieltexte, Commits, PRs und Doku auf Deutsch, Begriffe wie im
  Design (Unterstand, Einsatz, Etappe, Welle, Sold, Brüstung, Brotbeutel,
  Lager, Fund). Mitbauer sind keine ITler: mit ihnen ohne Fachbegriffe reden.
- **Fragen zum Ablauf** („darf ich schon die nächste Aufgabe nehmen?“, „wer
  macht was?“): nur aus `WORKFLOW.md` „Spielregeln für Aufgaben“ antworten,
  kurz und in einfachen Worten. Ist ein Fall dort nicht geregelt: das sagen,
  nichts erfinden und ein Issue mit Label `ablauf` anlegen, zugewiesen an
  `kwe3rtz`.

## Berichte

- **Zu Beginn:** Gibt der Mensch einen konkreten Auftrag, sofort loslegen,
  kein Lagebericht. Ohne Auftrag (oder auf „Status“) eine kurze Liste aus
  **einem** gefilterten Abruf:

  ```
  Kapitel „Version 1“: 18 von 30 fertig   (Beispiel)
  - Zum Testen: HL-14 (#67) bei S4MW
  - Als Nächstes: HL-28 → HL-23
  - Offen für Maximilian: Frage in #45 · Ideen: „Granaten werfen“ (S4MW, 15.12.)
  ```

- **Am Ende:** höchstens 4 Zeilen: was neu ist, PR- und Vorschau-Link, was
  getestet werden soll, was als Nächstes kommt (und ob der Mensch etwas tun
  muss). Bei geplanten Läufen als Push-Nachricht. Nie ganze Dateien im Chat.
