import { describe, expect, it } from "vitest";
import { createSim, type InputCommand } from "./index";
import type { LevelData } from "./collision";

const DT = 1 / 60;

const welt: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 40, y: 1, z: 40 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};

function befehl(
  teile: { fire?: boolean; reload?: boolean; interact?: boolean } = {},
): InputCommand {
  return {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: {
      fire: teile.fire ?? false,
      aim: false,
      sprint: false,
      interact: teile.interact ?? false,
      ability: false,
      jump: false,
      reload: teile.reload ?? false,
      nahkampf: false,
    },
  };
}

function ticks(sim: ReturnType<typeof createSim>, n: number, b = befehl()) {
  for (let i = 0; i < n; i += 1) sim.tick(b, DT);
}

/** Ein Schuss, warten, nachladen bis fertig. */
function schussUndNachladen(sim: ReturnType<typeof createSim>) {
  sim.tick(befehl({ fire: true }), DT);
  ticks(sim, 100);
  ticks(sim, 200, befehl({ reload: true }));
}

describe("Magazine am Boden (HL-28)", () => {
  it("Nachladen lässt den Streifen mit dem Rest fallen; E hebt ihn auf", () => {
    const sim = createSim(1, welt);
    schussUndNachladen(sim);
    const s = sim.getState();
    expect(s.magazine).toHaveLength(1);
    expect(s.magazine[0]?.kugeln).toBe(4);
    expect(s.player.weapon?.reserve).toBe(40);
    expect(s.player.magazinInReichweite?.kugeln).toBe(4);

    sim.tick(befehl({ interact: true }), DT);
    const danach = sim.getState();
    expect(danach.magazine).toHaveLength(0);
    expect(danach.player.magazinInReichweite).toBeNull();
    expect(danach.player.weapon?.reserve).toBe(44);
    expect(danach.player.weapon?.reservePackungen).toBe(9);
    expect(danach.player.weapon?.kugelnGesamt).toBe(49);
  });

  it("ein leeres Magazin liegt da, ist aber nicht aufhebbar", () => {
    const sim = createSim(1, welt);
    for (let k = 0; k < 5; k += 1) {
      sim.tick(befehl({ fire: true }), DT);
      ticks(sim, 100);
    }
    ticks(sim, 200, befehl({ reload: true }));
    const s = sim.getState();
    expect(s.magazine.map((m) => m.kugeln)).toEqual([0]);
    expect(s.player.magazinInReichweite).toBeNull();
  });

  it("aus der Reichweite keine Aufnahme", () => {
    const sim = createSim(1, welt);
    schussUndNachladen(sim);
    sim._setSpielerPos({ x: 10, y: 1, z: 10 });
    ticks(sim, 2);
    expect(sim.getState().player.magazinInReichweite).toBeNull();
    expect(sim.getState().magazine).toHaveLength(1);
  });
});
