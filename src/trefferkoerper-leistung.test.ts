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

/** Höchstens so viele Vergleichsrechnungen darf ein Schuss kosten. Gemessen am
 * 22.12.2026: 1,5–1,6 in Ruhe, bis 3,0 auf einem stark überlasteten Rechner.
 * Die Grenze schlägt an, wenn ein Schuss rund viermal so teuer wird. */
const GRENZE = 6;

const ANIMS: readonly ZombieAnimation[] = [
  "gehen",
  "rennen",
  "schlagen",
  "klettern",
];

/** Feste Rechenaufgabe als Maßstab für den Rechner (#182): kleine Objekte
 * anlegen und Winkel rechnen, also dieselbe Art Arbeit wie die Trefferprüfung.
 * Sie nutzt keinen Spielcode, damit sie sich nie mit ihm verändert. */
function vergleichsrechnung(): number {
  let summe = 0;
  for (let i = 0; i < 2000; i++) {
    const a = { x: Math.sin(i), y: Math.cos(i), z: i * 0.001 };
    const b = { x: a.y - a.z, y: a.z - a.x, z: a.x - a.y };
    summe += Math.hypot(b.x, b.y, b.z);
  }
  return summe;
}

/** Dauer von `runden` Aufrufen in ms je Aufruf. */
function messe(arbeit: () => unknown, runden: number): number {
  const start = performance.now();
  for (let n = 0; n < runden; n++) arbeit();
  return (performance.now() - start) / runden;
}

describe("Trefferkörper – Leistung (HL-33)", () => {
  it("Leistung: 30 Gegner, ein Schuss bleibt unter der relativen Grenze", () => {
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
        // Auf die Brust einer Reihe, nicht in die Lücke dazwischen: So hängt
        // der Treffer nicht an einem ausgestreckten Arm (HL-55a).
        { x: 0.5, y: 1.2, z: 0 },
        { x: 0, y: 0, z: 1 },
        pistoleP08,
        { gedrueckt: true, flanke: true },
        ziele,
      );
    expect(schuss().gegnerTreffer?.length).toBeGreaterThan(0);
    expect(vergleichsrechnung()).toBeGreaterThan(0);
    messe(schuss, 50);
    messe(vergleichsrechnung, 50);
    // Beides abwechselnd im selben Lauf messen und je den besten Durchgang
    // nehmen: Ein langsamer Prüfrechner bremst dann beide Seiten gleich (#182).
    let jeSchuss = Infinity;
    let jeVergleich = Infinity;
    for (let lauf = 0; lauf < 8; lauf++) {
      jeSchuss = Math.min(jeSchuss, messe(schuss, 60));
      jeVergleich = Math.min(jeVergleich, messe(vergleichsrechnung, 60));
    }
    expect(jeSchuss / jeVergleich).toBeLessThan(GRENZE);
  });
});
