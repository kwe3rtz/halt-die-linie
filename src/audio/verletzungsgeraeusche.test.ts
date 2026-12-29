import { describe, expect, it } from "vitest";
import { erzeugeVerletzungsTakt } from "./verletzungsgeraeusche";

describe("HL-76 Verletzungsgeräusche", () => {
  it("bleibt bei leichten Verletzungen still, keucht ab 40 LP", () => {
    const t = erzeugeVerletzungsTakt();
    expect(t.schritt(60, 0)).toEqual({
      stufe: 1,
      atem: false,
      herz: false,
      wechsel: true,
    });
    expect(t.schritt(40, 1)).toEqual({
      stufe: 2,
      atem: true,
      herz: false,
      wechsel: true,
    });
    expect(t.schritt(30, 1.01).atem).toBe(false);
    expect(t.schritt(30, 2.7).atem).toBe(true);
  });
  it("schlägt bei schwerer Verletzung, ohne verpasste Schläge nachzuholen", () => {
    const t = erzeugeVerletzungsTakt();
    expect(t.schritt(20, 0).herz).toBe(true);
    expect(t.schritt(10, 0.1).herz).toBe(false);
    expect(t.schritt(10, 0.7).herz).toBe(true);
    expect(t.schritt(10, 30).herz).toBe(true);
    expect(t.schritt(10, 30).herz).toBe(false);
  });
  it("heilt und startet nach Pause ohne alte Schläge", () => {
    const t = erzeugeVerletzungsTakt();
    t.schritt(10, 0);
    expect(t.schritt(30, 0.1)).toEqual({
      stufe: 2,
      atem: true,
      herz: false,
      wechsel: true,
    });
    expect(t.schritt(100, 0.2)).toEqual({
      stufe: 0,
      atem: false,
      herz: false,
      wechsel: true,
    });
    t.schritt(10, 2);
    t.zuruecksetzen();
    expect(t.schritt(10, 2.01).herz).toBe(true);
  });
});
