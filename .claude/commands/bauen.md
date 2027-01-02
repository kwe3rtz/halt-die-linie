---
description: Ein Bau-Lauf – Freigaben, Rückmeldungen, dann Pakete bauen, bis nichts mehr hängt
argument-hint: "[Issue-Nummer] [klein|pruefen]"
---

# Bau-Lauf

Regeln: `CLAUDE.md` (Dauerregeln) und `WORKFLOW.md` „Spielregeln für Aufgaben“.
Hier steht nur der Ablauf. Argumente: $ARGUMENTS (eine Issue-Nummer geht der
Reihenfolge vor; „klein“ = Kleiner Lauf, nur S-Pakete; „pruefen“ = Prüf-Lauf im
Tages-Sprint, nur Abschnitt 2 Punkt 1–2, baut nichts).

## 1. Wer bin ich, gibt es etwas zu tun? (ein bis zwei Abrufe)

```bash
ICH=$(gh api user --jq .login)
gh api "repos/kwe3rtz/halt-die-linie/issues?state=open&per_page=100" \
  --jq '.[] | {n: .number, t: .title, pr: (.pull_request != null), l: [.labels[].name], a: [.assignees[].login], c: .comments}'
```

Daraus ablesen: eigene PRs (Freigabe? Rückmeldung?), eigene `in-arbeit`,
eigene oder (nur `kwe3rtz`) freie `bereit`-Issues und `bug`s, nur `kwe3rtz` auch offene PRs „Grok: …“.
Issues mit Label `grok` sind nie für Claude. Ist nichts davon
für `$ICH` da → Abschlussbericht „Nichts frei“ (Grund, und bei Mitbauern: „Maximilian
muss ein Paket zuweisen“) und **ende sofort**, ohne weitere Dateien zu lesen.

Kommentare eines PRs nur bei Bedarf holen, gefiltert:
`gh api repos/kwe3rtz/halt-die-linie/issues/<nr>/comments --jq '.[-5:][] | {u: .user.login, d: .created_at, b: .body}'`

## 2. Durcharbeiten, bis nichts mehr hängt

Nach jeder erledigten Sache die Liste aus Schritt 1 neu holen und wieder oben
anfangen. Ein Lauf endet erst, wenn für `$ICH` nichts mehr frei ist, die
Obergrenze (Regel 5) erreicht ist oder das Kontingent nicht mehr für ein ganzes
Paket reicht. Dann im Bericht sagen, was als Nächstes dran ist und warum hier
Schluss war. Immer nur ein Paket zugleich; das vorige ist geprüft und gepusht.

1. **Freigaben mergen** → Ablauf `freigabe.md`. Geht immer vor.
2. **Rückmeldung** in einem eigenen PR einarbeiten (Label `nacharbeiten` oder
   neuer Kommentar eines Menschen nach dem letzten Commit, außer er beginnt mit
   „Zweitmeinung“: der ist nur ein Hinweis; danach Label
   `nacharbeiten` entfernen und im PR kurz sagen, was geändert ist). Bündel-PR
   mit `nacharbeiten` und „nein zu #x“ → `WORKFLOW.md` „Bündel“ Punkt 3.
   Nur `kwe3rtz`: danach
   Codex-PRs ohne `geprueft` prüfen und, wenn fällig, ein Bündel schnüren
   (`WORKFLOW.md` „Bündel“). Offene PRs „Grok: …“ abholen und ohne Merge
   schließen (`WORKFLOW.md` „Grok“).
3. **Eigenes angefangenes Paket** (`in-arbeit`) fortsetzen.
4. **Eigener Fehler** (`bug` + `bereit`), Zweig `fix-<nr>-<kurzname>`.
5. **Nächstes Paket:** zuerst das, auf das andere Tickets warten („Abhängig
   von“), sonst das erste passende `bereit`-Issue in der Reihenfolge
   der Zeile von `$ICH` unter „Arbeitsteilung“ in `STATUS.md` (nur diese Zeile
   lesen, z. B. `grep "@$ICH" STATUS.md`); steht dort keins, das niedrigste, Abhängigkeiten auf
   `main`, Obergrenzen (Regel 5) eingehalten. Übernehmen nach Regel 2.
   Kleiner Lauf: nur Größe S. Prüf-Lauf: Punkt 3–5 entfallen, dafür alle
   Codex-PRs prüfen, auch die, die während des Laufs dazukommen. Nie Issues
   mit Label `codex` oder `grok`.

## 3. Bauen

- Issue lesen, dazu nur die genannten Abschnitte von `docs/design.md`.
- Braucht das Paket Bilder (Konzept, Textur, Icon, Hintergrund): gibt es ein
  `chatgpt`-Issue mit „fertig“ oder einen Codex-PR mit den Bildern, Ergebnis
  abholen; sonst Bilder-Auftrag als Issue mit `chatgpt` + `codex` + `bereit`
  anlegen (Codex holt ihn mit seiner Automation) und mit Platzhalter weiterbauen.
- Zweig `hl-<nr>-<kurzname>` von `main`. Regel 7 (gleiche Dateien) prüfen.
- Klare Spec → direkt TDD. Nur bei L oder Unklarheit ein knapper Plan.
- TDD: Test zuerst, dann Code, häufig committen. Nur `npx vitest run <pfad>`.
- Vor dem Push: `npm run fix`, dann `npm run check` (grün).
- PR früh als Entwurf öffnen (Vorlage `.github/pull_request_template.md`), damit
  die Vorschau steht. Reicht ein Lauf nicht: Checkliste im PR-Text.
- Fertig: S → Selbstprüfung gegen Issue und goldene Regel. M/L → genau ein
  Review (L auf Opus), höchstens eine Nachbesserung. Dann PR auf „bereit zur
  Prüfung“, Label `geprueft` (für `kwe3rtz`) bzw. `zum-testen` (Mitbauer)
  statt `in-arbeit`.
- Rückfrage nötig → Regel 4 (`frage`), dann zurück zu Schritt 2.

## 4. Abschluss

- `STATUS.md` direkt auf `main` (`git pull --rebase` vorher): „Jetzt“ und
  „Letzte Läufe“ (oben einfügen, nur die letzten 5 behalten, ältere ans Ende
  von `docs/archiv/LAEUFE-2026-12.md` bzw. der Datei des Monats). Commit
  `docs(status): …`. Kein Lauf endet mit rotem `main`.
- Abschlussbericht laut `CLAUDE.md`, höchstens 4 Zeilen. Für Mitbauer in
  einfachen Worten und mit: „Antworte mit ‚passt‘ oder was dir aufgefallen ist.“
