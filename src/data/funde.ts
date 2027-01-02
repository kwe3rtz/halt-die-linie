// Funde und Fundstellen (HL-15, design.md §5, §9, §10). Reine Daten; die
// Regeln stehen in `src/sim/funde.ts`.

/** Was in einer Fundstelle liegen kann (§10). */
export type FundArt = "wertsache" | "munition" | AusruestungsArt;

/** Gefundene Ausrüstung (§9): kommt in den Brotbeutel und ins Lager. */
export type AusruestungsArt = "pistole" | "grabendolch" | "stahlhelm";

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

/**
 * HL-53: Der Ort verrät den Inhalt (§10, [M]). Anteile in Prozent je
 * Fundstelle; was Ausrüstung ist, entscheidet `AUSRUESTUNG_GEWICHTE`.
 */
export const FUND_ANTEILE: Readonly<
  Record<
    FundstellenArt,
    { wertsache: number; munition: number; ausruestung: number }
  >
> = {
  leiche: { wertsache: 90, munition: 0, ausruestung: 10 },
  kiste: { wertsache: 35, munition: 60, ausruestung: 5 },
  tornister: { wertsache: 50, munition: 0, ausruestung: 50 },
};

/** Ausrüstung untereinander: P08 15 : Grabendolch 10 : Stahlhelm 15 (§10). */
export const AUSRUESTUNG_GEWICHTE: readonly {
  art: AusruestungsArt;
  gewicht: number;
}[] = [
  { art: "pistole", gewicht: 15 },
  { art: "grabendolch", gewicht: 10 },
  { art: "stahlhelm", gewicht: 15 },
];

/**
 * HL-53: Packungen (Ladestreifen, Magazine) je Munitionsfund und Waffe.
 * Andere Schusswaffen: `FUND_MUNITION_ANTEIL` ihrer Reserve.
 */
export const FUND_MUNITION_PACKUNGEN: Readonly<Record<string, number>> = {
  "langgewehr-m98": 2,
  "pistole-p08": 1,
  "enfeld-mk3": 2,
  "karabiner-m98": 2,
  "webbley-mk6": 8,
  "grabenflinte-m97": 5,
};

/** HL-53: Munitionsfund für alle übrigen Schusswaffen, Anteil der Reserve. */
export const FUND_MUNITION_ANTEIL = 0.2;

/** HL-53: Der seltene Fund unter den Wertsachen, dreifacher Wert (§10). */
export const SELTENER_FUND = {
  name: "Goldene Taschenuhr",
  chance: 0.05,
  faktor: 3,
} as const;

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
export const FUND_NAMEN: Readonly<Record<AusruestungsArt, string>> = {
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
