import { describe, expect, it } from "vitest";
import { TREFFER_KOERPER } from "../src/data/trefferkoerper";
import { TREFFER_HALTUNGEN } from "../src/data/trefferkoerper-typen";
import {
  HALTUNG_POSE,
  kopfMitteGehen,
  trefferKoerperAusModell,
  ZOMBIE_ARTEN,
} from "./zombie-modelle";

describe("Trefferkörper aus den Modellen (HL-33)", () => {
  it("eingecheckte Werte passen zu den Modellen", () => {
    for (const art of ZOMBIE_ARTEN) {
      for (const h of TREFFER_HALTUNGEN) {
        const { anim, t } = HALTUNG_POSE[h];
        expect(
          TREFFER_KOERPER[art][h],
          `${art}/${h} neu erzeugen: npm run assets:trefferkoerper`,
        ).toEqual(trefferKoerperAusModell(art, anim, t));
      }
    }
  });

  it.each(ZOMBIE_ARTEN)(
    "%s: ein Kopf, ein Rumpf, je zwei Kapseln für Arme und Beine",
    (art) => {
      for (const h of TREFFER_HALTUNGEN) {
        const glieder = TREFFER_KOERPER[art][h].map((k) => k.g);
        expect(glieder.filter((g) => g === "kopf")).toHaveLength(1);
        expect(glieder.filter((g) => g === "rumpf")).toHaveLength(1);
        for (const g of ["armL", "armR", "beinL", "beinR"] as const) {
          expect(glieder.filter((x) => x === g)).toHaveLength(2);
        }
      }
    },
  );

  it.each(ZOMBIE_ARTEN)(
    "%s: Kopfkapsel sitzt beim Gehen um die Kopfmitte des Modells",
    (art) => {
      const kopf = TREFFER_KOERPER[art].gehen.find((k) => k.g === "kopf");
      const mitte = kopfMitteGehen(art, 0);
      const y = ((kopf?.a[1] ?? 0) + (kopf?.b[1] ?? 0)) / 2;
      expect(Math.abs(y - mitte.y)).toBeLessThan(0.06);
    },
  );

  it.each(ZOMBIE_ARTEN)("%s: Füße am Boden, Kopf oben", (art) => {
    const ks = TREFFER_KOERPER[art].gehen;
    const tiefste = Math.min(
      ...ks.flatMap((k) => [k.a[1] - k.r, k.b[1] - k.r]),
    );
    expect(tiefste).toBeGreaterThan(-0.05);
    expect(tiefste).toBeLessThan(0.15);
    const kopf = ks.find((k) => k.g === "kopf");
    expect(Math.max(kopf?.a[1] ?? 0, kopf?.b[1] ?? 0)).toBeGreaterThan(1.6);
  });
});
