// Gewürfelte Eigenschaften der Toten (HL-27a, design.md §6 „Arten mit eigenem
// Wesen“): wie aggressiv ein Toter ist und wie fein seine Sinne sind. Rein und
// deterministisch, gewürfelt nur aus dem injizierten `Rng`.
import type { Rng } from "./rng";
import {
  AGGRESSION_MAX,
  AGGRESSION_MIN,
  FEINE_NASE_CHANCE,
  FEINE_NASE_M,
  GERUCH_M,
  JAGD_TEMPO_JE_AGGRESSION,
  SINNE_MAX,
  SINNE_MIN,
} from "../data/wahrnehmung";

export interface Wesen {
  /** Wie hartnäckig und schnell er im Graben jagt (1 = normal). */
  aggression: number;
  /** Faktor auf Sicht- und Lärm-Reichweite (1 = normal). */
  sinne: number;
  /** Wie weit er den Spieler riecht (m, vor dem Etappen-Faktor). */
  geruchM: number;
}

/** Das Wesen vor HL-27a: alles normal. */
export const NORMALES_WESEN: Readonly<Wesen> = {
  aggression: 1,
  sinne: 1,
  geruchM: GERUCH_M,
};

function zwischen(min: number, max: number, u: number): number {
  return min + (max - min) * u;
}

/** Würfelt ein Wesen; zieht immer genau drei Zahlen aus `rng`. */
export function wuerfleWesen(rng: Rng): Wesen {
  const aggression = zwischen(AGGRESSION_MIN, AGGRESSION_MAX, rng.next());
  const sinne = zwischen(SINNE_MIN, SINNE_MAX, rng.next());
  const feineNase = rng.next() < FEINE_NASE_CHANCE;
  return { aggression, sinne, geruchM: feineNase ? FEINE_NASE_M : GERUCH_M };
}

/** Tempo-Faktor, solange der Tote jagt. */
export function jagdTempo(w: Wesen): number {
  return 1 + JAGD_TEMPO_JE_AGGRESSION * (w.aggression - 1);
}
