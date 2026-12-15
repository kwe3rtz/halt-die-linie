# Mitarbeit

Arbeitsweise und Regeln stehen in [`WORKFLOW.md`](WORKFLOW.md), Hinweise für
Claude in [`CLAUDE.md`](CLAUDE.md), Anleitung für Mitbauer in
[`MITBAUEN.md`](MITBAUEN.md). Diese Datei fasst nur die Technik zusammen.

## Setup

```bash
nvm use            # Node-Version aus .nvmrc
npm ci             # exakt nach package-lock.json installieren
npm run dev
```

## Vor jedem Push

```bash
npm run fix     # Prettier und ESLint-Autofix
npm run check   # lint, format:check, test, build
```

Die CI (`.github/workflows/ci.yml`) fährt dieselben Schritte plus
`npm run test:coverage`. Rot = nicht mergen. Zweige, Commits und Pull Requests:
siehe `WORKFLOW.md`.

## Die goldene Regel

`src/sim/**` ist eine headless Simulation. Kein Import aus `render`/`input`/`ui`,
kein Babylon, keine Browser-Globals (`window`, `document`, `performance`,
`Date.now()`, `Math.random()`, `requestAnimationFrame`). Alles wird der Sim
übergeben (Kommandos, Seed, `dt`). Die Regel ist per ESLint erzwungen; Verstöße
sind Fehler. Details in [`src/ARCHITEKTUR.md`](src/ARCHITEKTUR.md).

## Offene Entscheidungen

Nicht raten. Unklare Punkte im Code als `// TODO(Rückfrage): …` markieren und in
`src/ARCHITEKTUR.md` unter „Offene Rückfragen“ sammeln.
