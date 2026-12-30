# Halt die Linie

Koop-Wave-Survival-Shooter im Grabenkrieg des Ersten Weltkriegs. First-Person,
Browsergame. Solo dauerhaft spielbar, Koop ist das Fernziel.

> Du führst einen Soldaten deiner Kompanie in einen prozedural erzeugten
> Frontabschnitt und überstehst Wellen — tagsüber gegen die feindliche Armee,
> nachts gegen die Toten des Niemandslands. Zwischen den Einsätzen baust du das
> Kompanie-Quartier aus.

Perspektive: First-Person. 3D von Anfang an (Babylon.js). Dreistufiger Sektor —
Frontlinie, Verbindungsgraben, Home-Line —, fechtender Rückzug nach hinten.

## Status

**KI-Einstieg** (wer baut was, Ablauf, Git-Regeln): **[`AGENTS.md`](AGENTS.md)**.
Aktueller Stand, offene Fäden und Entscheidungs-Log: **[`STATUS.md`](STATUS.md)**.
Arbeitsweise: **[`WORKFLOW.md`](WORKFLOW.md)**. Die Spec für Version 1 ist
**[`docs/design.md`](docs/design.md)**, der Umsetzungsplan liegt unter
[`docs/superpowers/plans/2026-12-08-version-1.md`](docs/superpowers/plans/2026-12-08-version-1.md).

Das frühere Tower-Defense-Skelett liegt archiviert unter
[`prototyp-td/`](prototyp-td/) und entspricht nicht mehr dem Konzept.

## Struktur

| Pfad                                             | Inhalt                                                      |
| ------------------------------------------------ | ----------------------------------------------------------- |
| `STATUS.md`                                      | Stand, offene Fäden, Entscheidungs-Log · **hier anfangen**  |
| `AGENTS.md`                                      | Einstieg für jede KI: Rollen, Ablauf, Git                   |
| `WORKFLOW.md`                                    | Arbeitsweise: Ablauf eines Laufs, Labels, Regeln            |
| `docs/design.md`                                 | Spec Version 1                                              |
| `docs/superpowers/plans/2026-12-08-version-1.md` | Plan für Version 1                                          |
| `CREDITS.md`                                     | Quellen und Lizenzen aller Assets                           |
| `CHANGELOG.md`                                   | Kuratiert, ein Eintrag pro Paket                            |
| `TECHNIK.md`                                     | Tech-Stack, Architektur-Prinzipien                          |
| `WAFFEN.md`                                      | Waffenmodell, v1-Arsenal, WW1-Rohrecherche                  |
| `BACKLOG.md`                                     | Bewusst zurückgestellte Ideen für später                    |
| `docs/archiv/`                                   | Konzept v0.3, Tickets, Sparring, Audits (nur noch Referenz) |
| `prototyp-td/`                                   | Archivierter TD-Prototyp, nur noch Referenz                 |

Änderungen am Konzept: Die Spec ist `docs/design.md`.

## Entwicklung

Node-Version aus `.nvmrc` (aktuell 24). Siehe auch
[`CONTRIBUTING.md`](CONTRIBUTING.md) und [`src/ARCHITEKTUR.md`](src/ARCHITEKTUR.md).

```bash
nvm use              # oder Node >= 24
npm ci               # exakt nach package-lock.json
npm run dev          # Dev-Server
npm run build        # Produktions-Build nach dist/

npm run typecheck
npm run lint
npm run format:check # npm run format zum Autoformatieren
npm run test
npm run test:coverage
npm run playtest     # Balance-Bot: 500 Einsätze je Profil ohne Browser (--json, --etappen N, --waffe id, --alle)
```

CI (`.github/workflows/ci.yml`) fährt bei jedem Push/PR dieselben Schritte.

### Preview-Deploy

Die CI legt jeden Stand auf den Zweig `gh-pages` (GitHub Pages):

| Stand         | Link                                        | Workflow                    |
| ------------- | ------------------------------------------- | --------------------------- |
| `main`        | <https://kwe3rtz.github.io/halt-die-linie/> | `pages.yml`, bei jedem Push |
| Pull Request  | `…/pr-<nr>/`, bis er geschlossen ist        | `pages.yml`                 |
| Feste Version | `…/v1/`, bleibt liegen                      | `version.yml`, nur von Hand |

Eine feste Version hat im Browser einen eigenen Spielstand (HL-80,
`src/platform/speicher.ts`). Alle anderen Stände teilen sich einen.
