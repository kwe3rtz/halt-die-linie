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

// --- Sold (design.md §16.1) --------------------------------------------------

/** Grundsold der Etappe 1: `S(n) = 40 × 1,25^(n−1)`. */
export const GRUNDSOLD_BASIS = 40;
/** Wachstum des Grundsolds je weiterer Etappe. */
export const GRUNDSOLD_WACHSTUM = 1.25;
/** Art eines Kills für den Sold (HL-22). */
export type KillArt = "koerper" | "kopf" | "nahkampf";
/** Sold je Kill nach Art: Schuss 1, Kopfschuss 2, Nahkampf 3 (design.md §16.1, [M]). */
export const KILL_SOLD: Readonly<Record<KillArt, number>> = {
  koerper: 1,
  kopf: 2,
  nahkampf: 3,
};
/** Anteil des Einsatz-Solds, der beim Tod ins Lager gutgeschrieben wird. */
export const TOD_GUTSCHRIFT_ANTEIL = 0.5;
/** Lebenspunkte, die die Atempause am Stopp-Bildschirm zurückgibt. */
export const ATEMPAUSE_LP = 30;
/** Modellannahme: Anteil der Kills mit Kopfschuss (HL-22, Setzung). */
export const MODELL_KOPF_ANTEIL = 0.2;
/** Modellannahme: Anteil der Kills im Nahkampf (HL-22, Setzung). */
export const MODELL_NAHKAMPF_ANTEIL = 0.1;

// --- Übergang (design.md §5) -------------------------------------------------

/** Fundstellen (Wertsachen) je Etappe. */
export const FUNDSTELLEN_JE_ETAPPE = 3;
/** Modellannahme: Anteil der Fundstellen, den der Spieler leert. */
export const MODELL_WERTSACHEN_ANTEIL = 0.6;
/** Wert je Wertsache als Anteil von `S(n)`. */
export const MODELL_WERTSACHEN_WERT = 0.075;
/** Dauer des Übergangs in Sekunden. */
export const UEBERGANG_DAUER_S = { min: 20, max: 30 } as const;
/** Anzahl Nachzügler im Übergang. */
export const NACHZUEGLER_ANZAHL = { min: 3, max: 5 } as const;
/** Setzung: Sekunden zwischen zwei Nachzüglern. */
export const NACHZUEGLER_ABSTAND_S = 2.5;
/** Requisiten je Abschnitt des Übergangs. */
export const REQUISITEN_JE_ABSCHNITT = 5;
