// Neu gewürfelter Abschnitt (HL-08, design.md §5): Je Etappe derselbe
// Grabenabschnitt, aber andere Requisiten, Fundstellen und Lichtstimmung.
// Requisiten sind nur Optik (keine Kollider), die Fundstellen belegt HL-15.
//
// Rein, kein Babylon, Zufall nur aus dem übergebenen `Rng` (goldene Regel).
import type { Vec3 } from "./math";
import type { Rng } from "./rng";
import type { AbschnittDef } from "./sektor";
import {
  LICHTSTIMMUNGEN,
  REQUISIT_ARTEN,
  type Lichtstimmung,
  type RequisitArt,
} from "../data/sektor";
import {
  FUNDSTELLEN_JE_ETAPPE,
  REQUISITEN_JE_ABSCHNITT,
} from "../data/wirtschaft";

export interface AbschnittWurf {
  /** 1 = erster Abschnitt des Einsatzes, +1 je Vorrücken. */
  nummer: number;
  requisiten: readonly { art: RequisitArt; pos: Vec3 }[];
  fundstellen: readonly Vec3[];
  licht: Lichtstimmung["id"];
}

/**
 * Zieht `anzahl` Plätze ohne Wiederholung (Fisher-Yates, nur die ersten
 * `anzahl` Schritte — ein Rng-Zug je Platz). Liefert Kopien.
 */
function ziehe(kandidaten: readonly Vec3[], anzahl: number, rng: Rng): Vec3[] {
  const idx = kandidaten.map((_, i) => i);
  const n = Math.min(anzahl, idx.length);
  for (let i = 0; i < n; i += 1) {
    const j = rng.int(i, idx.length - 1);
    const tmp = idx[i]!;
    idx[i] = idx[j]!;
    idx[j] = tmp;
  }
  return idx.slice(0, n).map((i) => {
    const p = kandidaten[i]!;
    return { x: p.x, y: p.y, z: p.z };
  });
}

/**
 * Würfelt einen Abschnitt. Reihenfolge der Züge: Requisiten-Plätze, je Platz
 * die Art, Fundstellen, Licht.
 */
export function wuerfleAbschnitt(
  def: Pick<AbschnittDef, "requisitenKandidaten" | "fundKandidaten">,
  nummer: number,
  rng: Rng,
): AbschnittWurf {
  const plaetze = ziehe(def.requisitenKandidaten, REQUISITEN_JE_ABSCHNITT, rng);
  const requisiten = plaetze.map((pos) => ({
    art: REQUISIT_ARTEN[rng.int(0, REQUISIT_ARTEN.length - 1)]!,
    pos,
  }));
  const fundstellen = ziehe(def.fundKandidaten, FUNDSTELLEN_JE_ETAPPE, rng);
  const licht = LICHTSTIMMUNGEN[rng.int(0, LICHTSTIMMUNGEN.length - 1)]!.id;
  return { nummer, requisiten, fundstellen, licht };
}
