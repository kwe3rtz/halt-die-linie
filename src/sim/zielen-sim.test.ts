import { describe, expect, it } from "vitest";
import { createSim, type InputCommand, type LevelData } from "./index";
import { grabendolch, pistoleP08 } from "../data/waffen";

const DT = 1 / 60;

const welt: LevelData = {
  boxes: [
    { center: { x: 0, y: -0.5, z: 0 }, size: { x: 40, y: 1, z: 40 } },
    { center: { x: 0, y: 2, z: 15 }, size: { x: 40, y: 4, z: 1 } },
  ],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};

function cmd(
  teile: Partial<InputCommand["buttons"]> = {},
  rest: Partial<InputCommand> = {},
): InputCommand {
  return {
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
      ...teile,
    },
    ...rest,
  };
}

function gelandet(optionen = {}) {
  const sim = createSim(1, welt, optionen);
  for (let i = 0; i < 40; i += 1) sim.tick(cmd(), DT);
  return sim;
}

function ticks(sim: ReturnType<typeof createSim>, n: number, c: InputCommand) {
  for (let i = 0; i < n; i += 1) sim.tick(c, DT);
}

const zielen = (sim: ReturnType<typeof createSim>) =>
  sim.getState().player.zielen;
const arten = (sim: ReturnType<typeof createSim>) =>
  sim.getState().ereignisse.map((e) => e.art);

describe("Zielen in der Sim (HL-39)", () => {
  it("Halten: Rechtsklick blendet in 0,2 s ein, Loslassen blendet aus, kein Stich", () => {
    const sim = gelandet();
    expect(zielen(sim)).toBe(0);
    ticks(sim, 6, cmd({ aim: true }));
    expect(zielen(sim)).toBeGreaterThan(0.4);
    expect(zielen(sim)).toBeLessThan(0.6);
    ticks(sim, 10, cmd({ aim: true }));
    expect(zielen(sim)).toBe(1);
    expect(arten(sim)).not.toContain("schlag");
    ticks(sim, 14, cmd());
    expect(zielen(sim)).toBe(0);
  });

  it("Umschalten: ein Druck bleibt an, der nächste Druck beendet", () => {
    const sim = gelandet();
    const u = { zielenUmschalten: true };
    ticks(sim, 1, cmd({ aim: true }, u));
    ticks(sim, 20, cmd({}, u));
    expect(zielen(sim)).toBe(1);
    ticks(sim, 1, cmd({ aim: true }, u));
    ticks(sim, 20, cmd({}, u));
    expect(zielen(sim)).toBe(0);
  });

  it("Gehtempo ×0,6 beim Zielen", () => {
    const frei = gelandet();
    const zielt = gelandet();
    ticks(zielt, 20, cmd({ aim: true }));
    const vorher = zielt.getState().player.pos.z;
    const freiVorher = frei.getState().player.pos.z;
    ticks(frei, 30, cmd({}, { move: { x: 0, y: 1 } }));
    ticks(zielt, 30, cmd({ aim: true }, { move: { x: 0, y: 1 } }));
    const weitFrei = frei.getState().player.pos.z - freiVorher;
    const weitZielt = zielt.getState().player.pos.z - vorher;
    expect(weitZielt / weitFrei).toBeCloseTo(0.6, 1);
  });

  it("Sprint, Nachladen und Waffenwechsel beenden das Zielen (auch im Umschalten)", () => {
    const u = { zielenUmschalten: true };
    const sprint = gelandet();
    ticks(sprint, 20, cmd({ aim: true }, u));
    ticks(sprint, 20, cmd({ sprint: true }, { ...u, move: { x: 0, y: 1 } }));
    expect(zielen(sprint)).toBe(0);

    const lade = gelandet();
    ticks(lade, 20, cmd({ aim: true }, u));
    lade.tick(cmd({ fire: true }, u), DT);
    ticks(lade, 1, cmd({}, u));
    ticks(lade, 1, cmd({ reload: true }, u));
    ticks(lade, 20, cmd({}, u));
    expect(zielen(lade)).toBe(0);

    const wechsel = gelandet({ nebenwaffe: pistoleP08 });
    ticks(wechsel, 20, cmd({ aim: true }, u));
    ticks(wechsel, 1, cmd({}, { ...u, wechsel: "nebenwaffe" }));
    ticks(wechsel, 20, cmd({}, u));
    expect(zielen(wechsel)).toBe(0);
  });

  it("P08 und Dolch zugleich: Rechtsklick sticht, kein Zielen", () => {
    const sim = gelandet({ nebenwaffe: pistoleP08, nahkampf: grabendolch });
    sim.tick(cmd({}, { wechsel: "nebenwaffe" }), DT);
    for (let i = 0; i < 30; i += 1) sim.tick(cmd(), DT);
    let gestochen = false;
    for (let i = 0; i < 20; i += 1) {
      sim.tick(cmd({ aim: true }), DT);
      gestochen ||= arten(sim).includes("schlag");
    }
    expect(gestochen).toBe(true);
    expect(zielen(sim)).toBe(0);
  });

  it("P08 ohne Dolch in der Hand: Rechtsklick zielt", () => {
    const sim = gelandet({ nebenwaffe: pistoleP08 });
    sim.tick(cmd({}, { wechsel: "nebenwaffe" }), DT);
    ticks(sim, 30, cmd({ aim: true }));
    expect(zielen(sim)).toBe(1);
  });

  it("mit dem Nahkampf in der Hand sticht der Rechtsklick weiter", () => {
    const sim = gelandet();
    sim.tick(cmd({}, { wechsel: "nahkampf" }), DT);
    for (let i = 0; i < 30; i += 1) sim.tick(cmd(), DT);
    let geschlagen = false;
    for (let i = 0; i < 20; i += 1) {
      sim.tick(cmd({ aim: true }), DT);
      geschlagen ||= arten(sim).includes("schlag");
    }
    expect(geschlagen).toBe(true);
    expect(zielen(sim)).toBe(0);
  });

  it("zweimal dieselben Eingaben ergeben dieselben Werte (Determinismus)", () => {
    const lauf = () => {
      const sim = gelandet();
      ticks(sim, 15, cmd({ aim: true, fire: true }, { move: { x: 0, y: 1 } }));
      return JSON.stringify(sim.getState().player);
    };
    expect(lauf()).toBe(lauf());
  });
});
