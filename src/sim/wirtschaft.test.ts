import { describe, expect, it } from "vitest";
import {
  etappenGrundsold,
  erwarteterEinsatzSold,
  etappenSoldModell,
  killSold,
  todesGutschrift,
  todesVerlust,
  wertsacheAnteil,
  wertsachenJeFundstelle,
} from "./wirtschaft";

describe("Sold-Rechnung (design.md §16.1)", () => {
  it("grundsold: Etappe 1 → 40, Etappe 4 → 78, Etappe 6 → 122", () => {
    expect(etappenGrundsold(1)).toBe(40);
    expect(etappenGrundsold(4)).toBe(78);
    expect(etappenGrundsold(6)).toBe(122);
  });

  it("grundsold: Etappe unter 1 zählt als Etappe 1", () => {
    expect(etappenGrundsold(0)).toBe(40);
    expect(etappenGrundsold(-3)).toBe(40);
  });

  it("killSold (HL-22): Schuss 1, Kopfschuss 2, Nahkampf 3", () => {
    expect(killSold("koerper")).toBe(1);
    expect(killSold("kopf")).toBe(2);
    expect(killSold("nahkampf")).toBe(3);
  });

  it("wertsachenJeFundstelle (HL-53): 58,3 % mal 1,1 für den seltenen Fund", () => {
    expect(wertsachenJeFundstelle()).toBeCloseTo((1.75 / 3) * 1.1, 6);
  });

  it("wertsacheAnteil (HL-31): 5–10 %, je Etappe +1 Punkt, höchstens +10", () => {
    expect(wertsacheAnteil(1)).toEqual({ min: 0.05, max: 0.1 });
    const e5 = wertsacheAnteil(5);
    expect(e5.min).toBeCloseTo(0.09, 10);
    expect(e5.max).toBeCloseTo(0.14, 10);
    const e11 = wertsacheAnteil(11);
    expect(e11.min).toBeCloseTo(0.15, 10);
    expect(e11.max).toBeCloseTo(0.2, 10);
    expect(wertsacheAnteil(30)).toEqual(e11);
    expect(wertsacheAnteil(0)).toEqual(wertsacheAnteil(1));
  });

  it("etappen-Sold Etappe 1 = 87 ±1 (79 + 8 Linie gehalten, HL-79d) mit Modellannahmen (HL-22)", () => {
    const s = etappenSoldModell(1);
    expect(s).toBeGreaterThanOrEqual(86);
    expect(s).toBeLessThanOrEqual(88);
  });

  it("etappen-Sold: Tabelle §16.3 (3 → 136, 4 → 169, 6 → 251; HL-53, HL-79d)", () => {
    expect(etappenSoldModell(3)).toBe(136);
    expect(etappenSoldModell(4)).toBe(169);
    expect(etappenSoldModell(6)).toBe(251);
  });

  it("todesVerlust: 291 → 146, Gutschrift 145", () => {
    expect(todesVerlust(291)).toBe(146);
    expect(todesGutschrift(291)).toBe(145);
  });

  it("todesVerlust + Gutschrift = Einsatz-Sold (0…500)", () => {
    for (let s = 0; s <= 500; s++) {
      expect(todesVerlust(s) + todesGutschrift(s)).toBe(s);
    }
  });

  it("tod in Etappe 1 mit 0 Sold ergibt 0, nie negativ", () => {
    expect(todesVerlust(0)).toBe(0);
    expect(todesGutschrift(0)).toBe(0);
    expect(todesVerlust(-5)).toBe(0);
    expect(todesGutschrift(-5)).toBe(0);
  });

  it("erwarteterEinsatzSold(291, 0.75) = 254,625; (0, x) = 0", () => {
    expect(erwarteterEinsatzSold(291, 0.75)).toBeCloseTo(254.625, 9);
    expect(erwarteterEinsatzSold(0, 0.75)).toBe(0);
    expect(erwarteterEinsatzSold(0, 0)).toBe(0);
    expect(erwarteterEinsatzSold(100, 1)).toBe(100);
  });
});
