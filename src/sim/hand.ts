// Waffenwechsel (HL-12): welche Hand nach einem Wechselwunsch in der Hand ist.
// Reine Logik, deterministisch (goldene Regel); Ziehen, Nachlade-Abbruch und
// Ereignis verdrahtet `src/sim/index.ts`.
import type { Hand } from "../data/mann";

/** Direkte Wahl (Tasten 1/2/3) oder ein Schritt mit dem Mausrad. */
export type Wechsel = Hand | "weiter" | "zurueck";

/** Reihenfolge der Hände: Lang → Neben → Nahkampf (Tasten 1/2/3). */
const REIHENFOLGE: readonly Hand[] = ["langwaffe", "nebenwaffe", "nahkampf"];

/** Die erste belegte Hand in der Reihenfolge; nichts belegt → Nahkampf. */
export function startHand(belegt: readonly Hand[]): Hand {
  return REIHENFOLGE.find((h) => belegt.includes(h)) ?? "nahkampf";
}

/**
 * Die Hand nach dem Wechsel `w`: Direkte Wahl eines unbelegten Platzes bleibt
 * bei `aktuell`. Das Rad überspringt leere Plätze und läuft rundherum; ist
 * nur ein Platz belegt, bleibt es bei `aktuell`.
 */
export function waehleHand(
  aktuell: Hand,
  belegt: readonly Hand[],
  w: Wechsel,
): Hand {
  if (w !== "weiter" && w !== "zurueck") {
    return belegt.includes(w) ? w : aktuell;
  }
  const n = REIHENFOLGE.length;
  const schritt = w === "weiter" ? 1 : -1;
  const start = REIHENFOLGE.indexOf(aktuell);
  for (let i = 1; i < n; i += 1) {
    const kandidat = REIHENFOLGE[(start + schritt * i + n * n) % n];
    if (kandidat !== undefined && belegt.includes(kandidat)) {
      return kandidat;
    }
  }
  return aktuell;
}
