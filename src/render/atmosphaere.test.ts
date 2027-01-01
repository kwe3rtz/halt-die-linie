import { it, expect } from "vitest";
import { abschnitt, LICHTSTIMMUNGEN } from "../data/sektor";
import { wuerfleAbschnitt } from "../sim/abschnitt-wurf";
import { createRng } from "../sim/rng";
import { NACHT, sichtAnteil } from "./nachtlicht";
import type { WavePhase } from "../sim/wave";
import { atmosphaere, krisennebel } from "./atmosphaere";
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
    expect(sichtAnteil(40, a.ende)).toBeGreaterThanOrEqual(0.8);
    expect(sichtAnteil(44, a.ende)).toBeGreaterThanOrEqual(0.75);
  }
});

it("Krisennebel zieht in sechs Sekunden auf und endet beim Wellenbruch", () => {
  for (const l of LICHTSTIMMUNGEN) {
    const nebel = krisennebel();
    const ende = atmosphaere(l.id).ende;
    const bild = (
      tick: number,
      welle: number,
      phase: WavePhase,
      rakete = false,
    ) => nebel(tick, { welle, phase }, rakete, ende);
    const normal = { start: NACHT.nebelStart, ende };
    expect(bild(10, 3, "welle")).toEqual(normal);
    expect(bild(20, 3, "pause")).toEqual(normal);
    expect(bild(200, 3, "pause").ende).toBeGreaterThan(26);
    const dicht = bild(380, 3, "pause");
    expect(dicht.start).toBeGreaterThanOrEqual(20);
    expect(dicht.ende).toBeLessThan(26);
    expect(bild(400, 4, "welle")).toEqual(dicht);
    expect(bild(420, 4, "welle", true)).toEqual({ start: 35, ende: 37 });
    expect(bild(440, 4, "welle")).toEqual(dicht);
    expect(bild(460, 4, "gebrochen")).toEqual(normal);
    expect(bild(1, 1, "welle")).toEqual(normal);
  }
});
