import { describe, expect, it } from "vitest";
import { createSim, type SimState } from "../sim";
import { erzeugeSzenenklang } from "./szenenklang";

const grund = createSim(1).getState();
const s = (tick: number, x: number, hp = 100): SimState => ({
  ...grund,
  tick,
  player: { ...grund.player, hp, onGround: true, pos: { x, y: 0, z: 0 } },
});
describe("HL-47: Geräusche aus sichtbarem Spielzustand", () => {
  it("macht echte Schritte und HP-Verlust hörbar, nicht stehende Frames oder Teleport", () => {
    const k = erzeugeSzenenklang();
    expect(k.abgleichen(s(0, 0))).toEqual([]);
    expect(k.abgleichen(s(1, 0.3))).toEqual([]);
    expect(k.abgleichen(s(2, 0.7)).map((x) => x.gruppe)).toContain(
      "spieler-schritte",
    );
    expect(k.abgleichen(s(2, 0.7))).toEqual([]);
    expect(k.abgleichen(s(3, 0.7, 85)).map((x) => x.gruppe)).toContain(
      "spieler-getroffen",
    );
    expect(k.abgleichen(s(4, 10, 85))).toEqual([]);
    k.zuruecksetzen();
    expect(k.abgleichen(s(0, 0, 100))).toEqual([]);
  });
  it("klettern und jagen werden je Übergang einmal hörbar", () => {
    const sim = createSim(1);
    sim.spawnEnemy("schlurfer", { x: 2, y: 0, z: 0 });
    const state = sim.getState();
    const e = state.enemies[0]!;
    const k = erzeugeSzenenklang();
    const st = {
      ...s(0, 0),
      enemies: [
        { ...e, ki: "schlurfen" as const, zustand: "anmarsch" as const },
      ],
    };
    expect(k.abgleichen(st)).toEqual([]);
    const naechst = {
      ...st,
      tick: 1,
      enemies: [
        {
          ...st.enemies[0]!,
          ki: "jagen" as const,
          zustand: "klettern" as const,
        },
      ],
    };
    expect(k.abgleichen(naechst).map((x) => x.gruppe)).toEqual([
      "tote-schrei",
      "tote-klettern",
    ]);
    expect(k.abgleichen({ ...naechst, tick: 2 })).toEqual([]);
  });
});
