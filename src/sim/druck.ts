// Druck verteilen (HL-25, design.md §6): Eine Steuerung im Hintergrund teilt
// jedem neuen Toten eine Nische zu. Unbewachte und beschädigte Segmente ziehen
// mehr an, ab und zu geht ein Trupp gezielt zur Nische am weitesten vom
// Spieler. Deterministisch, Zufall nur aus dem übergebenen `Rng`.
import type { Vec3 } from "./math";
import type { Rng } from "./rng";
import type { NischeDef } from "./sektor";
import type { SegmentZustand } from "./bruestung";
import {
  DRUCK_SCHADEN,
  DRUCK_UNBEWACHT,
  TRUPP_CHANCE,
  TRUPP_CHANCE_JE_ETAPPE,
  TRUPP_CHANCE_MAX,
  TRUPP_GROESSE,
  UNBEWACHT_AB_M,
} from "../data/wahrnehmung";

/** Laufender Trupp: so viele Tote gehen noch zur fernsten Nische. */
export interface TruppZustand {
  rest: number;
}

function mitte(n: NischeDef): Vec3 {
  const l = n.bruestungsLinie;
  return {
    x: (l.a.x + l.b.x) / 2,
    y: (l.a.y + l.b.y) / 2,
    z: (l.a.z + l.b.z) / 2,
  };
}

function abstandXZ(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Chance je Spawn auf einen Trupp in Etappe `n`. */
export function truppChance(etappe: number): number {
  return Math.min(
    TRUPP_CHANCE_MAX,
    TRUPP_CHANCE + TRUPP_CHANCE_JE_ETAPPE * Math.max(0, etappe - 1),
  );
}

/** Anziehung eines Segments: `1 + unbewacht + Schaden`. */
export function nischenGewicht(
  n: NischeDef,
  sg: SegmentZustand | undefined,
  spieler: Vec3,
): number {
  const unbewacht =
    abstandXZ(mitte(n), spieler) > UNBEWACHT_AB_M ? DRUCK_UNBEWACHT : 0;
  const schaden =
    sg && sg.maxHp > 0 ? DRUCK_SCHADEN * (1 - sg.hp / sg.maxHp) : 0;
  return 1 + unbewacht + schaden;
}

/** Index der Nische am weitesten vom Spieler. */
export function fernsteNische(
  nischen: readonly NischeDef[],
  spieler: Vec3,
): number {
  let best = 0;
  let bestD = -1;
  nischen.forEach((n, i) => {
    const d = abstandXZ(mitte(n), spieler);
    if (d > bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/**
 * Nische für einen neuen Toten. Im laufenden Trupp kein Zug aus `rng`, sonst
 * einer für den Trupp-Wurf und ggf. einer für die gewichtete Wahl. Mutiert
 * `trupp`. Ohne Nischen: −1.
 */
export function waehleNische(
  nischen: readonly NischeDef[],
  segmente: readonly SegmentZustand[],
  spieler: Vec3,
  rng: Rng,
  trupp: TruppZustand,
  etappe: number,
): number {
  if (nischen.length === 0) {
    return -1;
  }
  if (trupp.rest > 0) {
    trupp.rest -= 1;
    return fernsteNische(nischen, spieler);
  }
  if (rng.next() < truppChance(etappe)) {
    trupp.rest = TRUPP_GROESSE - 1;
    return fernsteNische(nischen, spieler);
  }
  const gewichte = nischen.map((n, i) =>
    nischenGewicht(n, segmente[i], spieler),
  );
  const summe = gewichte.reduce((a, b) => a + b, 0);
  let wurf = rng.next() * summe;
  for (let i = 0; i < gewichte.length; i += 1) {
    wurf -= gewichte[i] ?? 0;
    if (wurf < 0) {
      return i;
    }
  }
  return nischen.length - 1;
}
