// Zahlen für den Veteranen (HL-48, design.md §6 „Der Veteran“): ein seltener
// Toter mit Kampferfahrung, der dem lange gezielten Schuss ausweicht. Reine
// Daten; die Regeln stehen in `src/sim/veteran.ts`. Alles **[C]**.

/** Ab dieser Etappe kann ein Veteran dabei sein. */
export const VETERAN_AB_ETAPPE = 3;
/** Chance je neuem Toten (ab `VETERAN_AB_ETAPPE`). Etwa jede zweite Etappe einer. */
export const VETERAN_CHANCE = 0.02;
/** So oft weicht ein Veteran höchstens aus (gewürfelt 1 oder 2). */
export const VETERAN_AUSWEICHEN_MIN = 1;
export const VETERAN_AUSWEICHEN_MAX = 2;

/** So weit (m) darf das Fadenkreuz an seiner Brust vorbeizeigen. */
export const VISIER_RADIUS_M = 0.6;
/** Brusthöhe über dem Fußpunkt (m), auf die das Visier zielt. */
export const VISIER_HOEHE_M = 1.3;
/** Verlässt er das Visier, sinkt die Zielzeit doppelt so schnell. */
export const VISIER_ABBAU = 2;

/** Nach so viel Zielzeit (s) gibt er sein Zeichen: stehen bleiben, herschauen. */
export const ZEICHEN_AB_S = 1.5;
/** So lange (s) steht er und schaut zum Spieler. */
export const ZEICHEN_S = 0.6;
/** Ab so viel Zielzeit (s) weicht er beim Schuss aus. */
export const AUSWEICHEN_AB_S = 2;

/** Seitschritt: so weit (m) in so kurzer Zeit (s). */
export const SEITSCHRITT_M = 1.1;
export const SEITSCHRITT_S = 0.3;
/** Ducken: so tief (m) und so lange (s), samt Ab- und Aufrichten. */
export const DUCKEN_TIEFE_M = 0.75;
export const DUCKEN_S = 0.7;
/** Ab- bzw. Aufrichten dauert je so lange (s). */
export const DUCKEN_RAMPE_S = 0.12;

/** Cheat „Veteran schicken“: so weit (m) vor der Brüstung taucht er auf. */
export const VETERAN_CHEAT_VOR_M = 18;
