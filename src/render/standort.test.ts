import { describe, expect, it } from "vitest";
import { abschnitt, sektorGreybox } from "../data/sektor";
import type { LevelBox } from "../sim/collision";
import { MASSE } from "./gegenstandsmodelle";
import {
  bodenHoehe,
  findeStandort,
  wandPunkt,
  wandRuecken,
  type Standflaeche,
} from "./standort";

const boxen = sektorGreybox.boxes;
const block = (
  [x, y, z]: number[],
  [sx, sy, sz]: number[],
  mehr: Partial<LevelBox> = {},
): LevelBox => ({
  center: { x: x!, y: y!, z: z! },
  size: { x: sx!, y: sy!, z: sz! },
  ...mehr,
});
const boden = block([0, -0.5, 0], [20, 1, 20]);

/** Punkte der gedrehten Standfläche als feines Raster. */
function raster(
  s: { x: number; z: number; yaw: number },
  f: Standflaeche,
): { x: number; z: number }[] {
  const aus = [];
  for (let i = 0; i <= 8; i++)
    for (let j = 0; j <= 8; j++) {
      const a = (i / 8 - 0.5) * f.breite;
      const b = (j / 8 - 0.5) * f.tiefe;
      aus.push({
        x: s.x + a * Math.cos(s.yaw) + b * Math.sin(s.yaw),
        z: s.z - a * Math.sin(s.yaw) + b * Math.cos(s.yaw),
      });
    }
  return aus;
}

describe("Standort (HL-66)", () => {
  it("steht mit dem Rücken zur nächsten Wand und rückt aus ihr heraus", () => {
    const wand = block([0, 1, -1], [20, 2, 1]);
    const p = { x: 0, y: 0.2, z: -0.4 };
    expect(wandRuecken([boden, wand], p, 0)).toBe(0);
    const s = findeStandort([boden, wand], p, MASSE.kiste);
    expect(s.y).toBe(0);
    expect(s.z - MASSE.kiste.tiefe / 2).toBeGreaterThan(-0.5);
    expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeLessThan(0.5);
  });

  it("ohne Wand: am selben Ort, immer gleich gedreht", () => {
    const p = { x: 2, y: 0.2, z: 3 };
    const s = findeStandort([boden], p, MASSE.leiche);
    expect(s).toMatchObject({ x: 2, y: 0, z: 3 });
    expect(findeStandort([boden], p, MASSE.leiche)).toEqual(s);
  });

  it("unsichtbare Sperren zählen nicht, der Laufrost ist der Boden", () => {
    const sperre = block([0, 2, 0], [4, 4, 4], { unsichtbar: true });
    const rost = block([0, 0.02, 0], [4, 0.04, 4], { oberflaeche: "laufrost" });
    expect(bodenHoehe([boden, sperre, rost], 0, 0, 0.3)).toBeCloseTo(0.065);
    expect(bodenHoehe([boden], 50, 0, 0.3)).toBeNull();
  });

  const faelle = [
    ...abschnitt.fundKandidaten.flatMap((p) =>
      (["leiche", "kiste", "tornister"] as const).map((a) => [a, p] as const),
    ),
    ...abschnitt.requisitenKandidaten.flatMap((p) =>
      (["requisitkiste", "fass", "sandsaecke", "drahtrolle"] as const).map(
        (a) => [a, p] as const,
      ),
    ),
    ["munitionskiste", abschnitt.munitionskiste] as const,
  ];
  it.each(faelle)("%s bei %o: frei, eben und nah am Platz", (art, p) => {
    const f = MASSE[art];
    const s = findeStandort(boxen, p, f);
    // Höchstens so weit weg, dass die Reichweite der Sim noch passt.
    expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeLessThan(0.75);
    const fest = boxen.filter((b) => !b.unsichtbar && !b.nurRender);
    for (const q of raster(s, f)) {
      // Boden auf gleicher Höhe, nichts ragt in den Gegenstand.
      expect(
        Math.abs(bodenHoehe(fest, q.x, q.z, s.y + 0.06)! - s.y),
      ).toBeLessThan(0.08);
      for (const b of fest) {
        if (
          Math.abs(q.x - b.center.x) < b.size.x / 2 &&
          Math.abs(q.z - b.center.z) < b.size.z / 2 &&
          b.center.y - b.size.y / 2 < s.y + f.hoehe
        )
          expect(b.center.y + b.size.y / 2).toBeLessThan(s.y + 0.061);
      }
    }
  });

  it("das Feldtelefon hängt vor dem Verbau der Wand am Knick", () => {
    const s = wandPunkt(boxen, abschnitt.feldtelefon, {
      breite: 0.5,
      vonY: 1,
      bisY: 1.75,
    });
    // Ostwand des vorderen Stücks (x 12,6), Vorderseite nach Westen (HL-68).
    expect(s.yaw).toBeCloseTo(-Math.PI / 2, 6);
    expect(s.z).toBeCloseTo(abschnitt.feldtelefon.z, 6);
    expect(s.x).toBeLessThan(12.6);
    // Der Verbau steht seit HL-51 bis 15 cm vor (Pfosten vor Blech/Flechtwerk).
    expect(s.x).toBeGreaterThan(12.4);
  });
});
