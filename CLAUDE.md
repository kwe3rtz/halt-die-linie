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
- **Mehrere Bauende (Mitbauen):** Das Feld „Assignees“ am Issue ist die
  Reservierung. Nur Issues bauen, die dem eigenen Konto zugewiesen sind
  (Maximilians Sitzungen: zusätzlich freie, die sie sich vor dem ersten Commit
  zuweisen). Zweige und Pull Requests anderer nie anfassen. Einzelheiten:
  `WORKFLOW.md` „Mitbauen“, Übersicht: `STATUS.md` „Arbeitsteilung“.
- **GitHub:** Nur REST (`gh api repos/kwe3rtz/halt-die-linie/...`), GraphQL ist
  in Cloud-Sitzungen gesperrt; `gh pr`/`gh issue` funktionieren deshalb nicht.

## Lagebericht und Abschlussbericht (jede Sitzung)

Gilt für jede Sitzung, ob geplanter Bau-Lauf, von Hand gestarteter Lauf oder
Chat.

**Zu Beginn** (bevor gearbeitet wird) gibt es einen kurzen Lagebericht zum
aktuellen Kapitel, also zum offenen Meilenstein (zurzeit „Version 1“). Die
Zahlen kommen live von GitHub, nicht nur aus `STATUS.md`:

```
Kapitel „Version 1“: 3 von 19 fertig
- Zum Testen: HL-02 (#36) – Vorschau-Link
- In Arbeit: Fehler #34 Linksklick
- Als Nächstes: HL-03, danach HL-04
- Offen für Maximilian: Pages-Umstellung / Tag / Frage in #…
- Ideen zum Bewerten: Am 15.12. um 17:00 hatte S4MW die Idee „Granaten werfen“ (#…)
- Später im Kapitel: HL-05 … HL-19 (Titel kurz)
```

Fehler (`bug`) zählen mit, auch wenn sie keinem Meilenstein zugeordnet sind.
Offene Issues mit `idee` stehen immer unter „Ideen zum Bewerten“ (wer, wann,
was); Maximilian sagt ja oder nein (siehe `WORKFLOW.md` „Mitbauen“).

**Am Ende** steht ein knapper Abschlussbericht mit 3 bis 5 Zeilen: was gemacht
wurde, der PR-Link, was Maximilian testen soll (mit Vorschau-Link), was als
Nächstes kommt und ob er selbst etwas tun muss. Bei einem geplanten Lauf
kommt dieser Bericht auch als Push-Nachricht.
