// HL-48: Der Veteran in der echten Sim – zielen, abdrücken, ausweichen.
import { describe, expect, it } from "vitest";
import {
  createSim,
  type InputCommand,
  type LevelData,
  type Sim,
} from "./index";
import { AUSWEICHEN_AB_S } from "../data/veteran";

const DT = 1 / 60;

// Offene Ebene; der Spieler blickt nach +z, der Veteran kommt von dort.
const ebene: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
  enemySpawnPoints: [{ x: 0, y: 0, z: 22 }],
};

function cmd(b: Partial<InputCommand["buttons"]> = {}): InputCommand {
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
      ...b,
    },
  };
}

function mitVeteran(seed = 1): Sim {
  const s = createSim(seed, ebene, {});
  for (let i = 0; i < 60; i++) s.tick(cmd(), DT); // gelandet, Waffe gezogen
  s._veteran();
  return s;
}

/** Zielt (oder nicht) `sekunden` lang und drückt ab; liefert die Ereignisse. */
function zieleUndSchiesse(s: Sim, sekunden: number, aim: boolean) {
  for (let t = 0; t < sekunden; t += DT) s.tick(cmd({ aim }), DT);
  s.tick(cmd({ aim, fire: true }), DT);
  return s.getState().ereignisse.map((e) => e.art);
}

describe("Veteran in der Sim (HL-48)", () => {
  it("lange gezielt: er weicht aus, der Schuss geht vorbei", () => {
    const s = mitVeteran();
    const arten = zieleUndSchiesse(s, AUSWEICHEN_AB_S + 0.3, true);
    expect(arten).toContain("schuss");
    expect(arten).not.toContain("treffer");
    const v = s.getState().enemies[0]!;
    expect(v.veteran).toBe(true);
    expect(v.hp).toBe(v.maxHp);
  });

  it("zu kurz gezielt: getroffen", () => {
    const s = mitVeteran();
    const arten = zieleUndSchiesse(s, 1, true);
    expect(arten).toContain("treffer");
  });

  it("aus der Hüfte nie ausweichen", () => {
    const s = mitVeteran();
    const arten = zieleUndSchiesse(s, AUSWEICHEN_AB_S + 0.3, false);
    expect(arten).toContain("treffer");
  });

  it("gleiche Saat → gleiches Verhalten", () => {
    const lauf = () => {
      const s = mitVeteran(7);
      zieleUndSchiesse(s, AUSWEICHEN_AB_S + 0.3, true);
      for (let i = 0; i < 60; i++) s.tick(cmd(), DT);
      return s.getState().enemies;
    };
    expect(lauf()).toEqual(lauf());
  });
});
