// Nahkampf (HL-04): Grabenspaten — Schlag-Takt und Zielwahl. Reine Logik,
// deterministisch (goldene Regel); Schaden, Wucht und Ereignisse verdrahtet
// `src/sim/index.ts`.
import type { Vec3 } from "./math";
import type { NahkampfDef } from "../data/schema";
import { NAHKAMPF_HOEHE_M, NAHKAMPF_KEGEL_GRAD } from "../data/waffen";

export interface NahkampfState {
  /** Sekunden bis zum nächsten möglichen Schlag. */
  cooldown: number;
}

/** Lebender Gegner als möglicher Schlag-Empfänger (Fußpunkt). */
export interface NahkampfZiel {
  id: number;
  pos: Vec3;
}

// Gegen Gleitkomma-Rest nach n × dt: 0,8 s sind genau 48 Ticks à 1/60 s.
const EPS = 1e-9;

const KEGEL_COS = Math.cos((NAHKAMPF_KEGEL_GRAD * Math.PI) / 180);

export function createNahkampfState(): NahkampfState {
  return { cooldown: 0 };
}

/**
 * Löst einen Schlag aus, solange die Taste gehalten wird und der Spaten bereit
 * ist. `true` = Schlag ausgelöst (setzt `cooldown` auf `def.intervall`).
 */
export function schlage(
  state: NahkampfState,
  def: NahkampfDef,
  gedrueckt: boolean,
): boolean {
  if (!gedrueckt || state.cooldown > 0) {
    return false;
  }
  state.cooldown = def.intervall;
  return true;
}

export function advanceNahkampf(state: NahkampfState, dt: number): void {
  if (state.cooldown > 0) {
    state.cooldown -= dt;
    if (state.cooldown <= EPS) {
      state.cooldown = 0;
    }
  }
}

/**
 * Nächster Gegner (waagerechter Abstand Fuß–Fuß) innerhalb von
 * `def.reichweite`, im Kegel ±`NAHKAMPF_KEGEL_GRAD` um die Blickrichtung `yaw`
 * und im Höhenfenster ±`NAHKAMPF_HOEHE_M`, für den `frei` (Sichtlinie) gilt.
 * Bei Gleichstand gewinnt der frühere in `ziele`. `null`: Schlag ins Leere.
 */
export function waehleZiel(
  spieler: Vec3,
  yaw: number,
  ziele: readonly NahkampfZiel[],
  def: NahkampfDef,
  frei: (z: NahkampfZiel) => boolean,
): NahkampfZiel | null {
  const vorX = Math.sin(yaw);
  const vorZ = Math.cos(yaw);
  let best: NahkampfZiel | null = null;
  let bestD = Infinity;
  for (const z of ziele) {
    const dy = z.pos.y - spieler.y;
    if (dy < -NAHKAMPF_HOEHE_M || dy > NAHKAMPF_HOEHE_M) {
      continue;
    }
    const dx = z.pos.x - spieler.x;
    const dz = z.pos.z - spieler.z;
    const d = Math.hypot(dx, dz);
    if (d > def.reichweite || d >= bestD) {
      continue;
    }
    // Direkt auf dem Spieler (d ≈ 0) gilt als im Kegel.
    if (d > 1e-6 && (dx * vorX + dz * vorZ) / d < KEGEL_COS) {
      continue;
    }
    if (!frei(z)) {
      continue;
    }
    best = z;
    bestD = d;
  }
  return best;
}
