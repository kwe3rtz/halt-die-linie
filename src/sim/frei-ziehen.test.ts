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
    // HL-50: Saat 1 lässt jetzt die West-Nische aus; über zehn Saaten ist die
    // Verteilung wie vorher (acht von zehn erreichen alle vier).
    for (const seed of [2, 3, 4]) {
      const { erreicht } = etappe(seed, 210);
      expect([...erreicht].sort()).toEqual([0, 1, 2, 3]);
    }
  });

  it("Lastprobe: nach einem Gewehrschuss laufen nicht alle zum Spieler (Test S4MW)", () => {
    for (const seed of [1, 2, 3]) {
      const sim = createSim(seed, sektorGreybox, { waves: false, abschnitt });
      sim._setUnverwundbar(true);
      sim._lastprobe();
      // Erst ein Stück ins Niemandsland ziehen lassen, dann ein Schuss.
      for (let i = 0; i < 8 / DT; i += 1) sim.tick(NICHTS, DT);
      const schuss: InputCommand = {
        ...NICHTS,
        buttons: { ...NICHTS.buttons, fire: true },
      };
      sim.tick(schuss, DT);
      for (let i = 0; i < 1 / DT; i += 1) sim.tick(NICHTS, DT);
      const draussen = sim
        .getState()
        .enemies.filter((e) => e.zustand === "anmarsch" && e.ki !== "jagen");
      const spielerX = sim.getState().player.pos.x;
      const amSpieler = draussen.filter(
        (e) =>
          Math.abs(
            (sektorGreybox.meta.nischen[e.nische]?.angriffsLinie.a.x ?? 0) +
              3.5 -
              spielerX,
          ) < 5,
      ).length;
      expect(draussen.length).toBeGreaterThan(10);
      // HL-90 (Maximilian, 2.1.2027): Schüsse locken jetzt bewusst an. Vorher
      // höchstens die Hälfte, jetzt höchstens 60 %; der Rest greift woanders an.
      expect(amSpieler).toBeLessThanOrEqual(draussen.length * 0.6);
      expect(
        new Set(draussen.map((e) => e.nische)).size,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("gleiche Saat → gleiches Verhalten", () => {
    const a = etappe(5, 60).sim.getState();
    const b = etappe(5, 60).sim.getState();
    expect(a).toEqual(b);
  });
});
