// HL-60: Streng drei Plätze – 1 Langwaffe, 2 Pistole, 3 Nahkampf. Die Kombi
// P08 + Dolch (HL-23) gibt es nur mit `pistoleMitDolch` (später ein Perk).
import { describe, expect, it } from "vitest";
import {
  createSim,
  type Hand,
  type InputCommand,
  type LevelData,
  type Sim,
  type SimOptions,
} from "./index";
import { faeuste, grabendolch, grabenspaten, pistoleP08 } from "../data/waffen";

const DT = 1 / 60;

const ebene: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};

function cmd(
  b: Partial<InputCommand["buttons"]> = {},
  wechsel: Hand | null = null,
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
      ...b,
    },
    wechsel,
  };
}

/** M98, P08 und Dolch am Mann; `hand` gewählt und fertig gezogen. */
function sim(hand: Hand, options: SimOptions = {}): Sim {
  const s = createSim(1, ebene, {
    nebenwaffe: pistoleP08,
    nahkampf: grabendolch,
    ...options,
  });
  for (let i = 0; i < 60; i += 1) s.tick(cmd(), DT);
  s.tick(cmd({}, hand), DT);
  for (let i = 0; i < 60; i += 1) s.tick(cmd(), DT);
  return s;
}

/** Hält die Knöpfe `n` Ticks und sammelt die Ereignisse. */
function halte(s: Sim, c: InputCommand, n: number) {
  const alle = [];
  for (let i = 0; i < n; i += 1) {
    s.tick(c, DT);
    alle.push(...s.getState().ereignisse);
  }
  return alle;
}

const arten = (e: readonly { art: string }[]) => e.map((x) => x.art);

describe("Waffenplätze (HL-60)", () => {
  it("taste 2: nur die P08, kein Dolch in der linken Hand", () => {
    const p = sim("nebenwaffe").getState().player;
    expect(p.hand).toBe("nebenwaffe");
    expect(p.weapon?.defId).toBe(pistoleP08.id);
    expect(p.dolchLinks).toBe(false);
  });

  it("P08 mit Dolch im Gepäck: rechtsklick zielt und sticht nicht", () => {
    const s = sim("nebenwaffe");
    const e = halte(s, cmd({ aim: true }), 60);
    expect(arten(e)).not.toContain("schlag");
    expect(s.getState().player.zielen).toBe(1);
    // Auch das Schlag-Kommando (Bots) bewirkt nichts.
    expect(arten(halte(s, cmd({ nahkampf: true }), 30))).not.toContain(
      "schlag",
    );
  });

  it("P08 mit Dolch: linksklick beim Zielen schießt", () => {
    const s = sim("nebenwaffe");
    halte(s, cmd({ aim: true }), 30);
    const e = halte(s, cmd({ aim: true, fire: true }), 1);
    expect(arten(e)).toEqual(["schuss"]);
  });

  it("P08 mit Dolch: gezielt schwankt es, ruhig zielen wirkt (HL-65)", () => {
    const s = sim("nebenwaffe", { schwanken: true });
    halte(s, cmd({ aim: true }), 60);
    const { yaw, pitch } = s.getState().player.schwanken;
    expect(Math.hypot(yaw, pitch)).toBeGreaterThan(0);
    halte(s, cmd({ aim: true, luftAnhalten: true }), 10);
    expect(s.getState().player.luftAnhalten).toBe(true);
  });

  it.each([
    ["Dolch", grabendolch],
    ["Spaten", grabenspaten],
    ["Fäuste", faeuste],
  ])("taste 3 + klick: %s schlägt, links wie rechts", (_name, nahkampf) => {
    for (const knopf of [{ fire: true }, { aim: true }]) {
      const s = sim("nahkampf", { nahkampf });
      expect(s.getState().player.weapon).toBeNull();
      expect(halte(s, cmd(knopf), 1)).toEqual([
        {
          art: "schlag",
          waffe: nahkampf.id,
          ausholenS: nahkampf.ausholenS,
        },
      ]);
      expect(s.getState().player.zielen).toBe(0);
    }
  });

  it("nach dem Zielen auf taste 3: gehaltener rechtsklick sticht erst nach neuem Druck", () => {
    const s = sim("nebenwaffe");
    halte(s, cmd({ aim: true }), 30);
    const e = halte(s, cmd({ aim: true }, "nahkampf"), 1);
    e.push(...halte(s, cmd({ aim: true }), 60));
    expect(arten(e)).not.toContain("schlag");
    halte(s, cmd(), 1);
    expect(arten(halte(s, cmd({ aim: true }), 1))).toContain("schlag");
  });

  it("Schalter an: Dolch links, rechtsklick sticht, linksklick schießt (HL-23)", () => {
    const s = sim("nebenwaffe", { pistoleMitDolch: true });
    expect(s.getState().player.dolchLinks).toBe(true);
    expect(halte(s, cmd({ aim: true }), 1)).toEqual([
      {
        art: "schlag",
        waffe: grabendolch.id,
        ausholenS: grabendolch.ausholenS,
      },
    ]);
    expect(s.getState().player.zielen).toBe(0);
    halte(s, cmd(), 1);
    expect(arten(halte(s, cmd({ fire: true }), 1))).toEqual(["schuss"]);
  });

  it("Schalter an, aber Spaten im Platz: P08 allein, rechtsklick zielt", () => {
    const s = sim("nebenwaffe", {
      nahkampf: grabenspaten,
      pistoleMitDolch: true,
    });
    expect(s.getState().player.dolchLinks).toBe(false);
    expect(arten(halte(s, cmd({ aim: true }), 60))).not.toContain("schlag");
    expect(s.getState().player.zielen).toBe(1);
  });
});
