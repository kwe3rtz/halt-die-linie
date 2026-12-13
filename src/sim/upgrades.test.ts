import { describe, expect, it } from "vitest";
import { UPGRADES } from "../data/upgrades";
import { neuerFortschritt, type Fortschritt } from "./fortschritt";
import {
  kaufe,
  naechsterPreis,
  stufen,
  upgradeDef,
  vollausbau,
} from "./upgrades";

function mitSold(
  sold: number,
  upgrades: Fortschritt["upgrades"] = {},
): Fortschritt {
  return { ...neuerFortschritt(), sold, upgrades };
}

describe("Upgrade-Daten", () => {
  it("upgrades: 10 Stück, 18 Stufen, Summe aller Preise 2.000", () => {
    expect(UPGRADES).toHaveLength(10);
    expect(UPGRADES.reduce((s, u) => s + u.preise.length, 0)).toBe(18);
    expect(UPGRADES.flatMap((u) => u.preise).reduce((s, p) => s + p, 0)).toBe(
      2000,
    );
  });

  it("nur Spitzgeschoss, Ladedrill und Brüstung sind imSpiel", () => {
    expect(UPGRADES.filter((u) => u.imSpiel).map((u) => u.id)).toEqual([
      "spitzgeschoss",
      "ladedrill",
      "bruestung",
    ]);
  });

  it("Preise je Upgrade wie §11", () => {
    expect(upgradeDef("spitzgeschoss").preise).toEqual([50, 120, 220]);
    expect(upgradeDef("bruestung").preise).toEqual([40, 110, 200]);
    expect(upgradeDef("ladedrill").preise).toEqual([90, 190]);
    expect(upgradeDef("pistole").preise).toEqual([40]);
    expect(upgradeDef("grabendolch").preise).toEqual([50]);
    expect(upgradeDef("nahkampfdrill").preise).toEqual([90, 200]);
    expect(upgradeDef("stacheldraht").preise).toEqual([80, 170]);
    expect(upgradeDef("leuchtraketen").preise).toEqual([80]);
    expect(upgradeDef("stahlhelm").preise).toEqual([100]);
    expect(upgradeDef("ausdauer").preise).toEqual([50, 120]);
  });
});

describe("kaufe", () => {
  it("kaufe zieht den Preis ab und hebt die Stufe", () => {
    const f = Object.freeze(mitSold(100));
    const r = kaufe(f, "spitzgeschoss");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.f.sold).toBe(50);
      expect(r.f.upgrades.spitzgeschoss).toBe(1);
    }
    expect(f.sold).toBe(100);
    expect(f.upgrades).toEqual({});
  });

  it("kaufe lehnt ab bei zu wenig Sold und bei Maximalstufe", () => {
    expect(kaufe(mitSold(49), "spitzgeschoss")).toEqual({
      ok: false,
      grund: "zu_wenig_sold",
    });
    expect(kaufe(mitSold(1000, { spitzgeschoss: 3 }), "spitzgeschoss")).toEqual(
      {
        ok: false,
        grund: "maximal",
      },
    );
    const genau = kaufe(mitSold(50), "spitzgeschoss");
    expect(genau.ok).toBe(true);
    if (genau.ok) {
      expect(genau.f.sold).toBe(0);
    }
  });

  it("naechsterPreis: 50 → 120 → 220 → null", () => {
    expect(naechsterPreis(mitSold(0), "spitzgeschoss")).toBe(50);
    expect(
      naechsterPreis(mitSold(0, { spitzgeschoss: 1 }), "spitzgeschoss"),
    ).toBe(120);
    expect(
      naechsterPreis(mitSold(0, { spitzgeschoss: 2 }), "spitzgeschoss"),
    ).toBe(220);
    expect(
      naechsterPreis(mitSold(0, { spitzgeschoss: 3 }), "spitzgeschoss"),
    ).toBeNull();
  });

  it("stufen füllt fehlende mit 0, vollausbau ist die Maximalstufe", () => {
    expect(stufen({ ladedrill: 1 }).ladedrill).toBe(1);
    expect(stufen({}).stahlhelm).toBe(0);
    const v = vollausbau();
    expect(Object.values(v).reduce((s, n) => s + n, 0)).toBe(18);
    expect(v.spitzgeschoss).toBe(3);
  });
});
