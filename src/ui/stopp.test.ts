// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { neuerFortschritt, type SimState } from "../sim";
import { kampfwerte, traegtGekauftes } from "../sim/upgrades";
import {
  linieText,
  stoppTexte,
  upgradeKurzname,
  type Bildschirm,
  type StoppTexte,
} from "./stopp";
import { createStoppBildschirm } from "./stoppansicht";

/** Startausrüstung: keine Upgrades, Langgewehr M98. */
const START = kampfwerte(neuerFortschritt(), neuerFortschritt().ausruestung);

/**
 * Alles Kaufbare voll (HL-12: Spitzgeschoss, Ladedrill, Pistole, Grabendolch,
 * Nahkampfdrill, Brüstung, Stahlhelm, Ausdauer), getragen wird das Gekaufte.
 */
const STARK_STUFEN = {
  spitzgeschoss: 3,
  ladedrill: 2,
  pistole: 1,
  grabendolch: 1,
  nahkampfdrill: 2,
  bruestung: 3,
  stacheldraht: 2,
  leuchtraketen: 1,
  stahlhelm: 1,
  ausdauer: 2,
};
const STARK = kampfwerte(
  { upgrades: STARK_STUFEN },
  traegtGekauftes(STARK_STUFEN, neuerFortschritt().ausruestung),
);

const einsatz = (
  teil: Partial<SimState["einsatz"]> = {},
): SimState["einsatz"] => ({
  phase: "stopp",
  etappe: 3,
  einsatzSold: 291,
  etappenSold: 118,
  gehalten: 3,
  atempause: { vorher: 64, nachher: 94 },
  uebergangRest: 0,
  brotbeutel: [],
  ...teil,
});

describe("stoppTexte", () => {
  it("Etappe 3 gehalten, +118, 291, LP 64 → 94, Nächste Etappe 4 · neu: Brocken · ~169 Sold, Rekord Etappe 3", () => {
    // Mit dem kaufbaren Vollausbau ist Etappe 4 haltbar: kein Hinweis.
    expect(stoppTexte(einsatz(), 0, STARK)).toEqual({
      bericht: "",
      wahl: {
        soldVorher: 173,
        sold: 291,
        wertsachen: 0,
        funde: [],
        etappe: 4,
        neu: ["Brocken"],
        soldNaechste: 169,
        verlust: 146,
        lp: 94,
      },
      titel: "Etappe 3 gehalten",
      sold: "Sold dieser Etappe +118",
      linie: "",
      gesamt: "Einsatz gesamt 291",
      lp: "LP 64 → 94 (Atempause)",
      funde: "Funde: keine · Brotbeutel 0/4",
      wertsachen: "",
      naechste: "Nächste: Etappe 4 · neu: Brocken · ~169 Sold",
      rekord: "Rekord: Etappe 3",
      warnung: "",
      getragen: "",
      umruesten: [],
    });
  });

  it("Linie gehalten (HL-79d): eigene Zeile mit Sold, leer ohne Segmente", () => {
    const e = einsatz({ linie: { gehalten: 3, gesamt: 4, sold: 12 } });
    expect(stoppTexte(e, 0, STARK).linie).toBe(
      "▰▰▰▱  Fast makellos, nur eine Stelle gab nach · 3 von 4 · +12 Sold",
    );
    expect(linieText({ gehalten: 4, gesamt: 4, sold: 16 })).toBe(
      "▰▰▰▰  Keine Lücke, die Linie stand · 4 von 4 · +16 Sold",
    );
    expect(linieText({ gehalten: 2, gesamt: 4, sold: 8 })).toContain(
      "gewackelt",
    );
    expect(linieText({ gehalten: 1, gesamt: 4, sold: 4 })).toContain(
      "durchlöchert",
    );
    expect(linieText({ gehalten: 0, gesamt: 4, sold: 0 })).toContain(
      "überall gebrochen",
    );
    expect(stoppTexte(einsatz(), 0, STARK).linie).toBe("");
  });

  it("Umrüsten (HL-16): Ausrüstungs-Funde zum Anlegen, getragene mit Wirkung", () => {
    const k = kampfwerte(neuerFortschritt(), {
      ...neuerFortschritt().ausruestung,
      kopf: { art: "fund", fund: { art: "stahlhelm", zustand: 0.3 } },
    });
    const t = stoppTexte(
      einsatz({
        brotbeutel: [
          { art: "wertsache", name: "Orden", zustand: null, wertSold: 4 },
          { art: "pistole", name: "P08", zustand: 0.5, wertSold: null },
        ],
      }),
      0,
      k,
    );
    expect(t.umruesten).toEqual([
      { index: 1, text: "P08 (50 %) · wirkt zu 75 % einer gekauften" },
    ]);
    expect(t.getragen).toBe(
      "Getragen: Stahlhelm (verbeult) (30 %) · wirkt zu 65 % eines gekauften",
    );
  });

  it("Funde: Brotbeutel-Belegung und Wertsachen beim Heimkehren (HL-15)", () => {
    const t = stoppTexte(
      einsatz({
        brotbeutel: [
          { art: "wertsache", name: "Taschenuhr", zustand: null, wertSold: 3 },
          { art: "pistole", name: "P08", zustand: 0.55, wertSold: null },
          { art: "wertsache", name: "Orden", zustand: null, wertSold: 4 },
        ],
      }),
      0,
      STARK,
    );
    expect(t.funde).toBe(
      "Funde: Taschenuhr · P08 (55 %) · Orden · Brotbeutel 3/4",
    );
    expect(t.wertsachen).toBe("Wertsachen: +7 Sold beim Heimkehren");
  });

  it("ohne neue Klasse keine „neu:“-Angabe", () => {
    const t = stoppTexte(einsatz({ etappe: 2, gehalten: 2 }), 0, START);
    expect(t.naechste).toBe("Nächste: Etappe 3 · ~136 Sold");
    // Etappe 1 → 2 bringt den Läufer.
    expect(
      stoppTexte(einsatz({ etappe: 1, gehalten: 1 }), 0, START).naechste,
    ).toBe("Nächste: Etappe 2 · neu: Läufer · ~110 Sold");
  });

  it("rekord = tiefste gehaltene Etappe: bisher 5, gehalten 3 → „Rekord: Etappe 5“", () => {
    expect(stoppTexte(einsatz(), 5, START).rekord).toBe("Rekord: Etappe 5");
    expect(stoppTexte(einsatz({ gehalten: 0 }), 0, START).rekord).toBe(
      "Rekord: –",
    );
  });

  it("LP werden aufgerundet wie im HUD", () => {
    const t = stoppTexte(
      einsatz({ atempause: { vorher: 63.2, nachher: 93.2 } }),
      0,
      START,
    );
    expect(t.lp).toBe("LP 64 → 94 (Atempause)");
  });
});

describe("Stopp-Hinweis „⚠ empfohlen“ (HL-10)", () => {
  it("empfohlen-Hinweis für Etappe 5 mit Startausrüstung", () => {
    const t = stoppTexte(einsatz({ etappe: 4, gehalten: 4 }), 0, START);
    expect(t.warnung.startsWith("⚠ empfohlen: ")).toBe(true);
    // Empfohlen wird die nächste Stufe eines kaufbaren Upgrades.
    expect(t.warnung).toMatch(
      /^⚠ empfohlen: (Spitzgeschoss|Ladedrill|Brüstung) I$/,
    );
  });

  it("Stopp nach Etappe 3 mit Startausrüstung → Hinweis", () => {
    expect(stoppTexte(einsatz(), 0, START).warnung).toMatch(/^⚠ empfohlen: /);
  });

  it("haltbare nächste Etappe → kein Hinweis", () => {
    expect(
      stoppTexte(einsatz({ etappe: 1, gehalten: 1 }), 0, START).warnung,
    ).toBe("");
  });

  it("alles Kaufbare voll und nicht haltbar → „kaum zu halten“", () => {
    expect(
      stoppTexte(einsatz({ etappe: 29, gehalten: 29 }), 0, STARK).warnung,
    ).toBe("⚠ Etappe 30: kaum zu halten");
  });

  it("upgradeKurzname: römische Stufe, eine Stufe ohne Ziffer", () => {
    expect(upgradeKurzname("bruestung", 2)).toBe("Brüstung II");
    expect(upgradeKurzname("spitzgeschoss", 3)).toBe("Spitzgeschoss III");
    expect(upgradeKurzname("ladedrill", 1)).toBe("Ladedrill I");
    expect(upgradeKurzname("stahlhelm", 1)).toBe("Stahlhelm");
  });
});

describe("createStoppBildschirm — Umrüsten (HL-16)", () => {
  it("„Anlegen“ ruft onAnlegen mit dem Brotbeutel-Platz", () => {
    const onAnlegen = vi.fn();
    const b = createStoppBildschirm(document.body, {
      onVorruecken: vi.fn(),
      onHeimkehren: vi.fn(),
      onAnlegen,
    });
    const t = stoppTexte(
      einsatz({
        brotbeutel: [
          {
            art: "grabendolch",
            name: "Grabendolch",
            zustand: 0.4,
            wertSold: null,
          },
        ],
      }),
      0,
      START,
    );
    b.zeigen(t);
    const knopf = [...document.querySelectorAll("button")].find(
      (x) => x.textContent === "Anlegen",
    );
    expect(knopf).toBeDefined();
    knopf!.click();
    knopf!.click();
    expect(onAnlegen).toHaveBeenCalledTimes(1);
    expect(onAnlegen).toHaveBeenCalledWith(0);
    b.zeigen({ ...t, umruesten: [] });
    expect(
      [...document.querySelectorAll("button")].some(
        (x) => x.textContent === "Anlegen",
      ),
    ).toBe(false);
    b.dispose();
  });
});

describe("createStoppBildschirm", () => {
  let b: Bildschirm<StoppTexte> | null = null;
  afterEach(() => {
    b?.dispose();
    b = null;
  });

  it("Knöpfe rufen onVorruecken/onHeimkehren genau einmal je Klick; nach verbergen() ist offen() false", () => {
    const onVorruecken = vi.fn();
    const onHeimkehren = vi.fn();
    b = createStoppBildschirm(document.body, { onVorruecken, onHeimkehren });
    expect(b.offen()).toBe(false);
    b.zeigen(stoppTexte(einsatz(), 0, STARK));
    expect(b.offen()).toBe(true);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Etappe 3 gehalten");
    expect(text).toContain("Sold dieser Etappe +118");
    expect(text).toContain("Rekord: Etappe 3");
    // Ohne Warnung bleibt die gelbe Zeile leer (per CSS verborgen).
    const warn = document.querySelector(".hdl-bildschirm__zeile--warnung");
    expect(warn).not.toBeNull();
    expect(warn?.textContent).toBe("");
    // Mit Startausrüstung ist Etappe 4 nicht zu halten: gelbe Zeile mit Text.
    b.zeigen(stoppTexte(einsatz(), 0, START));
    expect(warn?.textContent).toMatch(/^⚠ empfohlen: /);

    const knoepfe = [...document.querySelectorAll("button")];
    const vor = knoepfe.find((k) => k.textContent === "Vorrücken");
    const heim = knoepfe.find(
      (k) => k.textContent === "Zurück in den Unterstand",
    );
    expect(vor).toBeDefined();
    expect(heim).toBeDefined();
    vor?.click();
    expect(onVorruecken).toHaveBeenCalledTimes(1);
    expect(onHeimkehren).not.toHaveBeenCalled();
    heim?.click();
    expect(onHeimkehren).toHaveBeenCalledTimes(1);
    expect(onVorruecken).toHaveBeenCalledTimes(1);

    b.verbergen();
    expect(b.offen()).toBe(false);
  });

  it("kein Autofokus: Leertaste/Enter lösen nichts aus, bis ein Knopf fokussiert wird (HL-08)", () => {
    const onVorruecken = vi.fn();
    const onHeimkehren = vi.fn();
    b = createStoppBildschirm(document.body, { onVorruecken, onHeimkehren });
    b.zeigen(stoppTexte(einsatz(), 0, START));
    expect(document.activeElement).toBe(document.body);
    for (const key of [" ", "Enter"]) {
      const ziel = document.activeElement ?? document.body;
      ziel.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      ziel.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
    }
    expect(onVorruecken).not.toHaveBeenCalled();
    expect(onHeimkehren).not.toHaveBeenCalled();
    // Per Tab fokussiert und verborgen: der Fokus geht wieder raus.
    const vor = [...document.querySelectorAll("button")].find(
      (k) => k.textContent === "Vorrücken",
    );
    vor?.focus();
    expect(document.activeElement).toBe(vor);
    b.verbergen();
    expect(document.activeElement).toBe(document.body);
  });

  it("HL-88: stellt beide Seiten der Wahl gegenüber, mit Bild je Fund", () => {
    b = createStoppBildschirm(document.body, {
      onVorruecken: vi.fn(),
      onHeimkehren: vi.fn(),
    });
    b.zeigen(
      stoppTexte(
        einsatz({
          brotbeutel: [
            { art: "wertsache", name: "Orden", zustand: null, wertSold: 9 },
          ],
        }),
        0,
        START,
      ),
    );
    const [heim, vor] = [...document.querySelectorAll(".hdl-stopp__seite")];
    expect(heim?.textContent).toContain("291 Sold");
    expect(heim?.textContent).toContain("+118 in dieser Etappe");
    expect(heim?.textContent).toContain("+9 für Wertsachen");
    expect(heim?.querySelector('img[src$="/orden.webp"]')).toBeTruthy();
    expect(vor?.textContent).toContain("Etappe 4");
    expect(vor?.textContent).toContain("Neu: Brocken");
    expect(vor?.textContent).toContain(
      "Wenn du fällst, sind 146 Sold und alle Funde weg.",
    );
  });

  it("HL-88: der Sold zählt hoch, eine Taste überspringt es, Umrüsten wiederholt es nicht", () => {
    const alt = window.matchMedia;
    window.matchMedia = vi.fn(() => ({ matches: false }) as MediaQueryList);
    try {
      b = createStoppBildschirm(document.body, {
        onVorruecken: vi.fn(),
        onHeimkehren: vi.fn(),
      });
      const t = stoppTexte(einsatz(), 0, START);
      b.zeigen(t);
      const sold = document.querySelector(".hdl-stopp__gross");
      expect(sold?.textContent).toBe("173 Sold");
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: " ", bubbles: true }),
      );
      expect(sold?.textContent).toBe("291 Sold");
      b.zeigen(t);
      expect(sold?.textContent).toBe("291 Sold");
    } finally {
      window.matchMedia = alt;
    }
  });

  it("dispose nimmt den Bildschirm aus dem DOM", () => {
    b = createStoppBildschirm(document.body, {
      onVorruecken: vi.fn(),
      onHeimkehren: vi.fn(),
    });
    b.dispose();
    b = null;
    expect(document.querySelector(".hdl-bildschirm")).toBeNull();
  });
});
