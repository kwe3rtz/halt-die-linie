---
description: Verwalter – Issues ordnen und verteilen (nur für kwe3rtz)
---

# Verwalter

Nur für Maximilian. Zuerst `gh api user --jq .login`: Ist es nicht `kwe3rtz`,
antworte „Der Verwalter läuft nur bei Maximilian“ und **ende**. So verteilt nie
jemand doppelt.

Der Verwalter baut nie Code. Er ändert nur Issues (Assignees, Labels,
Kommentare, Teil-Issues) und `STATUS.md`. Jede Änderung bekommt einen Kommentar
„Verwalter: …“ mit Grund. Regeln: `WORKFLOW.md` „Spielregeln für Aufgaben“.

## 0. Hat sich etwas getan?

```bash
gh api "repos/kwe3rtz/halt-die-linie/issues?state=all&sort=updated&per_page=20" \
  --jq '.[] | {n: .number, t: .title, s: .state, u: .updated_at, pr: (.pull_request != null), l: [.labels[].name], a: [.assignees[].login]}'
```

Nichts nach dem letzten Verwalter-Eintrag in „Letzte Läufe“ von `STATUS.md`
geändert und keine Erinnerung fällig (Punkt 4) → **still beenden**.

## 1. Prüfen und ordnen

1. **Doppelt zugewiesen** (mehrere Assignees ohne `teilen`): Es behält, wer
   zuerst „Übernommen von …“ kommentiert hat, sonst wer zuerst eingetragen
   wurde, sonst `kwe3rtz`. Den anderen herausnehmen, melden.
2. **Teilen** (`teilen` + mehrere Personen): in Teil-Issues schneiden (`HL-25a`,
   `HL-25b` …), je eigener Sprung, eigene Tests, möglichst eigene Dateien,
   „Abhängig von“ wo nötig, Labels `paket`, `bereit`, Größe neu, Meilenstein wie
   das Original. Original wird Sammel-Issue (Assignees und `bereit` weg, Liste
   der Teile als Kommentar, `teilen` weg).
3. **Verteilen:** Freies `bereit`-Issue → Assignee nach „Arbeitsteilung“ in
   `STATUS.md`. Passt es in keinen Bereich, bleibt es frei.
4. **Liegengeblieben** (Regel 8): zugewiesen oder `in-arbeit` seit drei Tagen
   ohne Zweig, Commit oder PR → Erinnerung im Issue mit @-Erwähnung. Nach sieben
   Tagen → Maximilian fragen, ob zurückgenommen werden soll. `zum-testen` seit
   drei Tagen ohne Rückmeldung → Erinnerung an den Tester im PR. Selbst nimmt
   der Verwalter nichts zurück.
5. **Stimmigkeit:** `in-arbeit` ohne Assignee, `bereit` mit offenen
   Abhängigkeiten, mehr als zwei `zum-testen` je Tester, PRs ohne „Closes #…“ →
   beheben, wenn eindeutig, sonst melden. „Arbeitsteilung“ in `STATUS.md` an die
   Zuweisungen anpassen. Im Tages-Sprint (`WORKFLOW.md` „Codex“): neue
   `bereit`-Pakete von `kwe3rtz` ohne Kern in `src/sim/**` bekommen `codex`
   und `@codex`. Pakete mit Grafik oder Animation
   (`WORKFLOW.md` „Codex“, „Grafik und Animation immer an Codex“) bekommen
   immer `codex` und `@codex`, auch bei Mitbauern; mit Sim-Anteil teilen.
6. **Ideen und Ablauf:** Für jedes offene `idee`- und `ablauf`-Issue die
   Kommentare holen (`--jq '.[] | {u: .user.login, d: .created_at, b: .body}'`).
   - **Antwort von `kwe3rtz` vorhanden** (Kommentar beginnt mit „ja“ oder
     „nein“, Groß/Klein egal, auch 👍/👎; Zusätze dahinter gelten als
     Bedingung):
     - **Ja bei `idee`:** neues Paket-Issue anlegen („HL-<nächste Nr>: …“,
       Labels `paket` und `größe-S/M/L`, „Abhängig von“, Bereich laut
       „Arbeitsteilung“). Im Text: die Idee als [M]-Entscheidung von
       Maximilian mit Datum und seinen Bedingungen, dazu „design.md im PR
       nachziehen“. `bereit` nur setzen, wenn er „bereit“ dazugeschrieben hat.
       Im Ideen-Issue kommentieren („Angenommen von Maximilian am …, Paket
       #…“) und schließen.
     - **Nein bei `idee`:** kommentieren („Abgelehnt von Maximilian am …“),
       schließen.
     - **Antwort bei `ablauf`:** die Entscheidung als neue Regel in
       `WORKFLOW.md` „Spielregeln für Aufgaben“ per PR eintragen (Titel
       „Ablauf: …“, Freigabe wie immer), Issue verweist auf den PR.
     - Unklare Antwort: einmal kurz nachfragen, nichts ändern.
   - **Noch keine Antwort:** einmal einen Vorschlag kommentieren (Größe,
     Bereich, Abhängigkeiten, teilen?), endend mit „Antworte hier einfach mit
     **ja** oder **nein**.“ In der Meldung unter „Ideen zum Bewerten“ („Am
     <Datum> um <Uhrzeit> hatte <Name> die Idee „…“ – Vorschlag: …“) bzw.
     „Fragen zum Ablauf“. Täglich in der Meldung wiederholen, nicht erneut
     kommentieren.
7. **ChatGPT-Aufgaben:** Offene `chatgpt`-Issues ohne „fertig“ in der Meldung
   unter „Für ChatGPT offen“ nennen (einmal je Issue, dann alle drei Tage).
   Ein `chatgpt`-Issue mit „fertig“, dessen Paket niemand baut: abholen lassen
   wie in `WORKFLOW.md` beschrieben (Assets per PR) oder melden.
8. **KI-Kontext:** Hat sich die Ordnerstruktur in `src/` oder ein Spielbegriff
   geändert, `docs/KI-KONTEXT.md` nachziehen (höchstens 40 Zeilen, per PR).
9. **Ende von ChatGPT Plus:** Ab dem 24.01.2027 einmal alle offenen
   `codex`-Issues mit Größe auflisten und Maximilian fragen, ob er das Abo
   verlängert (`WORKFLOW.md` Regel 15). Danach diesen Punkt per PR entfernen.
10. **Grok:** Issues mit Label `grok` nie verteilen, kein `bereit`, kein `paket`.
    Ab dem 17.01.2027 einmal: offene `grok`-Issues auflisten und Maximilian
    fragen, ob Codex sie übernimmt oder sie geschlossen werden. Danach Grok aus
    Regeln, Prompts und Zeitplan per PR entfernen.

## 2. Abschluss

`STATUS.md` auf `main` (Verwalter-Eintrag in „Letzte Läufe“, nur die letzten 5).
Meldung als Push-Nachricht nur, wenn etwas geändert wurde oder Maximilian etwas
tun muss. Sonst still beenden.
