import { describe, expect, it } from "vitest";
import { sichtfeldRad, zielSichtfeldRad } from "./sichtfeld";

describe("Sichtfeld (#38)", () => {
  it("rechnet Grad in Bogenmaß um", () => {
    expect(sichtfeldRad(180)).toBeCloseTo(Math.PI, 10);
    expect(sichtfeldRad(90)).toBeCloseTo(Math.PI / 2, 10);
  });

  it("Zielen verengt das Sichtfeld um den Anteil der Waffe (HL-39)", () => {
    const basis = sichtfeldRad(66);
    expect(zielSichtfeldRad(basis, 0, 0.25)).toBe(basis);
    expect(zielSichtfeldRad(basis, 1, 0.25)).toBeCloseTo(basis * 0.75, 10);
    expect(zielSichtfeldRad(basis, 1, 0.15)).toBeCloseTo(basis * 0.85, 10);
    expect(zielSichtfeldRad(basis, 0.5, 0.25)).toBeCloseTo(basis * 0.875, 10);
  });

  it("Standard 66° entspricht dem bisherigen fov 1,15", () => {
    expect(sichtfeldRad(66)).toBeCloseTo(1.15, 2);
  });
});
