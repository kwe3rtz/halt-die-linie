import { describe, expect, it } from "vitest";
import { LAGER_PLAETZE } from "../data/funde";
import { UPGRADES } from "../data/upgrades";
import { neuerFortschritt, type Fortschritt } from "../sim";
import { unterstandOptik } from "./unterstand-optik";
import { PAPIER, UNTERSTAND_CSS } from "./unterstand-stil";

const fortschritt = (teil: Partial<Fortschritt> = {}): Fortschritt => ({
  ...neuerFortschritt(),
  ...teil,
});

describe("unterstandOptik", () => {
  it("upgrades: Stufe, Stufenzahl und Status für jedes Upgrade", () => {
    const o = unterstandOptik(
      fortschritt({ sold: 60, upgrades: { spitzgeschoss: 3, bruestung: 1 } }),
      [],
    );
    expect(Object.keys(o.upgrades)).toHaveLength(UPGRADES.length);
    expect(o.upgrades.spitzgeschoss).toEqual({
      stufe: 3,
      stufen: 3,
      status: "voll",
    });
    // Stufe 2 kostet 110: zu teuer.
    expect(o.upgrades.bruestung).toEqual({
      stufe: 1,
      stufen: 3,
      status: "zu-teuer",
    });
    expect(o.upgrades.pistole).toEqual({
      stufe: 0,
      stufen: 1,
      status: "kaufbar",
    });
  });

  it("plätze: leer, eigen oder Fund", () => {
    const o = unterstandOptik(
      fortschritt({
        ausruestung: {
          ...neuerFortschritt().ausruestung,
          kopf: { art: "fund", fund: { art: "stahlhelm", zustand: 0.5 } },
        },
      }),
      [],
    );
    expect(o.plaetze).toEqual({
      langwaffe: "eigen",
      nebenwaffe: "leer",
      nahkampf: "eigen",
      kopf: "fund",
    });
  });

  it("lager: Zustand in Prozent mit Note, Grenzen 40 und 70 %", () => {
    const o = unterstandOptik(
      fortschritt({
        lager: [
          { art: "pistole", zustand: 0.39 },
          { art: "pistole", zustand: 0.4 },
          { art: "stahlhelm", zustand: 0.7 },
        ],
      }),
      [],
    );
    expect(o.lager).toEqual([
      { prozent: 39, note: "schlecht" },
      { prozent: 40, note: "brauchbar" },
      { prozent: 70, note: "gut" },
    ]);
    expect(o.lagerPlaetze).toBe(LAGER_PLAETZE);
  });

  it("hinweise: Heimkehr ist Feldpost, alles andere eine Meldung", () => {
    const o = unterstandOptik(fortschritt(), [
      {
        art: "heimkehr",
        einsatzSold: 1,
        wertsachen: 0,
        einzelwerte: [],
        ausruestung: 0,
        verkauft: 0,
        verkauftSold: 0,
      },
      { art: "abbruch", etappe: 1, gutschrift: 0 },
      { art: "defekt" },
      { art: "fluechtig" },
    ]);
    expect(o.hinweise).toEqual(["Feldpost", "Meldung", "Meldung", "Meldung"]);
  });
});

describe("Stil des Unterstands", () => {
  /** Kontrast nach WCAG 2 zwischen zwei Farben „#rrggbb“. */
  const kontrast = (a: string, b: string): number => {
    const hell = (hex: string): number => {
      const [r, g, bl] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [x, y] = [hell(a), hell(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };

  it("jede Schriftfarbe ist auf jedem Papier gut lesbar (4,5 : 1)", () => {
    for (const blatt of [PAPIER.blatt, PAPIER.karte, PAPIER.telegramm]) {
      for (const schrift of [PAPIER.tinte, PAPIER.blass, PAPIER.stempel]) {
        expect(
          kontrast(blatt, schrift),
          `${schrift} auf ${blatt}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(kontrast(PAPIER.brett, PAPIER.kreide)).toBeGreaterThanOrEqual(4.5);
  });

  it("nur CSS: keine Bilder, Schriften oder fremden Adressen", () => {
    expect(UNTERSTAND_CSS).not.toMatch(/url\(|@import|@font-face|https?:/);
  });
});
