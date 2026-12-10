// Sichtfeld (#38): Grad → Bogenmaß für `camera.fov` (vertikal). Ohne
// Babylon-Import, damit es testbar ist.

export function sichtfeldRad(grad: number): number {
  return (grad * Math.PI) / 180;
}
