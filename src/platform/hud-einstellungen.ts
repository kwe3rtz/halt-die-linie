// HL-76: Darstellungseinstellung außerhalb der Sim und ihres Spielstands.
import type { Speicher } from "./speicher";
export const LP_ZAHL_SCHLUESSEL = "hdl-lp-zahl";
export function ladeLpZahl(speicher: Speicher | null): boolean {
  try {
    return speicher?.getItem(LP_ZAHL_SCHLUESSEL) === "true";
  } catch {
    return false;
  }
}
export function speichereLpZahl(
  speicher: Speicher | null,
  sichtbar: boolean,
): void {
  try {
    speicher?.setItem(LP_ZAHL_SCHLUESSEL, String(sichtbar));
  } catch {
    // Gesperrter Speicher: die Einstellung gilt bis zum Neuladen.
  }
}
