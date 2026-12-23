// HL-55a: Bewegungen der Toten – Schleifen ohne Sprung, Füße ohne Rutschen,
// nichts im Boden, drei Arten klar verschieden.
import { describe, expect, it } from "vitest";
import * as gegner from "../data/gegner";
import { KRIECH_HOEHE_M } from "../data/kriecher";
import { KLETTERN_S } from "../data/wirtschaft";
import { BASIS_TEMPO } from "./enemies";
import {
  BAU,
  dreheVektor,
  GELENKE,
  gelenkLagen,
  gelenkStand,
  kapselnImModell,
  pose,
  quatAusEuler,
  unterschenkelLaenge,
  ZOMBIE_ANIMATIONEN,
  ZOMBIE_ARTEN,
  ZOMBIE_SCHLEIFE,
  zombieDauer,
  zombieSollTempo,
  type Quat,
  type V3,
  type ZombieAnimation,
  type ZombieArt,
} from "./zombie-pose";

/** Winkel zwischen zwei Drehungen in Grad. */
function abstand(a: Quat, b: Quat): number {
  const cos = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return (2 * Math.acos(Math.min(1, cos)) * 180) / Math.PI;
}

/** Größter Gelenkunterschied (Grad) zweier Posen. */
function unterschied(
  anim: ZombieAnimation,
  a: ZombieArt,
  ta: number,
  b: ZombieArt,
  tb: number,
): number {
  const pa = pose(anim, a, BAU[a], ta);
  const pb = pose(anim, b, BAU[b], tb);
  return Math.max(
    ...GELENKE.map((g) =>
      abstand(
        quatAusEuler(pa.rot[g] ?? [0, 0, 0]),
        quatAusEuler(pb.rot[g] ?? [0, 0, 0]),
      ),
    ),
  );
}

const hoch = (art: ZombieArt, anim: ZombieAnimation, t: number) => {
  const ks = kapselnImModell(
    art,
    gelenkStand(art, anim, t * zombieDauer(art, anim)),
  );
  return {
    unten: Math.min(...ks.map((k) => Math.min(k.a[1], k.b[1]) - k.r)),
    oben: Math.max(...ks.map((k) => Math.max(k.a[1], k.b[1]) + k.r)),
  };
};

describe("Bewegungen der Toten (HL-55a)", () => {
  for (const art of ZOMBIE_ARTEN) {
    for (const anim of ZOMBIE_ANIMATIONEN) {
      if (ZOMBIE_SCHLEIFE[anim]) {
        it(`${art} ${anim}: erstes und letztes Bild sind gleich`, () => {
          expect(unterschied(anim, art, 0, art, 1)).toBeLessThan(0.01);
          const a = pose(anim, art, BAU[art], 0).huefte ?? [0, 0, 0];
          const b = pose(anim, art, BAU[art], 1).huefte ?? [0, 0, 0];
          a.forEach((x, i) => expect(x).toBeCloseTo(b[i] ?? NaN, 6));
        });
      }
      it(`${art} ${anim}: läuft ohne Ruck durch`, () => {
        for (let i = 0; i < 200; i++) {
          expect(
            unterschied(anim, art, i / 200, art, (i + 1) / 200),
          ).toBeLessThan(10);
        }
      });
    }

    it(`${art}: Schlagtakt und Kletterzeit wie in der Sim`, () => {
      expect(zombieDauer(art, "klettern")).toBe(KLETTERN_S);
      expect(zombieDauer(art, "schlagen")).toBe(gegner[art].schlagIntervall);
      expect(zombieDauer(art, "kriechSchlag")).toBe(
        gegner[art].schlagIntervall,
      );
      expect(zombieSollTempo(art, "gehen")).toBeCloseTo(
        BASIS_TEMPO * gegner[art].tempo,
        6,
      );
    });

    it(`${art}: nichts sinkt sichtbar in den Boden`, () => {
      const anims = [
        "schlagen",
        "sterben",
        "sterbenVorn",
        "sterbenKopf",
        art === "laeufer" ? "rennen" : "gehen",
      ] as const;
      for (const anim of anims) {
        for (let i = 0; i <= 40; i++) {
          expect(
            hoch(art, anim, i / 40).unten,
            `${anim} ${i / 40}`,
          ).toBeGreaterThan(-0.06);
        }
      }
    });

    it(`${art}: duckt sich beim Schlagen nicht hinter die Brüstung`, () => {
      for (let i = 0; i < 40; i++) {
        const stand = gelenkStand(art, "schlagen", (i / 40) * 1.1);
        expect(gelenkLagen(art, stand).huefte.ort[1]).toBeGreaterThan(
          BAU[art].hueftHoehe - 0.05,
        );
      }
    });

    it(`${art}: beim Kriechen bleibt der Körper unter der Trefferhöhe`, () => {
      for (let i = 0; i < 40; i++) {
        for (const anim of ["kriechen", "kriechSchlag"] as const) {
          expect(hoch(art, anim, i / 40).oben).toBeLessThan(KRIECH_HOEHE_M);
        }
      }
    });

    it(`${art}: der Standfuß rutscht im Marschtempo kaum`, () => {
      const anim = art === "laeufer" ? "rennen" : "gehen";
      const dauer = zombieDauer(art, anim);
      const soll = zombieSollTempo(art, anim) ?? NaN;
      const us = unterschenkelLaenge(BAU[art]);
      const sohle = (t: number, bein: "unterschenkelL" | "unterschenkelR") => {
        const l = gelenkLagen(art, gelenkStand(art, anim, t))[bein];
        return ([0, 0.14] as const).map((z): V3 => {
          const v = dreheVektor(l.dreh, [0, -us, z]);
          return [l.ort[0] + v[0], l.ort[1] + v[1], l.ort[2] + v[2]];
        });
      };
      let summe = 0;
      let n = 0;
      for (let i = 0; i < 120; i++) {
        const t = (i / 120) * dauer;
        const dt = dauer / 1200;
        // Der tiefste Punkt beider Sohlen trägt; im Flug gibt es keinen.
        let tief = 0.03;
        let v: number | null = null;
        for (const bein of ["unterschenkelL", "unterschenkelR"] as const) {
          const jetzt = sohle(t, bein);
          const danach = sohle(t + dt, bein);
          jetzt.forEach((p, k) => {
            if (p[1] >= tief) return;
            tief = p[1];
            v = (p[2] - (danach[k]?.[2] ?? NaN)) / dt;
          });
        }
        if (v === null) continue;
        summe += Math.abs(v - soll) / soll;
        n++;
      }
      expect(n).toBeGreaterThan(60);
      expect(summe / n).toBeLessThan(0.2);
    });
  }

  it("Schlurfer, Läufer und Brocken bewegen sich klar verschieden", () => {
    const paare = [
      ["schlurfer", "laeufer"],
      ["schlurfer", "brocken"],
      ["laeufer", "brocken"],
    ] as const;
    for (const [a, b] of paare) {
      for (const anim of ["gehen", "schlagen"] as const) {
        const mittel =
          Array.from({ length: 20 }, (_, i) =>
            unterschied(anim, a, i / 20, b, i / 20),
          ).reduce((x, y) => x + y, 0) / 20;
        expect(mittel, `${anim}: ${a} und ${b}`).toBeGreaterThan(12);
      }
    }
  });

  it("der Schlurfer zieht das rechte Bein nach, der Brocken hebt beide", () => {
    const hub = (art: ZombieArt, bein: "unterschenkelL" | "unterschenkelR") => {
      let max = 0;
      for (let i = 0; i < 60; i++) {
        const l = gelenkLagen(
          art,
          gelenkStand(art, "gehen", (i / 60) * zombieDauer(art, "gehen")),
        )[bein];
        max = Math.max(max, l.ort[1]);
      }
      return max;
    };
    expect(hub("schlurfer", "unterschenkelL")).toBeGreaterThan(
      hub("schlurfer", "unterschenkelR") + 0.02,
    );
    expect(hub("brocken", "unterschenkelL")).toBeCloseTo(
      hub("brocken", "unterschenkelR"),
      2,
    );
  });
});
