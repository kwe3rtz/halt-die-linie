// Zahlen der Etappe (design.md §6, „Wellen innerhalb einer Etappe“). Reine
// Daten; die Regeln dazu stehen in `src/sim/wave.ts`.
import { brocken, laeufer, schlurfer } from "./gegner";

/** Gegner in Etappe 1: `G(n) = 24 + 6 × (n − 1)`. */
export const ETAPPE_BASIS_GEGNER = 24;
/** Gegner mehr je weiterer Etappe. */
export const ETAPPE_ZUWACHS_GEGNER = 6;
/** Anteil der Etappen-Gegner je Welle (Welle 1 bis 4). */
export const WELLEN_ANTEILE = [0.15, 0.2, 0.3, 0.35] as const;
/** Sekunden zwischen zwei gestaffelten Spawns einer Welle … */
export const SPAWN_ABSTAND_S = 2.5;
/** … mit dieser Streuung (± Anteil), damit kein Metronom-Takt entsteht. */
export const SPAWN_STREUUNG = 0.25;
/** Pause, nachdem der letzte Gegner einer Welle gefallen ist. */
export const WELLEN_PAUSE_S = 4;
/** Spätestens so viele Sekunden nach Wellenbeginn kommt die nächste Welle. */
export const WELLE_SPAETESTENS_S = 45;
/** HP-Faktor der Gegner: `1 + 0,20 × (n − 1)`. */
export const HP_ZUWACHS_JE_ETAPPE = 0.2;
/** Höchstens so viele lebende Gegner; der Rest wird zurückgehalten. */
export const MAX_LEBENDE_GEGNER = 30;
/** Setzung: 5 s Aufbau bis zur ersten Welle; der Pfiff kommt mit Welle 1. */
export const ETAPPE_AUFBAU_S = 5;

/**
 * Gegner-Mischung: relative Gewichte und ab welcher Etappe die Klasse kommt.
 * Schlurfer 60 (ab 1), Läufer 25 (ab 2), Brocken 15 (ab 4).
 */
export const MISCHUNG: readonly {
  defId: string;
  gewicht: number;
  abEtappe: number;
}[] = [
  { defId: schlurfer.id, gewicht: 60, abEtappe: 1 },
  { defId: laeufer.id, gewicht: 25, abEtappe: 2 },
  { defId: brocken.id, gewicht: 15, abEtappe: 4 },
];

/** Debug-Schalter `?etappe=N`: höchste Start-Etappe (Etappe 99 = 612 Gegner). */
export const MAX_START_ETAPPE = 99;

// --- Brüstung (design.md §5) -------------------------------------------------

/** Haltepunkte eines Brüstungs-Segments (vor Etappen-Faktor). */
export const BRUESTUNG_SEGMENT_HP = 300;
/** Schaden je Toter am Segment und Sekunde. */
export const BRUESTUNG_SCHADEN_PRO_S = 20;
/** Dauer des Hineinkletterns über eine offene Brüstung. */
export const KLETTERN_S = 1.5;
/** Höchstabstand des Spielers zur Brüstungslinie, um zu flicken. */
export const BRUESTUNG_SPIELER_ABSTAND_M = 1.6;
/** Sekunden je Flick-Lage (E halten). */
export const FLICKEN_INTERVALL_S = 1.2;
/** Haltepunkte je Flick-Lage. */
export const FLICKEN_HP = 60;
/** Setzung: ein Toter in diesem Radius (m) um den Spieler stoppt das Flicken. */
export const FLICKEN_DRUCK_RADIUS_M = 4;
/**
 * Höchstabstand (m, XZ) Toter ↔ Spieler, über den ein Toter an der Brüstung
 * den Spieler dahinter schlägt; wer weiter weg steht, schlägt die Sandsäcke.
 * Gleich der Spaten-Reichweite (`grabenspaten.reichweite`): fair in beide
 * Richtungen.
 */
export const ANGRIFF_UEBER_BRUESTUNG_M = 2.2;
