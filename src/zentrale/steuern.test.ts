import { describe, expect, it } from "vitest";
import {
  aktionAnfrage,
  CODEX_AUFTRAG,
  ideeAusText,
  lage,
  mergeFehler,
  ticketAktionen,
  type GhIssue,
  type GhPull,
  type Karte,
} from "./logik";

const JETZT = Date.parse("2026-12-28T12:00:00Z");
const vorTagen = (t: number) => new Date(JETZT - t * 86_400_000).toISOString();

function issue(nr: number, labels: string[], tage = 0): GhIssue {
  return {
    number: nr,
    title: `Ticket ${nr}`,
    body: "",
    state: "open",
    state_reason: null,
    html_url: `https://github.invalid/${nr}`,
    labels: labels.map((name) => ({ name })),
    assignees: [],
    milestone: null,
    created_at: vorTagen(tage),
    updated_at: vorTagen(tage),
    closed_at: null,
    user: { login: "kwe3rtz" },
  } as unknown as GhIssue;
}
function karten(issues: GhIssue[], pulls: GhPull[] = []): Karte[] {
  const s = lage({ issues, pulls, kommentare: [] }, JETZT).spalten;
  return [...s.offen, ...s.arbeit, ...s.pruefung];
}
const eine = (i: GhIssue) => karten([i])[0]!;

describe("Ampel", () => {
  it("wird bei Codex-Aufträgen nach 2 Tagen gelb und nach 4 Tagen rot", () => {
    const stufe = (t: number) =>
      eine(issue(1, ["codex", "bereit"], t)).dringend;
    expect([stufe(1), stufe(2), stufe(3), stufe(4)]).toEqual([
      null,
      "gelb",
      "gelb",
      "rot",
    ]);
  });
  it("macht Entscheidungen für Maximilian rot, altes Geplantes nicht", () => {
    expect(eine(issue(1, ["idee"])).dringend).toBe("rot");
    expect(eine(issue(2, ["paket"], 30)).dringend).toBeNull();
  });
  it("legt Regel-PRs Maximilian hin", () => {
    const pr = {
      ...issue(210, []),
      body: "**Regel-PR: merged Maximilian selbst.** Nur Doku.",
      draft: false,
      head: { ref: "regeln" },
    } as unknown as GhPull;
    expect(karten([], [pr])[0]).toMatchObject({
      verantwortlich: "Maximilian",
      dringend: "rot",
    });
  });
});

describe("Regel-PR: Passt und Nicht ok", () => {
  const pr = (labels: string[]) =>
    ({
      ...issue(311, labels),
      body: "Regel-PR: merged Maximilian",
      draft: false,
      head: { ref: "regeln" },
    }) as unknown as GhPull;

  it("nach „Nicht ok“ liegt er bei Claude, nicht mehr bei Maximilian", () => {
    expect(karten([], [pr([])])[0]?.wartetAufMax).toBe(true);
    expect(karten([], [pr(["nacharbeiten"])])[0]).toMatchObject({
      verantwortlich: "Claude (Maximilian)",
      wartetAufMax: false,
    });
  });

  it("sagt ohne Merge-Recht, wo es auf GitHub weitergeht", () => {
    expect(mergeFehler("GitHub antwortet 403 auf /pulls/311/merge")).toContain(
      "Auf GitHub",
    );
    expect(mergeFehler("GitHub antwortet 409 auf /pulls/311/merge")).toContain(
      "Konflikt",
    );
  });
});

describe("Tickets steuern", () => {
  it("bietet nur passende Aktionen an", () => {
    expect(ticketAktionen(eine(issue(1, ["codex"])))).toEqual([
      "freigeben",
      "ablehnen",
    ]);
    expect(ticketAktionen(eine(issue(1, ["codex", "bereit"])))).toEqual([
      "anstossen",
      "zurueckstellen",
      "ablehnen",
    ]);
    expect(ticketAktionen(eine(issue(1, ["idee"])))).toEqual(["ablehnen"]);
  });
  it("Freigeben setzt bereit und ruft nur bei Codex-Tickets Codex", () => {
    const codex = aktionAnfrage("freigeben", eine(issue(1, ["codex"])), "");
    expect(codex.labelHinzu).toEqual(["bereit"]);
    expect(codex.kommentar.startsWith(CODEX_AUFTRAG)).toBe(true);
    const claude = aktionAnfrage("freigeben", eine(issue(1, ["paket"])), "");
    expect(claude.kommentar).not.toContain("@codex");
    expect(claude.assignees).toEqual(["kwe3rtz"]);
  });
  it("Ablehnen schließt mit Grund und nimmt bereit weg", () => {
    const k = eine(issue(1, ["codex", "bereit"]));
    expect(aktionAnfrage("ablehnen", k, "zu groß")).toMatchObject({
      kommentar: "nein, abgelehnt – zu groß\n\n(Maximilian über die Zentrale)",
      labelWeg: ["bereit"],
      schliessen: true,
    });
  });
});

describe("Idee reinkippen", () => {
  it("nimmt die erste Zeile als Titel und behält den ganzen Text", () => {
    expect(ideeAusText("\n- Ratten im Graben\nlaufen weg")).toEqual({
      titel: "Idee: Ratten im Graben",
      text: "- Ratten im Graben\nlaufen weg",
    });
    expect(ideeAusText("  \n").titel).toBe("");
  });
  it("erkennt das Ideenformat aus einem KI-Chat", () => {
    const i = ideeAusText(
      "**Titel:** Idee: Nasse Bretter\n## Was soll sich im Spiel ändern?\nBretter wirken nass.",
    );
    expect(i.titel).toBe("Idee: Nasse Bretter");
    expect(i.text).toContain("Bretter wirken nass.");
  });
});
