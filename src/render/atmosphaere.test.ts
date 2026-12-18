import { it, expect } from "vitest";
import { abschnitt, LICHTSTIMMUNGEN } from "../data/sektor";
import { wuerfleAbschnitt } from "../sim/abschnitt-wurf";
import { createRng } from "../sim/rng";
import { NACHT, sichtAnteil } from "./nachtlicht";
import { atmosphaere } from "./atmosphaere";
it("gleicher Etappen-Seed ergibt dieselbe Stimmung und Ziele bleiben sichtbar", () => {
  const wurf = (seed: number) =>
    atmosphaere(wuerfleAbschnitt(abschnitt, 1, createRng(seed)).licht);
  expect(wurf(77)).toEqual(wurf(77));
  expect(
    new Set(Array.from({ length: 50 }, (_, i) => wurf(i + 1).ende)).size,
  ).toBe(LICHTSTIMMUNGEN.length);
  for (const l of LICHTSTIMMUNGEN) {
    const a = atmosphaere(l.id);
    expect(a.himmel).toBeGreaterThanOrEqual(NACHT.himmelIntensitaet * 0.9);
    expect(a.mond).toBeGreaterThanOrEqual(NACHT.mondIntensitaet * 0.9);
    expect(sichtAnteil(40, a.ende)).toBe(1);
    expect(sichtAnteil(44, a.ende)).toBeGreaterThanOrEqual(0.75);
  }
});
