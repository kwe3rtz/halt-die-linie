// HL-33: Leistung der Trefferprüfung (außerhalb von src/sim, weil sie die Uhr
// braucht).
import { describe, expect, it } from "vitest";
import {
  TREFFER_HALTUNGEN,
  type TrefferKoerperArt,
} from "./data/trefferkoerper-typen";
import { koerperInWelt, trefferImKoerper } from "./sim/trefferkoerper";

const ARTEN: readonly TrefferKoerperArt[] = ["schlurfer", "laeufer", "brocken"];
const SUED = { x: 0, z: -1 };

describe("Trefferkörper – Leistung (HL-33)", () => {
  it("Leistung: 30 Gegner, ein Schuss < 0,5 ms", () => {
    const koerper = Array.from({ length: 30 }, (_, i) =>
      koerperInWelt(
        ARTEN[i % 3] ?? "schlurfer",
        TREFFER_HALTUNGEN[i % TREFFER_HALTUNGEN.length] ?? "gehen",
        { x: (i % 6) - 3, y: 0, z: 5 + Math.floor(i / 6) },
        SUED,
      ),
    );
    const o = { x: 0, y: 1.6, z: 0 };
    const d = { x: 0, y: 0, z: 1 };
    const runden = 2000;
    const start = performance.now();
    for (let n = 0; n < runden; n++) {
      for (const ks of koerper) trefferImKoerper(o, d, ks, 120);
    }
    const jeSchuss = (performance.now() - start) / runden;
    expect(jeSchuss).toBeLessThan(0.5);
  });
});
