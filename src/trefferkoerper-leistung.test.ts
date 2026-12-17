// HL-33: Leistung der Trefferprüfung (außerhalb von src/sim, weil sie die Uhr
// braucht). Gemessen wird Haltung, Trefferkörper und Strahltest je Schuss.
import { describe, expect, it } from "vitest";
import { koerperInWelt, trefferImKoerper } from "./sim/trefferkoerper";
import {
  gelenkStand,
  kapselnImModell,
  ZOMBIE_ARTEN,
  type ZombieAnimation,
} from "./sim/zombie-pose";

const ANIMS: readonly ZombieAnimation[] = [
  "gehen",
  "rennen",
  "schlagen",
  "klettern",
];

describe("Trefferkörper – Leistung (HL-33)", () => {
  it("Leistung: 30 Gegner, ein Schuss < 0,5 ms", () => {
    const o = { x: 0, y: 1.6, z: 0 };
    const d = { x: 0, y: 0, z: 1 };
    const schuss = (t: number) => {
      for (let i = 0; i < 30; i++) {
        const art = ZOMBIE_ARTEN[i % 3] ?? "schlurfer";
        const stand = gelenkStand(art, ANIMS[i % 4] ?? "gehen", t + i * 0.1);
        const ks = koerperInWelt(
          kapselnImModell(art, stand),
          { x: (i % 6) - 3, y: 0, z: 5 + Math.floor(i / 6) },
          Math.PI,
        );
        trefferImKoerper(o, d, ks, 120);
      }
    };
    for (let n = 0; n < 50; n++) schuss(n * 0.01);
    const runden = 300;
    const start = performance.now();
    for (let n = 0; n < runden; n++) schuss(n * 0.01);
    const jeSchuss = (performance.now() - start) / runden;
    expect(jeSchuss).toBeLessThan(0.5);
  });
});
