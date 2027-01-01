// Sold-Rechnung (HL-08, design.md §16): Grundsold je Etappe, Kill-Sold,
// Todes-Verlust und -Gutschrift sowie das Modell des Etappen-Solds.
// Reine Rechnung, deterministisch; alle Zahlen in `src/data/wirtschaft.ts`.
import {
  FUND_ANTEILE,
  FUNDSTELLEN_ARTEN,
  SELTENER_FUND,
  WERTSACHE_ANTEIL,
  WERTSACHE_ANTEIL_ZUWACHS,
} from "../data/funde";
import {
  FUNDSTELLEN_JE_ETAPPE,
  LINIE_ANTEIL,
  MODELL_LINIE_GEHALTEN,
  GRUNDSOLD_BASIS,
  GRUNDSOLD_WACHSTUM,
  KILL_SOLD,
  MODELL_KOPF_ANTEIL,
  MODELL_NAHKAMPF_ANTEIL,
  TOD_GUTSCHRIFT_ANTEIL,
  type KillArt,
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

/**
 * HL-79d „Linie gehalten“: jedes Segment, das in der Etappe nie offen war,
 * zahlt 10 % des Etappen-Grundsolds (gerundet je Segment).
 */
export function liniensold(etappe: number, gehalten: number): number {
  return (
    Math.max(0, gehalten) * Math.round(grundsoldRoh(etappe) * LINIE_ANTEIL)
  );
}

/**
 * Wert einer Wertsache als Anteil von `S(n)` (§10, HL-31): Etappe 1 5–10 %,
 * je weitere Etappe +1 Prozentpunkt, höchstens +10.
 */
export function wertsacheAnteil(etappe: number): { min: number; max: number } {
  const zuwachs = Math.min(
    WERTSACHE_ANTEIL_ZUWACHS.hoechstens,
    (etappeNr(etappe) - 1) * WERTSACHE_ANTEIL_ZUWACHS.jeEtappe,
  );
  return {
    min: WERTSACHE_ANTEIL.min + zuwachs,
    max: WERTSACHE_ANTEIL.max + zuwachs,
  };
}

/**
 * Wertsachen je Fundstelle im Schnitt (HL-53): alle Arten gleich häufig, der
 * seltene Fund zählt mit seinem mehrfachen Wert.
 */
export function wertsachenJeFundstelle(): number {
  const summe = FUNDSTELLEN_ARTEN.reduce(
    (s, art) => s + FUND_ANTEILE[art].wertsache / 100,
    0,
  );
  const selten = 1 + SELTENER_FUND.chance * (SELTENER_FUND.faktor - 1);
  return (summe / FUNDSTELLEN_ARTEN.length) * selten;
}

/** Sold für einen Kill: Schuss 1, Kopfschuss 2, Nahkampf 3 (HL-22). */
export function killSold(art: KillArt): number {
  return KILL_SOLD[art];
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
  const kills =
    gegnerAnzahl(etappe) *
    (KILL_SOLD.koerper +
      MODELL_KOPF_ANTEIL * (KILL_SOLD.kopf - KILL_SOLD.koerper) +
      MODELL_NAHKAMPF_ANTEIL * (KILL_SOLD.nahkampf - KILL_SOLD.koerper));
  const spanne = wertsacheAnteil(etappe);
  const wertsachen =
    FUNDSTELLEN_JE_ETAPPE *
    wertsachenJeFundstelle() *
    ((spanne.min + spanne.max) / 2) *
    s;
  return Math.round(
    s + kills + wertsachen + liniensold(etappe, MODELL_LINIE_GEHALTEN),
  );
}
