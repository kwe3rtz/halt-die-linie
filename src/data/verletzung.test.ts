import { expect, it } from "vitest";
import { verletzungsStufe } from "./verletzung";

it("HL-76: sichtbare Spuren ab 70, Atmen ab 40, Herzschlag ab 20 LP", () => {
  for (const [hp, stufe] of [
    [100, 0],
    [71, 0],
    [70, 1],
    [60, 1],
    [41, 1],
    [40, 2],
    [30, 2],
    [21, 2],
    [20, 3],
    [10, 3],
    [1, 3],
    [0, 3],
  ] as const) {
    expect(verletzungsStufe(hp)).toBe(stufe);
  }
  expect(verletzungsStufe(100)).toBe(0);
});
