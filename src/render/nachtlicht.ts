// Nachtlicht (HL-02, design.md §5): alle Licht-, Nebel- und Tönungswerte der
// Nacht an einer Stelle — reine Zahlen ohne Babylon-Import, damit die
// Lesbarkeits-Regeln („Ziele auf 40 m erkennbar") testbar sind.
//
// Leitlinie: Nacht, aber hell genug zum Zielen (Spieltest 8. September).
// Der Hemisphären-Himmel ist der globale Boden, der Mond gibt den Kanten
// Richtung, die Laternen (`meta.lichter`) sind warme Akzente. Kein Licht
// wirft Schatten (design.md §13 erlaubt höchstens eines; das bleibt für die
// Leuchtrakete frei) — auch das Mündungslicht (HL-03) nicht.

import type { Lichtstimmung } from "../data/sektor";

export type Rgb = readonly [number, number, number];

export const NACHT = {
  /** Nachthimmel = Nebelfarbe, nie reines Schwarz. */
  himmel: [0.08, 0.09, 0.14] as Rgb,
  /** Linearer Nebel: vor `nebelStart` volle Sicht, ab `nebelEnde` keine. */
  nebelStart: 40,
  nebelEnde: 110,

  /** Hemisphären-Licht: der Ambient-Boden der ganzen Szene. */
  himmelIntensitaet: 1.05,
  himmelFarbe: [0.6, 0.66, 0.82] as Rgb,
  himmelBodenFarbe: [0.3, 0.32, 0.38] as Rgb,

  /** Mond: schwaches Richtungslicht für Kanten, wirft keinen Schatten. */
  mondIntensitaet: 0.5,
  mondFarbe: [0.6, 0.65, 0.82] as Rgb,

  /** Laternen (Punktlichter aus `meta.lichter`): warmer Akzent. */
  laterneIntensitaet: 2.4,
  laterneReichweite: 15,
  laterneFarbe: [1, 0.7, 0.4] as Rgb,

  /**
   * Lichter je Material. Babylons StandardMaterial nimmt sonst nur die ersten
   * 4 Lichter der Szene (Himmel, Mond, zwei Laternen) — die übrigen Laternen
   * würden nichts beleuchten. 9 = Himmel + Mond + bis zu 6 Laternen +
   * Mündungslicht (HL-03, `effekte-szene.ts`).
   */
  lichterJeMaterial: 9,

  /** Boden-Ton des Niemandslands (Bezug für den Gegner-Kontrast). */
  niemandslandBoden: [0.21, 0.19, 0.16] as Rgb,

  /**
   * Gegner-Tönung je Klasse: heller und kühler als der erdige Boden, damit
   * die Silhouette nachts vor dem Niemandsland steht.
   */
  gegnerFeldgrau: [0.44, 0.48, 0.47] as Rgb,
  gegnerLaeufer: [0.62, 0.56, 0.38] as Rgb,
  gegnerBrocken: [0.3, 0.32, 0.4] as Rgb,
} as const;

/**
 * Nebelende einer Lichtstimmung (HL-08): `NACHT.nebelEnde` × Faktor. Der
 * Nebelbeginn bleibt in jeder Stimmung `NACHT.nebelStart`.
 */
export function nebelEndeFuer(l: Lichtstimmung): number {
  return NACHT.nebelEnde * l.nebelEnde;
}

/**
 * Anteil der Eigenfarbe, der nach dem linearen Nebel übrig bleibt:
 * 1 vor `nebelStart`, 0 ab `nebelEnde`, linear dazwischen. `nebelEnde`
 * vorgebbar für die Lichtstimmung (HL-08, `nebelEndeFuer`).
 */
export function sichtAnteil(
  distanz: number,
  nebelEnde: number = NACHT.nebelEnde,
): number {
  const { nebelStart } = NACHT;
  if (distanz <= nebelStart) {
    return 1;
  }
  if (distanz >= nebelEnde) {
    return 0;
  }
  return (nebelEnde - distanz) / (nebelEnde - nebelStart);
}
