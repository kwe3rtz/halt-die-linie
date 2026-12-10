// Einsatz einer Etappe (HL-05, design.md §4/§6): läuft, bis die Welle bricht
// (`gehalten`) oder der Mann fällt (`gefallen`). Beides ist endgültig — kein
// Respawn, kein Finale, keine Entscheidung mehr in der Sim.
//
// Rein/in-place, kein Babylon, Zeit nur als `dt` (goldene Regel).
import type { WavePhase } from "./wave";

export type EinsatzPhase = "laeuft" | "gehalten" | "gefallen";

export interface EinsatzState {
  phase: EinsatzPhase;
}

/** Kontext, den `updateEinsatz` je Tick bekommt. */
export interface EinsatzKontext {
  wavePhase: WavePhase;
  /** Der Spieler ist tot. */
  spielerTot: boolean;
}

export function createEinsatzState(): EinsatzState {
  return { phase: "laeuft" };
}

/**
 * Schreibt den Einsatz fort. Mutiert `state`. Der Tod geht vor: fallen beide
 * in denselben Tick, gilt `gefallen`.
 */
export function updateEinsatz(state: EinsatzState, ctx: EinsatzKontext): void {
  if (state.phase !== "laeuft") {
    return;
  }
  if (ctx.spielerTot) {
    state.phase = "gefallen";
  } else if (ctx.wavePhase === "gebrochen") {
    state.phase = "gehalten";
  }
}
