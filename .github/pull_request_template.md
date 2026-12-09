Closes #<issue> (HL-xx)

<!-- Bezug: Issue-Nummer und Paket, z. B. "Closes #12 (HL-03)" – GitHub schließt das Issue beim Merge nur mit dem englischen „Closes“. -->

## Was ist neu

<!-- 2–4 Sätze, was man sieht oder spürt. -->

## Bitte testen

<!-- Aus dem Issue, ggf. ergänzt. -->

Vorschau: <Link, steht auch im Bot-Kommentar>

## Setzungen von Claude

<!-- Werte oder Regeln, die nicht im Design stehen; sonst „keine“. -->

## Technik

<!-- Kurz: neue Dateien, Tests, Golden-Anker, Abweichungen vom Plan mit Grund. -->

## Checkliste

- [ ] Akzeptanzkriterien aus dem Issue geprüft (bzw. n/a)
- [ ] `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` lokal grün
- [ ] CI grün
- [ ] Goldene Regel (Sim-Grenze) eingehalten
- [ ] Keine offenen `TODO(Rückfrage)` ohne Notiz in `src/ARCHITEKTUR.md`
- [ ] Kein Scope-Creep über das Issue hinaus
