/** Alle Messwerte müssen positiv und endlich sein: keine stillen NaN-Erfolge. */
const gueltig = (wert: number): boolean => Number.isFinite(wert) && wert > 0;

/** Reale Zeit pro Bild, einschließlich langsamer Frames. */
export function frameZeit(dauerMs: number, intervalle: number): number {
  if (
    !gueltig(dauerMs) ||
    !gueltig(intervalle) ||
    !Number.isInteger(intervalle)
  ) {
    throw new Error("Keine gültige Frame-Messung (Zeit/Anzahl prüfen).");
  }
  return dauerMs / intervalle;
}

/** Ein Messfenster: echte Dauer und Anzahl der Bilder darin. */
export interface Fenster {
  dauerMs: number;
  intervalle: number;
}

/** Beste (kleinste) Zeit pro Bild über mehrere Fenster. Auf geteilten Runnern
 * schwankt die Software-Grafik stark (370 bis 680 ms, siehe #261); ein
 * Ausreißer soll nicht als Regression zählen, ein dauerhaft langsames Spiel
 * schon, denn dann sind alle Fenster langsam. */
export function besteFrameZeit(fenster: Fenster[]): number {
  if (fenster.length === 0) {
    throw new Error("Keine gültige Frame-Messung (kein Messfenster).");
  }
  return Math.min(...fenster.map((f) => frameZeit(f.dauerMs, f.intervalle)));
}

export interface Messwerte {
  frameMs: number;
  richtwertMs: number;
  /** Lebender JavaScript-Heap in Byte, nach der Speicherbereinigung. */
  heap10: number;
  heap60: number;
}

/** Auswertung getrennt vom Browser, damit Grenzwerte auch im normalen Check
 * geprüft werden, ohne einen Browser starten zu müssen. */
export function pruefeMesswerte(w: Messwerte): string[] {
  const fehler: string[] = [];
  if (!gueltig(w.frameMs) || !gueltig(w.richtwertMs)) {
    fehler.push("Frame-Zeit oder Richtwert fehlt/ist ungültig.");
  } else if (w.frameMs > w.richtwertMs * 1.2) {
    fehler.push(
      `Frame-Zeit ${w.frameMs.toFixed(1)} ms: mehr als 20 % über Richtwert ${w.richtwertMs.toFixed(1)} ms (Grenze ${(w.richtwertMs * 1.2).toFixed(1)} ms).`,
    );
  }
  if (!gueltig(w.heap10) || !gueltig(w.heap60)) {
    fehler.push("Speicher-Messwert fehlt/ist ungültig.");
  } else if (w.heap60 > w.heap10 * 1.5) {
    fehler.push(
      `Speicher: nach 60 s ${(w.heap60 / 1048576).toFixed(1)} MiB, nach 10 s ${(w.heap10 / 1048576).toFixed(1)} MiB – mehr als 50 % gewachsen.`,
    );
  }
  return fehler;
}
