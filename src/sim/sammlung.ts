// Sammlung (HL-74, design.md §10): Sammelstücke, die einmal heimgebracht
// wurden. Sie sind Wertsachen und werden zu Sold; der Eintrag bleibt für immer.
// Rein, ohne Zufall und ohne Zeit (goldene Regel).
import { sammelstueck, type SammelstueckId } from "../data/sammlung";
import type { Fund } from "./funde";

/**
 * Heimkehr: neue Stücke aus dem Brotbeutel anhängen, jedes nur einmal.
 * Nichts Neues → dieselbe Referenz.
 */
export function ergaenzeSammlung(
  sammlung: readonly SammelstueckId[],
  funde: readonly Fund[],
): readonly SammelstueckId[] {
  const alle = new Set(sammlung);
  for (const f of funde) {
    if (f.sammelstueck !== undefined) {
      alle.add(f.sammelstueck);
    }
  }
  return alle.size === sammlung.length ? sammlung : [...alle];
}

/** Aus dem Spielstand: nur bekannte Ids, jede einmal; fehlt (alter Stand) → leer. */
export function bereinigeSammlung(roh: unknown): SammelstueckId[] {
  if (!Array.isArray(roh)) {
    return [];
  }
  const ids = roh.flatMap((x) => sammelstueck(x)?.id ?? []);
  return [...new Set(ids)];
}
