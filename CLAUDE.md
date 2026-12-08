# Halt die Linie – Hinweise für Claude

Zombie-Survival im Ersten Weltkrieg, im Browser. Hobbyprojekt von Maximilian;
Claude baut selbstständig in der Cloud, Maximilian testet und gibt frei.

- **Zuerst lesen:** `STATUS.md`, dann `WORKFLOW.md` (Ablauf eines Laufs, Labels,
  Regeln). Spec: `docs/design.md`. Plan: `docs/superpowers/plans/2026-12-08-version-1.md`.
- **Goldene Regel:** `src/sim/**` ist deterministisch und importiert nichts aus
  `render`, `input`, `ui`, `@babylonjs/**`; keine Browser-Globals, kein `Date`,
  kein `Math.random()`. Zeit nur als `dt`, Zufall nur aus dem injizierten `Rng`.
- **Prüfen vor jedem Push:** `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`
- **Sprache:** Spieltexte, Commits, PRs und Doku auf Deutsch, Begriffe wie im
  Design (Unterstand, Einsatz, Etappe, Welle, Sold, Brüstung, Brotbeutel, Lager,
  Fund).
- **GitHub:** Nur REST (`gh api repos/kwe3rtz/halt-die-linie/...`), GraphQL ist
  in Cloud-Sitzungen gesperrt; `gh pr`/`gh issue` funktionieren deshalb nicht.
