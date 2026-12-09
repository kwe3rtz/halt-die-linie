// Treffer-Effekte (HL-03, design.md §20 „Feinwerte"): reine Zeitverläufe ohne
// Babylon-Import, damit sie in Vitest prüfbar sind. `alterMs` = Millisekunden
// seit dem Auslöser (Schuss, Treffer, Tod). Vor dem Auslöser (alterMs < 0)
// und nach dem Verlauf liefern alle Funktionen ihren Ruhewert.
// Die Babylon-Seite (Licht, Splitter) liegt in `effekte-szene.ts`.
import type { Vec3 } from "../sim/math";

/** 0..1 auf [0, 1] begrenzt. */
function anteil(alterMs: number, dauerMs: number): number {
  return Math.max(0, Math.min(1, alterMs / dauerMs));
}

// --- Mündungslicht ----------------------------------------------------------

export const MUENDUNGSLICHT_MS = 70;
/** Spitzen-Intensität des Mündungslichts (Babylon-Einheiten, linearer Abfall). */
export const MUENDUNGSLICHT_INTENSITAET = 1.6;
/** Reichweite des Mündungslichts in Metern. */
export const MUENDUNGSLICHT_REICHWEITE = 12;
/** Warmes Pulverlicht, etwas gelber als die Laternen. */
export const MUENDUNGSLICHT_FARBE = [1, 0.78, 0.45] as const;

/** Intensität 0..1: voll beim Schuss, linear auf 0 bei `MUENDUNGSLICHT_MS`. */
export function muendungslicht(alterMs: number): number {
  if (alterMs < 0 || alterMs >= MUENDUNGSLICHT_MS) {
    return 0;
  }
  return 1 - alterMs / MUENDUNGSLICHT_MS;
}

// --- Kamerastoß -------------------------------------------------------------

export const STOSS_MS = 140;
export const STOSS_RAD = 0.035;
/** Zeitpunkt der Spitze: schneller Anstieg, langsames Zurückfedern. */
const STOSS_SPITZE_MS = 30;

/**
 * Pitch-Zusatz in rad (nach oben): linear auf `STOSS_RAD` bis 30 ms, dann
 * quadratisch zurück auf 0 bei `STOSS_MS`.
 */
export function kameraStoss(alterMs: number): number {
  if (alterMs <= 0 || alterMs >= STOSS_MS) {
    return 0;
  }
  if (alterMs < STOSS_SPITZE_MS) {
    return (STOSS_RAD * alterMs) / STOSS_SPITZE_MS;
  }
  const rest =
    1 - anteil(alterMs - STOSS_SPITZE_MS, STOSS_MS - STOSS_SPITZE_MS);
  return STOSS_RAD * rest * rest;
}

/**
 * Sim-Pitch plus Kamerastoß, geklemmt auf ±`max` — beim Blick senkrecht nach
 * oben schösse die Kamera sonst über den Zenit.
 */
export function pitchMitStoss(
  pitch: number,
  stoss: number,
  max: number,
): number {
  return Math.max(-max, Math.min(max, pitch + stoss));
}

// --- Zucken -----------------------------------------------------------------

export const ZUCK_MS = 120;
/** Größter Versatz eines getroffenen Gegners weg vom Schützen. */
export const ZUCK_MAX_M = 0.12;

/** Versatz in m: sofort voll, quadratisch abklingend auf 0 bei `ZUCK_MS`. */
export function zucken(alterMs: number): number {
  if (alterMs < 0 || alterMs >= ZUCK_MS) {
    return 0;
  }
  const rest = 1 - alterMs / ZUCK_MS;
  return ZUCK_MAX_M * rest * rest;
}

// --- Umfallen ---------------------------------------------------------------

export const UMFALL_MS = 450;

/** Kippwinkel in rad: 0 → π/2 mit kubischem Ease-out, danach liegend. */
export function umfallWinkel(alterMs: number): number {
  const u = anteil(alterMs, UMFALL_MS);
  const rest = 1 - u;
  return (Math.PI / 2) * (1 - rest * rest * rest);
}

// --- Kopftreffer-Splitter ---------------------------------------------------

export const SPLITTER_MS = 300;
export const SPLITTER_ANZAHL = 8;

// --- Richtung ---------------------------------------------------------------

/**
 * Waagerechte, normierte Richtung, in die ein Gegner zuckt bzw. kippt: die
 * Schussrichtung, sonst (kein Schuss bekannt oder senkrecht) weg von der
 * Kamera, zuletzt +z.
 */
export function kippRichtung(
  schussRichtung: Vec3 | null,
  kamera: Vec3,
  gegner: Vec3,
): Vec3 {
  const kandidaten: [number, number][] = [];
  if (schussRichtung) {
    kandidaten.push([schussRichtung.x, schussRichtung.z]);
  }
  kandidaten.push([gegner.x - kamera.x, gegner.z - kamera.z]);
  for (const [x, z] of kandidaten) {
    const laenge = Math.hypot(x, z);
    if (laenge > 1e-6) {
      return { x: x / laenge, y: 0, z: z / laenge };
    }
  }
  return { x: 0, y: 0, z: 1 };
}
