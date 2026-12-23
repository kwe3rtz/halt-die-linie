// HL-39: Zielen in der Sim – Rechtsklick, Tempo, Streuung, Abbruch.
import { describe, expect, it } from "vitest";
import {
  createSim,
  type InputCommand,
  type LevelData,
  type Sim,
  type SimOptions,
} from "./index";
import { dirFromYawPitch } from "./math";
import { grabendolch, pistoleP08 } from "../data/waffen";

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

/** Gelandet und mit gezogener Waffe (Ziehzeit vorbei). */
function sim(options: SimOptions = {}): Sim {
  const s = createSim(1, ebene, options);
  for (let i = 0; i < 60; i++) s.tick(cmd(), DT);
  return s;
}

function ticks(s: Sim, c: InputCommand, n: number) {
  for (let i = 0; i < n; i++) s.tick(c, DT);
}

describe("Zielen in der Sim (HL-39)", () => {
  it("rechtsklick mit dem M98 zielt und schlägt nicht", () => {
    const s = sim();
    const arten: string[] = [];
    for (let i = 0; i < 30; i++) {
      s.tick(cmd({ aim: true }), DT);
      arten.push(...s.getState().ereignisse.map((e) => e.art));
    }
    expect(s.getState().player.zielen).toBe(1);
    expect(arten).not.toContain("schlag");
    ticks(s, cmd(), 30);
    expect(s.getState().player.zielen).toBe(0);
  });

  it("rechtsklick mit dem Nahkampf in der Hand schlägt weiter", () => {
    const s = sim();
    s.tick({ ...cmd(), wechsel: "nahkampf" }, DT);
    ticks(s, cmd(), 30);
    s.tick(cmd({ aim: true }), DT);
    expect(s.getState().ereignisse.map((e) => e.art)).toContain("schlag");
    expect(s.getState().player.zielen).toBe(0);
  });

  it("P08 mit Dolch, Schalter an (HL-23): rechtsklick sticht, kein Zielen", () => {
    const s = sim({
      weapon: null,
      nebenwaffe: pistoleP08,
      nahkampf: grabendolch,
      pistoleMitDolch: true,
    });
    expect(s.getState().player.hand).toBe("nebenwaffe");
    s.tick(cmd({ aim: true }), DT);
    expect(s.getState().ereignisse.map((e) => e.art)).toContain("schlag");
    ticks(s, cmd({ aim: true }), 20);
    expect(s.getState().player.zielen).toBe(0);
  });

  it("beim zielen geht man mit 60 % tempo", () => {
    const strecke = (aim: boolean) => {
      const s = sim();
      ticks(s, cmd({ aim }), 15);
      const a = s.getState().player.pos;
      ticks(s, cmd({ aim }, 1), 60);
      const b = s.getState().player.pos;
      return Math.hypot(b.x - a.x, b.z - a.z);
    };
    expect(strecke(true) / strecke(false)).toBeCloseTo(0.6, 2);
  });

  it("halten: nach dem wechsel kein zielen, solange die waffe gezogen wird", () => {
    const s = sim({ nebenwaffe: pistoleP08 });
    ticks(s, cmd({ aim: true }), 15);
    s.tick({ ...cmd({ aim: true }), wechsel: "nebenwaffe" }, DT);
    // P08 zieht 0,3 s: bis dahin bleibt das Bild an der Hüfte.
    ticks(s, cmd({ aim: true }), 16);
    expect(s.getState().player.zielen).toBe(0);
    ticks(s, cmd({ aim: true }), 20);
    expect(s.getState().player.zielen).toBe(1);
  });

  it("gehaltener rechtsklick beim wechsel auf nahkampf schlägt erst nach neuem druck", () => {
    const s = sim();
    ticks(s, cmd({ aim: true }), 15);
    const arten: string[] = [];
    s.tick({ ...cmd({ aim: true }), wechsel: "nahkampf" }, DT);
    for (let i = 0; i < 120; i++) {
      s.tick(cmd({ aim: true }), DT);
      arten.push(...s.getState().ereignisse.map((e) => e.art));
    }
    expect(arten).not.toContain("schlag");
    s.tick(cmd(), DT);
    s.tick(cmd({ aim: true }), DT);
    expect(s.getState().ereignisse.map((e) => e.art)).toContain("schlag");
  });

  it("beim zielen kein sprint (HL-65): die sprinttaste beendet es nicht", () => {
    const s = sim();
    ticks(s, cmd({ aim: true }), 15);
    ticks(s, cmd({ aim: true, sprint: true }, 1), 15);
    expect(s.getState().player.zielen).toBe(1);
    ticks(s, cmd({ sprint: true }, 1), 15);
    expect(s.getState().player.zielen).toBe(0);
  });

  it("umschalten per einstellung: einmal drücken genügt, nachladen beendet", () => {
    const s = sim({ zielModus: "umschalten" });
    s.tick(cmd({ aim: true }), DT);
    ticks(s, cmd(), 15);
    expect(s.getState().player.zielen).toBe(1);
    // Ein Schuss, dann nachladen: raus aus dem Zielen und es bleibt so.
    s.tick(cmd({ fire: true }), DT);
    ticks(s, cmd(), 70);
    s.tick(cmd({ reload: true }), DT);
    ticks(s, cmd(), 200);
    expect(s.getState().player.zielen).toBe(0);
    s.setZielModus("halten");
    ticks(s, cmd({ aim: true }), 15);
    expect(s.getState().player.zielen).toBe(1);
  });

  it("mit streuung weichen schüsse ab, gezielt deutlich weniger", () => {
    const mittel = (aim: boolean) => {
      const s = sim({ streuung: true });
      ticks(s, cmd({ aim }), 15);
      let summe = 0;
      let n = 0;
      for (let i = 0; i < 4000 && n < 40; i++) {
        s.tick(cmd({ aim, fire: i % 2 === 0 }), DT);
        const st = s.getState();
        for (const e of st.ereignisse) {
          if (e.art === "schuss") {
            const d = dirFromYawPitch(st.player.yaw, st.player.pitch);
            const r = e.richtung;
            summe += Math.acos(Math.min(1, d.x * r.x + d.y * r.y + d.z * r.z));
            n++;
          }
        }
        if (st.player.weapon?.imLauf === 0) {
          s.tick(cmd({ reload: true }), DT);
          ticks(s, cmd({ aim }), 120);
        }
      }
      expect(n).toBeGreaterThanOrEqual(20);
      return summe / n;
    };
    const huefte = mittel(false);
    expect(huefte).toBeGreaterThan(0.002);
    expect(mittel(true) / huefte).toBeLessThan(0.6);
  });

  it("ohne streuung (Standard) bleiben schüsse punktgenau", () => {
    const s = sim();
    s.tick(cmd({ fire: true }), DT);
    const st = s.getState();
    const schuss = st.ereignisse.find((e) => e.art === "schuss");
    expect(schuss).toBeDefined();
    if (schuss?.art === "schuss") {
      expect(schuss.richtung).toEqual(
        dirFromYawPitch(st.player.yaw, st.player.pitch),
      );
    }
  });
});
