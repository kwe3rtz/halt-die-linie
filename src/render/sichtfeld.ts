// Sichtfeld (#38): Grad → Bogenmaß für `camera.fov` (vertikal). Ohne
// Babylon-Import, damit es testbar ist.
import { nebenwaffen } from "../data/waffen";

export function sichtfeldRad(grad: number): number {
  return (grad * Math.PI) / 180;
}

/** Engeres Sichtfeld beim Zielen (HL-39) [C]: Nebenwaffen −15 %, Langwaffen −25 %. */
export function zielZoom(defId: string): number {
  return nebenwaffen.some((w) => w.id === defId) ? 0.15 : 0.25;
}

/** Zusätzlicher Zoom beim ruhigen Zielen (HL-46, HL-65) [C]: −30 % Sichtfeld. */
export const GENAU_ZOOM = 0.3;

/** Weicher Übergang 0..1 (Smoothstep), damit das Zielen nicht ruckt. */
export function weich(anteil: number): number {
  const a = Math.min(1, Math.max(0, anteil));
  return a * a * (3 - 2 * a);
}

/**
 * Sichtfeld in Bogenmaß beim Zielen (HL-39): das eingestellte Sichtfeld,
 * je nach Anteil um den Zoom der Waffe enger, mit `genau` (ruhig zielen, 0…1) noch
 * um `GENAU_ZOOM` weiter.
 */
export function zielSichtfeld(
  grad: number,
  defId: string | undefined,
  anteil: number,
  genau = 0,
): number {
  const zoom = defId === undefined ? 0 : zielZoom(defId);
  return (
    sichtfeldRad(grad) *
    (1 - zoom * weich(anteil)) *
    (1 - GENAU_ZOOM * weich(genau))
  );
}
