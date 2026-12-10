import { describe, expect, it } from "vitest";
import { sichtfeldRad } from "./sichtfeld";

describe("Sichtfeld (#38)", () => {
  it("rechnet Grad in Bogenmaß um", () => {
    expect(sichtfeldRad(180)).toBeCloseTo(Math.PI, 10);
    expect(sichtfeldRad(90)).toBeCloseTo(Math.PI / 2, 10);
  });

  it("Standard 66° entspricht dem bisherigen fov 1,15", () => {
    expect(sichtfeldRad(66)).toBeCloseTo(1.15, 2);
  });
});
