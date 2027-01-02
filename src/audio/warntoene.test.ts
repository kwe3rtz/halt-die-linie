import { SEGMENT_SCHLAG_TAKT_S } from "../data/wirtschaft";
import { it, expect } from "vitest";
import { createSim } from "../sim";
import { sektorGreybox } from "../data/sektor";
import { klangFuer } from "./index";

it("vor jedem Durchbruch warnt die betroffene Brüstung mit Schlägen", () => {
  const sim = createSim(1, sektorGreybox);
  for (const [i, n] of sektorGreybox.meta.nischen.entries()) {
    const { a, b } = n.angriffsLinie;
    sim.spawnEnemy(
      "schlurfer",
      { x: (a.x + b.x) / 2, y: 0.1, z: a.z + 0.2 },
      i,
    );
  }
  const schlaege = new Map<string, number>();
  const offen = new Set<string>();
  for (let t = 0; t < 17 * 60; t++) {
    sim.tick(
      {
        move: { x: 0, y: 0 },
        look: { dx: 0, dy: 0 },
        buttons: {
          fire: false,
          aim: false,
          sprint: false,
          interact: false,
          ability: false,
          jump: false,
          reload: false,
          nahkampf: false,
        },
      },
      1 / 60,
    );
    for (const e of sim.getState().ereignisse) {
      if (e.art === "segmentSchlag") {
        expect(klangFuer(e)?.klang).toBe("holzschlag");
        expect(t - (schlaege.get(e.segment) ?? -60)).toBeGreaterThanOrEqual(
          SEGMENT_SCHLAG_TAKT_S * 60,
        );
        schlaege.set(e.segment, t);
      }
      if (e.art === "segmentOffen") {
        expect(schlaege.get(e.segment)).toBeLessThan(t);
        offen.add(e.segment);
      }
    }
  }
  expect(offen.size).toBe(4);
});
