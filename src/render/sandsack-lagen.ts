// Sandsack-Lagen der Brüstung (HL-06): rein, ohne Babylon, damit in Vitest
// prüfbar. Je Segment liegen `ceil(maxHp / FLICKEN_HP)` Blöcke nebeneinander;
// eine Lage Flicken (+`FLICKEN_HP`) entspricht genau einem Block.
import { FLICKEN_HP } from "../data/wirtschaft";

/** Blöcke eines Segments mit `maxHp` Haltepunkten. */
export function lagenAnzahl(maxHp: number): number {
  return maxHp > 0 ? Math.ceil(maxHp / FLICKEN_HP) : 0;
}

/**
 * Welche der `anzahl` Blöcke (West → Ost) bei `hp` noch liegen: sichtbar sind
 * `ceil(hp / FLICKEN_HP)`. Abgetragen wird von der Mitte nach außen (bei
 * Gleichstand zuerst der westliche) — die Ecken an den Traversen halten am
 * längsten.
 */
export function sichtbareLagen(anzahl: number, hp: number): boolean[] {
  const sichtbar = Number.isFinite(hp)
    ? Math.max(0, Math.min(anzahl, Math.ceil(hp / FLICKEN_HP)))
    : hp > 0
      ? anzahl
      : 0;
  const mitte = (anzahl - 1) / 2;
  // Abtrag-Reihenfolge: nächste zur Mitte zuerst.
  const reihenfolge = Array.from({ length: anzahl }, (_, i) => i).sort(
    (a, b) => Math.abs(a - mitte) - Math.abs(b - mitte) || a - b,
  );
  const out = new Array<boolean>(anzahl).fill(true);
  for (let k = 0; k < anzahl - sichtbar; k += 1) {
    out[reihenfolge[k]!] = false;
  }
  return out;
}
