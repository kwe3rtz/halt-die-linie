// Gegner nach Design §6: Schlurfer, Läufer, Brocken.
// Alle drei laufen auf den Spieler zu und schlagen im Nahkampf; sie
// unterscheiden sich nur in Lebenspunkten, Tempo und Schaden.
import type { EnemyDef } from "./schema";

/**
 * So viel (m) darf der Spieler höher oder tiefer stehen, damit ein Schlag ihn
 * trifft (#217) **[C]**: vom Laufgang bis auf den Feuertritt (1,9 m), nicht bis
 * auf eine Krone (3 m).
 */
export const SCHLAG_HOEHE_M = 2.2;

/** Schlurfer — der Standardgegner: zäh genug für zwei Treffer, mittleres Tempo. */
export const schlurfer: EnemyDef = {
  id: "schlurfer",
  name: "Schlurfer",
  hp: 100,
  tempo: 1, // Faktor auf BASIS_TEMPO (2,6 m/s)
  schaden: 10, // pro Schlag
  schlagIntervall: 1.1, // s zwischen zwei Schlägen
};

/**
 * Läufer — schnell, aber schwach: rennt der Meute voraus. Tempo so gewählt,
 * dass auch das schnellste Exemplar (Streuung +15 %) einen gehenden Spieler
 * (4,5 m/s) nicht einholt.
 */
export const laeufer: EnemyDef = {
  id: "laeufer",
  name: "Läufer",
  hp: 60,
  tempo: 1.5,
  schaden: 7,
  schlagIntervall: 1.1,
};

/** Brocken — langsam, aber zäh; kommt als Letzter an und schlägt hart zu. */
export const brocken: EnemyDef = {
  id: "brocken",
  name: "Brocken",
  hp: 180,
  tempo: 0.65,
  schaden: 16,
  schlagIntervall: 1.1,
};

/** Alle Gegner in fester Reihenfolge; Nachschlag über `id`. */
export const gegnerDefs: readonly EnemyDef[] = [schlurfer, laeufer, brocken];
