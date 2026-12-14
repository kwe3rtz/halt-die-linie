// Gewicht und Tempo-Faktor (HL-11, design.md §7): was der Mann trägt, macht
// ihn langsamer. Zahlen aus `src/data/mann.ts`.
import { TEMPO_BASIS, TEMPO_JE_KG, TEMPO_MAX, TEMPO_MIN } from "../data/mann";
import { schusswaffen } from "../data/waffen";
import {
  kopfDef,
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
 * Summe der getragenen Ausrüstung in kg. Ein leerer Nahkampf-Platz zählt als
 * Spaten (immer dabei, §8); Fund-Verweise wiegen bis HL-16 nichts.
 */
export function gewicht(a: Ausruestung): number {
  // Nicht über `langwaffeDef`: deren Rückfall auf die Standardwaffe gilt nur
  // für die Sim, ein leerer Platz wiegt nichts.
  const ref = a.langwaffe;
  const lang =
    ref !== null && ref.art === "gekauft"
      ? (schusswaffen.find((w) => w.id === ref.id)?.gewichtKg ?? 0)
      : 0;
  return (
    lang +
    (nebenwaffeDef(a)?.gewichtKg ?? 0) +
    nahkampfDef(a).gewichtKg +
    (kopfDef(a)?.gewichtKg ?? 0)
  );
}
