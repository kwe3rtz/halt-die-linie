// Gemeinsamer Look aller Anzeigen (Maximilian, 1.1.2027): eine Schrift, ein
// Farbton für Icons. Farbe steht nur da, wo sie etwas bedeutet (Blut, Warnung,
// Zustand, später verbesserte Waffen), nie als Schmuck einzelner Bilder.

/** Schreibmaschine: die eine Schrift im ganzen Spiel. */
export const SCHRIFT = `"Courier Prime", "Courier New", Courier, monospace`;

/**
 * Bringt goldene und bunte Icons auf den Knochenton der Waffenbilder (CSS
 * `filter`). So passen auch neue Bilder ohne Nacharbeit dazu.
 */
export const ICON_TON = "grayscale(1) sepia(0.22) brightness(1.12)";
/** Dasselbe auf hellem Papier: dunkler, sonst verschwimmen sie. */
export const ICON_TON_PAPIER = "grayscale(1) sepia(0.3) brightness(0.72)";
