// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { streuPixel, zeichneFadenkreuz } from "./fadenkreuz";
import { STANDARD_EINSTELLUNGEN } from "../data/einstellungen";

describe("Fadenkreuz zeigt die Streuung (HL-44)", () => {
  it("streuPixel: Winkel → Pixel nach Sichtfeld und Bildhöhe", () => {
    // Halbes Sichtfeld 45°: tan = 1 → Winkel 0,01 rad ≈ 1 % der halben Höhe.
    expect(streuPixel(0.01, 90, 1000)).toBeCloseTo(500 * Math.tan(0.01), 6);
    expect(streuPixel(0, 66, 1080)).toBe(0);
    // Engeres Sichtfeld → mehr Pixel für denselben Winkel.
    expect(streuPixel(0.01, 50, 1000)).toBeGreaterThan(
      streuPixel(0.01, 90, 1000),
    );
  });

  it("Kreuz: die Striche rücken um die Streuung nach außen", () => {
    const ziel = document.createElement("div");
    const e = { ...STANDARD_EINSTELLUNGEN, form: "Kreuz" as const };
    zeichneFadenkreuz(ziel, e);
    const ohne = ziel.querySelector("path")?.getAttribute("d");
    zeichneFadenkreuz(ziel, e, 7);
    const mit = ziel.querySelector("path")?.getAttribute("d");
    expect(ohne).toContain(`H-${e.abstand}`);
    expect(mit).toContain(`H-${e.abstand + 7}`);
    expect(mit).toContain(`M-${e.groesse + e.abstand + 7} 0`);
  });

  it("Kreis: der Radius wächst um die Streuung", () => {
    const ziel = document.createElement("div");
    const e = { ...STANDARD_EINSTELLUNGEN, form: "Kreis" as const };
    zeichneFadenkreuz(ziel, e, 5);
    expect(ziel.querySelector("circle")?.getAttribute("r")).toBe(
      String(e.groesse + e.abstand + 5),
    );
  });
});
