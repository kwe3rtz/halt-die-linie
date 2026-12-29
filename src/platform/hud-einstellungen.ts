// HL-76: Darstellungseinstellung außerhalb der Sim und ihres Spielstands.
export const LP_ZAHL_SCHLUESSEL = "hdl-lp-zahl";
export function ladeLpZahl(speicher: Storage | null): boolean {
  try {
    return speicher?.getItem(LP_ZAHL_SCHLUESSEL) === "true";
  } catch {
    return false;
  }
}
export function speichereLpZahl(
  speicher: Storage | null,
  sichtbar: boolean,
): void {
  try {
    speicher?.setItem(LP_ZAHL_SCHLUESSEL, String(sichtbar));
  } catch {
    // Gesperrter Speicher: die Einstellung gilt bis zum Neuladen.
  }
}
