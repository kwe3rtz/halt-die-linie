import { describe, expect, it } from "vitest";
import { FLICKEN_HP } from "../data/wirtschaft";
import { lagenAnzahl, sichtbareLagen } from "./sandsack-lagen";

describe("Sandsack-Lagen (HL-06)", () => {
  it("je Segment ceil(maxHp / FLICKEN_HP) Blöcke", () => {
    expect(lagenAnzahl(300)).toBe(Math.ceil(300 / FLICKEN_HP));
    expect(lagenAnzahl(300)).toBe(5);
    expect(lagenAnzahl(0)).toBe(0);
  });

  it("volles Segment zeigt alle, offenes keinen Block", () => {
    expect(sichtbareLagen(5, 300)).toEqual([true, true, true, true, true]);
    expect(sichtbareLagen(5, 0)).toEqual([false, false, false, false, false]);
  });

  it("sichtbar sind ceil(hp / FLICKEN_HP) Blöcke", () => {
    const zaehle = (hp: number) =>
      sichtbareLagen(5, hp).filter((x) => x).length;
    expect(zaehle(299)).toBe(5);
    expect(zaehle(240)).toBe(4);
    expect(zaehle(181)).toBe(4);
    expect(zaehle(60)).toBe(1);
    expect(zaehle(1)).toBe(1);
  });

  it("die Blöcke verschwinden von der Mitte nach außen", () => {
    expect(sichtbareLagen(5, 240)).toEqual([true, true, false, true, true]);
    expect(sichtbareLagen(5, 180)).toEqual([true, false, false, true, true]);
    expect(sichtbareLagen(5, 120)).toEqual([true, false, false, false, true]);
    expect(sichtbareLagen(5, 60)).toEqual([false, false, false, false, true]);
  });

  it("NaN und Überlauf bleiben im Rahmen", () => {
    expect(sichtbareLagen(5, Number.NaN)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(sichtbareLagen(5, 9999).every((x) => x)).toBe(true);
  });
});
