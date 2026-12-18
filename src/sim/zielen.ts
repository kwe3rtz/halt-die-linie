// Zielen über Kimme und Korn (HL-39). Reine Logik, deterministisch (goldene
// Regel): Zeit nur als `dt`. Verdrahtung (Sprint, Nachladen, Wechsel, Streuung,
// Tempo) macht `src/sim/index.ts`, Sichtfeld und Waffenlage die Darstellung.
import type { Hand } from "../data/mann";

/** Ein- und Ausblenden des Zielens, s [C]. */
export const ZIELEN_BLEND_S = 0.2;
/** Faktor auf die Streuung bei vollem Zielen [C]. */
export const ZIEL_STREUUNG = 0.4;
/** Faktor auf das Gehtempo bei vollem Zielen [C]. */
export const ZIEL_TEMPO = 0.6;
/**
 * Halber Streukegel (rad) je Einheit `handling.streuung` aus der Hüfte [C].
 * 0 = die Schüsse sind heute punktgenau (`streuung` wird sonst nirgends
 * gelesen); der Wert gehört zum Balancing und ändert das Spiel für alle
 * Waffen, deshalb steht er bewusst auf 0, bis Maximilian ihn freigibt.
 */
export const STREUKEGEL_RAD = 0;

/** Sichtfeld-Abzug beim Zielen je Waffe (Anteil, 0..1) [C]. */
const SICHTFELD_MINUS: Readonly<Record<string, number>> = {
  "langgewehr-m98": 0.25,
  "pistole-p08": 0.15,
};

export function sichtfeldMinus(waffeId: string): number {
  return SICHTFELD_MINUS[waffeId] ?? 0;
}

/**
 * Zielen geht nur mit einer Schusswaffe in der Hand. Ausnahme: Pistole und
 * Dolch zugleich (HL-23) – dort sticht die rechte Taste weiter.
 */
export function kannZielen(
  hand: Hand,
  schusswaffeInHand: boolean,
  nebenMitDolch: boolean,
): boolean {
  if (!schusswaffeInHand || hand === "nahkampf") return false;
  return !(hand === "nebenwaffe" && nebenMitDolch);
}

export interface ZielState {
  /** Zielen ist gewünscht und möglich (Halten oder Umschalten). */
  an: boolean;
  /** Rechte Taste im Tick davor (für die Flanke beim Umschalten). */
  aimPrev: boolean;
}

export function createZielState(): ZielState {
  return { an: false, aimPrev: false };
}

/**
 * Ein Tick: Halten → Zielen, solange die Taste gedrückt ist; Umschalten →
 * jeder neue Druck wechselt. `abbruch` (Sprint, Nachladen, Waffenwechsel, Tod)
 * und `kann = false` beenden das Zielen.
 */
export function aktualisiereZielen(
  z: ZielState,
  p: { aim: boolean; umschalten: boolean; kann: boolean; abbruch: boolean },
): boolean {
  const flanke = p.aim && !z.aimPrev;
  z.aimPrev = p.aim;
  if (!p.kann || p.abbruch) {
    z.an = false;
  } else if (p.umschalten) {
    if (flanke) z.an = !z.an;
  } else {
    z.an = p.aim;
  }
  return z.an;
}

/** Blende 0..1 in `ZIELEN_BLEND_S` zum Ziel hin. */
export function blendeZielen(blend: number, an: boolean, dt: number): number {
  const schritt = dt / ZIELEN_BLEND_S;
  return Math.max(0, Math.min(1, blend + (an ? schritt : -schritt)));
}

/** Halber Streukegel (rad) bei der Blende `blend`. */
export function streuKegel(
  streuung: number,
  blend: number,
  je: number = STREUKEGEL_RAD,
): number {
  return je * streuung * (1 - blend * (1 - ZIEL_STREUUNG));
}

/** Tempofaktor beim Zielen. */
export function tempoMitZielen(blend: number): number {
  return 1 - blend * (1 - ZIEL_TEMPO);
}
