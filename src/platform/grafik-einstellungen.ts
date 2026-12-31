// HL-77: reine Renderer-Einstellung, unabhängig vom Sim-Spielstand.
import type { Speicher } from "./speicher";
export const AUFLOESUNGSSTUFEN = [50, 75, 100] as const;
export type Aufloesung = (typeof AUFLOESUNGSSTUFEN)[number];
export const AUFLOESUNG_STANDARD: Aufloesung = 100;
const SCHLUESSEL = "hdl-aufloesung";
export const aufloesungsStufe = (wert: number): Aufloesung =>
  AUFLOESUNGSSTUFEN.find((stufe) => stufe === wert) ?? AUFLOESUNG_STANDARD;
export function ladeAufloesung(speicher: Speicher | null): Aufloesung {
  try {
    return aufloesungsStufe(Number(speicher?.getItem(SCHLUESSEL)));
  } catch {
    return AUFLOESUNG_STANDARD;
  }
}
export function speichereAufloesung(
  speicher: Speicher | null,
  wert: Aufloesung,
): void {
  try {
    speicher?.setItem(SCHLUESSEL, String(wert));
  } catch {
    // Gesperrter Speicher: Einstellung bleibt für die Sitzung gültig.
  }
}
