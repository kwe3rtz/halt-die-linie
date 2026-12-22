// HL-46: Schwanken, Luft anhalten und genauer hinschauen in der Sim.
import { describe, expect, it } from "vitest";
import {
  createSim,
  type InputCommand,
  type LevelData,
  type Sim,
  type SimOptions,
} from "./index";

const DT = 1 / 60;

const ebene: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};

type Knoepfe = Partial<InputCommand["buttons"]>;

function cmd(b: Knoepfe = {}, vor = 0): InputCommand {
  return {
    move: { x: 0, y: vor },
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
      ...b,
    },
  };
}

function sim(options: SimOptions = {}, seed = 1): Sim {
  const s = createSim(seed, ebene, options);
  for (let i = 0; i < 60; i++) s.tick(cmd(), DT);
  return s;
}

/** Größter Ausschlag des Zielpunkts über `n` Ticks. */
function ausschlag(s: Sim, c: InputCommand, n: number): number {
  let max = 0;
  for (let i = 0; i < n; i++) {
    s.tick(c, DT);
    const w = s.getState().player.schwanken;
    max = Math.max(max, Math.hypot(w.yaw, w.pitch));
  }
  return max;
}

describe("Schwanken in der Sim (HL-46)", () => {
  it("ohne Option bleibt der Zielpunkt ruhig (Standard aus)", () => {
    const s = sim();
    expect(ausschlag(s, cmd({ aim: true }), 240)).toBe(0);
  });

  it("schwankt beim Zielen, aus der Hüfte nicht", () => {
    const s = sim({ schwanken: true });
    expect(ausschlag(s, cmd(), 120)).toBe(0);
    expect(ausschlag(s, cmd({ aim: true }), 240)).toBeGreaterThan(0.001);
    for (let i = 0; i < 40; i++) s.tick(cmd(), DT);
    expect(s.getState().player.schwanken).toEqual({ yaw: 0, pitch: 0 });
  });

  it("ist bei gleichem Seed gleich, bei anderem anders", () => {
    const lauf = (seed: number) => {
      const s = sim({ schwanken: true }, seed);
      for (let i = 0; i < 200; i++) s.tick(cmd({ aim: true }), DT);
      return s.getState().player.schwanken;
    };
    expect(lauf(3)).toEqual(lauf(3));
    expect(lauf(3)).not.toEqual(lauf(4));
  });

  it("Luft anhalten: ruhiger, kostet Ausdauer, endet nach der Höchstdauer", () => {
    const s = sim({ schwanken: true });
    const normal = ausschlag(s, cmd({ aim: true }), 240);
    const vorher = s.getState().player.ausdauer.anteil;
    const luft = cmd({ aim: true, luftAnhalten: true });
    s.tick(luft, DT);
    expect(s.getState().player.luftAnhalten).toBe(true);
    expect(ausschlag(s, luft, 90)).toBeLessThan(normal * 0.2);
    expect(s.getState().player.ausdauer.anteil).toBeLessThan(vorher - 0.05);
    for (let i = 0; i < 240; i++) s.tick(luft, DT);
    expect(s.getState().player.luftAnhalten).toBe(false);
  });

  it("Luft anhalten gilt nur beim Zielen", () => {
    const s = sim({ schwanken: true });
    s.tick(cmd({ luftAnhalten: true }), DT);
    expect(s.getState().player.luftAnhalten).toBe(false);
    expect(s.getState().player.ausdauer.anteil).toBe(1);
  });

  it("genauer hinschauen: Zoom steigt, Ausdauer sinkt, leer beendet es", () => {
    const s = sim({ schwanken: true });
    const zoom = cmd({ aim: true, genauHinschauen: true });
    for (let i = 0; i < 30; i++) s.tick(zoom, DT);
    expect(s.getState().player.genau).toBe(1);
    expect(s.getState().player.ausdauer.anteil).toBeLessThan(1);
    let n = 0;
    while (!s.getState().player.ausdauer.erschoepft && n++ < 60 * 40) {
      s.tick(zoom, DT);
    }
    expect(s.getState().player.ausdauer.erschoepft).toBe(true);
    for (let i = 0; i < 30; i++) s.tick(zoom, DT);
    expect(s.getState().player.genau).toBe(0);
    // Mit gehaltener Taste kein Flackern, auch wenn sich die Ausdauer erholt.
    s.tick(cmd({ aim: true }), DT);
    for (let i = 0; i < 60 * 8; i++) s.tick(zoom, DT);
    expect(s.getState().player.genau).toBe(0);
    // Nach dem Loslassen geht es wieder.
    s.tick(cmd({ aim: true }), DT);
    for (let i = 0; i < 30; i++) s.tick(zoom, DT);
    expect(s.getState().player.genau).toBe(1);
  });

  it("Sprint beendet Luft und Zoom", () => {
    const s = sim({ schwanken: true });
    const beides = cmd({
      aim: true,
      luftAnhalten: true,
      genauHinschauen: true,
    });
    for (let i = 0; i < 20; i++) s.tick(beides, DT);
    expect(s.getState().player.luftAnhalten).toBe(true);
    s.tick(cmd({ aim: true, sprint: true, luftAnhalten: true }, 1), DT);
    expect(s.getState().player.luftAnhalten).toBe(false);
  });
});
