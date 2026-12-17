// Trefferkörper der Toten (HL-33, design.md §8): je Art und Haltung einfache
// Kapseln je Körperteil. Die Werte in `trefferkoerper.ts` erzeugt
// `npm run assets:trefferkoerper` aus den Modellmaßen (`tools/zombie-modelle.ts`).
import type { Zone } from "./treffer";

/** Körperteil eines Trefferkörpers; je Arm und Bein links (L) und rechts (R). */
export type Glied = "kopf" | "rumpf" | "armL" | "armR" | "beinL" | "beinR";

/** Trefferzone je Körperteil (Panzerung und Durchschlag wie bisher, HL-26). */
export const GLIED_ZONE: Readonly<Record<Glied, Zone>> = {
  kopf: "kopf",
  rumpf: "rumpf",
  armL: "arm",
  armR: "arm",
  beinL: "bein",
  beinR: "bein",
};

/**
 * Feste Haltungen der Sim: je Lauf-Zustand eine, Klettern in vier Abschnitten
 * der Kletterbahn (Viertel 1–4).
 */
export const TREFFER_HALTUNGEN = [
  "gehen",
  "rennen",
  "schlagen",
  "klettern1",
  "klettern2",
  "klettern3",
  "klettern4",
] as const;

export type TrefferHaltung = (typeof TREFFER_HALTUNGEN)[number];

/**
 * Kapsel: Strecke `a`–`b` mit Radius `r`, in Metern relativ zum Fußpunkt.
 * Das Modell blickt entlang +z, links ist +x.
 */
export interface TrefferKapsel {
  g: Glied;
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  r: number;
}

export type TrefferKoerperArt = "schlurfer" | "laeufer" | "brocken";

export type TrefferKoerperTabelle = Readonly<
  Record<
    TrefferKoerperArt,
    Readonly<Record<TrefferHaltung, readonly TrefferKapsel[]>>
  >
>;
