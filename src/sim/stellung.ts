// Stellungs-Upgrades im Einsatz (HL-14, design.md §11): Stacheldraht vor der
// Brüstung und Leuchtraketen. Reine Logik, deterministisch (goldene Regel);
// die Werte kommen über `kampfwerte` aus `src/data/upgrades.ts`.
import type { Vec3 } from "./math";
import type { DrahtZone, NischeDef } from "./sektor";

export interface DrahtWerte {
  /** Tempo-Faktor der Toten im Draht (1 = kein Draht). */
  tempoFaktor: number;
  /** Schaden je Sekunde im Draht (0 = kein Draht). */
  schadenProS: number;
}

export const KEIN_DRAHT: DrahtWerte = Object.freeze({
  tempoFaktor: 1,
  schadenProS: 0,
});

/** Liegt `pos` (waagerecht) in einer Drahtzone? */
export function inZone(z: DrahtZone, pos: Vec3): boolean {
  return (
    pos.x >= z.minX && pos.x <= z.maxX && pos.z >= z.minZ && pos.z <= z.maxZ
  );
}

/** Die Drahtzonen der Nischen; leer ohne Draht oder ohne Zonen in den Daten. */
export function drahtZonen(
  nischen: readonly NischeDef[],
  draht: DrahtWerte,
): readonly DrahtZone[] {
  if (draht.schadenProS <= 0 && draht.tempoFaktor >= 1) {
    return [];
  }
  return nischen.flatMap((n) => (n.drahtZone ? [n.drahtZone] : []));
}

/** Steht `pos` im Draht? */
export function imDraht(zonen: readonly DrahtZone[], pos: Vec3): boolean {
  return zonen.some((z) => inZone(z, pos));
}

/** Die Wirkung des Drahts auf einen Toten an `pos` (außerhalb: keine). */
export function drahtWirkung(
  zonen: readonly DrahtZone[],
  draht: DrahtWerte,
  pos: Vec3,
): DrahtWerte {
  return imDraht(zonen, pos) ? draht : KEIN_DRAHT;
}

export interface LeuchtState {
  /** Raketen je Etappe (0 = Upgrade nicht gekauft). */
  jeEtappe: number;
  /** Raketen übrig in dieser Etappe. */
  uebrig: number;
  /** Restbrenndauer der Rakete am Himmel in s; 0 = keine. */
  brennt: number;
  /** Dauer einer Rakete in s. */
  dauer: number;
  /** Wo die laufende Rakete steht (waagerecht); `null` ohne Rakete. */
  pos: Vec3 | null;
}

export function createLeuchtState(
  jeEtappe: number,
  dauer: number,
): LeuchtState {
  return { jeEtappe, uebrig: jeEtappe, brennt: 0, dauer, pos: null };
}

/**
 * G gedrückt: zündet eine Rakete über `ziel`, wenn eine übrig ist und gerade
 * keine brennt (Setzung: ein Doppeldruck verschwendet keine). Liefert `true`,
 * wenn eine Rakete aufsteigt.
 */
export function zuende(s: LeuchtState, ziel: Vec3): boolean {
  if (s.uebrig <= 0 || s.brennt > 0) {
    return false;
  }
  s.uebrig -= 1;
  s.brennt = s.dauer;
  s.pos = { x: ziel.x, y: ziel.y, z: ziel.z };
  return true;
}

/** Die Rakete brennt ab. */
export function brenne(s: LeuchtState, dt: number): void {
  if (s.brennt <= 0) {
    return;
  }
  s.brennt = Math.max(0, s.brennt - dt);
  if (s.brennt === 0) {
    s.pos = null;
  }
}

/** Neue Etappe: wieder volle Raketen (eine brennende brennt weiter). */
export function fuelleRaketen(s: LeuchtState): void {
  s.uebrig = s.jeEtappe;
}
