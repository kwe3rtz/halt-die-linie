// Schrotladung (HL-93, design.md §8): fasst die Schrote eines Schusses je Totem
// zu einem Treffer zusammen. Rein und deterministisch.
import type { Glied } from "../data/trefferkoerper-typen";
import type { Vec3 } from "./math";

/** Was eine Kugel bzw. ein Schrot an einem Toten anrichtet. */
export interface EinzelTreffer {
  enemyId: number;
  kopf: boolean;
  schaden: number;
  punkt: Vec3;
  glied?: Glied | undefined;
}

/** Ein Schuss an einem Toten, mit dem Schaden je getroffenem Glied. */
export interface SchussWirkung {
  enemyId: number;
  kopf: boolean;
  schaden: number;
  punkt: Vec3;
  glieder: ReadonlyMap<Glied, number>;
}

/**
 * Ein Eintrag je Totem, in der Reihenfolge des ersten Treffers. Als Kopftreffer
 * zählt, was mindestens zur Hälfte am Kopf ankam; `punkt` ist der des ersten.
 */
export function buendle(treffer: readonly EinzelTreffer[]): SchussWirkung[] {
  const je = new Map<number, EinzelTreffer[]>();
  for (const t of treffer) {
    const liste = je.get(t.enemyId);
    if (liste) liste.push(t);
    else je.set(t.enemyId, [t]);
  }
  return [...je.entries()].map(([enemyId, liste]) => {
    const glieder = new Map<Glied, number>();
    let schaden = 0;
    let amKopf = 0;
    for (const t of liste) {
      schaden += t.schaden;
      if (t.kopf) amKopf += t.schaden;
      if (t.glied) {
        glieder.set(t.glied, (glieder.get(t.glied) ?? 0) + t.schaden);
      }
    }
    return {
      enemyId,
      kopf: amKopf > 0 && amKopf >= schaden / 2,
      schaden,
      punkt: liste[0]!.punkt,
      glieder,
    };
  });
}
