import { describe, expect, it } from "vitest";
import { LICHTSTIMMUNGEN, sektorGreybox } from "../data/sektor";
import { NACHT, leuchtBahn, nebelEndeFuer, sichtAnteil } from "./nachtlicht";

describe("Lichtstimmungen (HL-08)", () => {
  it("jede Lichtstimmung: leichter Dunst auf 40 m bei guter Sicht", () => {
    for (const l of LICHTSTIMMUNGEN) {
      const ende = nebelEndeFuer(l);
      expect(ende, l.id).toBeGreaterThan(40);
      expect(sichtAnteil(40, ende), l.id).toBeLessThan(1);
      expect(sichtAnteil(40, ende), l.id).toBeGreaterThanOrEqual(0.8);
      expect(sichtAnteil(0, ende), l.id).toBe(1);
      expect(sichtAnteil(ende, ende), l.id).toBe(0);
    }
  });
});

describe("Nachtlicht: Ziele auf 40 m erkennbar (design.md §5, HL-02)", () => {
  it("bei 40 m sind mindestens 75 % sichtbar", () => {
    expect(sichtAnteil(40)).toBeGreaterThanOrEqual(0.75);
  });

  it("Nahbereich bleibt klar, im Niemandsland setzt Dunst ein", () => {
    expect(sichtAnteil(22)).toBe(1);
    expect(sichtAnteil(35)).toBeLessThan(1);
  });

  it("vor dem nebelbeginn ist alles voll sichtbar", () => {
    expect(sichtAnteil(0)).toBe(1);
    expect(sichtAnteil(NACHT.nebelStart)).toBe(1);
  });

  it("ab dem nebelende ist nichts mehr sichtbar", () => {
    expect(sichtAnteil(NACHT.nebelEnde)).toBe(0);
    expect(sichtAnteil(NACHT.nebelEnde + 50)).toBe(0);
  });

  it("dazwischen fällt die sicht linear", () => {
    const mitte = (NACHT.nebelStart + NACHT.nebelEnde) / 2;
    expect(sichtAnteil(mitte)).toBeCloseTo(0.5);
  });

  it("die spawn-wälle (rund 44 m vom laufgang) liegen noch klar im sichtbaren", () => {
    expect(sichtAnteil(44)).toBeGreaterThanOrEqual(0.75);
  });

  it("höchstens sechs laternen im abschnitt (60 fps auf integrierter grafik)", () => {
    expect(sektorGreybox.meta?.lichter.length).toBeLessThanOrEqual(6);
  });

  it("jedes material sieht mond, himmel und alle laternen", () => {
    // Babylons StandardMaterial nimmt sonst nur die ersten 4 Lichter der
    // Szene: Himmel, Mond und zwei Laternen — die übrigen leuchten ins Leere.
    const laternen = sektorGreybox.meta?.lichter.length ?? 0;
    expect(NACHT.lichterJeMaterial).toBeGreaterThanOrEqual(2 + laternen);
  });

  it("leuchtrakete: steigt auf, sinkt ab, glimmt aus (HL-14)", () => {
    const start = leuchtBahn(20, 20);
    expect(start.hoehe).toBe(0);
    const oben = leuchtBahn(20 - NACHT.leuchtAufstiegS, 20);
    expect(oben.hoehe).toBeCloseTo(NACHT.leuchtHoeheMax, 5);
    expect(oben.staerke).toBe(1);
    const mitte = leuchtBahn(10, 20);
    expect(mitte.hoehe).toBeLessThan(oben.hoehe);
    expect(mitte.hoehe).toBeGreaterThan(NACHT.leuchtHoeheEnde);
    const ende = leuchtBahn(0, 20);
    expect(ende.hoehe).toBeCloseTo(NACHT.leuchtHoeheEnde, 5);
    expect(ende.staerke).toBe(0);
  });

  it("jedes material sieht auch die leuchtrakete (HL-14)", () => {
    expect(NACHT.lichterJeMaterial).toBeGreaterThanOrEqual(2 + 6 + 1 + 1);
  });

  it("auch bei sechs laternen sieht jedes material das mündungslicht (HL-03)", () => {
    // Himmel + Mond + Mündungslicht + bis zu 6 Laternen. Das Mündungslicht
    // wird vor den Laternen angelegt — läge das Limit darunter, fiele die
    // letzte Laterne weg.
    expect(NACHT.lichterJeMaterial).toBeGreaterThanOrEqual(2 + 6 + 1);
  });

  it("gegner heben sich vom niemandsland-boden ab", () => {
    const hell = (c: readonly [number, number, number]) =>
      0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const boden = hell(NACHT.niemandslandBoden);
    for (const farbe of [
      NACHT.gegnerFeldgrau,
      NACHT.gegnerLaeufer,
      NACHT.gegnerBrocken,
    ]) {
      expect(hell(farbe) / boden).toBeGreaterThanOrEqual(1.6);
    }
  });
});
