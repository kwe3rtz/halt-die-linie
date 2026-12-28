// Gewicht und Tempo-Faktor (HL-11, design.md §7): was der Mann trägt, macht
// ihn langsamer. Zahlen aus `src/data/mann.ts`.
import {
  HAND_TEMPO,
  TEMPO_BASIS,
  TEMPO_JE_KG,
  TEMPO_MAX,
  TEMPO_MIN,
  type Hand,
} from "../data/mann";
import type { WeaponDef } from "../data/schema";
import {
  kopfDef,
  langwaffeDef,
  nahkampfDef,
  nebenwaffeDef,
  type Ausruestung,
} from "./fortschritt";

/** clamp(1,10 − 0,03 × kg, 0,80, 1,10), exakt (die Anzeige rundet). */
export function tempoFaktor(gewichtKg: number): number {
  return Math.min(
    TEMPO_MAX,
    Math.max(TEMPO_MIN, TEMPO_BASIS - TEMPO_JE_KG * gewichtKg),
  );
}

/**
 * Tempo mit `hand` in der Hand: Gewichts-Faktor × Hand-Faktor (HL-41). Eine
 * Waffe mit eigenem `handTempo` (Karabiner, HL-71) geht vor.
 */
export function tempoMitHand(
  gewichtKg: number,
  hand: Hand,
  waffe: Pick<WeaponDef, "handTempo"> | null = null,
): number {
  return tempoFaktor(gewichtKg) * (waffe?.handTempo ?? HAND_TEMPO[hand]);
}

/**
 * Summe der getragenen Ausrüstung in kg. Ein leerer Nahkampf-Platz zählt als
 * Spaten (immer dabei, §8); Funde wiegen wie das Gekaufte (HL-16).
 */
export function gewicht(a: Ausruestung): number {
  return (
    (langwaffeDef(a)?.gewichtKg ?? 0) +
    (nebenwaffeDef(a)?.gewichtKg ?? 0) +
    nahkampfDef(a).gewichtKg +
    (kopfDef(a)?.gewichtKg ?? 0)
  );
}
