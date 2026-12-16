// Funde und Fundstellen (HL-15, design.md §5, §9, §10). Reine Daten; die
// Regeln stehen in `src/sim/funde.ts`.

/** Was in einer Fundstelle liegen kann (§10). */
export type FundArt = "wertsache" | "pistole" | "grabendolch" | "stahlhelm";

/** Wie eine Fundstelle aussieht (§5). */
export type FundstellenArt = "leiche" | "kiste" | "tornister";

export const FUNDSTELLEN_ARTEN: readonly FundstellenArt[] = [
  "leiche",
  "kiste",
  "tornister",
];

/** Anzeigenamen der Fundstellen („Tornister plündern“). */
export const FUNDSTELLEN_NAMEN: Readonly<Record<FundstellenArt, string>> = {
  leiche: "Gefallenen",
  kiste: "Kiste",
  tornister: "Tornister",
};

/** Anteile der Fundsorten in Prozent: 60/15/10/15 (§10, [M]). */
export const FUND_ANTEILE: readonly { art: FundArt; anteil: number }[] = [
  { art: "wertsache", anteil: 60 },
  { art: "pistole", anteil: 15 },
  { art: "grabendolch", anteil: 10 },
  { art: "stahlhelm", anteil: 15 },
];

/** Zustand gefundener Ausrüstung: 30–70 % (§10). */
export const FUND_ZUSTAND = { min: 0.3, max: 0.7 } as const;

/** Wert einer Wertsache als Anteil des Grundsolds der Fund-Etappe: 5–10 % (§10). */
export const WERTSACHE_ANTEIL = { min: 0.05, max: 0.1 } as const;
/**
 * HL-31: Ab Etappe 2 steigt der Anteil je Etappe um 1 Prozentpunkt, höchstens
 * um 10 (ab Etappe 11: 15–20 %).
 */
export const WERTSACHE_ANTEIL_ZUWACHS = {
  jeEtappe: 0.01,
  hoechstens: 0.1,
} as const;

/** Die drei Wertsachen (§10); welche es ist, ist nur Anzeige. */
export const WERTSACHEN_NAMEN: readonly string[] = [
  "Taschenuhr",
  "Feldpostbrief",
  "Orden",
];

/** Anzeigenamen der Ausrüstungs-Funde. */
export const FUND_NAMEN: Readonly<
  Record<Exclude<FundArt, "wertsache">, string>
> = {
  pistole: "P08",
  grabendolch: "Grabendolch",
  stahlhelm: "Stahlhelm (verbeult)",
};

/** Plätze im Brotbeutel (§9). */
export const BROTBEUTEL_PLAETZE = 4;

/** Plündern: E so lange halten (§5). */
export const PLUENDERN_S = 1;

/** Setzung: so nah (m, waagerecht) muss der Spieler an der Fundstelle stehen. */
export const PLUENDERN_REICHWEITE_M = 1.5;

/** Setzung: höchster Höhenunterschied (m) zwischen Spieler und Fundstelle. */
export const PLUENDERN_HOEHE_M = 1.5;

/** Ein Brocken lässt mit dieser Chance zusätzlich etwas fallen (§10). */
export const BROCKEN_FUND_CHANCE = 0.05;

/** Plätze im Lager (§9). Gekauftes und Getragenes belegen keinen. */
export const LAGER_PLAETZE = 12;

/** Zustand wirkt auf Schaden bzw. Schutz: `ZUSTAND_BASIS + (1 − ZUSTAND_BASIS) × Zustand` (§10). */
export const ZUSTAND_BASIS = 0.5;

/** Instand setzen höchstens bis zu diesem Zustand (§10). */
export const INSTAND_MAX = 0.9;

/** Instand setzen kostet `INSTAND_ANTEIL × Kaufpreis × fehlender Zustand` (§10). */
export const INSTAND_ANTEIL = 0.4;

/** Verkaufen bringt `VERKAUF_ANTEIL × Kaufpreis × Zustand` (§10). */
export const VERKAUF_ANTEIL = 0.25;
