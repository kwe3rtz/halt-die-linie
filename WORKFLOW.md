# Halt die Linie – Arbeitsweise

Claude und Codex bauen, Menschen spielen Vorschau-Links und geben frei.
Überblick für jede KI: `AGENTS.md`. Diese Datei enthält die Regeln; die Abläufe
von Claudes Läufen stehen in `.claude/commands/` (`bauen.md`, `freigabe.md`,
`verwalter.md`). Stand der Regeln: 22. Dezember 2026 (Ideen mit allen KIs,
Gemini als Berater, Zweitmeinungen).

## Rollen

- **Maximilian (`kwe3rtz`):** Ideen, Spieltests (als Bündel), Abnahme. Setzt
  `bereit`, entscheidet [M]-Regeln, neue Pakete und Ideen der Mitbauer, merged
  Regel-PRs selbst.
- **Mitbauer (z. B. `S4MW`):** testen ihre Pakete, geben selbst frei, bringen
  Ideen ein. Keine ITler.
- **Claude:** baut mit Tests, öffnet den PR mit Vorschau-Link, prüft
  Codex-PRs (nur der Claude von Maximilian), schnürt Bündel, merged nach
  Freigabe, pflegt Issues, Labels,
  Zweige und `STATUS.md`. Menschen machen kein Git.
- **Codex (ChatGPT Plus):** baut Issues mit Label `codex` (Code und Bilder),
  öffnet PRs, merged nie. Regeln: `AGENTS.md`.
- **ChatGPT-Chat:** hilft den Menschen beim Vordenken (`docs/KI-HELFER.md`), baut
  nichts im Repo.
- **Gemini:** externer Berater für Ideen, Recherche, Widersprüche im Design und
  Zweitmeinungen zu PRs. Ändert nichts im Repo, setzt keine Labels, gibt nichts
  frei, merged nie.

## Wo was steht

| Datei | Inhalt |
| --- | --- |
| `AGENTS.md` | Einstieg für jede KI: Rollen, Ablauf, Git, Regeln für Codex |
| `CLAUDE.md` | Dauerregeln und Berichte für Claude |
| `STATUS.md` | Stand, Arbeitsteilung, die letzten 5 Läufe |
| `docs/design.md` | Spec von Version 1 (§-Nummern). [M] = Maximilian, [C] = Claude |
| `docs/superpowers/plans/2026-12-08-version-1.md` | Plan mit den Paketen, Global Constraints |
| `.claude/commands/` | Abläufe: bauen, freigabe, verwalter |
| `docs/KI-HELFER.md`, `docs/KI-KONTEXT.md` | Arbeit mit ChatGPT und Gemini |
| `docs/archiv/LAEUFE-2026-12.md` | Ältere Läufe aus `STATUS.md` |
| `CHANGELOG.md`, `CREDITS.md` | Was dazukam, Herkunft der Assets |

## Labels

| Label | Bedeutung | Wer setzt es |
| --- | --- | --- |
| `paket` | Arbeitspaket aus dem Plan | Claude |
| `bereit` | Darf gebaut werden | Maximilian (oder Claude nach Absprache) |
| `in-arbeit` | Wird gerade gebaut | Claude beim Übernehmen |
| `frage` | Rückfrage, wartet auf einen Menschen | Claude |
| `zum-testen` | Bündel-PR bzw. Mitbauer-PR wartet auf den Tester | Claude |
| `geprueft` | PR von Claude geprüft, wartet aufs nächste Bündel | Claude |
| `codex` | Baut Codex, nicht Claude | Maximilian oder Claude |
| `grok` | Auftrag für Grok (Test oder Bilder). Nie zusammen mit `bereit`, `paket` oder `codex` | Claude |
| `aufgabe-maximilian` | Maximilian muss selbst etwas tun | Claude |
| `größe-S/M/L` | Ein, zwei, drei und mehr Läufe | Claude |
| `bug` | Fehler | Jeder (Formular „Fehler melden“) |
| `idee` | Vorschlag, Maximilian entscheidet | Jeder (Formular „Idee“) |
| `teilen` | Paket auf mehrere Personen aufteilen | Maximilian, ausgeführt vom Verwalter |
| `ablauf` | Fall, den diese Regeln nicht abdecken | Claude |
| `chatgpt` | Bilder-Auftrag (seit 19.12. baut ihn Codex, siehe „Codex“) | Claude |
| `freigegeben` | Maximilian hat in der Zentrale „Passt“ gedrückt → nächster Claude-Lauf merged | Zentrale |
| `nacharbeiten` | Rückmeldung aus der Zentrale: der Bearbeiter bessert im **selben** PR nach und nimmt das Label danach weg | Zentrale |

## Spielregeln für Aufgaben

GitHub ist die einzige Wahrheit: **Wem ein Issue zugewiesen ist (Assignees),
dem gehört es.** `STATUS.md` fasst nur zusammen.

1. **Wer nimmt was:** Mitbauer bauen nur Issues, die ihnen zugewiesen sind.
   Maximilians Läufe nehmen zusätzlich freie `bereit`-Issues. Der Verwalter
   verteilt freie Issues nach „Arbeitsteilung“ in `STATUS.md`.
2. **Übernehmen:** Direkt vor dem ersten Commit das Issue frisch laden. Frei
   oder schon dem eigenen Konto zugewiesen → zuweisen, `in-arbeit` setzen,
   kommentieren („Übernommen von Claude für @konto“), dann noch einmal laden.
   Steht inzwischen jemand anderes drin, der es früher übernommen hat: eigene
   Zuweisung entfernen, eigenen Zweig nicht pushen, nächstes Issue.
3. **Fremdes bleibt fremd:** Ein Issue, Zweig oder PR eines anderen Kontos wird
   nie angefasst, auch nicht „kurz nachgebessert“.
4. **Rückfragen:** Fehlt eine Entscheidung, trifft Claude eine vernünftige
   Setzung, nennt sie im PR unter „Setzungen von Claude“ und baut weiter. Nur
   bei schwer umkehrbaren Entscheidungen: Label `frage`, eine konkrete Frage
   mit zwei bis drei Antworten, @-Erwähnung des Menschen. Das Paket ruht dann.
   **Währenddessen darf eine neue Aufgabe begonnen werden**, solange sie nicht
   auf dem ruhenden Paket aufbaut.
5. **Obergrenzen je Person:** höchstens ein Paket in Arbeit und höchstens
   sechs PRs mit `geprueft` (Maximilian: Claude und Codex zusammen). Ein
   Paket mit `frage` zählt nicht mit. Bei sechs wird erst das Bündel getestet,
   dann weitergebaut. Mitbauer (S4MW) testen weiter einzeln (`zum-testen`).
6. **Abhängigkeiten:** Ein Paket startet erst, wenn alle „Abhängig von“-Pakete
   auf `main` sind (Ausnahme: Stapel-Modus, unten).
7. **Gleiche Dateien:** Vor dem Start die offenen PRs der anderen prüfen
   (`gh api …/pulls/<nr>/files --jq '.[].filename'`). Überschneiden sich große
   Teile, im Issue kurz abstimmen oder erst nach deren Merge beginnen. Nach
   jedem Merge auf `main` holt jeder mit offenem PR den neuen Stand in seinen
   Zweig (`git merge main`, kein Rebase) und löst Konflikte selbst.
8. **Übernahme von anderen:** nur wenn der Besitzer es per Kommentar freigibt
   oder Maximilian es entscheidet. Liegt ein Issue drei Tage ohne Zweig, Commit
   oder PR, erinnert der Verwalter; nach sieben Tagen fragt er Maximilian. Der
   alte Zweig bleibt stehen, der Neue baut darauf auf.
9. **Leerlauf:** in dieser Reihenfolge – Freigaben mergen, Rückmeldungen
   einarbeiten, eigene `frage`-Issues erneut verlinken, sonst den Lauf mit
   „Nichts frei“ beenden (Mitbauer: Maximilian muss ein Paket zuweisen).
   Claude erfindet keine Aufgaben; Vorschläge werden `idee`-Issues.
10. **Mergen:** nur mit grüner CI und Freigabe, in der Reihenfolge der
    Freigaben. Freigeben darf, wer testet: Maximilian oder der Mitbauer, dem
    das Issue gehört. Ein Einwand von `kwe3rtz` geht immer vor.
11. **Ideen:** Jeder legt Ideen als Issue mit `idee` an (Formular oder über
    seinen Claude), egal ob mit ChatGPT, Claude oder Gemini besprochen. Eine
    Idee bekommt nie automatisch `bereit`, egal an wen sie geht. Nichts davon
    kommt ins Design, bevor Maximilian ja sagt.
    Er antwortet im Issue nur mit **ja** oder **nein** (oder sagt es einem
    Claude im Chat). Der Verwalter verarbeitet die Antwort am nächsten Morgen:
    Ja → Paket-Issue, [M] kommt im PR des Pakets in `docs/design.md`; Nein →
    schließen. Details: `.claude/commands/verwalter.md` Punkt 6.
12. **Fragen zum Ablauf:** Jeder fragt seinen eigenen Claude in einer Sitzung
    mit dem Repo. Der antwortet nur aus diesem Abschnitt. Ungeregeltes wird ein
    `ablauf`-Issue für Maximilian; seine Entscheidung kommt hier als neue Regel
    dazu.
13. **Nur Maximilian entscheidet:** [M]-Regeln, das Label `bereit`, neue
    Pakete, Ideen, Rücknahme von Zuweisungen.
14. **Zweitmeinung:** Ein Kommentar, der mit „Zweitmeinung“ beginnt, ist nur ein
    Hinweis, auch wenn er von Maximilians Konto kommt. Er löst keine Nacharbeit
    aus, ist keine Freigabe und blockiert nichts.
15. **Codex fällt weg:** Maximilians ChatGPT Plus läuft bis Ende Januar 2027.
    Eine Woche vorher listet der Verwalter ihm die offenen `codex`-Issues auf.
    Er entscheidet dann, ob er das Abo verlängert. Bis dahin bleibt alles bei
    Codex, Claude übernimmt keine `codex`-Issues.

## Bündel (Maximilian testet gesammelt)

Maximilian testet nicht jeden PR einzeln, sondern Bündel.

1. **Prüfen:** Fertige PRs von Claude (nach Selbstprüfung bzw. Review) und
   Codex (nach Claudes Prüfung) bekommen `geprueft` statt `zum-testen`. Der
   Claude von Maximilian prüft Codex-PRs: Diff gegen Issue, goldene Regel, CI.
   Mängel → Kommentar
   mit `@codex` und konkreten Änderungen.
2. **Schnüren:** Sobald **3** PRs `geprueft` sind, oder schon ab einem, wenn
   sonst nichts mehr in Arbeit oder zu prüfen ist (nichts bleibt liegen, nur
   weil der dritte fehlt), oder Maximilian im Chat „Bündel bauen“ sagt: Zweig `buendel-<n>` von `main`, alle `geprueft`-Zweige
   per Merge-Commit hinein (Konflikte dort lösen), `npm run check` grün, PR
   „Bündel <n>“ gegen `main` mit Label `zum-testen`. Text: **Vorher** (Stand
   `main` in 2–3 Sätzen), **Neu** (je PR eine Zeile, mit Nummer), **Bitte
   testen** (höchstens 6 Punkte, Vorschau-Link). Push-Nachricht an Maximilian.
3. **Abnehmen:** „passt“ → Bündel-PR mergen (Merge-Commit). Die einzelnen PRs
   gelten damit auf GitHub als gemergt; ihre Issues schließen. „Nein zu #x“ →
   den Zweig von #x aus dem Bündel nehmen (neues Bündel ohne ihn), #x bekommt
   die Rückmeldung, der Rest geht rein.
   **„Nicht ok“ ohne ausgewählte PRs** (Zentrale, Label `nacharbeiten` am
   Bündel): Claude liest den Kommentar, verteilt jeden Punkt auf den passenden
   PR (dort Kommentar + `nacharbeiten`, `geprueft` weg; bei Codex-PRs mit
   `@codex`), macht aus Wünschen, die zu keinem PR passen, neue Issues und
   schließt das Bündel. Neues Bündel, sobald die PRs wieder `geprueft` sind.
4. Immer nur ein Bündel offen.

## Codex (ChatGPT)

Codex steckt in Maximilians ChatGPT Plus, ist mit dem Repo verbunden und
arbeitet, wenn ein Issue oder PR `@codex` ruft. Regeln für Codex: `AGENTS.md`.

- **Bilder:** Claude legt den Auftrag wie unten an, setzt zusätzlich das Label
  `codex` und ruft im Issue `@codex`. Codex legt die Bilder per PR in
  `eingang/` ab (zur Not als `.png.b64`). Claude prüft sie im PR, gibt mit
  `@codex` Änderungswünsche, übernimmt sie dann (Schritt 4 unten) und schließt
  den PR ohne Merge. Klappt das nicht, gilt der Chat-Weg unten.
- **Code:** Pakete mit `paket` + `codex` baut Codex statt Claude (Zuweisung
  bleibt `kwe3rtz`). Claude prüft, dann kommt der PR ins nächste
  Bündel (siehe „Bündel“). Claude baut keine Issues mit Label `codex`.
- **Wann Codex:** vor allem, wenn Claudes Wochenkontingent knapp ist, und für
  alles mit Bildern. **Im Tages-Sprint:** Maximilians Pakete, die nicht tief
  in `src/sim/**` stecken (Darstellung, Menüs, Daten, Bilder, kleine Fehler),
  bekommen `codex` und im Issue `@codex`. Claude für `kwe3rtz` baut selbst nur
  Pakete mit Kern in `src/sim/**`, prüft, bündelt und leitet. Pakete der
  Mitbauer bleiben bei deren Claude.
- **Grafik und Animation immer an Codex** [M] (Maximilian, 21.12.2026: „so
  weit und bestmöglich an Codex auslagern, der ist da besser“): Modelle,
  Texturen, Icons, Animationen von Spieler und Toten, Effekte und reine
  Darstellung in `src/render/**` bekommen `codex` und `@codex` – egal, in
  wessen Bereich das Paket liegt. Steckt ein Teil in `src/sim/**` (z. B. ein
  neuer Zustand, den die Animation zeigt), wird geteilt: Sim-Teil baut der
  zuständige Claude, Darstellung Codex, „Abhängig von“ setzen. Gilt auch nach
  dem Tages-Sprint.

## Grok (Tester und Bilder, bis 16.1.2027)

Grok läuft täglich über Maximilians Grok Build. Regeln für Grok: `AGENTS.md`
„Wenn du Grok bist“.

- **Auftrag geben (Claude):** Issue „Grok: …“, nur Label `grok`, zugewiesen an
  `kwe3rtz`. Offen heißt beauftragt. `bereit` bekommt es nie, sonst greift ein
  Bau-Lauf zu. Bündel testet Grok ohne eigenes Issue.
- **Abholen (Claude von Maximilian, Bau- oder Prüf-Lauf):** offene PRs vom Zweig
  `grok/…`:
  - **Test:** jeden Fund gegen Code und `docs/design.md` prüfen. Echter, neuer
    Fehler → Issue mit `bug`, ohne `bereit`. Gewollt oder nicht nachstellbar →
    ein Satz im PR. Höchstens 3 Funde je Bericht.
  - **Bilder:** brauchbare als WebP nach `docs/konzept/`, Herkunft in
    `CREDITS.md` („erzeugt mit Grok für das Projekt“), Maximilian zeigen. Ins
    Spiel kommen sie nur über ein eigenes Paket.
  - Danach den PR **ohne Merge** schließen und das Auftrags-Issue schließen.
- Groks PRs bekommen nie `geprueft` und kommen nie in ein Bündel. Ein Bündel
  wartet nicht auf Groks Bericht.

## Aufgaben für ChatGPT

> **Ruht seit 19.12.2026:** Bilder-Aufträge macht Codex (Issue mit
> `chatgpt` + `codex` + `bereit`, Ablage `eingang/`, Übernahme wie Schritt 4).
> Der Chat-Weg unten gilt nur noch, wenn Maximilian ihn ausdrücklich nutzt.

ChatGPT (Maximilians Abo, mit GitHub nur **lesend** verbunden) übernimmt, was
Claude nicht kann oder was dort billiger ist: **Konzeptbilder, Bauvorlagen,
Texturen, Icons, Menü-Hintergründe, Decals**, außerdem Balancing-Rechnungen
und Texte. Code, 3D-Modelle und alles im Repo bleiben bei Claude.

1. **Abgeben (Claude):** Braucht ein Paket so etwas, legt Claude ein Issue
   „ChatGPT: …“ mit Label `chatgpt` an (zugewiesen an `kwe3rtz`). Den Auftrag
   mit fertigem Prompt, Zweck und Issue-Nummer trägt er unter „Offen“ in
   `docs/chatgpt/AUFGABEN.md` ein, und zwar über einen eigenen PR mit dem Titel
   `ChatGPT: <Aufgabe> (#<Issue>)`, der nur diese Datei ändert. Den PR merged
   Claude sofort selbst (Ausnahme von der Freigabe, wie bei `STATUS.md`). Das
   Öffnen des PRs stößt die ChatGPT-Aufgabe „HL – Aufträge“ an. Im Paket-Issue
   einen Verweis „Vorlage kommt aus #…“. Das Paket wartet nicht: Claude baut
   mit Platzhaltern weiter, außer die Vorlage ist zwingend.
2. **Bearbeiten (Maximilian + ChatGPT):** Maximilian schreibt im
   ChatGPT-Projekt „nächste Aufgabe“ (oder die ChatGPT-Aufgabe „HL – Aufträge“
   springt auf den PR an). ChatGPT liest `docs/chatgpt/AUFGABEN.md` und erzeugt
   das Ergebnis.
3. **Abgeben (Maximilian):** Bilder in den Ordner `eingang/` hochladen (GitHub:
   Add file → Upload files, Dateiname beginnt mit der Issue-Nummer, direkt auf
   `main`) und im Issue „fertig“ schreiben. **Nicht als Kommentar-Anhang:**
   Anhänge in Kommentaren kann Claude aus der Cloud nicht herunterladen.
   `eingang/` ist die einzige Stelle, an der Menschen direkt auf `main`
   schreiben.
4. **Abholen (Claude):** Beim nächsten passenden Lauf nimmt Claude die Dateien
   aus `eingang/`, verkleinert sie (Texturen höchstens 1024 px, WebP oder PNG),
   legt sie unter `public/assets/` ab (Konzeptbilder nach `docs/konzept/`,
   nicht ins Spiel), löscht sie aus `eingang/`, trägt sie in `CREDITS.md` ein
   („erzeugt mit ChatGPT für das Projekt“), verschiebt den Eintrag in
   `AUFGABEN.md` nach „Erledigt“ und schließt das Issue.
5. **Nicht passend:** Taugt ein Ergebnis nicht, kommentiert Claude kurz, was
   fehlt, und passt den Prompt in `AUFGABEN.md` an.

## Zentrale und fester Takt (seit 19.12.2026)

Maximilian arbeitet nur noch über die **Zentrale** (`/zentrale/`, siehe
`docs/ZENTRALE.md`). Was er dort drückt, landet als Kommentar und Label auf
GitHub; die KIs holen es sich zu festen Zeiten ab. Prompts für alle KIs:
`docs/KI-PROMPTS.md`.

| Knopf in der Zentrale | Kommentar (Fußzeile „(Maximilian über die Zentrale)“) | Label | Wer reagiert |
| --- | --- | --- | --- |
| ✓ Passt | „passt …“ | `freigegeben` | nächster Claude-Lauf: `freigabe.md` |
| ✗ Nicht ok (Bündel) | „nein zu #x, #y – …“ | `nacharbeiten` | nächster Claude-Lauf: Bündel ohne #x, #y neu, Rückmeldung an deren PRs |
| ✗ Nicht ok / Nachbessern (PR) | Text; bei Codex-PRs mit `@codex` vorne | `nacharbeiten` | Codex sofort bzw. bei seiner Automation; Claude/Mitbauer im nächsten Lauf |
| Nur kommentieren | Text | – | Information, keine Pflicht |

| Zeit | Wer | Was |
| --- | --- | --- |
| 08:47 | Claude Verwalter | Ideen/Fragen mit Antwort einsortieren, Tickets verteilen |
| 09:15 · 13:15 · 18:15 | Codex-Automation | eigene PRs mit `nacharbeiten`, dann neue `bereit`+`codex`-Issues |
| 13:43 | Claude Bau-Lauf | Freigaben, Nacharbeit, dann Pakete, bis nichts mehr frei ist |
| 19:43 | Claude Prüf-Lauf | Freigaben, Nacharbeit, alle Codex-PRs prüfen, Bündel schnüren |
| 21:10 | Grok (bis 16.1.) | testet ein neues Bündel, sonst einen Auftrag mit Label `grok` |
| nach eigenem Plan | Claude der Mitbauer | Abläufe wie der Bau-Lauf, nur eigene Tickets |

Ein Lauf ohne Arbeit endet nach dem ersten Abruf. **Im Fluss** [M]
(Maximilian, 31.12.2026): Ein Lauf hört nicht nach einer Sache auf, sondern baut
und prüft weiter, bis nichts mehr hängt. Vorrang hat, worauf andere warten.
Grenzen: Regel 5 und das Kontingent.

## Läufe

- **Tages-Sprint** (ab 16.12.2026 bis Ende von Maximilians ChatGPT Plus, etwa
  Ende Januar 2027): Maximilian ist tagsüber da und testet sofort. Gebaut wird
  jeden Tag (Mo–So), Engpass ist nur das Claude-Kontingent. Danach gilt wieder
  der alte Takt (Bau-Lauf Mo, Di, Do; Kleiner Lauf Mi, Fr; Bündel ab 5).
- **Bau-Lauf** (Maximilian täglich mittags; Mitbauer nach eigenem Plan) und von
  Hand gestartete Läufe: `.claude/commands/bauen.md`.
- **Prüf-Lauf** (Maximilian täglich nachmittags, `bauen.md` mit „pruefen“):
  Freigaben, Rückmeldungen, Codex-PRs prüfen, Bündel schnüren; baut nichts.
- **Verwalter** (täglich früh, nur `kwe3rtz`): `.claude/commands/verwalter.md`.
- **Freigabe im Chat** („passt“, „freigegeben“): `.claude/commands/freigabe.md`.
- **Stapel-Modus** (nur wenn Maximilian ihn ausruft): Pakete dürfen auf
  ungetesteten Vorgängern aufbauen. Zweig vom Zweig des Vorgängers, PR-Basis
  `main`, erste PR-Zeile „Baut auf #<PR> auf“, die Obergrenze für `geprueft`
  gilt nicht. Gemergt wird von unten nach oben per Merge-Commit; Korrekturen
  unten werden nach oben gemergt.

## Sparsam arbeiten

- **Modell:** Sonnet ist Standard (`.claude/settings.json`). Opus nur für
  L-Pakete oder tiefe Fehler in `src/sim`, per `/model`.
- **Planen:** Kein Plan-Dokument, wenn das Issue klar ist. Nur bei L-Paketen
  oder unklaren Issues ein knapper Plan (Schnittstellen und Tests, kein
  ausgeschriebener Code) unter `docs/superpowers/plans/`.
- **Prüfen:** S-Pakete ohne Review: `npm run check` plus Selbstprüfung gegen
  Issue und goldene Regel. M- und L-Pakete: genau **ein** Review am Ende (L auf
  Opus), höchstens eine Nachbesserungswelle. Keine Zwischen-Reviews.
- **Tests:** Während TDD nur die betroffenen Tests, `npm run check` einmal vor
  dem Push.
- **Frische Sitzungen:** von Hand gestartet pro Paket eine neue Sitzung;
  geplante Läufe arbeiten im Fluss mehrere ab. Lange Chats werden mit
  jeder Antwort teurer.
- **Früh aufhören:** Nichts zu tun → nach einem gefilterten Abruf beenden,
  ohne `STATUS.md` oder Design zu lesen.
- **Keine PR-Abos:** CI wird einmal vor dem Abschlussbericht geprüft.
- **Ausgaben klein halten:** `--jq` bei jedem `gh api`, kurze Git-Ausgaben,
  große Dateien nur ausschnittsweise.
- **Kontingent:** Lieber ein sauberer Zwischenstand mit Checkliste im PR als
  ein halbes Paket ohne Notiz.

## Weitere Regeln

- **`main` ist immer spielbar.** Ohne PR nur `STATUS.md` und `CHANGELOG.md`
  (`docs/chatgpt/AUFGABEN.md` per PR, den Claude sofort selbst merged),
  vorher `git pull --rebase`.
- **Pull Request:** Titel wie das Issue, Text nach
  `.github/pull_request_template.md`; erste Zeile `Closes #<issue>` (englisch,
  sonst schließt GitHub das Issue nicht). „Bitte testen“ in einfachen Schritten.
  Vorschau: `https://kwe3rtz.github.io/halt-die-linie/pr-<nummer>/`.
- **Specs von außen:** Spielwerte, Texte und Akzeptanzkriterien aus ChatGPT
  oder Gemini gelten. Dateinamen, Typen und Schnittstellen prüft Claude gegen
  das Repo und weicht ab, wo der Code es verlangt (im PR nennen).
- **Design-Änderungen:** Ändert ein Spieltest einen [C]-Wert, wird
  `docs/design.md` im selben PR nachgezogen. [M] ändert nur Maximilian.
- **Balancing-Zahlen** nur aus `src/data`. Budget, Assets: „Global
  Constraints“ im Plan.
- **Aufgaben für Maximilian** (`aufgabe-maximilian`): kurz, konkret, Schritt
  für Schritt, rechtzeitig vorher.
