import { describe, expect, it } from "vitest";
import { createRng } from "./rng";
import { panzerChance, wuerflePanzerung } from "./panzerung";
import { durchschlagsKette } from "./durchschlag";
import { langgewehrM98 } from "../data/waffen";

const punkt = { x: 0, y: 1, z: 0 };

describe("Panzerung (HL-27b)", () => {
  it("Stahlhelm schluckt Schaden nur in der Kopfzone", () => {
    const panzer = { schluck: 0.6, dicke: 40 };
    const ohne = durchschlagsKette(langgewehrM98, [
      { enemyId: 1, punkt, zone: "kopf" },
    ])[0]!;
    const kopf = durchschlagsKette(langgewehrM98, [
      { enemyId: 1, punkt, zone: "kopf", panzer },
    ])[0]!;
    expect(kopf.schaden).toBeCloseTo(ohne.schaden * 0.4);
    // Rumpf ohne Schutz in dieser Zone: unverändert.
    const rumpf = durchschlagsKette(langgewehrM98, [
      { enemyId: 1, punkt, zone: "rumpf" },
    ])[0]!;
    expect(rumpf.schaden).toBeCloseTo(langgewehrM98.basisSchaden);
  });

  it("Panzerung verbraucht Durchschlagskraft", () => {
    const t = (panzer?: { schluck: number; dicke: number }) =>
      durchschlagsKette(langgewehrM98, [
        { enemyId: 1, punkt, zone: "kopf", panzer },
        { enemyId: 2, punkt, zone: "kopf" },
      ]);
    const frei = t();
    const gepanzert = t({ schluck: 0.6, dicke: 40 });
    expect(frei[1]!.schaden).toBeGreaterThan(gepanzert[1]!.schaden);
    // Dicke 40 + 40 = 80 von 100: Rest 20 → Schaden des Zweiten sinkt auf 20 %.
    expect(gepanzert[1]!.schaden).toBeCloseTo(
      langgewehrM98.basisSchaden * 2 * 0.2,
    );
  });

  it("Anteil gepanzerter Toter steigt mit der Etappe", () => {
    const anteil = (etappe: number) => {
      const rng = createRng(7);
      let n = 0;
      for (let i = 0; i < 4000; i++) if (wuerflePanzerung(rng, etappe)) n++;
      return n / 4000;
    };
    expect(panzerChance(1)).toBeLessThan(panzerChance(5));
    expect(anteil(1)).toBeLessThan(anteil(5));
    expect(anteil(5)).toBeLessThan(anteil(12));
    expect(panzerChance(99)).toBe(0.5);
  });

  it("gleicher Seed → gleiche Panzerung, immer drei Würfe", () => {
    const a = createRng(3);
    const b = createRng(3);
    const x = Array.from({ length: 50 }, () => wuerflePanzerung(a, 4));
    const y = Array.from({ length: 50 }, () => wuerflePanzerung(b, 4));
    expect(x).toEqual(y);
    const c = createRng(3);
    const d = createRng(3);
    wuerflePanzerung(c, 1);
    d.next();
    d.next();
    d.next();
    expect(c.next()).toBe(d.next());
  });

  it("Grabenpanzer erst ab Etappe 3", () => {
    const rng = createRng(11);
    for (let i = 0; i < 2000; i++)
      expect(wuerflePanzerung(rng, 1)?.art).not.toBe("grabenpanzer");
  });
});
