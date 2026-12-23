// HL-46, HL-65: Schwanken und ruhig zielen (Umschalt) in der Sim.
import { describe, expect, it } from "vitest";
import {
  createSim,
  type InputCommand,
  type LevelData,
  type Sim,
  type SimOptions,
} from "./index";
import { ausdauerWerte } from "./ausdauer";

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

  /** Ticks, bis `ende` gilt (höchstens 30 s). */
  function bis(s: Sim, c: InputCommand, ende: () => boolean): number {
    let n = 0;
    while (!ende() && n++ < 60 * 30) s.tick(c, DT);
    return n;
  }
  const spieler = (s: Sim) => s.getState().player;
  /** Umschalt, wie sie die Eingabe liefert: Sprint und ruhig zielen zugleich. */
  const UMSCHALT = { sprint: true, luftAnhalten: true };

  it("Zielen + Umschalt: Zielpunkt still, Zoom voll, bis die Ausdauer leer ist", () => {
    const takt = ausdauerWerte(8, 1.4, 0.8);
    const s = sim({ schwanken: true, ausdauer: takt });
    const c = cmd({ aim: true, ...UMSCHALT });
    for (let i = 0; i < 15; i++) s.tick(c, DT);
    expect(spieler(s).luftAnhalten).toBe(true);
    expect(spieler(s).genau).toBe(1);
    expect(ausschlag(s, c, 60)).toBe(0);
    const n = 75 + bis(s, c, () => spieler(s).ausdauer.erschoepft);
    // So lange wie ein Sprint mit demselben Gewicht und Upgrade.
    expect(n * DT).toBeCloseTo(takt.sprintS / takt.verbrauchFaktor, 1);
    expect(spieler(s).luftAnhalten).toBe(false);
    // Gehalten: Zoom geht zurück, Ausdauer erholt sich, kein Flackern.
    for (let i = 0; i < 60 * 5; i++) {
      s.tick(c, DT);
      expect(spieler(s).luftAnhalten).toBe(false);
    }
    expect(spieler(s).genau).toBe(0);
    expect(spieler(s).ausdauer.anteil).toBe(1);
    s.tick(cmd({ aim: true }), DT);
    s.tick(c, DT);
    expect(spieler(s).luftAnhalten).toBe(true);
  });

  it("ohne Zielen kostet die Taste im Stand nichts", () => {
    const s = sim({ schwanken: true });
    for (let i = 0; i < 30; i++) s.tick(cmd(UMSCHALT), DT);
    expect(spieler(s).luftAnhalten).toBe(false);
    expect(spieler(s).ausdauer.anteil).toBe(1);
  });

  const tempo = (s: Sim) => Math.hypot(spieler(s).vel.x, spieler(s).vel.z);

  it.each(["halten", "umschalten"] as const)(
    "%s: vom Sprint ins Zielen greift es sofort, danach sprintet er weiter",
    (zielModus) => {
      const s = sim({ schwanken: true, zielModus });
      const lauf = cmd(UMSCHALT, 1);
      const klick = cmd({ aim: true, ...UMSCHALT }, 1);
      const gezielt = zielModus === "halten" ? klick : lauf;
      for (let i = 0; i < 30; i++) s.tick(lauf, DT);
      expect(tempo(s)).toBeCloseTo(7, 5);
      s.tick(klick, DT);
      expect(spieler(s).luftAnhalten).toBe(true);
      for (let i = 0; i < 30; i++) s.tick(gezielt, DT);
      expect(spieler(s).zielen).toBe(1);
      expect(spieler(s).genau).toBe(1);
      // Gehen mit 60 % statt Sprint.
      expect(tempo(s)).toBeCloseTo(4.5 * 0.6, 5);
      // Zielen beenden, Umschalt bleibt gedrückt: Sprint.
      const ende = zielModus === "halten" ? lauf : klick;
      s.tick(ende, DT);
      s.tick(lauf, DT);
      expect(spieler(s).luftAnhalten).toBe(false);
      expect(tempo(s)).toBeCloseTo(7, 5);
    },
  );

  it.each(["halten", "umschalten"] as const)(
    "%s: Nachladen beim ruhigen Zielen im Gehen bricht nicht am Umschalt ab",
    (zielModus) => {
      const s = sim({ schwanken: true, zielModus });
      s.tick(cmd({ aim: true }), DT);
      const halte = { aim: zielModus === "halten", ...UMSCHALT };
      for (let i = 0; i < 20; i++) s.tick(cmd(halte, 1), DT);
      s.tick(cmd({ ...halte, fire: true }, 1), DT);
      for (let i = 0; i < 70; i++) s.tick(cmd(halte, 1), DT);
      const vorher = spieler(s).weapon!.imLauf;
      s.tick(cmd({ ...halte, reload: true }, 1), DT);
      for (let i = 0; i < 20; i++) s.tick(cmd(halte, 1), DT);
      expect(spieler(s).weapon!.reloading).toBe(true);
      expect(spieler(s).luftAnhalten).toBe(false);
      for (let i = 0; i < 200; i++) s.tick(cmd(halte, 1), DT);
      expect(spieler(s).weapon!.imLauf).toBeGreaterThan(vorher);
      // Neu gedrückt bricht der Sprint das Nachladen weiter ab.
      if (zielModus === "umschalten") {
        s.tick(cmd({ fire: true }), DT);
        for (let i = 0; i < 70; i++) s.tick(cmd(), DT);
        s.tick(cmd({ reload: true }), DT);
        s.tick(cmd(), DT);
        expect(spieler(s).weapon!.reloading).toBe(true);
        s.tick(cmd(UMSCHALT, 1), DT);
        expect(spieler(s).weapon!.reloading).toBe(false);
      }
    },
  );
});
