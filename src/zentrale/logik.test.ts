import { describe, expect, it } from "vitest";
import {
  abhaengigkeiten,
  aktuelleVersion,
  aktuellesBuendel,
  ticketAktionen,
  CODEX_AUFTRAG,
  entscheidungsKommentar,
  fortschritt,
  kiMarkdown,
  lage,
  ticketAnfrage,
  ideentextLesen,
  ideenBeschreibung,
  PRUEFER_CODEX,
  type Empfaenger,
  abschnitt,
  buendelPrs,
  rueckmeldung,
  buendelNichtOk,
  istAenderungswunsch,
  bitteTesten,
  changelog,
  lebenszeichen,
  prompt,
  vorWieLange,
  zweiSaetze,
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
    expect(zustaendig(L("grok"), U("kwe3rtz")).text).toBe("Grok");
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

// HL-85: der Stand vom 31.12.2026, bei dem alles rot aussah.
describe("lage: was absichtlich wartet, hängt nicht", () => {
  const abnahme = issue({
    number: 32,
    title: "HL-19: Abnahme Version 1",
    labels: L("paket", "aufgabe-maximilian"),
  });
  const klammer = issue({
    number: 288,
    title: "HL-79: Wellen",
    body: "- [x] #291 a\n- [ ] #292 b\nDieses Ticket ist nur die Klammer.",
    assignees: U("kwe3rtz"),
  });
  const teil = issue({
    number: 292,
    title: "HL-79b: Töne",
    labels: L("bereit", "codex"),
    assignees: U("kwe3rtz"),
  });
  const parken = issue({
    number: 299,
    title: "HL-81: Parken",
    body: "**Abhängig von:** HL-19 (#32)",
    labels: L("paket", "codex"),
    assignees: U("kwe3rtz"),
    milestone: { title: "Version 1.1" },
  });
  const konto = issue({
    number: 31,
    title: "HL-18: Konto",
    labels: L("paket", "aufgabe-maximilian"),
    milestone: { title: "Version 2" },
  });
  const l = lage(
    {
      issues: [abnahme, klammer, teil, parken, konto],
      pulls: [],
      kommentare: [],
    },
    JETZT,
  );
  const karte = (n: number) => l.spalten.offen.find((k) => k.nummer === n);

  it("nichts davon steht unter „Wo hängt es?“ oder beim Verwalter", () => {
    expect(l.haengt).toEqual([]);
    expect(l.aufgaben.map((a) => a.wer)).toEqual(["Codex"]);
    for (const n of [31, 32, 288, 299]) {
      expect(karte(n)?.phase, `#${n}`).toBe("ruht");
      expect(karte(n)?.dringend, `#${n}`).toBeNull();
    }
  });

  it("jedes sagt, worauf es wartet", () => {
    expect(karte(32)?.schritt).toBe("kommt zum Schluss – davor noch #292");
    expect(karte(288)?.schritt).toContain("offen sind noch #292");
    expect(karte(299)?.schritt).toBe(
      "geplant für Version 1.1 – kommt nach Version 1",
    );
    expect(karte(31)?.schritt).toContain("Version 2");
  });

  it("Freigeben nur zum Vorziehen, nie an Klammer oder Abnahme", () => {
    expect(ticketAktionen(karte(31)!)).toContain("freigeben");
    expect(ticketAktionen(karte(32)!)).not.toContain("freigeben");
    expect(ticketAktionen(karte(288)!)).not.toContain("freigeben");
  });

  it("ist nichts mehr davor, ist die Abnahme bei Maximilian dran", () => {
    const fertig = lage(
      { issues: [abnahme, parken], pulls: [], kommentare: [] },
      JETZT,
    );
    const a = fertig.spalten.offen.find((k) => k.nummer === 32);
    expect(a?.wartetAufMax).toBe(true);
    expect(a?.dringend).toBe("rot");
  });

  it("ein Vorgänger mit HL- und #-Nummer zählt einmal", () => {
    const x = lage(
      {
        issues: [
          teil,
          issue({ number: 5, body: "**Abhängig von:** HL-79b (#292)" }),
        ],
        pulls: [],
        kommentare: [],
      },
      JETZT,
    );
    expect(x.haengt).toHaveLength(1);
  });

  it("aktuelle Version: die kleinste mit offenen Tickets", () => {
    expect(aktuelleVersion([konto, parken])).toBe("Version 1.1");
    expect(aktuelleVersion([{ ...konto, milestone: null }])).toBeNull();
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
    expect(l.spalten.offen.map((k) => [k.nummer, k.phase])).toEqual([
      [12, "entscheiden"],
      [13, "entscheiden"],
      [16, "entscheiden"],
      [10, "wartet-vorgaenger"],
    ]);
    expect(l.spalten.arbeit.map((k) => k.nummer)).toEqual([14]);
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
    expect(mit.spalten.arbeit.map((k) => k.nummer)).toEqual([14]);
    expect(mit.spalten.offen.some((k) => k.nummer === 17)).toBe(false);
    expect(mit.spalten.pruefung.find((k) => k.nummer === 90)?.phase).toBe(
      "geprueft",
    );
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

  it("Schnell-Tickets: Art, An wen, Meilenstein", () => {
    const idee = ticketAnfrage("idee", "verwalter", "A", "b", "kwe3rtz");
    expect(idee.issue.labels).toEqual(["idee"]);
    expect(idee.issue.assignees).toBeUndefined();
    const c = ticketAnfrage("aufgabe", "codex", "A", "b", "kwe3rtz", 2);
    expect(c.issue.labels).toEqual(["bereit", "codex"]);
    expect(c.issue.assignees).toEqual(["kwe3rtz"]);
    expect(c.issue.milestone).toBe(2);
    expect(c.kommentar).toBe(CODEX_AUFTRAG);
    const bug = ticketAnfrage("bug", "s4mw", "A", "b", "kwe3rtz");
    expect(bug.issue.labels).toEqual(["bug", "bereit"]);
    expect(bug.issue.assignees).toEqual(["S4MW"]);
    expect(
      ticketAnfrage("aufgabe", "claude", "A", "b", "x").issue,
    ).toMatchObject({
      labels: ["bereit"],
      assignees: ["kwe3rtz"],
    });
  });
});

describe("Grok", () => {
  it("Auftrag liegt bei Grok, sein Entwurf wartet auf Claudes Abholung", () => {
    const l = lage(
      {
        issues: [
          issue({
            number: 60,
            labels: L("grok"),
            assignees: U("kwe3rtz"),
          }),
        ],
        pulls: [
          pr({
            number: 130,
            title: "Grok: Gegner",
            body: "Auftrag: #59",
            draft: true,
            head: { ref: "grok/59" },
          }),
        ],
        kommentare: [],
      },
      JETZT,
    );
    const alle = Object.values(l.spalten).flat();
    expect(alle.find((k) => k.nummer === 60)).toMatchObject({
      verantwortlich: "Grok",
      phase: "baut",
    });
    expect(l.spalten.pruefung.find((k) => k.nummer === 130)).toMatchObject({
      phase: "wartet-pruefung",
      verantwortlich: expect.stringMatching(/^Claude/) as string,
    });
  });
});

describe("Ausbau 18.12.", () => {
  it("Spalte 3 zeigt auch ungeprüfte PRs, Entwürfe nicht", () => {
    const l = lage(
      {
        issues: [
          issue({
            number: 52,
            labels: L("bereit", "codex"),
            assignees: U("kwe3rtz"),
          }),
        ],
        pulls: [
          pr({ number: 120, body: "Closes #52", head: { ref: "codex/hl-24" } }),
          pr({ number: 121, labels: L("geprueft") }),
          pr({ number: 122, draft: true }),
        ],
        kommentare: [],
      },
      JETZT,
    );
    expect(l.spalten.pruefung.map((k) => [k.nummer, k.phase])).toEqual([
      [121, "geprueft"],
      [120, "wartet-pruefung"],
    ]);
    // Entwurf: noch in Bearbeitung
    expect(l.spalten.arbeit.map((k) => k.nummer)).toEqual([122]);
    // Codex-PR: geprüft wird von Maximilians Claude (nicht vom Mitbauer).
    expect(l.spalten.pruefung[1]?.verantwortlich).toBe("Claude (Maximilian)");
    expect(PRUEFER_CODEX).toBe("Claude (Maximilian)");
    expect(l.leerlauf).toContain("@S4MW");
    expect(l.buendelBereit.bereit).toBe(1);
  });

  it("Prompt je Karte", () => {
    const l = lage(
      {
        issues: [
          issue({ number: 52, labels: L("bereit"), assignees: U("kwe3rtz") }),
        ],
        pulls: [
          pr({ number: 120 }),
          pr({ number: 118, title: "Bündel 2", labels: L("zum-testen") }),
        ],
        kommentare: [],
      },
      JETZT,
    );
    expect(prompt(l.spalten.offen[0]!)).toBe("Baue #52");
    expect(l.spalten.pruefung.map(prompt)).toEqual([
      "Bündel #118 ist ok",
      "Prüfe PR #120",
    ]);
  });

  it("Bitte testen als Liste", () => {
    const t =
      "## Was\nx\n## Bitte testen\n- Spiel starten\n- [ ] Am Handy öffnen\n1. Ton an\n\n## Technik\n- nicht das";
    expect(bitteTesten(t)).toEqual([
      "Spiel starten",
      "Am Handy öffnen",
      "Ton an",
    ]);
    expect(bitteTesten("ohne")).toEqual([]);
  });

  it("Changelog: Einträge, Unterpunkte, zwei Sätze", () => {
    const md = [
      "# Changelog",
      "",
      "## Version 1",
      "",
      "- **HL-13** · #124 · **Klettern, Zucken.** Die Toten klettern. Sie zucken",
      "  z. B. bei Treffern. Dritter Satz.",
      "- **Bündel 1** · #118 · Auf `main` am 17.12.2026:",
      "  - **HL-28** · #70 · Magazine fallen zu Boden.",
      "- **Arbeitsweise** · **Ein Einstieg.** `AGENTS.md` beschreibt alles.",
      "",
      "## Alt",
      "- **AP6** · alt",
    ].join("\n");
    const c = changelog(md);
    expect(c).toEqual([
      {
        marke: "HL-13",
        pr: 124,
        titel: "Klettern, Zucken",
        text: "Die Toten klettern. Sie zucken z. B. bei Treffern.",
        datum: null,
      },
      {
        marke: "HL-28",
        pr: 70,
        titel: "",
        text: "Magazine fallen zu Boden.",
        datum: "17.12.2026",
      },
      {
        marke: "Arbeitsweise",
        pr: null,
        titel: "Ein Einstieg",
        text: "AGENTS.md beschreibt alles.",
        datum: null,
      },
    ]);
    expect(zweiSaetze("A. B. C.")).toBe("A. B.");
  });

  it("Lebenszeichen: jüngster Claude-Kommentar", () => {
    const fuss = "x\n_Generated by [Claude Code](https://claude.ai/code)_";
    const z = lebenszeichen([
      {
        issue_url: "a",
        user: { login: "S4MW" },
        body: fuss,
        created_at: vor(1),
      },
      {
        issue_url: "a",
        user: { login: "kwe3rtz" },
        body: fuss,
        created_at: vor(0.1),
      },
      {
        issue_url: "a",
        user: { login: "kwe3rtz" },
        body: "ohne",
        created_at: vor(0),
      },
    ]);
    expect(z?.wer).toBe("kwe3rtz");
    expect(vorWieLange(z!.zeit, JETZT)).toBe("vor 2 Std.");
    expect(vorWieLange(vor(3), JETZT)).toBe("vor 3 Tagen");
  });
});

describe("Klartext-Stand 18.12.", () => {
  const l = lage(
    {
      issues: [
        issue({
          number: 1,
          title: "Bündel 1",
          pull_request: {},
          state: "closed",
          closed_at: vor(1),
        }),
        issue({ number: 30, labels: L("bereit"), assignees: U("S4MW") }),
        issue({ number: 31, labels: L("bereit") }),
        issue({ number: 32, labels: L("paket") }),
        issue({ number: 33, labels: L("idee") }),
      ],
      pulls: [
        pr({ number: 50, labels: L("geprueft") }),
        pr({ number: 51, head: { ref: "codex/x" }, updated_at: vor(1.5) }),
      ],
      kommentare: [],
    },
    JETZT,
  );

  it("Bündel-Nummer: nächstes nach dem höchsten bisherigen", () => {
    expect(l.buendelNr).toEqual({ offen: null, naechstes: 2 });
    expect(l.spalten.pruefung[0]?.schritt).toContain("Bündel 2 (1 von 3");
  });

  it("Klartext je Karte: wer und was", () => {
    const k = (n: number) => l.spalten.offen.find((x) => x.nummer === n);
    expect(k(30)?.verantwortlich).toBe("@S4MW");
    expect(k(30)?.schritt).toContain("„nimm #30“");
    expect(k(31)?.verantwortlich).toBe("frei");
    expect(k(32)?.phase).toBe("geplant");
    expect(k(33)?.verantwortlich).toBe("Maximilian");
  });

  it("Wer muss was tun / Luft", () => {
    expect(l.aufgaben[0]?.wer).toBe("Maximilian");
    expect(l.aufgaben.map((a) => a.wer)).toContain("Claude (Maximilian)");
    expect(l.aufgaben.map((a) => a.wer)).not.toContain("Claude von @S4MW");
    const luft = l.luft.map((p) => p.text).join(" | ");
    expect(luft).toContain("Bündel 2 geht auch jetzt schon");
    expect(luft).toContain("seit über einem Tag auf Prüfung");
    expect(luft).toContain("#31");
  });
});

describe("Rückmeldung aus der Zentrale", () => {
  it("passt → freigegeben", () => {
    const r = rueckmeldung("passt", { text: "" });
    expect(r.body).toBe("passt\n\n(Maximilian über die Zentrale)");
    expect(r.labelHinzu).toEqual(["freigegeben"]);
  });

  it("Bündel: nein zu einzelnen PRs", () => {
    const r = rueckmeldung("nein", { text: "Zielen ruckelt", neinZu: [145] });
    expect(r.body).toBe(
      "nein zu #145 – Zielen ruckelt\n\n(Maximilian über die Zentrale)",
    );
    expect(r.labelHinzu).toEqual(["nacharbeiten"]);
  });

  it("Kommentar mit Nachbessern an Codex ruft @codex", () => {
    const r = rueckmeldung("kommentar", {
      text: "Farbe heller",
      nachbessern: true,
      codex: true,
    });
    expect(r.body.startsWith("@codex Farbe heller")).toBe(true);
    expect(r.labelHinzu).toEqual(["nacharbeiten"]);
    const nur = rueckmeldung("kommentar", { text: "schön", codex: true });
    expect(nur.body).toBe("schön\n\n(Maximilian über die Zentrale)");
    expect(nur.labelHinzu).toEqual([]);
  });

  it("Abschnitte und Bündel-Inhalt lesen", () => {
    const t =
      "## Vorher\nalt\n\n## Neu\n- #120 **HL-24**\n- #121 HL-17\n\n## Bitte testen\n1. x";
    expect(abschnitt(t, ["Neu", "Was ist neu"])).toBe(
      "- #120 **HL-24**\n- #121 HL-17",
    );
    expect(buendelPrs(t)).toEqual([120, 121]);
    expect(abschnitt(t, ["Fehlt"])).toBe("");
  });

  it("Antwort aus der Zentrale zählt als beantwortet", () => {
    const l = lage(
      {
        issues: [issue({ number: 5, labels: L("frage") })],
        pulls: [],
        kommentare: [
          {
            issue_url: "x/issues/5",
            user: { login: "kwe3rtz" },
            body: "Mach A\n\n(Maximilian über die Zentrale)",
            created_at: vor(0),
          },
        ],
      },
      JETZT,
    );
    expect(l.spalten.offen[0]?.wartetAufMax).toBe(false);
  });
});

describe("Bündel: Nicht ok mit Feedback je PR", () => {
  it("verteilt Feedback an die PRs, Codex mit @codex", () => {
    const r = buendelNichtOk({
      buendel: 201,
      allgemein: "Warnton bei 1 Schuss",
      prs: [
        {
          nr: 185,
          codex: true,
          text: "Magazine springen zurück",
          nachbessern: true,
        },
        { nr: 187, codex: false, text: "", nachbessern: false },
        { nr: 200, codex: true, text: " Schritte nerven ", nachbessern: true },
      ],
    });
    expect(r.prs.map((p) => p.nr)).toEqual([185, 200]);
    expect(
      r.prs[0]?.body.startsWith(
        "@codex Rückmeldung aus dem Test von Bündel #201:\n\nMagazine springen zurück",
      ),
    ).toBe(true);
    expect(r.prs[0]?.labelHinzu).toEqual(["nacharbeiten"]);
    expect(r.prs[0]?.labelWeg).toContain("geprueft");
    expect(r.buendel.body).toContain(
      "nicht ok – Rückmeldung direkt an #185, #200",
    );
    expect(r.buendel.body).toContain(
      "Allgemein / neue Wünsche:\nWarnton bei 1 Schuss",
    );
  });

  it("ohne Feedback je PR bleibt alles am Bündel", () => {
    const r = buendelNichtOk({
      buendel: 9,
      allgemein: "alles zu leise",
      prs: [{ nr: 1, codex: false, text: "", nachbessern: false }],
    });
    expect(r.prs).toEqual([]);
    expect(r.buendel.body.startsWith("nicht ok\n\nAllgemein")).toBe(true);
  });
});

describe("Rückmeldung je Paket", () => {
  it("„passt“ ist kein Änderungswunsch, „passt, aber …“ schon", () => {
    for (const t of [
      "",
      "passt",
      "Passt erstmal",
      "ok",
      "passt erstmal. in v2 dann Overhaul",
    ])
      expect(istAenderungswunsch(t), t).toBe(false);
    for (const t of [
      "zu dunkel",
      "passt nicht",
      "passt. denk bitte aber an die Symbole",
      "okapi weg",
    ])
      expect(istAenderungswunsch(t), t).toBe(true);
  });
  it("Notiz ohne Häkchen lässt den PR geprüft und ruft niemanden", () => {
    const r = buendelNichtOk({
      buendel: 276,
      allgemein: "",
      prs: [
        {
          nr: 273,
          codex: true,
          text: "Schilder zu auffällig",
          nachbessern: true,
        },
        { nr: 274, codex: true, text: "passt erstmal", nachbessern: false },
      ],
    });
    expect(r.prs[1]).toMatchObject({ nr: 274, labelHinzu: [], labelWeg: [] });
    expect(r.prs[1]?.body).not.toContain("@codex");
    expect(r.buendel.body).toContain("direkt an #273");
    expect(r.buendel.body).not.toContain("#274");
  });
});

describe("Bündel-Erkennung", () => {
  it("Zweig buendel-rueckmeldung ist kein Bündel, buendel-6 schon", () => {
    expect(
      aktuellesBuendel([
        pr({ number: 201, head: { ref: "buendel-6" }, title: "Bündel 6: x" }),
        pr({
          number: 203,
          head: { ref: "buendel-rueckmeldung" },
          title: "WORKFLOW: Nicht ok",
        }),
      ])?.number,
    ).toBe(201);
  });
});

describe("HL-62: Ideentext aus den KI-Chats", () => {
  const idee = {
    titel: "Idee: Holzbretter",
    aenderung: "Bretter wirken uneben. Einzelne Stücke sind gebrochen.",
    zahlen: "2 cm Höhenunterschied, damit es begehbar bleibt.",
    fertig:
      "- Beim Laufen keine sichtbaren Sprünge.\n- Kleine Lücken sichtbar.",
    abhaengig: "#123",
    besprochen: "Gemini, 23.12.2026",
  };
  const format = (titelkopf: string, kopf: (s: string) => string) =>
    [
      titelkopf,
      kopf("Was soll sich im Spiel ändern?"),
      idee.aenderung,
      kopf("Zahlen und Begriffe"),
      idee.zahlen,
      kopf("Woran merkt man, dass es fertig ist?"),
      idee.fertig,
      kopf("Hängt ab von"),
      idee.abhaengig,
      kopf("Besprochen mit"),
      idee.besprochen,
    ].join("\n\n");

  it("liest das vereinbarte Format vollständig, einschließlich Zeilenumbrüchen", () => {
    expect(ideentextLesen(format("Titel: " + idee.titel, (s) => s))).toEqual(
      idee,
    );
  });

  it("liest fette und Markdown-Überschriften sowie fenced code", () => {
    const markdown = format(
      "**Titel:** " + idee.titel,
      (s) => "### **" + s + "**",
    );
    expect(
      ideentextLesen(
        "```text\r\n" + markdown.replaceAll("\n", "\r\n") + "\r\n```",
      ),
    ).toEqual(idee);
    expect(
      ideentextLesen(format("# Titel: " + idee.titel, (s) => "**" + s + ":**")),
    ).toEqual(idee);
  });

  it("liest inline-Werte und die Feldnamen aus dem GitHub-Formular", () => {
    expect(
      ideentextLesen(
        [
          "**Titel: Idee: Holzbretter**",
          "## Was soll sich ändern?: " + idee.aenderung,
          "Zahlen und Begriffe (wenn du welche hast): " + idee.zahlen,
          "Woran merkt man, dass es fertig ist?: " + idee.fertig,
          "Hängt ab von (optional): #123",
          "Besprochen mit: " + idee.besprochen,
        ].join("\n"),
      ),
    ).toEqual(idee);
  });

  it("verliert weder unformatierten Text noch fremde Markdown-Abschnitte", () => {
    const nurText = "Das Brett knarrt.\nEine zweite Zeile.";
    expect(ideentextLesen(nurText)).toEqual({
      titel: "",
      aenderung: nurText,
      zahlen: "",
      fertig: "",
      abhaengig: "",
      besprochen: "",
    });
    const text =
      "Einleitung\nTitel: Idee: Brett\nWas soll sich im Spiel ändern?\nHolz.\nZahlen und Begriffe\n2 m\n## Zusatz\nAuch wichtig.\nBesprochen mit\nClaude, 23.12.2026";
    const gelesen = ideentextLesen(text);
    expect(gelesen.titel).toBe("Idee: Brett");
    expect(gelesen.aenderung).toContain("Einleitung");
    expect(gelesen.aenderung).toContain("Holz.");
    expect(gelesen.aenderung).toContain("## Zusatz\nAuch wichtig.");
    expect(gelesen.zahlen).toBe("2 m");
    expect(gelesen.besprochen).toBe("Claude, 23.12.2026");
  });

  it("übernimmt Erwähnungen aus dem Chat lesbar, aber ohne auslösende At-Zeichen", () => {
    const e = ideentextLesen(
      "Titel: Idee: @codex\nWas soll sich im Spiel ändern?\n@S4MW und @team/foo",
    );
    expect(e.titel).toBe("Idee: ＠codex");
    expect(e.aenderung).toBe("＠S4MW und ＠team/foo");
  });

  it("formatiert die bearbeiteten Felder und die kanonische Abhängigkeit", () => {
    const body = ideenBeschreibung({ ...idee, aenderung: "Geändert." });
    expect(body).toContain("## Was soll sich im Spiel ändern?\n\nGeändert.");
    expect(body).toContain("## Zahlen und Begriffe\n\n" + idee.zahlen);
    expect(body).toContain(
      "## Woran merkt man, dass es fertig ist?\n\n" + idee.fertig,
    );
    expect(body).toContain("**Abhängig von:** #123");
    expect(abhaengigkeiten(body)).toEqual(["#123"]);
    expect(body).toContain("## Besprochen mit\n\n" + idee.besprochen);
    for (const abhaengig of [
      "",
      "nichts bekannt",
      "Nichts bekannt.",
      "„nichts bekannt“",
    ]) {
      expect(ideenBeschreibung({ ...idee, abhaengig })).not.toContain(
        "Abhängig von:",
      );
    }
  });

  it.each(["verwalter", "claude", "codex", "s4mw"] as const)(
    "Idee an %s erhält nur idee, keine Auslösung, auch bei Erwähnung im Titel oder Text",
    (an: Empfaenger) => {
      const anfrage = ticketAnfrage(
        "idee",
        an,
        "Idee: @codex @S4MW",
        "Mach @codex, @kwe3rtz und @team-name/gruppe.\n\n**Abhängig von:** #123",
        "kwe3rtz",
        2,
      );
      expect(anfrage.issue.labels).toEqual(["idee"]);
      expect(anfrage.kommentar).toBeNull();
      expect(anfrage.issue.title).not.toMatch(/@[\w-]/);
      expect(anfrage.issue.body).not.toMatch(/@[\w-]/);
      expect(anfrage.issue.title).toContain("codex");
      expect(anfrage.issue.body).toContain("team-name/gruppe");
      expect(abhaengigkeiten(anfrage.issue.body)).toEqual(["#123"]);
      expect(anfrage.issue.milestone).toBe(2);
      expect(anfrage.issue.assignees).toEqual(
        an === "verwalter" ? undefined : [an === "s4mw" ? "S4MW" : "kwe3rtz"],
      );
    },
  );

  it.each(["aufgabe", "bug"] as const)(
    "erhält das bisherige Verhalten für %s an alle Empfänger",
    (art) => {
      for (const an of ["verwalter", "claude", "codex", "s4mw"] as const) {
        const r = ticketAnfrage(art, an, "Titel", "Text @codex", "kwe3rtz", 2);
        expect(r.issue.labels).toEqual([
          ...(art === "bug" ? ["bug"] : []),
          ...(an === "verwalter" ? [] : ["bereit"]),
          ...(an === "codex" ? ["codex"] : []),
        ]);
        expect(r.kommentar).toBe(an === "codex" ? CODEX_AUFTRAG : null);
        expect(r.issue.body).toBe(
          "Text @codex\n\n> Angelegt über die Zentrale von @kwe3rtz",
        );
        expect(r.issue.assignees).toEqual(
          an === "verwalter" ? undefined : [an === "s4mw" ? "S4MW" : "kwe3rtz"],
        );
      }
    },
  );
});
