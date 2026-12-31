// Freies Ziehen (HL-49, design.md §6): Kein Toter bekommt mehr eine Nische
// zugeteilt. Jeder wählt den Grabenteil aus seiner Lage – meist den nächsten,
// von weit draußen mit mehr Streuung. Übrig von der alten Druck-Steuerung
// (HL-25) ist nur ein leichter Schubs beim Erscheinen: Spawnplätze vor der
// unbewachten oder beschädigten Seite kommen etwas häufiger dran.
// Deterministisch, Zufall nur aus dem übergebenen `Rng`.
import type { Vec3 } from "./math";
import type { Rng } from "./rng";
import type { NischeDef } from "./sektor";
import type { SegmentZustand } from "./bruestung";
import {
  DRUCK_SCHADEN,
  DRUCK_UNBEWACHT,
  SCHUBS_NAH_M,
  UNBEWACHT_AB_M,
  ZIEL_STREU_M,
} from "../data/wahrnehmung";

function mitteX(n: NischeDef): number {
  const l = n.bruestungsLinie;
  return (l.a.x + l.b.x) / 2;
}

/** Abstand (XZ) von `ort` zur Mitte der Angriffslinie der Nische. */
function abstandZurNische(n: NischeDef, ort: Vec3): number {
  const l = n.angriffsLinie;
  return Math.hypot((l.a.x + l.b.x) / 2 - ort.x, (l.a.z + l.b.z) / 2 - ort.z);
}

/**
 * Grabenteil für einen Toten an `ort`: Gewicht `exp(−(d − d_min) / Streuung)`.
 * Nah an der Brüstung fast immer der nächste, von weit draußen kommen auch
 * die Nachbarn dran. Genau ein Zug aus `rng` (mit Nischen). Ohne Nischen: −1.
 */
export function zielNische(
  nischen: readonly NischeDef[],
  ort: Vec3,
  rng: Rng,
): number {
  if (nischen.length === 0) {
    return -1;
  }
  const d = nischen.map((n) => abstandZurNische(n, ort));
  const dMin = Math.min(...d);
  const gewichte = d.map((x) => Math.exp(-(x - dMin) / ZIEL_STREU_M));
  return waehleGewichtet(gewichte, rng);
}

/**
 * HL-79a: die Nische, die seitlich (in X) am nächsten an `x` liegt, ohne
 * Streuung; bei Gleichstand die kleinere. Ohne Nischen: `undefined`.
 */
export function seitlichNaechsteNische(
  nischen: readonly NischeDef[],
  x: number,
): number | undefined {
  let best: number | undefined;
  let bestD = Infinity;
  nischen.forEach((n, i) => {
    const d = Math.abs(mitteX(n) - x);
    if (d < bestD - 1e-9) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/**
 * Leichter Schubs beim Erscheinen: Gewicht eines Spawnplatzes
 * `1 + unbewacht + Schaden`. Unbewacht: seitlich über `UNBEWACHT_AB_M` vom
 * Spieler. Schaden: das am stärksten beschädigte Segment in `SCHUBS_NAH_M`
 * (seitlich) vor dem Platz.
 */
export function spawnGewicht(
  p: Vec3,
  nischen: readonly NischeDef[],
  segmente: readonly SegmentZustand[],
  spieler: Vec3,
): number {
  const unbewacht =
    Math.abs(p.x - spieler.x) > UNBEWACHT_AB_M ? DRUCK_UNBEWACHT : 0;
  let schaden = 0;
  nischen.forEach((n, i) => {
    const sg = segmente[i];
    if (sg && sg.maxHp > 0 && Math.abs(mitteX(n) - p.x) <= SCHUBS_NAH_M) {
      schaden = Math.max(schaden, DRUCK_SCHADEN * (1 - sg.hp / sg.maxHp));
    }
  });
  return 1 + unbewacht + schaden;
}

/** Index nach Gewichten, ein Zug aus `rng`. Leere Liste: −1. */
export function waehleGewichtet(gewichte: readonly number[], rng: Rng): number {
  if (gewichte.length === 0) {
    return -1;
  }
  const summe = gewichte.reduce((a, b) => a + b, 0);
  let wurf = rng.next() * summe;
  for (let i = 0; i < gewichte.length; i += 1) {
    wurf -= gewichte[i] ?? 0;
    if (wurf < 0) {
      return i;
    }
  }
  return gewichte.length - 1;
}
