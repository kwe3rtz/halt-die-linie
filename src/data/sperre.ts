// Zahlen für die selbst gebaute Sperre im Graben (#138, design.md §20
// „Sperre im Graben“). Reine Daten; die Regeln stehen in `src/sim/sperre.ts`.
// Vorschlag von Claude, von Maximilian angenommen; Feinwerte **[C]**.

/** Ab dieser Etappe darf eine Sperre gebaut werden, einmal je Etappe. */
export const SPERRE_AB_ETAPPE = 2;
/** So lange (s) muss B gehalten werden, ohne sich zu bewegen. */
export const SPERRE_BAU_S = 3;
/** So viel Schaden hält sie aus. */
export const SPERRE_HP = 200;
/** Die Toten davor laufen so viel langsamer (Faktor). */
export const SPERRE_BREMSE = 0.5;
/** Bis so weit (m) vor der Sperre bremst sie. */
export const SPERRE_BREMS_M = 1.5;
/**
 * Schaden je Sekunde und Totem, der an ihr hängt **[C]**: wie an der Brüstung
 * (`BRUESTUNG_SCHADEN_PRO_S`). 200 Schaden halten einer allein 10 s, drei
 * gut 3 s.
 */
export const SPERRE_SCHADEN_PRO_S = 20;

/** Abstand (m) der Sperren-Mitte vor dem Spieler. */
export const SPERRE_ABSTAND_M = 1.4;
/** Tiefe (m) in Blickrichtung und Höhe (m). */
export const SPERRE_TIEFE_M = 0.6;
export const SPERRE_HOEHE_M = 1.2;
/** Größte Breite (m) quer zur Blickrichtung; sie reicht von Wand zu Wand. */
export const SPERRE_BREITE_MAX_M = 3;
/** Kleinste Breite (m); schmaler geht nicht (zu viel Wand). */
export const SPERRE_BREITE_MIN_M = 1;
/** Prüfhöhe (m über dem Boden) für die Wände links und rechts. */
export const SPERRE_PRUEF_HOEHE_M = 0.6;
/** So weit (m) darf der Boden unter der Sperre von der Fußhöhe abweichen. */
export const SPERRE_BODEN_TOLERANZ_M = 0.15;
