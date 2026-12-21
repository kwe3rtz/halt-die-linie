// HL-49: Die Toten ziehen frei umher – über eine Etappe ohne Eingriff des
// Spielers bekommt trotzdem jeder Grabenteil Druck, und das deterministisch.
import { describe, expect, it } from "vitest";
import { abschnitt, sektorGreybox } from "../data/sektor";
import { createSim, type InputCommand } from "./index";

const DT = 1 / 60;
const NICHTS: InputCommand = {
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
};

function etappe(seed: number, sekunden: number) {
  const sim = createSim(seed, sektorGreybox, { waves: true, abschnitt });
  sim._setUnverwundbar(true);
  const erreicht = new Set<number>();
  for (let i = 0; i < sekunden / DT; i += 1) {
    sim.tick(NICHTS, DT);
    for (const e of sim.getState().enemies) {
      if (
        (e.zustand === "an_bruestung" || e.zustand === "klettern") &&
        e.nische >= 0
      ) {
        erreicht.add(e.nische);
      }
    }
  }
  return { sim, erreicht };
}

describe("Freies Ziehen über eine Etappe (HL-49)", () => {
  it("ohne Eingriff des Spielers erreichen Tote alle vier Grabenteile", () => {
    for (const seed of [1, 2, 3]) {
      const { erreicht } = etappe(seed, 210);
      expect([...erreicht].sort()).toEqual([0, 1, 2, 3]);
    }
  });

  it("gleiche Saat → gleiches Verhalten", () => {
    const a = etappe(5, 60).sim.getState();
    const b = etappe(5, 60).sim.getState();
    expect(a).toEqual(b);
  });
});
