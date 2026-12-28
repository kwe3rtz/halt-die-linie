// HL-50: Die Toten klettern dem Spieler auf die Traversen und ins Vorfeld nach.
import { describe, expect, it } from "vitest";
import { abschnitt, sektorGreybox } from "../data/sektor";
import { KLETTERN_S } from "../data/wirtschaft";
import { STREIF_GEDULD_S } from "../data/wahrnehmung";
import { createSim, type InputCommand, type Sim } from "./index";
import { ortVon, waehleAufstieg, type TraversenKontext } from "./traverse";

const DT = 1 / 60;
const meta = sektorGreybox.meta;
const wege: TraversenKontext = {
  traversen: meta.traversen!,
  vorderkante: meta.vorderkante!,
};
const T2 = meta.traversen![1]!;
const OBEN = {
  x: (T2.flaeche.minX + T2.flaeche.maxX) / 2,
  y: T2.oben + 0.05,
  z: (T2.flaeche.minZ + T2.flaeche.maxZ) / 2,
};

const RUHE: InputCommand = {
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

/** Ein Toter klettert über das offene Segment 2 in den Graben. */
function mitTotemImGraben(): Sim {
  const s = createSim(1, sektorGreybox, { abschnitt });
  s._setUnverwundbar(true);
  s._setSpielerPos({ x: -5.5, y: -2.6, z: 19 });
  s._setSegmentHp(1, 0);
  const n = meta.nischen[1]!;
  s.spawnEnemy("schlurfer", { ...n.kletterPunkt, y: 0.05 }, 1);
  for (let i = 0; i < 60 * 8 && !toter(s).drinnen; i += 1) s.tick(RUHE, DT);
  expect(toter(s).drinnen).toBe(true);
  return s;
}
const toter = (s: Sim) => s.getState().enemies[0]!;

describe("ortVon (HL-50)", () => {
  it("Graben, Traverse samt Krone davor, Nischen-Krone, Vorfeld", () => {
    expect(ortVon({ x: -5.5, y: -2.66, z: 19 }, wege)).toBe("graben");
    expect(ortVon({ x: -5.5, y: -0.8, z: 24.8 }, wege)).toBe("graben");
    expect(ortVon({ x: -5.5, y: 0.58, z: 25.8 }, wege)).toBe("graben");
    expect(ortVon(OBEN, wege)).toBe(1);
    expect(ortVon({ ...OBEN, y: 0.58, z: 24.2 }, wege)).toBe(1);
    expect(ortVon({ x: -5.5, y: 0, z: 30 }, wege)).toBe("feld");
    expect(ortVon({ x: -20, y: -0.4, z: 44 }, wege)).toBe("feld");
  });

  it("waehleAufstieg nimmt die nächste Stelle, statt einer besetzten die daneben", () => {
    const waehle = (hier: string, x: number, z: number, besetzt: number) =>
      waehleAufstieg(
        wege,
        meta.navGraph,
        hier,
        { x, y: -2.66, z },
        1,
        OBEN,
        (_, s) => s === besetzt,
      );
    // Aus der Nische daneben die Flanke, im Durchgang dahinter eine der beiden
    // hinteren Stellen.
    expect(waehle("rl-b-w0", -3, 18.6, -1)).toEqual({
      traverse: 1,
      stelle: 0,
      wohin: 1,
    });
    expect(waehle("rl-b", 2.4, 16.2, -1)!.stelle).toBe(3);
    expect(waehle("rl-b", 2.4, 16.2, 3)!.stelle).toBe(2);
  });
});

describe("Klettern auf die Traverse (HL-50)", () => {
  it("er klettert dem Spieler in 1,5 s nach, ist dabei verwundbar und schlägt oben zu", () => {
    const s = mitTotemImGraben();
    s._setSpielerPos(OBEN);
    let kletterTicks = 0;
    let oben = false;
    for (let i = 0; i < 60 * 25 && !oben; i += 1) {
      s.tick(RUHE, DT);
      const e = toter(s);
      if (e.zustand === "klettern") {
        kletterTicks += 1;
        if (kletterTicks === 45) {
          const hp = e.hp;
          s._schadeGegner(e.id, 10);
          expect(toter(s).hp).toBe(hp - 10);
        }
      } else if (kletterTicks > 0) oben = true;
    }
    expect(oben).toBe(true);
    expect(Math.abs(kletterTicks - KLETTERN_S / DT)).toBeLessThanOrEqual(1);
    expect(toter(s).pos.y).toBeCloseTo(T2.oben, 1);
    s._setUnverwundbar(false);
    for (let i = 0; i < 60 * 6; i += 1) s.tick(RUHE, DT);
    expect(s.getState().player.hp).toBeLessThan(100);
  });

  it("springt der Spieler wieder hinunter, lässt er sich hinterherfallen", () => {
    const s = mitTotemImGraben();
    s._setSpielerPos(OBEN);
    for (let i = 0; i < 60 * 25 && toter(s).pos.y < 0.2; i += 1) {
      s.tick(RUHE, DT);
    }
    expect(toter(s).pos.y).toBeGreaterThan(0.2);
    s._setSpielerPos({ x: -5.5, y: -2.6, z: 19 });
    s._setUnverwundbar(false);
    for (let i = 0; i < 60 * 8; i += 1) s.tick(RUHE, DT);
    expect(toter(s).pos.y).toBeLessThan(-2);
    expect(s.getState().player.hp).toBeLessThan(100);
  });

  it("ein stiller Spieler im Vorfeld ist nicht sicher: Er kommt über eine Traverse heraus", () => {
    const s = mitTotemImGraben();
    s._setSpielerPos({ x: -31, y: 0.05, z: 35 });
    s._setUnverwundbar(false);
    let getroffen = false;
    for (let i = 0; i < 60 * (STREIF_GEDULD_S + 60) && !getroffen; i += 1) {
      s.tick(RUHE, DT);
      getroffen = s.getState().player.hp < 100;
    }
    expect(getroffen).toBe(true);
    expect(toter(s).drinnen).toBe(false);
  });

  it("gleiche Eingaben → gleicher Verlauf", () => {
    const lauf = () => {
      const s = mitTotemImGraben();
      s._setSpielerPos(OBEN);
      for (let i = 0; i < 60 * 12; i += 1) s.tick(RUHE, DT);
      return s.getState();
    };
    expect(lauf()).toEqual(lauf());
  });
});
