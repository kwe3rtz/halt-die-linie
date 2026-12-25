// Perks (HL-73, WAFFEN.md „Perks“): einmal kaufen, dann im Unterstand anlegen.
// Es zählt nur, was in einem Perk-Platz liegt. Preise, Plätze und Wirkungen
// stehen hier; Logik (`src/sim/perks.ts`) und UI lesen nur.

export type PerkId = "bandelier" | "schnelllader" | "ruhigerAtem";

export interface PerkDef {
  id: PerkId;
  name: string;
  /** Kaufpreis in Sold (einmalig). [C] */
  preis: number;
}

export const PERKS: readonly PerkDef[] = [
  { id: "bandelier", name: "Bandelier", preis: 90 },
  { id: "ruhigerAtem", name: "Ruhiger Atem", preis: 110 },
  { id: "schnelllader", name: "Schnelllader", preis: 150 },
];

/** Perk-Plätze von Anfang an. [C] */
export const PERK_PLAETZE_START = 1;
/** Ab diesem Rekord (gehaltene Etappen) gibt es einen zweiten Platz. [C] */
export const ZWEITER_PERK_PLATZ_AB_REKORD = 5;

/** Bandelier: +50 % Reservemunition der Langwaffe, auf ganze Packungen gerundet. */
export const BANDELIER_RESERVE = 0.5;
/** Schnelllader: −30 % Nachladezeit jeder Schusswaffe. */
export const SCHNELLLADER_NACHLADEN = 0.3;
/** Ruhiger Atem: −40 % Schwanken beim Zielen mit der Langwaffe. */
export const RUHIGER_ATEM_SCHWANKEN = 0.4;
