// Sammelstücke (HL-74, design.md §10). Reine Daten; gewürfelt wird in
// `src/sim/funde.ts`, die Sammlung führt `src/sim/sammlung.ts`.
import type { FundstellenArt } from "./funde";

/**
 * Setzung: Anteil der Wertsachen, die ein Sammelstück sind (rund eines in
 * sechs Etappen bei drei Fundstellen).
 */
export const SAMMELSTUECK_CHANCE = 0.1;

export type SammelstueckId =
  | "erkennungsmarke"
  | "soldbuch"
  | "mundharmonika"
  | "taschenkompass"
  | "koppelschloss"
  | "fotografie"
  | "liederbuch"
  | "skatblatt"
  | "tabakdose"
  | "feldpostkarte"
  | "granathuelse"
  | "fliegerpfeil";

export interface SammelstueckDef {
  id: SammelstueckId;
  name: string;
  /** Kurze Beschreibung für die Seite „Sammlung“. */
  text: string;
  /** Nur an dieser Art von Fundstelle (der Ort verrät den Inhalt, HL-53). */
  fundort: FundstellenArt;
  /** Platzhalter, bis es ein Bild gibt. */
  zeichen: string;
}

/** Setzung: zwölf Stücke, verteilt etwa nach den Wertsachen je Fundstelle. */
export const SAMMELSTUECKE: readonly SammelstueckDef[] = [
  {
    id: "erkennungsmarke",
    name: "Erkennungsmarke",
    text: "Zinkblech mit Einheit und Nummer. Der Name ist kaum noch zu lesen.",
    fundort: "leiche",
    zeichen: "Em",
  },
  {
    id: "soldbuch",
    name: "Soldbuch",
    text: "Jede Löhnung säuberlich eingetragen, bis zum letzten Monat.",
    fundort: "leiche",
    zeichen: "Sb",
  },
  {
    id: "mundharmonika",
    name: "Mundharmonika",
    text: "Zwei Töne klemmen. Für ein Lied am Abend reicht es noch.",
    fundort: "leiche",
    zeichen: "Mh",
  },
  {
    id: "taschenkompass",
    name: "Taschenkompass",
    text: "Das Glas ist gesprungen, die Nadel zeigt noch nach Norden.",
    fundort: "leiche",
    zeichen: "Ko",
  },
  {
    id: "koppelschloss",
    name: "Koppelschloss",
    text: "Messing mit Krone, blank geputzt trotz all dem Schlamm.",
    fundort: "leiche",
    zeichen: "Ks",
  },
  {
    id: "fotografie",
    name: "Vergilbte Fotografie",
    text: "Eine Familie vor einem Gartenzaun. Auf der Rückseite: „Komm heim.“",
    fundort: "leiche",
    zeichen: "Fo",
  },
  {
    id: "liederbuch",
    name: "Liederbuch",
    text: "Eselsohren an den traurigen Liedern, Kaffeeflecken an den lustigen.",
    fundort: "tornister",
    zeichen: "Lb",
  },
  {
    id: "skatblatt",
    name: "Skatblatt",
    text: "32 Karten, der Kreuz-Bube ist aus Pappe nachgemalt.",
    fundort: "tornister",
    zeichen: "Sk",
  },
  {
    id: "tabakdose",
    name: "Tabakdose",
    text: "Eine Delle im Deckel, innen riecht es noch nach besseren Tagen.",
    fundort: "tornister",
    zeichen: "Td",
  },
  {
    id: "feldpostkarte",
    name: "Bemalte Feldpostkarte",
    text: "Ein Dorf in Wasserfarben, nie abgeschickt.",
    fundort: "tornister",
    zeichen: "Fk",
  },
  {
    id: "granathuelse",
    name: "Verzierte Granathülse",
    text: "Grabenkunst: Eichenlaub, mit einem Nagel in Messing getrieben.",
    fundort: "kiste",
    zeichen: "Gh",
  },
  {
    id: "fliegerpfeil",
    name: "Fliegerpfeil",
    text: "Ein Stahlpfeil, wie ihn Flugzeuge zu Hunderten abwarfen.",
    fundort: "kiste",
    zeichen: "Fp",
  },
];

/** Das Stück mit dieser Id; unbekannt → `undefined`. */
export function sammelstueck(id: unknown): SammelstueckDef | undefined {
  return SAMMELSTUECKE.find((s) => s.id === id);
}
