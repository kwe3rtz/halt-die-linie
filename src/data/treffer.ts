// Treffer-Balancing (HL-03, design.md). Alle Werte PLATZHALTER.

/** Schadensfaktor auf `basisSchaden` bei einem Kopftreffer. */
export const KOPFTREFFER_FAKTOR = 2;

/** Kopfzone: die oberen 0,25 m der Gegnerhöhe. */
export const KOPF_ZONE_M = 0.25;

/** Sekunden, die eine Leiche liegen bleibt, bevor sie aus dem Zustand fällt. */
export const LEICHE_LIEGEZEIT_S = 4;

/** Trefferzonen eines Gegners (HL-26). */
export type Zone = "kopf" | "rumpf" | "arm" | "bein";

/**
 * Dicke (verbraucht Durchschlagskraft) und Schadensfaktor je Zone (HL-26,
 * PLATZHALTER). Der Kopf-Faktor ist `KOPFTREFFER_FAKTOR`.
 */
export const ZONEN: Readonly<Record<Zone, { dicke: number; faktor: number }>> =
  {
    kopf: { dicke: 40, faktor: KOPFTREFFER_FAKTOR },
    rumpf: { dicke: 120, faktor: 1 },
    arm: { dicke: 30, faktor: 1 },
    bein: { dicke: 60, faktor: 1 },
  };

/** Beinzone: Trefferhöhe unter 0,8 m über dem Fuß. */
export const BEIN_ZONE_HOEHE_M = 0.8;

/** Armzone: seitlicher Abstand ab diesem Anteil des Gegnerradius. */
export const ARM_ZONE_RADIUS_ANTEIL = 0.6;
