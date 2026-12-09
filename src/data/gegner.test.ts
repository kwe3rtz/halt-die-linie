import { describe, expect, it } from "vitest";
import { BASIS_TEMPO } from "../sim/enemies";
import { brocken, gegnerDefs, laeufer, schlurfer } from "./gegner";

// HL-02 / Design §6: Schlurfer, Läufer, Brocken.
describe("gegnerDefs: schlurfer 100 HP 2,6 m/s 10 Schaden; laeufer 60 HP ×1,5 7 Schaden; brocken 180 HP ×0,65 16 Schaden; Schlag alle 1,1 s", () => {
  it("Reihenfolge und Ids", () => {
    expect(gegnerDefs.map((d) => d.id)).toEqual([
      "schlurfer",
      "laeufer",
      "brocken",
    ]);
    expect(gegnerDefs).toEqual([schlurfer, laeufer, brocken]);
  });

  it("Namen", () => {
    expect(schlurfer.name).toBe("Schlurfer");
    expect(laeufer.name).toBe("Läufer");
    expect(brocken.name).toBe("Brocken");
  });

  it("Lebenspunkte", () => {
    expect(gegnerDefs.map((d) => d.hp)).toEqual([100, 60, 180]);
  });

  it("Tempo in m/s (Faktor mal BASIS_TEMPO)", () => {
    expect(schlurfer.tempo * BASIS_TEMPO).toBeCloseTo(2.6);
    expect(laeufer.tempo * BASIS_TEMPO).toBeCloseTo(3.9);
    expect(brocken.tempo * BASIS_TEMPO).toBeCloseTo(1.69);
  });

  it("Schaden", () => {
    expect(gegnerDefs.map((d) => d.schaden)).toEqual([10, 7, 16]);
  });

  it("Schlag alle 1,1 s", () => {
    for (const d of gegnerDefs) {
      expect(d.schlagIntervall).toBe(1.1);
    }
  });
});
