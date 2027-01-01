// Nahkampf (HL-04, überarbeitet mit HL-84): Takt, Ausholen und Zielwahl. Reine
// Logik, deterministisch (goldene Regel); Schaden, Wucht und Ereignisse
// verdrahtet `src/sim/index.ts`.
import type { Vec3 } from "./math";
import type { NahkampfDef } from "../data/schema";
import {
  NAHKAMPF_HOEHE_M,
  NAHKAMPF_KLICKPUFFER_S,
  NAHKAMPF_WEITERE_ANTEIL,
} from "../data/waffen";
import { ANGRIFF_UEBER_BRUESTUNG_M } from "../data/wirtschaft";

export interface NahkampfState {
  /** Sekunden bis zum nächsten möglichen Schlag. */
  cooldown: number;
  /** Sekunden bis zum Treffer des laufenden Schlags; `null`: keiner läuft. */
  trefferIn: number | null;
  /** So lange (s) gilt ein zu früher Klick noch. */
  puffer: number;
  /** War die Taste im letzten Tick gedrückt? */
  gedrueckt: boolean;
}

/** Lebender Gegner als möglicher Schlag-Empfänger (Fußpunkt). */
export interface NahkampfZiel {
  id: number;
  pos: Vec3;
  /** Steht draußen an der Brüstung: dort reicht jede Waffe so weit wie er. */
  anBruestung?: boolean;
}

// Gegen Gleitkomma-Rest nach n × dt: 0,8 s sind genau 48 Ticks à 1/60 s.
const EPS = 1e-9;

export function createNahkampfState(): NahkampfState {
  return { cooldown: 0, trefferIn: null, puffer: 0, gedrueckt: false };
}

/**
 * Beginnt einen Schlag: solange die Taste gehalten wird immer, wenn die Waffe
 * bereit ist; ein einzelner Klick gilt noch `NAHKAMPF_KLICKPUFFER_S` lang.
 * `true` = der Schlag beginnt, getroffen wird nach `def.ausholenS`.
 */
export function schlage(
  state: NahkampfState,
  def: NahkampfDef,
  gedrueckt: boolean,
): boolean {
  if (gedrueckt && !state.gedrueckt) state.puffer = NAHKAMPF_KLICKPUFFER_S;
  state.gedrueckt = gedrueckt;
  if ((!gedrueckt && state.puffer <= 0) || state.cooldown > 0) {
    return false;
  }
  state.cooldown = def.intervall;
  state.trefferIn = def.ausholenS;
  state.puffer = 0;
  return true;
}

export function advanceNahkampf(state: NahkampfState, dt: number): void {
  const ab = (rest: number) => (rest - dt <= EPS ? 0 : rest - dt);
  state.cooldown = ab(state.cooldown);
  state.puffer = ab(state.puffer);
  if (state.trefferIn !== null) state.trefferIn = ab(state.trefferIn);
}

/** Ist das Ausholen vorbei? Dann trifft der Schlag jetzt, genau einmal. */
export function trifftJetzt(state: NahkampfState): boolean {
  if (state.trefferIn !== 0) return false;
  state.trefferIn = null;
  return true;
}

/** Waffe weg oder gefallen: Der laufende Schlag trifft nicht mehr. */
export function brichSchlagAb(state: NahkampfState): void {
  state.trefferIn = null;
  state.puffer = 0;
}

/** Schaden am `i`-ten Getroffenen (0 = der nächste). */
export function schlagSchadenAn(def: NahkampfDef, i: number): number {
  return i === 0
    ? def.schaden
    : Math.round(def.schaden * NAHKAMPF_WEITERE_ANTEIL);
}

/**
 * Die Getroffenen, der nächste zuerst (waagerechter Abstand Fuß–Fuß), höchstens
 * `def.zieleMax`: innerhalb von `def.reichweite`, im Fächer ±`def.faecherGrad`
 * um die Blickrichtung `yaw` und im Höhenfenster ±`NAHKAMPF_HOEHE_M`, für die
 * `frei` (Sichtlinie) gilt. Tote an der Brüstung schlagen
 * `ANGRIFF_UEBER_BRUESTUNG_M` weit; so weit reicht dort jede Waffe zurück. Bei
 * Gleichstand gewinnt der frühere in `ziele`. Leer: Schlag ins Leere.
 */
export function waehleZiele<Z extends NahkampfZiel>(
  spieler: Vec3,
  yaw: number,
  ziele: readonly Z[],
  def: NahkampfDef,
  frei: (z: Z) => boolean,
): Z[] {
  const vorX = Math.sin(yaw);
  const vorZ = Math.cos(yaw);
  const kegel = Math.cos((def.faecherGrad * Math.PI) / 180);
  const drin: { z: Z; d: number }[] = [];
  for (const z of ziele) {
    if (Math.abs(z.pos.y - spieler.y) > NAHKAMPF_HOEHE_M) continue;
    const dx = z.pos.x - spieler.x;
    const dz = z.pos.z - spieler.z;
    const d = Math.hypot(dx, dz);
    const weit = z.anBruestung
      ? Math.max(def.reichweite, ANGRIFF_UEBER_BRUESTUNG_M)
      : def.reichweite;
    if (d > weit) continue;
    // Direkt auf dem Spieler (d ≈ 0) gilt als im Fächer.
    if (d > 1e-6 && (dx * vorX + dz * vorZ) / d < kegel) continue;
    if (frei(z)) drin.push({ z, d });
  }
  return drin
    .sort((a, b) => a.d - b.d)
    .slice(0, def.zieleMax)
    .map((t) => t.z);
}
