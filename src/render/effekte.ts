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
 * Zufälliges Rückstoß-Muster je Schuss (Spieltest 10.12.: „nicht immer der
 * gleiche Rückstoß"). `u1`, `u2` gleichverteilt in [0, 1). `hoch` skaliert den
 * Stoß nach oben (0,75…1,25), `seit` ist der seitliche Anteil als Vielfaches
 * von `kameraStoss` (−0,45 links … +0,45 rechts).
 */
export interface StossMuster {
  hoch: number;
  seit: number;
}

export function stossMuster(u1: number, u2: number): StossMuster {
  return { hoch: 0.75 + 0.5 * u1, seit: (u2 * 2 - 1) * 0.45 };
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

/**
 * Fallrichtung eines Toten (Spieltest 10.12.: nicht immer nur weg vom
 * Schützen). `basis` = waagerechte Schussrichtung, `u1` wählt die Art, `u2`
 * die Seite bzw. den Winkel (beide gleichverteilt in [0, 1)):
 * - 60 %: weg vom Schützen, bis 35° daneben
 * - 25 %: zur Seite, 60° bis 110° links oder rechts
 * - 15 %: auf den Schützen zu, 150° bis 210°
 */
export function umfallRichtung(basis: Vec3, u1: number, u2: number): Vec3 {
  const grad = Math.PI / 180;
  let w: number;
  if (u1 < 0.6) {
    w = (u2 * 2 - 1) * 35 * grad;
  } else if (u1 < 0.85) {
    const seite = u2 < 0.5 ? -1 : 1;
    const t = u2 < 0.5 ? u2 * 2 : (u2 - 0.5) * 2;
    w = seite * (60 + 50 * t) * grad;
  } else {
    w = (180 + (u2 * 2 - 1) * 30) * grad;
  }
  // Drehung um die Hochachse (Winkel wie atan2(x, z): + = im Uhrzeigersinn
  // von oben, also nach rechts, wenn man in Basisrichtung schaut).
  const c = Math.cos(w);
  const sn = Math.sin(w);
  const x = basis.x * c + basis.z * sn;
  const z = -basis.x * sn + basis.z * c;
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, y: 0, z: z / l };
}

/** Faktor auf die Fallgeschwindigkeit, 0,8 (träge) … 1,3 (schlägt hin). */
export function umfallTempo(u: number): number {
  return 0.8 + 0.5 * u;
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
