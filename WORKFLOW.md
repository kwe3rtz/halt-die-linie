# Halt die Linie – Arbeitsweise (Cloud-Ablauf)

Gilt ab dem 8. Dezember 2026 für Version 1. Löst den alten Ticket-Loop mit
Planer-, Worker- und Copilot-Sitzungen ab (steht im Tag `konzept-v0.3`).

Die Idee in einem Satz: **Claude baut selbstständig in der Cloud, Maximilian
spielt abends den Vorschau-Link und gibt frei.** Niemand muss Sitzungen
anstoßen oder Nachrichten weiterreichen.

## Rollen

- **Maximilian:** Ideen, Spieltests, Abnahme. Setzt das Label `bereit`, testet
  die Vorschau-Links, gibt Rückmeldung im Pull Request und gibt frei.
- **Claude (Cloud-Sitzung):** plant das Paket im Detail, baut mit Tests, prüft,
  öffnet den Pull Request mit Vorschau-Link, pflegt `STATUS.md`, merged nach
  Freigabe.

## Wo was steht

| Datei | Inhalt |
| --- | --- |
| `STATUS.md` | Wo wir gerade stehen. Wird bei jedem Lauf aktualisiert. Zuerst lesen. |
| `docs/design.md` | Spec von Version 1 (§-Nummern). [M] = Maximilian, [C] = Claudes Setzung. |
| `docs/superpowers/plans/2026-12-08-version-1.md` | Plan mit 19 Paketen HL-01 bis HL-19, Global Constraints, Review Focus. |
| GitHub-Issues HL-01 bis HL-19 | Ein Issue je Paket, Text = Paket-Abschnitt aus dem Plan. |
| `TECHNIK.md` | Technik und goldene Regel. |
| `CHANGELOG.md` | Was in welchem Paket dazukam. |
| `CREDITS.md` | Herkunft jedes Assets (ab HL-01). |

## Labels

| Label | Bedeutung | Wer setzt es |
| --- | --- | --- |
| `paket` | Arbeitspaket aus dem Plan | Claude (beim Anlegen) |
| `bereit` | Darf als Nächstes gebaut werden | Maximilian (oder Claude nach Absprache) |
| `in-arbeit` | Ein Lauf baut gerade daran (Paket über mehrere Läufe) | Claude |
| `zum-testen` | Pull Request steht, Vorschau-Link wartet auf Maximilian | Claude |
| `frage` | Claude braucht eine Entscheidung von Maximilian | Claude |
| `aufgabe-maximilian` | Im Paket muss Maximilian selbst etwas tun | Claude |
| `größe-S/M/L` | Schätzung: ein, zwei oder drei und mehr Läufe | Claude |
| `idee` | Idee eines Mitbauers, Maximilian entscheidet | Mitbauer |
| `teilen` | Paket auf die eingetragenen Assignees aufteilen | Maximilian, ausgeführt vom Verwalter |

## Ein Lauf

Ein Lauf ist eine Cloud-Sitzung, gestartet von der geplanten Aufgabe
„Halt die Linie – Bau-Lauf“ (Mo, Di, Do am frühen Nachmittag, damit der
Vorschau-Link am Abend steht). Maximilian kann einen Lauf auch jederzeit von
Hand anstoßen.

**Kleiner Lauf** (Mi und Fr, Wunsch von Maximilian 14.12.2026): eigene geplante
Aufgabe „Halt die Linie – Kleiner Lauf“, damit übriges Kontingent nicht
verfällt. Gleicher Ablauf, aber nur Freigaben, Rückmeldungen, Fehler und Pakete
der Größe S (zwei S-Pakete dürfen gebündelt werden). Ein angefangenes oder neues
Paket der Größe M oder L fasst der kleine Lauf nicht an. Gibt es nichts Kleines,
endet er gleich mit „Nichts Kleines bereit“.

**1. Lage lesen.** `STATUS.md`, offene Pull Requests mit ihren Kommentaren,
Issues mit `bereit`, `in-arbeit`, `frage`.

**2. Genau eine Sache tun, in dieser Reihenfolge:**

1. **Freigaben mergen.** Pull Request mit Freigabe von Maximilian und grüner
   CI → Squash-Merge auf `main`. Freigabe = Review oder Kommentar von
   `kwe3rtz` nach dem letzten Commit, der zustimmt („gut“, „passt“, „ok“,
   „freigegeben“, 👍) und keine Mängel nennt. Approve geht nicht, weil die
   Pull Requests über Maximilians Konto laufen. Im Zweifel nicht mergen und
   im PR nachfragen. Danach Issue schließen, Zweig löschen, `CHANGELOG.md` ergänzen. Das zählt nicht
   als die „eine Sache“, danach geht es weiter.
2. **Rückmeldung einarbeiten.** Hat Maximilian in einem offenen Pull Request
   etwas bemängelt, wird das zuerst behoben. Spieltest-Rückmeldung geht vor
   neuem Code.
3. **Angefangenes Paket fortsetzen** (`in-arbeit`, nur die eigenen, also die
   dem eigenen Konto zugewiesenen).
4. **Fehler mit `bug` und `bereit`** vor neuen Paketen beheben (eigener
   Zweig `fix-<nr>-<kurzname>`, eigener Pull Request, gleicher Ablauf).
5. **Nächstes Paket beginnen:** das niedrigste Issue mit `bereit`, dessen
   „Abhängig von“-Pakete alle auf `main` gemergt sind und das **niemand
   anderem zugewiesen** ist (siehe „Mitbauen“). Vor dem ersten Commit das
   Issue dem eigenen GitHub-Konto zuweisen und kommentieren
   („Übernommen von Claude für @konto, Lauf vom <Datum>“).
6. Nichts davon möglich → nur `STATUS.md` aktualisieren und beenden. Das ist
   kein Fehler.

**3. Ein Paket bauen** (superpowers-Ablauf):

- Zweig `hl-<nr>-<kurzname>` von `main`, Label `in-arbeit`.
- **writing-plans:** die TDD-Schritte für dieses Paket gegen den aktuellen Code
  schreiben, Werte und Tests aus dem Issue übernehmen. Der Detailplan kommt als
  `docs/superpowers/plans/<datum>-hl-<nr>.md` in den Zweig.
- **subagent-driven-development:** Umsetzer und Prüfer als getrennte Agenten.
  Test zuerst, dann Code. Häufig committen.
- Vor jedem Push: `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build`.
- Pull Request früh als Entwurf öffnen, damit der Vorschau-Link schon steht.
  Reicht ein Lauf nicht, steht im PR-Text eine Checkliste, was fertig ist und
  was der nächste Lauf tut.
- Fertig → **finishing-a-development-branch** und **requesting-code-review**,
  dann PR auf „bereit zur Prüfung“, Label `zum-testen` statt `in-arbeit`.

**4. Abschluss jedes Laufs:** `STATUS.md` aktualisieren (direkt auf `main`, nur
diese Datei, Commit `docs(status): …`). Kein Lauf endet mit rotem `main`.
Lagebericht zu Beginn und Abschlussbericht am Ende: siehe `CLAUDE.md`.

**Stapel-Modus** (wenn Maximilian ihn ausruft, z. B. „heute so viel wie
möglich“; zuerst am 9. Dezember 2026): Pakete dürfen auf noch ungetesteten
Vorgängern aufbauen.

- Zweig vom Zweig des Vorgängers abzweigen, nicht von `main` (bei zwei
  Vorgängern beide hineinmergen). PR-Basis bleibt `main`, erste Zeile im PR-Text
  zusätzlich „Baut auf #<PR> auf“. Die Vorschau enthält dann alles darunter.
- Die Grenze von zwei PRs mit `zum-testen` gilt nicht. Nicht auf Tests warten.
- „Bitte testen“ im PR besonders konkret: was neu ist und woran man es im Spiel
  erkennt, in Schritten.
- Rückmeldung zu einem unteren Paket geht vor. Nach der Korrektur den Fix in die
  darauf aufbauenden Zweige mergen (`git merge`, kein Rebase).
- Gemergt wird von unten nach oben und nur mit Freigabe, gestapelte PRs per
  Merge-Commit statt Squash, damit die oberen Zweige konfliktfrei bleiben.

**Maximilian macht kein Git.** Er testet den Vorschau-Link und gibt Rückmeldung,
entweder als Kommentar im PR oder einfach im Chat mit Claude. Rückmeldung aus
dem Chat schreibt Claude sofort als Kommentar in den PR („Rückmeldung von
Maximilian (Chat): …“), damit der nächste Lauf sie sieht. Sagt er im Chat
„passt“/„freigegeben“, merged Claude direkt (Squash) oder vermerkt die Freigabe
im PR. Mergen, Issues schließen, Zweige, Labels und `STATUS.md` erledigt immer
Claude.

**Von Hand anschieben:** Maximilian kann den Bau-Lauf in der Claude-App jederzeit
mit „Jetzt ausführen“ starten, optional mit einer Nachricht wie „bau zuerst
#34“. Eine solche Nachricht geht der Reihenfolge oben vor. Was als Nächstes
kommt, steuert er über Issues: Label `bereit` setzen, „Vorrang“ ins Issue
schreiben oder einfach ein neues Issue anlegen.

## Der Pull Request

Titel wie das Issue (`HL-05: Die Etappe: vier Wellen, dann bricht sie`), Text
nach dieser Vorlage:

```
Closes #<issue>

## Was ist neu
<2–4 Sätze, was man sieht oder spürt>

## Bitte testen
<aus dem Issue, ggf. ergänzt>
Vorschau: <Link, steht auch im Bot-Kommentar>

## Setzungen von Claude
<Werte oder Regeln, die nicht im Design stehen; sonst „keine“>

## Technik
<kurz: neue Dateien, Tests, Golden-Anker, Abweichungen vom Plan mit Grund>
```

Die erste Zeile bleibt englisch (`Closes #<issue>`): Nur dann schließt GitHub das
Issue beim Merge automatisch, „Schließt“ kennt GitHub nicht.

Jeder Pull Request bekommt seinen eigenen Spiel-Link unter
`https://kwe3rtz.github.io/halt-die-linie/pr-<nummer>/` (ab HL-01). `main`
bleibt unter `https://kwe3rtz.github.io/halt-die-linie/`.

## Regeln

- **`main` ist immer spielbar.** Gemergt wird nur mit grüner CI und Freigabe
  von Maximilian. Ausnahmen ohne Pull Request: `STATUS.md` und `CHANGELOG.md`.
- **Nicht auf ungeprüften Paketen bauen.** Ein Paket startet erst, wenn alle
  Pakete, von denen es abhängt, auf `main` sind. Unabhängige Pakete dürfen
  parallel offen sein, höchstens **zwei** Pull Requests mit `zum-testen`
  gleichzeitig, damit Maximilian nicht hinterherhängt. **[C]**
- **Rückfragen:** Steht eine Entscheidung weder im Design noch im Plan, trifft
  Claude eine vernünftige Setzung, nennt sie im PR unter „Setzungen von Claude“
  und baut weiter. Nur wenn eine Entscheidung schwer umkehrbar ist, Label
  `frage` mit einer konkreten Frage und zwei bis drei Antwortmöglichkeiten, dann
  an etwas anderem weiterarbeiten. Rückfragen müssen innerhalb eines Tages
  beantwortbar sein.
- **Aufgaben für Maximilian** (Label `aufgabe-maximilian`): kurz und konkret,
  als Schritt-für-Schritt-Anleitung im PR oder Issue, rechtzeitig vorher.
- **Goldene Regel, Budget, Assets, Sprache:** siehe „Global Constraints“ im
  Plan. Balancing-Zahlen nur aus `src/data`.
- **Design-Änderungen:** Ändert ein Spieltest einen [C]-Wert, wird
  `docs/design.md` im selben Pull Request nachgezogen. [M]-Entscheidungen ändert
  nur Maximilian.
- **Kontingent:** Ein Lauf hört auf, bevor er ausfranst. Lieber ein sauberer
  Zwischenstand mit Checkliste im PR als ein halbes Paket ohne Notiz.
- **Sparsam arbeiten** (Wunsch von Maximilian, 14.12.2026):
  - **Umsetzer:** günstiges Modell (Sonnet). Steht der vollständige Code im
    Plan, das günstigste.
  - **Reviews:** Für Pakete der Größe S gibt es nur eine Gesamtprüfung am Ende,
    auf Sonnet. Für M und L prüft je Aufgabe Sonnet, die Gesamtprüfung macht
    Opus. Danach höchstens eine Nachbesserungswelle.
  - **Kleine Pakete bündeln:** Zwei S-Pakete, die dieselben Dateien berühren,
    dürfen in einen gemeinsamen Pull Request („Closes #a, closes #b“).
  - **Keine PR-Abos:** Die Sitzung abonniert keine GitHub-Ereignisse. CI wird
    einmal vor dem Abschlussbericht geprüft. Jede Benachrichtigung kostet
    einen ganzen Durchgang.
  - **Frische Sitzungen:** Pro Paket bzw. Bündel eine neue Sitzung, sei es ein
    Chat mit „weiter“ oder ein geplanter Lauf. Lange Chats werden mit jeder
    Antwort teurer. `STATUS.md` trägt den Stand von Sitzung zu Sitzung.
  - **Nicht doppelt lesen:** Große Dateien nur ausschnittsweise lesen. Pläne
    knapp halten, mit Schnittstellen und Tests statt ausgeschriebenem Code.

## Mitbauen (mehrere Claudes)

Seit dem 14.12.2026 dürfen Freunde von Maximilian mit ihrem eigenen Claude
mitbauen. Anleitung für Menschen: `MITBAUEN.md`. Für jede Claude-Sitzung gilt:

- **Wer baut was, steht am Issue:** Das GitHub-Feld „Assignees“ ist die
  Reservierung. Ein Issue, das einem anderen Konto zugewiesen ist, wird nicht
  angefasst – weder gebaut noch fortgesetzt noch nachgebessert. Ohne Zuweisung
  ist es frei. Wer anfängt, weist sich das Issue zu, bevor er baut (Schritt 5).
- **So arbeiten alle parallel:** Jedes Paket hat seinen eigenen Zweig
  (`hl-<nr>-…`), gebaut vom Claude des Zugewiesenen. Fertig heißt: Pull Request
  mit Vorschau, der Tester gibt frei, dann Squash-Merge auf `main`. Wer danach
  einen Pull Request offen hat, holt sich den neuen `main` in seinen Zweig
  (`git merge main`, kein Rebase) und löst Konflikte selbst. Es gibt keinen
  Dauer-Zweig je Person.
- **Neue Mitbauer** (der dritte, vierte …): Schritte aus `MITBAUEN.md`, dazu
  bekommt jeder einen eigenen Bereich in `STATUS.md` „Arbeitsteilung“. Bereiche
  nach Spielteilen schneiden (Waffen, Gegner, Unterstand …), damit sich die
  Zweige selten in denselben Dateien treffen.
- **Mitbauer bauen nur Zugewiesenes:** Maximilian verteilt die Pakete der
  Mitbauer per Zuweisung (Übersicht in `STATUS.md` „Arbeitsteilung“). Ihre Läufe
  nehmen keine freien Issues; nur Maximilians Läufe nehmen freie.
- **Doppelt prüfen:** Direkt vor dem Zuweisen das Issue frisch von GitHub laden.
  Ist es inzwischen vergeben, das nächste nehmen.
- **Wer freigibt:** Einen Pull Request gibt frei, wer ihn testet: Maximilian
  (`kwe3rtz`) oder der Mitbauer, dem das Issue zugewiesen ist. Freigabe wie
  oben (Kommentar nach dem letzten Commit). Ein Einwand von `kwe3rtz` geht
  immer vor.
- **Grenze je Tester:** höchstens zwei offene Pull Requests mit `zum-testen`
  je Tester.
- **Was nur Maximilian entscheidet:** [M]-Regeln in `docs/design.md`, das Label
  `bereit`, neue Pakete im Plan.
- **Ideen von Mitbauern** (Wunsch von Maximilian, 14.12.2026): Ideen, Gedanken
  und Konzepte sind willkommen, aber nichts davon steht fest, bevor Maximilian
  es bewertet hat. Das Claude des Mitbauers legt je Idee ein Issue mit Label
  `idee` an: Titel kurz, im Text wer, wann (Datum und Uhrzeit) und die Idee in
  seinen Worten. Es schreibt nichts in `docs/design.md`, legt kein Paket an,
  setzt kein `bereit` und baut nichts davon. Der Verwalter und jede Sitzung von
  Maximilian legen offene Ideen Maximilian vor („Am 15.12. um 17:00 hatte S4MW
  die Idee …“), mit kurzem Vorschlag (Größe, Bereich). Maximilian sagt ja oder
  nein: Ja → Claude trägt sie als [M] in `docs/design.md` ein und legt ein Paket
  an (Label `idee` weg, Kommentar „Angenommen von Maximilian am …“). Nein →
  Issue mit Kommentar „Abgelehnt von Maximilian am …“ schließen.
- **`main`:** vor jedem Push auf `main` (`STATUS.md`, `CHANGELOG.md`) erst
  `git pull --rebase`, weil mehrere Läufe schreiben.
- **`STATUS.md`:** Unter „Jetzt“ steht bei „Läuft“ und „Wartet auf Test“, wer
  dran ist (z. B. „HL-23 (#60) – Claude für @konto“).

## Verwalter (GitHub-Admin)

Eigene geplante Aufgabe „Halt die Linie – Verwalter“, täglich früh, vor allen
Bau-Läufen (Wunsch von Maximilian 14.12.2026). Der Verwalter baut nie Code. Er
ändert nur Issues (Assignees, Labels, Kommentare, neue Teil-Issues) und
`STATUS.md`. Jede Änderung bekommt einen Kommentar „Verwalter: …“ mit Grund.

**Jeden Morgen prüft er:**

1. **Doppelt zugewiesen:** Ein offenes Issue mit mehreren Assignees ohne Label
   `teilen` ist ein Versehen. Es behält, wer es zuerst übernommen hat (erster
   Kommentar „Übernommen von …“, sonst wer zuerst eingetragen wurde, sonst
   `kwe3rtz`). Den anderen nimmt er heraus und meldet es.
2. **Teilen:** Hat Maximilian ein Issue mit `teilen` markiert und mehrere
   Personen eingetragen, schneidet der Verwalter es in Teil-Issues, eines je
   Person (`HL-25a`, `HL-25b` …): je eigener „Sprung“, eigene Tests, eigene
   Dateien so weit möglich, „Abhängig von“ zwischen den Teilen, wo nötig, Label
   `paket` und `bereit`, Größe neu geschätzt, Meilenstein wie das Original. Das
   Original wird Sammel-Issue: Assignees und `bereit` entfernen, Liste der
   Teile als Kommentar, Label `teilen` weg. Geschlossen wird es, wenn alle Teile
   gemergt sind. Das gilt auch, wenn Maximilian das im Chat sagt.
3. **Verteilen:** Ein freies Issue mit `bereit` bekommt nach „Arbeitsteilung“ in
   `STATUS.md` den Assignee, dem der Bereich gehört. Passt es in keinen Bereich,
   bleibt es frei (dann nimmt es Maximilians Lauf).
4. **Liegengeblieben:** Zugewiesen oder `in-arbeit` seit drei Tagen ohne Zweig,
   Commit oder Pull Request → Kommentar und Meldung. `zum-testen` seit drei Tagen
   ohne Rückmeldung → Erinnerung an den Tester im Pull Request. Zurückgenommen
   wird nichts, das entscheidet Maximilian.
5. **Stimmigkeit:** `in-arbeit` ohne Assignee, `bereit` mit offenen
   Abhängigkeiten, mehr als zwei `zum-testen` je Tester, PRs ohne
   „Closes #…“ → beheben, wenn es eindeutig ist, sonst melden. Abschnitt
   „Arbeitsteilung“ in `STATUS.md` an die Zuweisungen anpassen.
6. **Ideen:** Jedes offene Issue mit `idee` ohne Entscheidung von Maximilian
   bekommt einmal einen Vorschlag als Kommentar (Größe, Bereich,
   Abhängigkeiten, ob es geteilt werden sollte) und steht in der Push-Nachricht
   unter „Ideen zum Bewerten“: „Am <Datum> um <Uhrzeit> hatte <Name> die Idee
   „…“ – Vorschlag: …“. Täglich wiederholen, bis Maximilian entschieden hat.

**Meldung:** Nur wenn er etwas geändert hat oder Maximilian etwas tun muss,
eine Push-Nachricht mit den Punkten. Sonst still beenden.

## Für frische Sitzungen

Diese Datei und `STATUS.md` lesen, dann das Issue des Pakets. `docs/design.md`
nur in den Abschnitten, die das Issue nennt. Nichts neu erfragen, was dort
steht.
