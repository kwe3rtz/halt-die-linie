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

/** Tempo mit `hand` in der Hand: Gewichts-Faktor × Hand-Faktor (HL-41). */
export function tempoMitHand(gewichtKg: number, hand: Hand): number {
  return tempoFaktor(gewichtKg) * HAND_TEMPO[hand];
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
