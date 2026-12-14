import { describe, expect, it } from "vitest";
import { createSim, type InputCommand, type LevelData } from "./index";
import {
  applyDamage,
  atempause,
  createPlayerCombat,
  DEFAULT_MAX_HP,
} from "./player";

const DT = 1 / 60;

const flatWorld: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 60, y: 1, z: 60 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};

function command(
  parts: Partial<InputCommand["buttons"]> & {
    move?: { x: number; y: number };
  } = {},
): InputCommand {
  const { move, ...buttons } = parts;
  return {
    move: move ?? { x: 0, y: 0 },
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
      ...buttons,
    },
  };
}

describe("player combat — pure helpers", () => {
  it("reduziert HP und tötet bei <= 0", () => {
    const c = createPlayerCombat();
    applyDamage(c, 30);
    expect(c.hp).toBe(70);
    expect(c.tot).toBe(false);

    applyDamage(c, 100, "nahkampf");
    expect(c.hp).toBe(0);
    expect(c.tot).toBe(true);
    expect(c.respawnRest).toBe(0); // HL-05: kein Respawn
  });

  it("ignoriert Schaden im Tod und nicht-positive Mengen", () => {
    const c = createPlayerCombat();
    applyDamage(c, 0);
    applyDamage(c, -5);
    expect(c.hp).toBe(DEFAULT_MAX_HP);

    applyDamage(c, 999);
    expect(c.tot).toBe(true);
    applyDamage(c, 50);
    expect(c.hp).toBe(0);
  });
});

describe("player combat — über die Sim", () => {
  it("Schaden ist im Sim-State sichtbar, Spieler bleibt lebendig und beweglich", () => {
    const sim = createSim(1, flatWorld);
    for (let i = 0; i < 10; i += 1) sim.tick(command(), DT);
    const zVor = sim.getState().player.pos.z;

    sim.applyDamage(40);
    expect(sim.getState().player.hp).toBe(60);
    expect(sim.getState().player.tot).toBe(false);

    for (let i = 0; i < 30; i += 1)
      sim.tick(command({ move: { x: 0, y: 1 } }), DT);
    expect(sim.getState().player.pos.z).toBeGreaterThan(zVor + 0.5);
  });

  it("im Tod: keine Bewegung, kein Feuern; tot bleibt tot (HL-05)", () => {
    const sim = createSim(1, flatWorld);
    for (let i = 0; i < 10; i += 1) sim.tick(command(), DT);

    // ein paar Schuss abgeben, dann sterben
    sim.tick(command({ fire: true }), DT);
    for (let i = 0; i < 80; i += 1) sim.tick(command(), DT);
    const ammoNachSchuss = sim.getState().player.weapon!.imLauf;
    expect(ammoNachSchuss).toBeLessThan(5);

    sim.applyDamage(999);
    expect(sim.getState().player.tot).toBe(true);
    const posTot = { ...sim.getState().player.pos };

    // Bewegungs- und Feuerbefehle im Tod: wirkungslos (kein Ereignis)
    let ereignisseImTod = 0;
    for (let i = 0; i < 60; i += 1) {
      sim.tick(command({ move: { x: 1, y: 1 }, fire: true }), DT);
      ereignisseImTod += sim.getState().ereignisse.length;
    }
    const s = sim.getState();
    expect(s.player.pos.x).toBeCloseTo(posTot.x, 4);
    expect(s.player.pos.z).toBeCloseTo(posTot.z, 4);
    expect(ereignisseImTod).toBe(0);
    expect(s.player.weapon!.imLauf).toBe(ammoNachSchuss);

    // Kein Respawn mehr: auch nach 10 s tot, ohne Countdown, Einsatz gefallen.
    for (let i = 0; i < 10 * 60; i += 1) sim.tick(command(), DT);
    const r = sim.getState();
    expect(r.player.tot).toBe(true);
    expect(r.player.hp).toBe(0);
    expect(r.player.respawnRest).toBe(0);
    expect(r.player.weapon!.imLauf).toBe(ammoNachSchuss);
    expect(r.einsatz.phase).toBe("gefallen");
  });
});

describe("atempause", () => {
  it("atempause: +30 LP, höchstens 100", () => {
    const c = createPlayerCombat();
    c.hp = 64;
    expect(atempause(c)).toEqual({ vorher: 64, nachher: 94 });
    expect(c.hp).toBe(94);
    c.hp = 85;
    expect(atempause(c)).toEqual({ vorher: 85, nachher: 100 });
    expect(c.hp).toBe(100);
    expect(atempause(c)).toEqual({ vorher: 100, nachher: 100 });
  });

  it("atempause: tot bleibt unverändert", () => {
    const c = createPlayerCombat();
    c.hp = 0;
    c.tot = true;
    expect(atempause(c)).toEqual({ vorher: 0, nachher: 0 });
    expect(c.hp).toBe(0);
    expect(c.tot).toBe(true);
  });
});
