// HL-33: Leistung der Trefferprüfung (außerhalb von src/sim, weil sie die Uhr
// braucht). Gemessen wird ein ganzer Schuss wie im Spiel: Hülle, Haltung der
// Toten nahe der Schusslinie, Trefferkörper und Strahltest.
import { describe, expect, it } from "vitest";
import { pistoleP08 } from "./data/waffen";
import { createCollisionWorld } from "./sim/collision";
import { koerperInWelt } from "./sim/trefferkoerper";
import { createWeaponState, fire, type AimTarget } from "./sim/weapon";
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
    const welt = createCollisionWorld({ boxes: [], spawnPoints: [] });
    const ziele: AimTarget[] = Array.from({ length: 30 }, (_, i) => {
      const art = ZOMBIE_ARTEN[i % 3] ?? "schlurfer";
      const pos = { x: (i % 6) - 2.5, y: 0, z: 5 + Math.floor(i / 6) };
      return {
        id: i,
        pos,
        radius: 0.35,
        height: 1.8,
        koerper: () =>
          koerperInWelt(
            kapselnImModell(
              art,
              gelenkStand(art, ANIMS[i % 4] ?? "gehen", i * 0.1),
            ),
            pos,
            Math.PI,
          ),
      };
    });
    const schuss = () =>
      fire(
        createWeaponState(pistoleP08),
        welt,
        { x: 0, y: 1.6, z: 0 },
        { x: 0, y: 0, z: 1 },
        pistoleP08,
        { gedrueckt: true, flanke: true },
        ziele,
      );
    expect(schuss().gegnerTreffer?.length).toBeGreaterThan(0);
    for (let n = 0; n < 50; n++) schuss();
    // Bester von fünf Durchgängen: misst die Rechnung, nicht Störungen auf
    // dem Prüfrechner (Speicherbereinigung, Nachbarn).
    let jeSchuss = Infinity;
    for (let lauf = 0; lauf < 5; lauf++) {
      const runden = 100;
      const start = performance.now();
      for (let n = 0; n < runden; n++) schuss();
      jeSchuss = Math.min(jeSchuss, (performance.now() - start) / runden);
    }
    expect(jeSchuss).toBeLessThan(0.5);
  });
});
