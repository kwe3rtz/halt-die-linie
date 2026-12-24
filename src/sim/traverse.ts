// Traversen als Kletterwege (HL-50, design.md §5): Steht der Spieler oben oder
// draußen im Vorfeld, klettern ihm die Toten aus dem Graben nach – an festen
// Stellen hinauf, oben zu Fuß weiter, hinunter lassen sie sich fallen. Rein und
// deterministisch, ohne Zufall; die Bewegung macht `enemies.ts`.
import type { Vec3 } from "./math";
import type { NavGraph, TraverseDef, Vorderkante } from "./sektor";
import { kuerzesterWeg } from "./navgraph";

/** Wo jemand steht: im Graben, im Vorfeld oder auf Traverse `n`. */
export type Ort = "graben" | "feld" | number;

export interface TraversenKontext {
  traversen: readonly TraverseDef[];
  vorderkante: readonly Vorderkante[];
}

/** Ein geplanter Aufstieg: Traverse, Stelle und wohin er danach will. */
export interface Aufstieg {
  traverse: number;
  stelle: number;
  wohin: Ort;
}

/** Höher als das (Fußpunkt) steht niemand im Graben, auch nicht im Sprung. */
const OBEN_AB_M = 0.6;

/**
 * Ort eines Fußpunkts. Auf einer Traverse zählt auch die Brustwehr-Krone vor
 * ihr. Auf der Krone einer Nische steht man noch „im Graben": Dort reichen die
 * Toten vom Feuertritt aus hin.
 */
export function ortVon(p: Vec3, k: TraversenKontext): Ort {
  for (const [i, t] of k.traversen.entries()) {
    const f = t.flaeche;
    if (
      p.x > f.minX &&
      p.x < f.maxX &&
      p.z > f.minZ &&
      p.z < f.maxZ &&
      p.y > t.oben - OBEN_AB_M
    ) {
      return i;
    }
  }
  if (p.y < -OBEN_AB_M) return "graben";
  return k.vorderkante.some((v) => p.x >= v.minX && p.x <= v.maxX && p.z > v.z)
    ? "feld"
    : "graben";
}

const luft = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Beste Kletterstelle für einen Toten im Graben an `von` (nächster Knoten
 * `hier`), der nach `wohin` will: kürzester Weg bis hinauf, ins Vorfeld samt dem
 * Weg danach. Besetzte Stellen kosten so viel wie ein kleiner Umweg.
 */
export function waehleAufstieg(
  k: TraversenKontext,
  graph: NavGraph,
  hier: string,
  von: Vec3,
  wohin: Ort,
  ziel: Vec3,
  belegt: (traverse: number, stelle: number) => boolean,
): Aufstieg | null {
  const pos = new Map(graph.knoten.map((n) => [n.id, n.pos]));
  let bester: Aufstieg | null = null;
  let kosten = Infinity;
  for (const [t, def] of k.traversen.entries()) {
    if (typeof wohin === "number" && wohin !== t) continue;
    for (const [s, stelle] of def.stellen.entries()) {
      const { pfad } = kuerzesterWeg(graph, hier, stelle.knoten);
      if (pfad.length === 0) continue;
      let weg = 0;
      let p = von;
      for (const id of pfad) {
        const n = pos.get(id);
        if (!n) continue;
        weg += luft(p, n);
        p = n;
      }
      weg += luft(p, stelle.unten);
      if (wohin === "feld") {
        weg += luft(stelle.oben, def.feld) + luft(def.feld, ziel);
      }
      if (belegt(t, s)) weg += UMWEG_M;
      if (weg < kosten) {
        kosten = weg;
        bester = { traverse: t, stelle: s, wohin };
      }
    }
  }
  return bester;
}
const UMWEG_M = 5;

/** Wo er sich von der Traverse in den Graben lässt: am nächsten zu `ziel`. */
export function abstieg(t: TraverseDef, ziel: Vec3): Vec3 {
  let best = t.stellen[0]!.unten;
  for (const s of t.stellen) {
    if (luft(s.unten, ziel) < luft(best, ziel)) best = s.unten;
  }
  return best;
}
