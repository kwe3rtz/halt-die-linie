import { describe, expect, it } from "vitest";
import { langgewehrM98, pistoleP08 } from "../data/waffen";
import type { WeaponDef } from "../data/schema";
import type { Zone } from "../data/treffer";
import { vec3 } from "./math";
import {
  durchschlagsKette,
  seitlicherAbstand,
  zoneDesTreffers,
} from "./durchschlag";

const tank: WeaponDef = {
  ...langgewehrM98,
  id: "tank-test",
  basisSchaden: 200,
  durchschlag: 300,
  durchschlagZiele: 3,
};

function ziele(...zonen: Zone[]) {
  return zonen.map((zone, i) => ({
    enemyId: i + 1,
    zone,
    punkt: vec3(0, 1, 10 + i),
  }));
}

describe("zoneDesTreffers", () => {
  it("Kopf ab Höhe − 0,25", () => {
    expect(zoneDesTreffers(1.55, 0, 0)).toBe("kopf");
    expect(zoneDesTreffers(1.549, 0, 0)).toBe("rumpf");
  });
  it("Bein unter 0,8 m", () => {
    expect(zoneDesTreffers(0.79, 0, 0)).toBe("bein");
    expect(zoneDesTreffers(0.8, 0, 0)).toBe("rumpf");
  });
  it("Arm ab 0,6 × Radius seitlich", () => {
    expect(zoneDesTreffers(1.2, 0, 0.21)).toBe("arm");
    expect(zoneDesTreffers(1.2, 0, 0.2)).toBe("rumpf");
  });
  it("berücksichtigt die Fußhöhe", () => {
    expect(zoneDesTreffers(3.6, 2, 0)).toBe("kopf");
  });
  it("Kopf und Bein gehen vor Arm", () => {
    expect(zoneDesTreffers(1.7, 0, 0.3)).toBe("kopf");
    expect(zoneDesTreffers(0.5, 0, 0.3)).toBe("bein");
  });
});

describe("seitlicherAbstand", () => {
  it("Strahl durch die Achse: 0", () => {
    expect(
      seitlicherAbstand(vec3(0, 1.6, 0), vec3(0, 0, 1), vec3(0, 0, 10)),
    ).toBeCloseTo(0);
  });
  it("um 0,3 m versetzt: 0,3", () => {
    expect(
      seitlicherAbstand(vec3(0.3, 1.6, 0), vec3(0, 0, 1), vec3(0, 0, 10)),
    ).toBeCloseTo(0.3);
  });
  it("ignoriert die Höhe, auch bei geneigtem Strahl", () => {
    const r = vec3(0, -0.1, Math.sqrt(1 - 0.01));
    expect(seitlicherAbstand(vec3(0, 1.6, 0), r, vec3(0, 0, 10))).toBeCloseTo(
      0,
    );
  });
});

describe("durchschlagsKette", () => {
  it("leere Liste → leer", () => {
    expect(durchschlagsKette(langgewehrM98, [])).toEqual([]);
  });
  it("M98 durch den Kopf: zweiter Toter mit 60 % Schaden", () => {
    const k = durchschlagsKette(langgewehrM98, ziele("kopf", "rumpf"));
    expect(k).toHaveLength(2);
    expect(k[0]?.schaden).toBeCloseTo(85 * 2);
    expect(k[1]?.schaden).toBeCloseTo(85 * 0.6);
    expect(k[1]?.enemyId).toBe(2);
  });
  it("M98 durch den Rumpf: Stopp", () => {
    const k = durchschlagsKette(langgewehrM98, ziele("rumpf", "rumpf"));
    expect(k).toHaveLength(1);
    expect(k[0]?.schaden).toBeCloseTo(85);
  });
  it("P08 durch den Arm: weiter", () => {
    expect(durchschlagsKette(pistoleP08, ziele("arm", "rumpf"))).toHaveLength(
      2,
    );
  });
  it("P08 durch den Kopf oder Rumpf: Stopp", () => {
    expect(durchschlagsKette(pistoleP08, ziele("kopf", "rumpf"))).toHaveLength(
      1,
    );
    expect(durchschlagsKette(pistoleP08, ziele("rumpf", "rumpf"))).toHaveLength(
      1,
    );
  });
  it("Tankgewehr: drei Rümpfe getroffen, vierter nicht (300 → 180 → 60)", () => {
    const k = durchschlagsKette(
      tank,
      ziele("rumpf", "rumpf", "rumpf", "rumpf"),
    );
    expect(k.map((t) => t.enemyId)).toEqual([1, 2, 3]);
    expect(k[1]?.schaden).toBeCloseTo(200 * 0.6);
    expect(k[2]?.schaden).toBeCloseTo(200 * 0.2);
  });
  it("Obergrenze: Tankgewehr trifft höchstens 3 Köpfe hintereinander", () => {
    const k = durchschlagsKette(
      tank,
      ziele("kopf", "kopf", "kopf", "kopf", "kopf"),
    );
    expect(k).toHaveLength(3);
  });
  it("Obergrenze: M98 trifft höchstens 2 Tote, auch durch Arme", () => {
    const k = durchschlagsKette(
      langgewehrM98,
      ziele("arm", "arm", "arm", "arm"),
    );
    expect(k).toHaveLength(2);
  });
  it("behält Punkt und Zone", () => {
    const k = durchschlagsKette(langgewehrM98, ziele("kopf"));
    expect(k[0]?.zone).toBe("kopf");
    expect(k[0]?.punkt).toEqual(vec3(0, 1, 10));
  });
});

it("skaliert den P08-Schaden je Ziel zusätzlich zur Restkraft", () => {
  for (const [distanz, faktor] of [
    [22, 1],
    [38.5, 0.75],
    [55, 0.5],
  ] as const) {
    const k = durchschlagsKette(
      pistoleP08,
      ziele("arm", "rumpf").map((t, i) => ({
        ...t,
        distanz: i === 0 ? 10 : distanz,
      })),
    );
    expect(k[0]?.schaden).toBe(34);
    expect(k[1]?.schaden).toBeCloseTo(((34 * 5) / 35) * faktor);
  }
});
