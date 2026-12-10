import { describe, expect, it } from "vitest";
import {
  createEinsatzState,
  updateEinsatz,
  type EinsatzKontext,
} from "./einsatz";
import type { WavePhase } from "./wave";

function ctx(over: Partial<EinsatzKontext> = {}): EinsatzKontext {
  return { wavePhase: "welle", spielerTot: false, ...over };
}

describe("einsatz — laeuft / gehalten / gefallen (HL-05)", () => {
  it("läuft durch Aufbau, Wellen und Pausen", () => {
    const s = createEinsatzState();
    expect(s.phase).toBe("laeuft");
    for (const p of ["aufbau", "welle", "pause", "welle"] as WavePhase[]) {
      updateEinsatz(s, ctx({ wavePhase: p }));
      expect(s.phase).toBe("laeuft");
    }
  });

  it("die Welle bricht → gehalten, endgültig", () => {
    const s = createEinsatzState();
    updateEinsatz(s, ctx({ wavePhase: "gebrochen" }));
    expect(s.phase).toBe("gehalten");
    // Ein späterer Tod ändert das Ergebnis nicht mehr.
    updateEinsatz(s, ctx({ wavePhase: "gebrochen", spielerTot: true }));
    expect(s.phase).toBe("gehalten");
  });

  it("Tod → gefallen, in jeder Wellen-Phase, endgültig", () => {
    for (const p of ["aufbau", "welle", "pause"] as WavePhase[]) {
      const s = createEinsatzState();
      updateEinsatz(s, ctx({ wavePhase: p, spielerTot: true }));
      expect(s.phase).toBe("gefallen");
      updateEinsatz(s, ctx({ wavePhase: "gebrochen", spielerTot: false }));
      expect(s.phase).toBe("gefallen");
    }
  });

  it("Tod und Bruch im selben Tick → gefallen (der Tod geht vor)", () => {
    const s = createEinsatzState();
    updateEinsatz(s, ctx({ wavePhase: "gebrochen", spielerTot: true }));
    expect(s.phase).toBe("gefallen");
  });
});
