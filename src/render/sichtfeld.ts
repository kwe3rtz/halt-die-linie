// Sichtfeld (#38): Grad → Bogenmaß für `camera.fov` (vertikal). Ohne
// Babylon-Import, damit es testbar ist.

export function sichtfeldRad(grad: number): number {
  return (grad * Math.PI) / 180;
}

/** Sichtfeld beim Zielen (HL-39): `minus` (0..1) der Grundweite bei Blende 1. */
export function zielSichtfeldRad(
  basisRad: number,
  blend: number,
  minus: number,
): number {
  return basisRad * (1 - blend * minus);
}
