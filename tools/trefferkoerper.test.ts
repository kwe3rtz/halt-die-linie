// HL-44: Die Trefferkörper decken die Modelle ab – was man sieht, trifft man.
// Strahlenraster gegen Modell und Kapseln, in Ruhe und über den Lauf-Zyklus,
// von vorn und von der Seite.
import { describe, expect, it } from "vitest";
import { pngAusRgba } from "./glb";
import { ruheStand, vergleiche } from "./silhouette";
import { baueZombie, farbTafelPixel, ZOMBIE_ARTEN } from "./zombie-modelle";
import { gelenkStand } from "../src/sim/zombie-pose";

const { breite, hoehe, rgba } = farbTafelPixel();
const png = pngAusRgba(breite, hoehe, rgba);

describe("Trefferkörper decken die Modelle (HL-44)", () => {
  it.each(ZOMBIE_ARTEN)(
    "%s",
    (art) => {
      const glb = baueZombie(art, png);
      const lauf = art === "laeufer" ? "rennen" : "gehen";
      const staende = [
        ["Ruhe", ruheStand(art)],
        ...[0, 0.25, 0.5, 0.75].map(
          (p) => [`${lauf} ${p}`, gelenkStand(art, lauf, p)] as const,
        ),
      ] as const;
      for (const [name, stand] of staende) {
        for (const ansicht of ["vorn", "seite"] as const) {
          const v = vergleiche(glb, art, stand, ansicht);
          const wo = `${art}, ${name}, ${ansicht}`;
          // Sichtbar, aber nicht treffbar: von vorn (so kommen die Toten) kaum.
          expect(v.nichtTreffbar, wo).toBeLessThan(
            ansicht === "vorn" ? 0.04 : 0.06,
          );
          // Etwas großzügig darf es sein, aber nicht viel.
          expect(v.ohneModell, wo).toBeLessThan(0.12);
        }
      }
    },
    60_000,
  );
});
