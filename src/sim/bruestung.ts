// Brüstung (HL-06, design.md §5): je Feuernische ein Segment mit Haltepunkten.
// Tote vor dem Segment nehmen ihm Haltepunkte, der Spieler flickt (E halten).
// Rein und deterministisch: Zeit nur als `dt`, kein Zufall.
import type { Vec3 } from "./math";
import type { Linie, NischeDef } from "./sektor";
import type { EnemyZustand } from "./enemies";
import {
  BRUESTUNG_SEGMENT_HP,
  BRUESTUNG_SPIELER_ABSTAND_M,
  FLICKEN_DRUCK_RADIUS_M,
  FLICKEN_HP,
  FLICKEN_INTERVALL_S,
} from "../data/wirtschaft";

export interface SegmentZustand {
  id: string;
  hp: number;
  maxHp: number;
  /** hp = 0: Die Toten kommen durch. */
  offen: boolean;
  /** Angesammelte Flick-Zeit seit der letzten Lage. */
  flickZeit: number;
}

/** Vier (je Nische) volle, geschlossene Segmente; `hpFaktor` skaliert die HP. */
export function createBruestung(
  nischen: readonly NischeDef[],
  hpFaktor: number,
): SegmentZustand[] {
  const maxHp = Math.round(BRUESTUNG_SEGMENT_HP * hpFaktor);
  return nischen.map((n) => ({
    id: n.id,
    hp: maxHp,
    maxHp,
    offen: false,
    flickZeit: 0,
  }));
}

/** Zieht Haltepunkte ab (nie unter 0); bei 0 ist das Segment offen. */
export function schadeSegment(s: SegmentZustand, menge: number): void {
  if (!(menge > 0)) {
    return;
  }
  s.hp = Math.max(0, s.hp - menge);
  if (s.hp <= 0) {
    s.offen = true;
  }
}

/**
 * Flicken: alle `FLICKEN_INTERVALL_S` eine Lage (+`FLICKEN_HP`). Voll oder
 * unter Druck: kein Fortschritt, die Uhr fängt von vorn an. Rückgabe: in
 * diesem Aufruf gelegte Haltepunkte.
 */
export function flicke(
  s: SegmentZustand,
  dt: number,
  unterDruck: boolean,
): number {
  if (s.hp >= s.maxHp || unterDruck) {
    s.flickZeit = 0;
    return 0;
  }
  s.flickZeit += dt;
  if (s.flickZeit < FLICKEN_INTERVALL_S - 1e-9) {
    return 0;
  }
  const vorher = s.hp;
  s.hp = Math.min(s.maxHp, s.hp + FLICKEN_HP);
  s.offen = false;
  s.flickZeit -= FLICKEN_INTERVALL_S;
  return s.hp - vorher;
}

/** Alles repariert (Etappen-Wechsel). */
export function fuelleBruestung(segmente: SegmentZustand[]): void {
  for (const s of segmente) {
    s.hp = s.maxHp;
    s.offen = false;
    s.flickZeit = 0;
  }
}

/** Nächster Punkt der Strecke in XZ (geklemmt), y = Linie. */
export function naechstePunktAufLinie(p: Vec3, l: Linie): Vec3 {
  const dx = l.b.x - l.a.x;
  const dz = l.b.z - l.a.z;
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((p.x - l.a.x) * dx + (p.z - l.a.z) * dz) / len2 : 0;
  t = Math.min(1, Math.max(0, t));
  return {
    x: l.a.x + dx * t,
    y: l.a.y + (l.b.y - l.a.y) * t,
    z: l.a.z + dz * t,
  };
}

/** Abstand Punkt–Strecke in XZ. */
export function abstandZurLinie(p: Vec3, l: Linie): number {
  const q = naechstePunktAufLinie(p, l);
  return Math.hypot(p.x - q.x, p.z - q.z);
}

/**
 * Index des Segments, das der Spieler flicken kann: höchstens
 * `BRUESTUNG_SPIELER_ABSTAND_M` von der Linie, unterhalb der Krone und auf der
 * Grabenseite (näher an der Innenlinie als an der Angriffslinie). Sonst −1.
 */
export function segmentAmSpieler(
  nischen: readonly NischeDef[],
  spieler: Vec3,
): number {
  let best = -1;
  let bestAbstand = Infinity;
  nischen.forEach((n, i) => {
    const l = n.bruestungsLinie;
    const d = abstandZurLinie(spieler, l);
    if (
      d <= BRUESTUNG_SPIELER_ABSTAND_M &&
      spieler.y < Math.min(l.a.y, l.b.y) &&
      // Nur aus dem Graben (Abschlussprüfung HL-06): wer näher an der
      // feldseitigen Angriffslinie steht als an der Innenlinie, steht draußen.
      d < abstandZurLinie(spieler, n.angriffsLinie) &&
      d < bestAbstand
    ) {
      best = i;
      bestAbstand = d;
    }
  });
  return best;
}

export interface DruckGegner {
  pos: Vec3;
  zustand: EnemyZustand;
  /** Index der Nische, an der der Gegner steht (−1: keine). */
  nische: number;
}

/**
 * Unter Druck: ein lebender Gegner steht an diesem Segment oder ein beliebiger
 * lebender Gegner ist höchstens `FLICKEN_DRUCK_RADIUS_M` (XZ) vom Spieler weg.
 */
export function istUnterDruck(
  segment: number,
  spieler: Vec3,
  gegner: readonly DruckGegner[],
): boolean {
  for (const g of gegner) {
    if (g.zustand === "tot") {
      continue;
    }
    if (g.nische === segment) {
      return true;
    }
    if (
      Math.hypot(g.pos.x - spieler.x, g.pos.z - spieler.z) <=
      FLICKEN_DRUCK_RADIUS_M
    ) {
      return true;
    }
  }
  return false;
}
