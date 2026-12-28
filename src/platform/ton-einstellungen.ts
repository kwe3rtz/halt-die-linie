// HL-47: reine Client-Einstellung. Der alte Lautstärkewert bleibt im
// Spielstand als Effektlautstärke erhalten; die Sim-Migration bleibt unberührt.
export const UMGEBUNG_SCHLUESSEL = "hdl-umgebung-lautstaerke";
function norm(wert: unknown, standard: number): number {
  return typeof wert === "number" && Number.isFinite(wert)
    ? Math.max(0, Math.min(1, wert))
    : standard;
}
export function ladeUmgebung(speicher: Storage | null, bisher: number): number {
  const standard = norm(bisher, 1);
  try {
    const roh = speicher?.getItem(UMGEBUNG_SCHLUESSEL);
    return roh == null ? standard : norm(JSON.parse(roh), standard);
  } catch {
    return standard;
  }
}
export function speichereUmgebung(
  speicher: Storage | null,
  wert: number,
): void {
  try {
    speicher?.setItem(UMGEBUNG_SCHLUESSEL, JSON.stringify(norm(wert, 1)));
  } catch {
    // Gesperrter Speicher: die gewählte Lautstärke gilt bis zum Neuladen.
  }
}
