import { describe, expect, it } from "vitest";
import { sichtfeldRad, zielSichtfeld } from "./sichtfeld";
import { langgewehrM98, pistoleP08 } from "../data/waffen";

describe("Sichtfeld (#38)", () => {
  it("rechnet Grad in Bogenmaß um", () => {
    expect(sichtfeldRad(180)).toBeCloseTo(Math.PI, 10);
    expect(sichtfeldRad(90)).toBeCloseTo(Math.PI / 2, 10);
  });

  it("Standard 66° entspricht dem bisherigen fov 1,15", () => {
    expect(sichtfeldRad(66)).toBeCloseTo(1.15, 2);
  });
});

describe("Sichtfeld beim Zielen (HL-39)", () => {
  it("M98 −25 %, P08 −15 %, dazwischen nach dem Anteil", () => {
    const voll = sichtfeldRad(66);
    expect(zielSichtfeld(66, langgewehrM98.id, 0)).toBeCloseTo(voll, 10);
    expect(zielSichtfeld(66, langgewehrM98.id, 1)).toBeCloseTo(voll * 0.75, 10);
    expect(zielSichtfeld(66, pistoleP08.id, 1)).toBeCloseTo(voll * 0.85, 10);
    const halb = zielSichtfeld(66, langgewehrM98.id, 0.5);
    expect(halb).toBeLessThan(voll);
    expect(halb).toBeGreaterThan(voll * 0.75);
  });

  it("ohne Schusswaffe unverändert", () => {
    expect(zielSichtfeld(80, undefined, 1)).toBeCloseTo(sichtfeldRad(80), 10);
  });
});

describe("Ruhig zielen: Zusatz-Zoom (HL-46, HL-65)", () => {
  it("zoomt zusätzlich um 30 %, nur mit Anteil, weich dazwischen", () => {
    const gezielt = zielSichtfeld(66, langgewehrM98.id, 1);
    expect(zielSichtfeld(66, langgewehrM98.id, 1, 0)).toBeCloseTo(gezielt, 10);
    expect(zielSichtfeld(66, langgewehrM98.id, 1, 1)).toBeCloseTo(
      gezielt * 0.7,
      10,
    );
    const halb = zielSichtfeld(66, langgewehrM98.id, 1, 0.5);
    expect(halb).toBeLessThan(gezielt);
    expect(halb).toBeGreaterThan(gezielt * 0.7);
  });
});
