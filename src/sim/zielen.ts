// Zielen über Kimme und Korn (HL-39). Rechtsklick mit Schusswaffe in der
// Hand: Halten (Standard) oder Umschalten. Nachladen und Waffenwechsel
// beenden das Zielen; wer zielt, sprintet nicht (HL-65). Beim Zielen sinken Streuung und
// Gehtempo; Sichtfeld, Fadenkreuz und Waffenlage macht die Darstellung aus
// `anteil`.
import type { Vec3 } from "./math";
import type { Rng } from "./rng";
import type { Hand } from "../data/mann";
import type { WeaponDef } from "../data/schema";
import { grabendolch, pistoleP08 } from "../data/waffen";

import type { ZielModus } from "../data/einstellungen";
export type { ZielModus } from "../data/einstellungen";

/** Einblenden und Ausblenden des Zielens, s [C]. */
export const ZIELEN_EINBLENDEN_S = 0.2;
/** Streuung beim Zielen gegenüber der Hüfte [C]. */
export const ZIEL_STREUUNG_FAKTOR = 0.4;
/** Gehtempo beim Zielen [C]. */
export const ZIEL_TEMPO_FAKTOR = 0.6;
/**
 * Hüftstreuung in rad je Einheit `handling.streuung` [C]: größter
 * Abweichungswinkel eines Schusses. M98 (0,03) → 0,005 rad ≈ 0,29°, P08
 * (0,06) → 0,01 rad ≈ 0,57°. HL-44: vorher 0,5 – auf 20 m ging aus der Hüfte
 * fast jeder zweite Schuss auf die Brust daneben („drauf, aber kein Treffer“).
 */
export const STREUUNG_RAD_JE_EINHEIT = 1 / 6;

export interface ZielState {
  /** Will zielen (gehalten bzw. eingeschaltet und nicht blockiert). */
  zielt: boolean;
  /** 0 = Hüfte, 1 = voll über Kimme und Korn. */
  anteil: number;
  tastePrev: boolean;
}

export function createZielState(): ZielState {
  return { zielt: false, anteil: 0, tastePrev: false };
}

export interface ZielEingabe {
  /** Rechte Maustaste gedrückt. */
  taste: boolean;
  modus: ZielModus;
  /** Lebendig und `zielenMoeglich`. */
  moeglich: boolean;
  /** Sprintet oder lädt nach. */
  blockiert: boolean;
  /** In diesem Tick die Waffe gewechselt. */
  wechsel: boolean;
}

/**
 * Will in diesem Tick zielen (HL-65). Muss vor `advanceZielen` gefragt werden:
 * Das Zielen geht dem Sprint vor, auch wenn die Sprinttaste noch gehalten ist.
 */
export function willZielen(
  s: Readonly<ZielState>,
  e: Pick<ZielEingabe, "taste" | "modus" | "moeglich">,
): boolean {
  if (!e.moeglich) return false;
  if (e.modus === "halten") return e.taste;
  const flanke = e.taste && !s.tastePrev;
  return flanke !== s.zielt;
}

/**
 * Halten: Zielen, solange die Taste gehalten wird und nichts blockiert; nach
 * Sprint oder Nachladen geht es mit gehaltener Taste von selbst weiter [C].
 * Umschalten: jeder Druck schaltet um; Sprint, Nachladen und Wechsel
 * schalten aus, bis wieder gedrückt wird.
 */
export function advanceZielen(s: ZielState, e: ZielEingabe, dt: number): void {
  const flanke = e.taste && !s.tastePrev;
  s.tastePrev = e.taste;
  const frei = e.moeglich && !e.blockiert;
  if (e.modus === "halten") {
    s.zielt = e.taste && frei;
  } else if (!frei || e.wechsel) {
    s.zielt = false;
  } else if (flanke) {
    s.zielt = !s.zielt;
  }
  if (e.wechsel) {
    // Die gezogene Waffe kommt von unten; das Zielen beginnt neu.
    s.anteil = 0;
    return;
  }
  const schritt = dt / ZIELEN_EINBLENDEN_S;
  s.anteil = s.zielt
    ? Math.min(1, s.anteil + schritt)
    : Math.max(0, s.anteil - schritt);
}

/**
 * Kombi P08 rechts, Dolch links (HL-23). Seit HL-60 nur mit eingeschaltetem
 * `schalter` (`SimOptions.pistoleMitDolch`, gedacht für einen späteren Perk).
 * Einzige Stelle, die das entscheidet: Zielen und Schlag fragen hier, die
 * Darstellung liest `player.dolchLinks`.
 */
export function istDolchLinks(
  schalter: boolean,
  hand: Hand,
  waffenId: string | undefined,
  nahId: string,
): boolean {
  return (
    schalter &&
    hand === "nebenwaffe" &&
    waffenId === pistoleP08.id &&
    nahId === grabendolch.id
  );
}

/**
 * Zielen geht mit jeder Schusswaffe in der Hand. Nur mit dem Dolch in der
 * linken Hand (`istDolchLinks`) sticht der Rechtsklick stattdessen.
 */
export function zielenMoeglich(
  hand: Hand,
  waffenId: string | undefined,
  dolchLinks: boolean,
): boolean {
  return hand !== "nahkampf" && waffenId !== undefined && !dolchLinks;
}

/** Größter Abweichungswinkel eines Schusses in rad, linear zur Hüfte. */
export function streuWinkel(def: WeaponDef, anteil: number): number {
  const huefte = def.handling.streuung * STREUUNG_RAD_JE_EINHEIT;
  return huefte * (1 - (1 - ZIEL_STREUUNG_FAKTOR) * anteil);
}

/** Faktor aufs Gehtempo, linear zur Hüfte. */
export function zielTempo(anteil: number): number {
  return 1 - (1 - ZIEL_TEMPO_FAKTOR) * anteil;
}

/**
 * Lenkt die (normierte) Richtung gleichverteilt innerhalb eines Kegels mit
 * dem halben Öffnungswinkel `winkel` ab. Winkel 0: unverändert, ohne
 * Zufallszahl.
 */
export function streueRichtung(dir: Vec3, winkel: number, rng: Rng): Vec3 {
  if (winkel <= 0) {
    return dir;
  }
  // Gleichverteilt über die Kreisfläche des Kegels (Abweichung ~ √u).
  const ab = winkel * Math.sqrt(rng.next());
  const um = 2 * Math.PI * rng.next();
  // Zwei Achsen senkrecht zur Richtung.
  const hilf =
    Math.abs(dir.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let ax = hilf.y * dir.z - hilf.z * dir.y;
  let ay = hilf.z * dir.x - hilf.x * dir.z;
  let az = hilf.x * dir.y - hilf.y * dir.x;
  const al = Math.hypot(ax, ay, az);
  ax /= al;
  ay /= al;
  az /= al;
  const bx = dir.y * az - dir.z * ay;
  const by = dir.z * ax - dir.x * az;
  const bz = dir.x * ay - dir.y * ax;
  const s = Math.sin(ab);
  const c = Math.cos(ab);
  const cu = Math.cos(um);
  const su = Math.sin(um);
  const x = dir.x * c + (ax * cu + bx * su) * s;
  const y = dir.y * c + (ay * cu + by * su) * s;
  const z = dir.z * c + (az * cu + bz * su) * s;
  const l = Math.hypot(x, y, z);
  return { x: x / l, y: y / l, z: z / l };
}
