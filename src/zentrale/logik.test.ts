import { describe, expect, it } from "vitest";
import {
  abhaengigkeiten,
  aktuellesBuendel,
  CODEX_AUFTRAG,
  entscheidungsKommentar,
  fortschritt,
  kiMarkdown,
  lage,
  ticketAnfrage,
  zustaendig,
  type GhIssue,
  type GhPull,
} from "./logik";

const JETZT = Date.parse("2026-12-17T12:00:00Z");
const vor = (tage: number) => new Date(JETZT - tage * 86_400_000).toISOString();

function issue(t: Partial<GhIssue> & { number: number }): GhIssue {
  return {
    title: `Issue ${t.number}`,
    body: "",
    html_url: `https://github.com/x/${t.number}`,
    state: "open",
    state_reason: null,
    labels: [],
    assignees: [],
    user: { login: "kwe3rtz" },
    created_at: vor(1),
    updated_at: vor(0),
    closed_at: null,
    milestone: { title: "Version 1" },
    ...t,
  };
}
function pr(t: Partial<GhPull> & { number: number }): GhPull {
  return {
    title: `PR ${t.number}`,
    body: "",
    html_url: `https://github.com/x/pull/${t.number}`,
    user: { login: "kwe3rtz" },
    labels: [],
    head: { ref: `zweig-${t.number}` },
    created_at: vor(1),
    updated_at: vor(0),
    ...t,
  };
}
const L = (...n: string[]) => n.map((name) => ({ name }));
const U = (...n: string[]) => n.map((login) => ({ login }));

describe("fortschritt", () => {
  it("zählt den Meilenstein, ohne „nicht geplant“ und ohne PRs", () => {
    const f = fortschritt([
      issue({ number: 1, state: "closed" }),
      issue({ number: 2, state: "closed" }),
      issue({ number: 3 }),
      issue({ number: 4, state: "closed", state_reason: "not_planned" }),
      issue({ number: 5, pull_request: {} }),
      issue({ number: 6, milestone: null }),
    ]);
    expect(f).toEqual({ fertig: 2, gesamt: 3, prozent: 67 });
  });

  it("ohne Meilenstein: Issues mit HL-Präfix", () => {
    const f = fortschritt([
      issue({ number: 1, title: "HL-01: a", milestone: null, state: "closed" }),
      issue({ number: 2, title: "HL-02: b", milestone: null }),
      issue({ number: 3, title: "Idee", milestone: null }),
    ]);
    expect(f).toEqual({ fertig: 1, gesamt: 2, prozent: 50 });
  });
});

describe("zustaendig", () => {
  it("ordnet Codex, Claude, S4MW, andere und frei zu", () => {
    expect(zustaendig(L("codex"), U("kwe3rtz")).text).toBe("Codex");
    expect(zustaendig([], U("kwe3rtz")).text).toBe("Claude");
    expect(zustaendig([], U("S4MW")).text).toBe("@S4MW");
    expect(zustaendig([], U("freund2")).text).toBe("@freund2");
    expect(zustaendig([], []).wer).toBe("frei");
  });
});

describe("abhaengigkeiten", () => {
  it("liest HL- und #-Verweise bis zum nächsten Feld", () => {
    expect(
      abhaengigkeiten("**Abhängig von:** HL-13 (#26), HL-27a – **Größe:** M"),
    ).toEqual(["HL-13", "#26", "HL-27A"]);
    expect(abhaengigkeiten("Abhängig von #12")).toEqual(["#12"]);
    expect(abhaengigkeiten("**Abhängig von:** – **Größe:** S")).toEqual([]);
    expect(abhaengigkeiten(null)).toEqual([]);
  });
});

describe("aktuellesBuendel", () => {
  it("nimmt den neuesten Bündel-PR, sonst zum-testen", () => {
    expect(
      aktuellesBuendel([
        pr({ number: 90, labels: L("zum-testen") }),
        pr({ number: 118, head: { ref: "buendel-1" } }),
      ])?.number,
    ).toBe(118);
    expect(
      aktuellesBuendel([pr({ number: 80, labels: L("zum-testen") })])?.number,
    ).toBe(80);
    expect(aktuellesBuendel([pr({ number: 3 })])).toBeNull();
  });
});

describe("lage", () => {
  const daten = {
    issues: [
      issue({
        number: 10,
        title: "HL-13: Klettern",
        labels: L("bereit"),
        assignees: U("S4MW"),
        body: "**Abhängig von:** HL-07 – **Größe:** M",
      }),
      issue({
        number: 11,
        title: "HL-07: Körper",
        labels: L("paket"),
        assignees: U("kwe3rtz"),
      }),
      issue({
        number: 12,
        title: "Granaten",
        labels: L("idee"),
        user: { login: "S4MW" },
      }),
      issue({ number: 13, title: "Schon entschieden", labels: L("idee") }),
      issue({
        number: 14,
        title: "HL-30: Zentrale",
        labels: L("bereit", "codex"),
        assignees: U("kwe3rtz"),
        body: "Abhängig von: #99",
      }),
      issue({
        number: 15,
        title: "HL-02: Nacht",
        labels: L("paket"),
        state: "closed",
        closed_at: vor(3),
      }),
      issue({
        number: 16,
        title: "Alte Frage",
        labels: L("frage"),
        updated_at: vor(5),
      }),
    ],
    pulls: [
      pr({ number: 80, labels: L("geprueft"), body: "Closes #11" }),
      pr({ number: 81, labels: L("geprueft"), head: { ref: "codex/hl-30" } }),
      pr({
        number: 118,
        labels: L("zum-testen"),
        head: { ref: "buendel-1" },
        title: "Bündel 1",
        body: "## Neu\n- #80 HL-07: Körper\n- #77 schon gemergt",
      }),
      pr({
        number: 13,
        user: { login: "dependabot[bot]" },
        updated_at: vor(30),
      }),
    ],
    kommentare: [
      {
        issue_url: "https://api.github.com/repos/x/issues/13",
        user: { login: "kwe3rtz" },
        body: "ja\n\n(Maximilian im Watcher-Chat)",
        created_at: vor(0),
      },
      {
        issue_url: "https://api.github.com/repos/x/issues/12",
        user: { login: "S4MW" },
        body: "ja bitte",
        created_at: vor(0),
      },
    ],
  };
  const l = lage(daten, JETZT);

  it("Fortschritt und Spalten", () => {
    expect(l.fortschritt).toEqual({ fertig: 1, gesamt: 7, prozent: 14 });
    expect(l.spalten.entscheidung.map((k) => k.nummer)).toEqual([12, 13, 16]);
    expect(l.spalten.arbeit.map((k) => k.nummer)).toEqual([10, 14]);
    expect(l.spalten.pruefung.map((k) => k.nummer)).toEqual([118, 80, 81]);
    expect(l.spalten.fertig.map((k) => k.nummer)).toEqual([15]);
  });

  it("PRs im Bündel: markiert, zählen nicht fürs nächste Bündel", () => {
    expect(l.spalten.pruefung.find((k) => k.nummer === 80)?.imBuendel).toBe(
      118,
    );
    expect(
      l.spalten.pruefung.find((k) => k.nummer === 81)?.imBuendel,
    ).toBeNull();
    expect(l.buendelBereit).toEqual({ bereit: 1, ziel: 3 });
  });

  it("Issue mit geprüftem PR steht nicht mehr in „Bereit & In Arbeit“", () => {
    const mit = lage(
      {
        ...daten,
        issues: [
          ...daten.issues,
          issue({
            number: 17,
            labels: L("in-arbeit"),
            assignees: U("kwe3rtz"),
          }),
        ],
        pulls: [
          ...daten.pulls,
          pr({ number: 90, labels: L("geprueft"), body: "Closes #17" }),
        ],
      },
      JETZT,
    );
    expect(mit.spalten.arbeit.map((k) => k.nummer)).toEqual([10, 14]);
  });

  it("wartet auf Maximilian: unbeantwortete Ideen/Fragen und zum-testen", () => {
    expect(l.wartetAufMax.entscheidungen.map((k) => k.nummer)).toEqual([
      12, 16,
    ]);
    expect(l.wartetAufMax.abnahmen.map((k) => k.nummer)).toEqual([118]);
  });

  it("Abhängigkeit: geprüft aber nicht auf main → gelb", () => {
    const b = l.abhaengig.find((x) => x.karte.nummer === 10);
    expect(b?.stufe).toBe("gelb");
    expect(b?.grund).toContain("HL-07");
    // #99 gibt es nicht → kein Blocker
    expect(l.abhaengig.some((x) => x.karte.nummer === 14)).toBe(false);
  });

  it("Abhängigkeit ohne geprüften PR → rot", () => {
    const ohnePr = lage({ ...daten, pulls: [] }, JETZT);
    expect(ohnePr.abhaengig[0]?.stufe).toBe("rot");
  });

  it("Leerlauf, Bündel-Zähler, Stau, Vorschau", () => {
    expect(l.leerlauf).toEqual([]);
    const ohneArbeit = lage(
      {
        ...daten,
        issues: daten.issues.filter((i) => i.number !== 10 && i.number !== 14),
      },
      JETZT,
    );
    expect(ohneArbeit.leerlauf).toEqual(["@S4MW", "Codex"]);
    expect(l.stau.dependabot.map((k) => k.nummer)).toEqual([13]);
    expect(l.stau.alt.map((k) => k.nummer)).toEqual([16]);
    expect(l.spalten.pruefung[0]?.vorschau).toBe(
      "https://kwe3rtz.github.io/halt-die-linie/pr-118/",
    );
    expect(
      l.spalten.pruefung.find((k) => k.nummer === 81)?.zustaendig.text,
    ).toBe("Codex");
    expect(
      l.spalten.pruefung.find((k) => k.nummer === 80)?.zustaendig.text,
    ).toBe("Claude");
  });

  it("KI-Zusammenfassung hat höchstens 15 Zeilen", () => {
    const md = kiMarkdown(l, "17.12.2026 12:00");
    expect(md.split("\n").length).toBeLessThanOrEqual(15);
    expect(md).toContain("Version 1: 14 % (1/7 auf main)");
    expect(md).toContain("#118");
  });
});

describe("Schreiben", () => {
  it("Entscheidung im Watcher-Format", () => {
    expect(entscheidungsKommentar("ja", "")).toBe(
      "ja\n\n(Maximilian im Watcher-Chat)",
    );
    expect(entscheidungsKommentar("nein", " zu teuer ")).toBe(
      "nein – zu teuer\n\n(Maximilian im Watcher-Chat)",
    );
    expect(entscheidungsKommentar("ja-bereit", "")).toContain(
      "ja, gleich bereit",
    );
  });

  it("Schnell-Tickets: Labels und Codex-Auftrag", () => {
    expect(ticketAnfrage("idee", "A", "b", "kwe3rtz").issue.labels).toEqual([
      "idee",
    ]);
    const c = ticketAnfrage("codex", "A", "b", "kwe3rtz");
    expect(c.issue.labels).toEqual(["bereit", "codex"]);
    expect(c.kommentar).toBe(CODEX_AUFTRAG);
    expect(ticketAnfrage("bug", "A", "b", "S4MW").issue.labels).toEqual([
      "bug",
      "bereit",
    ]);
  });
});
