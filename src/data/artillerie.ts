// Zahlen für das Artilleriefeuer (#137, design.md §20 „Artilleriefeuer“).
// Reine Daten; die Regeln stehen in `src/sim/artillerie.ts`.
// Vorschlag von Claude, von Maximilian angenommen; Feinwerte **[C]**.

/** So viel Einsatz-Sold kostet ein Anruf am Feldtelefon. */
export const ARTILLERIE_PREIS = 150;
/** Sekunden vom Anruf bis zur ersten Granate. */
export const ARTILLERIE_VORLAUF_S = 4;
/** So viele Granaten schlagen ein. */
export const ARTILLERIE_GRANATEN = 6;
/** Abstand (s) zwischen zwei Einschlägen **[C]**: eine Salve, kein Schlag. */
export const ARTILLERIE_TAKT_S = 0.4;
/** Wirkungsradius (m) einer Granate. */
export const ARTILLERIE_RADIUS_M = 6;
/**
 * Mindestabstand (m) eines Einschlags von der Brüstung und vom Spieler,
 * damit man sich nicht selbst trifft.
 */
export const ARTILLERIE_MINDEST_M = 8;
/** Brocken verlieren so viel ihrer vollen Lebenspunkte je Granate. */
export const ARTILLERIE_BROCKEN_ANTEIL = 0.6;
/** Streuung (m) um das Ziel **[C]**: Granaten treffen nicht aufs Haar. */
export const ARTILLERIE_STREU_M = 1.5;
/** So lange (s) bleibt ein Einschlag fürs Bild sichtbar (Blitz, Staub). */
export const EINSCHLAG_SICHTBAR_S = 1.5;
/** Reichweite (m) des Feldtelefons für E, wie an der Munitionskiste. */
export const FELDTELEFON_REICHWEITE_M = 2;
