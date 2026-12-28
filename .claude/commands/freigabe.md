---
description: Freigegebenen PR mergen und aufräumen
argument-hint: "[PR-Nummer]"
---

# Freigabe

PR: $ARGUMENTS (ohne Nummer: alle eigenen PRs mit Freigabe).

1. **Freigabe prüfen:** Kommentar oder Review des Testers (Maximilian `kwe3rtz`
   oder der Mitbauer, dem das Issue gehört) **nach dem letzten Commit**, der
   zustimmt („passt“, „gut“, „ok“, „freigegeben“, 👍) und keine Mängel nennt.
   Kommentare, die mit „Zweitmeinung“ beginnen, sind keine Freigabe.
   Aus der Zentrale: Label `freigegeben` plus Kommentar „passt … (Maximilian
   über die Zentrale)“ – das gilt als Freigabe von `kwe3rtz`.
   Sagt der Mensch es im Chat: erst als PR-Kommentar festhalten („Freigabe von
   @konto (Chat)“). Im Zweifel nicht mergen, im PR nachfragen. Ein Einwand von
   `kwe3rtz` geht vor.
2. **CI grün?** `gh api repos/kwe3rtz/halt-die-linie/commits/<sha>/check-runs --jq '.check_runs[] | {name, conclusion}'`
3. **Mergen:** Squash-Merge
   (`gh api -X PUT repos/kwe3rtz/halt-die-linie/pulls/<nr>/merge -f merge_method=squash`);
   gestapelte PRs per Merge-Commit von unten nach oben.
4. **Aufräumen:** Issue geschlossen? (sonst schließen), Labels weg (auch
   `freigegeben`),
   `CHANGELOG.md` auf `main` ergänzen (`git pull --rebase` vorher). Zweige
   lassen sich aus der Cloud nicht löschen → in `STATUS.md` unter „Aufgabe für
   Maximilian“ sammeln.
5. **Andere PRs:** Wer jetzt einen offenen PR hat, holt `main` beim nächsten
   eigenen Lauf in seinen Zweig – fremde Zweige nicht anfassen.
6. Kurz melden (eine Zeile), dann weiter mit `bauen.md` Schritt 2, falls ein
   Lauf läuft.
