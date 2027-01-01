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
    expect(k.abgleichen(s(10, 0.8))).toEqual([]);
    const schritte = k.abgleichen(s(20, 2.6));
    expect(schritte.map((x) => x.gruppe)).toContain("spieler-schritte");
    expect(schritte[0]?.pegel).toBeLessThan(0.18);
    expect(k.abgleichen(s(20, 2.6))).toEqual([]);
    expect(k.abgleichen(s(21, 2.6, 85)).map((x) => x.gruppe)).toContain(
      "spieler-getroffen",
    );
    expect(k.abgleichen(s(22, 10, 85))).toEqual([]);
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
  it("geht unregelmäßig, sprintet schneller als er geht, nie öfter als bisher", () => {
    // Fester Pseudozufall, damit der Test immer gleich läuft.
    let r = 7;
    const zufall = () => (r = (r * 48271) % 2147483647) / 2147483647;
    function abstaende(tempo: number) {
      const k = erzeugeSzenenklang(zufall);
      const ticks: number[] = [];
      for (let i = 0; i <= 1800; i++)
        if (k.abgleichen(s(i, (i * tempo) / 60)).length) ticks.push(i);
      return ticks.slice(1).map((t, i) => t - ticks[i]!);
    }
    const mittel = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
    const gehen = abstaende(4.5);
    const sprint = abstaende(7);
    for (const l of [gehen, sprint]) {
      expect(Math.min(...l)).toBeGreaterThanOrEqual(18);
      expect(new Set(l).size).toBeGreaterThan(3);
    }
    expect(mittel(gehen)).toBeGreaterThan(mittel(sprint) + 3);
  });
  it("Luft anhalten: ein Atemzug beim Beginn, Ausatmen erst beim Loslassen", () => {
    const k = erzeugeSzenenklang(() => 0.5);
    const luft = (tick: number, luftAnhalten: boolean): SimState => {
      const z = s(tick, 0);
      return { ...z, player: { ...z.player, luftAnhalten } };
    };
    k.abgleichen(luft(0, false));
    const ein = k.abgleichen(luft(1, true));
    expect(ein.map((x) => x.gruppe)).toEqual(["luft-anhalten"]);
    // Das Ausatmen der Aufnahme beginnt bei 1,0 s: nicht mit abspielen.
    expect(ein[0]!.ausschnitt!.ab + ein[0]!.ausschnitt!.dauer).toBeLessThan(1);
    for (let i = 2; i < 60; i++)
      expect(k.abgleichen(luft(i, true))).toEqual([]);
    const aus = k.abgleichen(luft(60, false));
    expect(aus.map((x) => x.gruppe)).toEqual(["luft-anhalten"]);
    expect(aus[0]!.ausschnitt!.ab).toBeGreaterThanOrEqual(0.9);
    expect(k.abgleichen(luft(61, false))).toEqual([]);
    // Nur angetippt: kein Ausatmen hinterher.
    k.abgleichen(luft(62, true));
    expect(k.abgleichen(luft(64, false))).toEqual([]);
  });
  it("Luft anhalten bis zum Ende (HL-65): lange still, leer nur das Keuchen", () => {
    const k = erzeugeSzenenklang(() => 0.5);
    const luft = (tick: number, luftAnhalten: boolean, leer = false) => {
      const z = s(tick, 0);
      const ausdauer = { anteil: leer ? 0 : 0.5, erschoepft: leer };
      return { ...z, player: { ...z.player, luftAnhalten, ausdauer } };
    };
    k.abgleichen(luft(0, false));
    expect(k.abgleichen(luft(1, true))).toHaveLength(1);
    for (let i = 2; i < 60 * 9; i++)
      expect(k.abgleichen(luft(i, true))).toEqual([]);
    const ende = k.abgleichen(luft(540, false, true));
    expect(ende.map((x) => x.gruppe)).toEqual(["spieler-atmen"]);
    expect(k.abgleichen(luft(541, false, true))).toEqual([]);
  });
  it("Klettern erklingt einmal, Jagen löst kein Stoßsignal aus", () => {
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
      "tote-klettern",
    ]);
    expect(k.abgleichen({ ...naechst, tick: 2 })).toEqual([]);
  });
});

it("Draht rasselt je besetzter Zone, auch in der Ferne", () => {
  const sim = createSim(1);
  sim.spawnEnemy("schlurfer", { x: 30, y: 0, z: 30 });
  const k = erzeugeSzenenklang();
  const st = {
    ...s(0, 0),
    stellung: {
      ...grund.stellung,
      drahtZonen: [{ minX: 29, maxX: 31, minZ: 29, maxZ: 31 }],
    },
  };
  k.abgleichen(st);
  const e = { ...sim.getState().enemies[0]!, drinnen: false };
  const bild = { ...st, tick: 1, enemies: [e, e] };
  expect(k.abgleichen(bild).map((x) => x.gruppe)).toEqual(["stacheldraht"]);
  expect(k.abgleichen({ ...bild, tick: 2 })).toEqual([]);
  expect(k.abgleichen({ ...st, tick: 3 })).toEqual([]);
});
