// Trefferzonen und Durchschlagskette (HL-26, design.md §8). Rein und
// deterministisch: nur Zahlen rein, Zahlen raus.
import type { WeaponDef } from "../data/schema";
import type { ZonenSchutz } from "../data/panzerung";
import {
  ARM_ZONE_RADIUS_ANTEIL,
  BEIN_ZONE_HOEHE_M,
  KOPF_ZONE_M,
  ZONEN,
  type Zone,
} from "../data/treffer";
import { ENEMY_HEIGHT, ENEMY_RADIUS } from "./enemies";
import type { Vec3 } from "./math";

export interface KettenTreffer {
  enemyId: number;
  zone: Zone;
  schaden: number;
  punkt: Vec3;
}

/**
 * Zone eines Treffers: Kopf (oben), Beine (unten), sonst Arm bei großem
 * seitlichem Abstand zur Körperachse, sonst Rumpf. `seitlich` ist der
 * waagrechte Abstand Strahl ↔ Achse in m.
 */
export function zoneDesTreffers(
  trefferY: number,
  fussY: number,
  seitlich: number,
): Zone {
  const y = trefferY - fussY;
  if (y >= ENEMY_HEIGHT - KOPF_ZONE_M) return "kopf";
  if (y < BEIN_ZONE_HOEHE_M) return "bein";
  if (seitlich >= ARM_ZONE_RADIUS_ANTEIL * ENEMY_RADIUS) return "arm";
  return "rumpf";
}

/**
 * Waagrechter Abstand der Körperachse (senkrecht durch `fuss`) vom Strahl
 * (`origin`, `richtung`), gemessen in der Bodenebene (x/z). Richtung muss nicht
 * normiert sein; senkrechter Strahl → Abstand zum Ursprung.
 */
export function seitlicherAbstand(
  origin: Vec3,
  richtung: Vec3,
  fuss: Vec3,
): number {
  const dx = fuss.x - origin.x;
  const dz = fuss.z - origin.z;
  const len = Math.hypot(richtung.x, richtung.z);
  if (len === 0) return Math.hypot(dx, dz);
  return Math.abs(dx * richtung.z - dz * richtung.x) / len;
}

/**
 * Wendet die Durchschlagskraft der Waffe der Reihe nach auf die Treffer an
 * (`treffer` nach Entfernung sortiert). Ein Treffer gelingt, solange die
 * Restkraft > 0; danach sinkt sie um die Zonendicke. Schaden = Basisschaden ×
 * Zonenfaktor × (Restkraft vor dem Treffer / Durchschlag).
 */
export function durchschlagsKette(
  def: WeaponDef,
  treffer: readonly {
    enemyId: number;
    punkt: Vec3;
    zone: Zone;
    distanz?: number;
    panzer?: ZonenSchutz | undefined;
  }[],
): KettenTreffer[] {
  const ergebnis: KettenTreffer[] = [];
  let rest = def.durchschlag;
  for (const t of treffer) {
    if (rest <= 0 || ergebnis.length >= def.durchschlagZiele) break;
    const z = ZONEN[t.zone];
    const { reichweiteOptimal, reichweiteMax, schadenAbfallMin } = def.handling;
    const anteil = Math.max(
      0,
      Math.min(
        1,
        ((t.distanz ?? 0) - reichweiteOptimal) /
          (reichweiteMax - reichweiteOptimal),
      ),
    );
    const entfernungFaktor = 1 - anteil * (1 - schadenAbfallMin);
    // HL-93: Weiches Schrot prallt an Panzerung ab, je dicker, desto mehr.
    const prall = def.schrote
      ? def.durchschlag / (def.durchschlag + (t.panzer?.dicke ?? 0))
      : 1;
    ergebnis.push({
      enemyId: t.enemyId,
      zone: t.zone,
      schaden:
        def.basisSchaden *
        z.faktor *
        entfernungFaktor *
        (rest / def.durchschlag) *
        (1 - (t.panzer?.schluck ?? 0)) *
        prall,
      punkt: t.punkt,
    });
    rest -= z.dicke + (t.panzer?.dicke ?? 0);
  }
  return ergebnis;
}
