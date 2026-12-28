// Den Weg abschneiden (HL-68, design.md §6): Im Graben mit seinen zwei Rundwegen
// laufen nicht alle Jagenden als Schlange hinterher. Die hintersten drehen ab
// und kommen dem Spieler von der anderen Seite entgegen, höchstens
// `ABSCHNEIDEN_MAX` zugleich. Rein und deterministisch, ohne Zufall; gerechnet
// wird nur, wenn einer ohnehin einen neuen Weg braucht.
import type { Vec3 } from "./math";
import type { NavGraph } from "./sektor";
import { kuerzesterWeg, naechsterKnoten } from "./navgraph";
import {
  ABSCHNEIDEN_JE,
  ABSCHNEIDEN_MAX,
  ABSCHNEIDEN_WEG_M,
} from "../data/wahrnehmung";

/** Was die Einteilung von einem Jagenden wissen muss. */
export interface Jaeger {
  id: number;
  pos: Vec3;
  /** Geht gerade außen herum. */
  aussenherum: boolean;
}

const luft = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Wer geht außen herum? Wer es schon tut, bleibt dabei; freie Plätze bekommen
 * die, die am weitesten vom Spieler weg sind (bei Gleichstand die kleinere Id).
 */
export function teileEin(
  jaeger: readonly Jaeger[],
  spieler: Vec3,
): ReadonlySet<number> {
  const plaetze = Math.min(
    ABSCHNEIDEN_MAX,
    Math.floor(jaeger.length / ABSCHNEIDEN_JE),
  );
  if (plaetze === 0) return new Set();
  const reihe = [...jaeger].sort(
    (a, b) =>
      Number(b.aussenherum) - Number(a.aussenherum) ||
      luft(b.pos, spieler) - luft(a.pos, spieler) ||
      a.id - b.id,
  );
  return new Set(reihe.slice(0, plaetze).map((j) => j.id));
}

/**
 * Weg von `start` nach `ziel`, der den Spieler von der Seite erreicht, von der
 * die Verfolger (der vorderste steht bei `verfolger`, am Knoten `amKnoten`)
 * nicht kommen: Deren Weg ist gesperrt. `null`, wenn es keinen gibt oder er zu
 * weit ist.
 */
export function wegAussenherum(
  graph: NavGraph,
  start: string,
  ziel: string,
  verfolger: Vec3,
  amKnoten: string,
): string[] | null {
  const spur = kuerzesterWeg(graph, amKnoten, ziel).pfad;
  if (spur.length < 2) {
    // Schon beim Spieler: Er kam über den Nachbarknoten, der ihm am nächsten
    // liegt.
    const neben = graph.kanten.flatMap((k) =>
      k.von === ziel ? [k.nach] : k.nach === ziel ? [k.von] : [],
    );
    const nah = naechsterKnoten(graph, verfolger, (k) => neben.includes(k.id));
    spur.push(nah);
  }
  const w = kuerzesterWeg(graph, start, ziel, new Set(spur));
  return w.pfad.length > 0 && w.laenge <= ABSCHNEIDEN_WEG_M ? w.pfad : null;
}
