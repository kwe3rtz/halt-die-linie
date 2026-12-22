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
    const k = erzeugeSzenenklang(() => 0.5);
    expect(k.abgleichen(s(0, 0))).toEqual([]);
    expect(k.abgleichen(s(1, 0.3))).toEqual([]);
    const schritte = k.abgleichen(s(2, 1.1));
    expect(schritte.map((x) => x.gruppe)).toContain("spieler-schritte");
    expect(schritte[0]?.pegel).toBeLessThan(0.18);
    expect(k.abgleichen(s(2, 1.1))).toEqual([]);
    expect(k.abgleichen(s(3, 1.1, 85)).map((x) => x.gruppe)).toContain(
      "spieler-getroffen",
    );
    expect(k.abgleichen(s(4, 10, 85))).toEqual([]);
    k.zuruecksetzen();
    expect(k.abgleichen(s(0, 0, 100))).toEqual([]);
  });
  it("begrenzt auch bei schneller Bewegung die Schrittfolge", () => {
    const k = erzeugeSzenenklang(() => 0.5);
    k.abgleichen(s(0, 0));
    const abstaende: number[] = [];
    let zuletzt = -100;
    for (let i = 1; i <= 120; i++) {
      if (
        k
          .abgleichen(s(i, i * 0.18))
          .some((k) => k.gruppe === "spieler-schritte")
      ) {
        abstaende.push(i - zuletzt);
        zuletzt = i;
      }
    }
    expect(abstaende.length).toBeGreaterThan(1);
    expect(Math.min(...abstaende)).toBeGreaterThanOrEqual(18);
  });
  it("klettern und jagen werden je Übergang einmal hörbar", () => {
    const sim = createSim(1);
    sim.spawnEnemy("schlurfer", { x: 2, y: 0, z: 0 });
    const state = sim.getState();
    const e = state.enemies[0]!;
    const k = erzeugeSzenenklang(() => 0.5);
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
