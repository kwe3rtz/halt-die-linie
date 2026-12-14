// Sold-Rechnung (HL-08, design.md §16): Grundsold je Etappe, Kill-Sold,
// Todes-Verlust und -Gutschrift sowie das Modell des Etappen-Solds.
// Reine Rechnung, deterministisch; alle Zahlen in `src/data/wirtschaft.ts`.
import {
  FUNDSTELLEN_JE_ETAPPE,
  GRUNDSOLD_BASIS,
  GRUNDSOLD_WACHSTUM,
  KILL_SOLD,
  KILL_SOLD_BONUS,
  MODELL_KOPF_NAHKAMPF_ANTEIL,
  MODELL_WERTSACHEN_ANTEIL,
  MODELL_WERTSACHEN_WERT,
  TOD_GUTSCHRIFT_ANTEIL,
} from "../data/wirtschaft";
import { gegnerAnzahl } from "./wave";

function etappeNr(etappe: number): number {
  return Math.max(1, Math.floor(etappe));
}

/** Ungerundeter Grundsold `S(n) = 40 × 1,25^(n−1)`. */
function grundsoldRoh(etappe: number): number {
  return GRUNDSOLD_BASIS * GRUNDSOLD_WACHSTUM ** (etappeNr(etappe) - 1);
}

/** Grundsold der Etappe, gerundet. */
export function etappenGrundsold(etappe: number): number {
  return Math.round(grundsoldRoh(etappe));
}

/** Sold für einen Kill: 1, bei Kopftreffer oder Nahkampf 2. */
export function killSold(kopfOderNahkampf: boolean): number {
  return KILL_SOLD + (kopfOderNahkampf ? KILL_SOLD_BONUS : 0);
}

/** Gutschrift ins Lager beim Tod: die Hälfte des Einsatz-Solds, abgerundet. */
export function todesGutschrift(einsatzSold: number): number {
  return Math.floor(Math.max(0, einsatzSold) * TOD_GUTSCHRIFT_ANTEIL);
}

/** Verlust beim Tod: der Rest; zusammen mit der Gutschrift der ganze Sold. */
export function todesVerlust(einsatzSold: number): number {
  if (einsatzSold <= 0) {
    return 0;
  }
  return einsatzSold - todesGutschrift(einsatzSold);
}

/**
 * Erwarteter Sold eines Einsatzes (Referenzspieler, §16.2): mit
 * Wahrscheinlichkeit `ueberleben` die ganze Summe, sonst die Gutschrift.
 */
export function erwarteterEinsatzSold(
  summe: number,
  ueberleben: number,
): number {
  return ueberleben * summe + (1 - ueberleben) * TOD_GUTSCHRIFT_ANTEIL * summe;
}

/**
 * Modell des Etappen-Solds (design.md §16.3): Grundsold + Kills (mit
 * Kopf-/Nahkampf-Anteil) + geleerte Wertsachen. `S(n)` ungerundet.
 */
export function etappenSoldModell(etappe: number): number {
  const s = grundsoldRoh(etappe);
  const kills = gegnerAnzahl(etappe) * (1 + MODELL_KOPF_NAHKAMPF_ANTEIL);
  const wertsachen =
    FUNDSTELLEN_JE_ETAPPE *
    MODELL_WERTSACHEN_ANTEIL *
    MODELL_WERTSACHEN_WERT *
    s;
  return Math.round(s + kills + wertsachen);
}
