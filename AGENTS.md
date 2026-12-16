# Halt die Linie – Hinweise für Codex

Du bist **Codex** (ChatGPT) und baust neben Claude an „Halt die Linie“ mit,
einem Zombie-Survival im Ersten Weltkrieg im Browser. Maximilian (`kwe3rtz`)
testet und gibt frei. **Lies zuerst `CLAUDE.md`: Die Dauerregeln dort gelten
für dich genauso** (goldene Regel, Sprache, Prüfen, `STATUS.md`). Hier steht
nur, was für dich anders oder zusätzlich gilt.

## Wann du arbeitest

- Wenn dich ein Issue oder PR mit `@codex` ruft: Der Auftrag ist genau dieses
  Issue (bzw. der Kommentar im PR), nicht mehr.
- Wenn Maximilian dich im Codex-Chat auffordert („nimm dir die nächste
  Aufgabe“): selbst abholen, **genau eine Sache**, in dieser Reihenfolge:
  1. **Offenes Feedback in deinen eigenen PRs** (Kommentare oder Reviews nach
     deinem letzten Commit) einarbeiten, im selben PR.
  2. Sonst das **offene Issue mit Label `codex` mit der niedrigsten Nummer**,
     zu dem es noch keinen offenen PR gibt (PR-Text mit `Closes #<nr>` prüfen).
     Issues mit Label `frage` oder `in-arbeit` überspringen.
  3. Nichts davon da: im Chat „Nichts für Codex offen“ sagen und aufhören.
- Aufträge für dich tragen das Label `codex`. Es gibt zwei Arten:
  **Bilder** (Label `chatgpt`) und **Code** (Label `paket`).
- Ein Auftrag = ein Zweig = ein PR. Titel wie das Issue, im Text
  `Closes #<nr>`. Vorlage `.github/pull_request_template.md`; unter
  „Setzungen von Claude“ schreibst du deine Setzungen als „Setzungen von
  Codex“.

## Bilder

- Erzeuge die Bilder mit deiner Bilderzeugung nach dem Prompt im Issue
  (Volltext steht auch in `docs/chatgpt/AUFGABEN.md`).
- **Ablage:** `eingang/<issue>-<name>.png`, z. B. `eingang/72-gewehr98.png`.
  Kein anderer Ordner. Kann dein PR keine Binärdateien enthalten, lege jedes
  Bild als Base64-Text ab: `eingang/<issue>-<name>.png.b64` (nur die Base64-
  Zeichen, ohne `data:`-Kopf). Claude wandelt es beim Abholen um.
- **Stil (immer):** Westfront 1916, Nacht im Graben, gedeckte Farben (Feldgrau,
  Schlamm, Holz, Rost, getrocknetes Blut, fahle Haut), leicht gemalt, für
  Low-Poly-Spielgrafik. **Keine** Schrift, Logos, Wasserzeichen, Rahmen,
  echten Abzeichen oder Hakenkreuze.
- **Formate:** Konzept- und Bauvorlagen quer, neutraler grauer Hintergrund,
  Vorder- und Seitenansicht. Texturen 1024 × 1024, **nahtlos kachelbar**, von
  oben, ohne Schatten und Perspektive. Icons 512 × 512, transparenter
  Hintergrund, klare Silhouette, auf 64 px noch lesbar. Hintergründe 1920 × 1080.
- PRs gehen immer gegen `main`. Claude sammelt geprüfte PRs in Bündeln, die
  Maximilian gemeinsam testet; du musst dafür nichts tun.
- Im PR je Bild eine Zeile: Dateiname, was es zeigt, Abweichung vom Prompt.
- Claude prüft die Bilder und antwortet im PR mit `@codex` und konkreten
  Änderungen. Dann denselben PR nachbessern, keinen neuen öffnen.

## Code

- Nur Issues mit `codex` **und** `paket`. Spec ist das Issue plus die dort
  genannten Abschnitte aus `docs/design.md`. Keine Pläne, kein Umbau
  drumherum; was fehlt, als Setzung im PR nennen.
- **Technik:** TypeScript (strict, kein `any`), Vite, Vitest, Babylon.js
  `@babylonjs/core` 9.23.0 mit benannten Importen. Node ≥ 24. Keine neuen
  Abhängigkeiten.
- **Wohin:** Spiellogik und Zahlen-Effekte in `src/sim/` (deterministisch,
  siehe goldene Regel), Zahlen und Tabellen in `src/data/`, Darstellung in
  `src/render/`, Ton in `src/audio/`, Bildschirme in `src/ui/`, Eingabe in
  `src/input/`. Render, UI und Ton lesen nur Zustand und Ereignisse der Sim.
- **Stil:** wie der Code daneben. Deutsche Namen und Kommentare
  (`gegner`, `etappe`, `sold`), kurze Funktionen, Werte als benannte
  Konstanten in `src/data/` statt Zahlen im Code.
- **Tests zuerst:** Test neben der Datei (`foo.ts` → `foo.test.ts`), Werte aus
  dem Issue. Während der Arbeit `npx vitest run <pfad>`.
- **Vor dem PR:** `npm ci` (falls nötig), `npm run fix`, dann
  `npm run check` → muss grün sein. Rot → nicht abgeben, sondern im PR sagen,
  woran es hängt.
- Im PR „Bitte testen“: 2–4 Punkte in einfachen Worten, was Maximilian im
  Spiel ausprobieren soll.

## Was du nie tust

- Mergen, Labels oder Zuweisungen ändern, Issues schließen.
- `STATUS.md`, `CLAUDE.md`, `AGENTS.md`, `WORKFLOW.md`, `.claude/`, `.github/`,
  `package.json`/`package-lock.json` ändern.
- Zweige oder PRs anderer anfassen (Claude, S4MW).
- Bei schwer umkehrbaren Fragen raten: dann eine konkrete Frage mit 2–3
  Antworten im PR an `@kwe3rtz` und aufhören.
