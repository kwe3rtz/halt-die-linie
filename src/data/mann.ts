// Der Mann (HL-11, design.md §7): Gehen, Sprint, Ausdauer, Gewicht und
// Tempo-Faktor, dazu der Stahlhelm und die vier Ausrüstungsplätze (§9).
// Logik und UI lesen nur; alle Zahlen stehen hier.
import type { AusruestungsArt } from "./funde";
import {
  enfeldMk3,
  grabenflinteM97,
  karabinerM98,
  webbleyMk6,
} from "./neue-waffen";
import type { NahkampfDef, WeaponDef } from "./schema";
import type { UpgradeId } from "./upgrades";
import {
  grabendolch,
  grabenkeule,
  grabenspaten,
  langgewehrM98,
  nahkampfwaffen,
  nebenwaffen,
  pistoleP08,
  scharfspaten,
  schusswaffen,
  sturmMp18,
  tankgewehrM1918,
} from "./waffen";

/** Gehtempo, m/s (§7). */
export const GEHEN_M_S = 4.5;
/** Sprinttempo, m/s (§7). */
export const SPRINT_M_S = 7.0;
/** So lange reicht volle Ausdauer im Sprint, s (§7). */
export const SPRINT_DAUER_S = 6;
/** In dieser Zeit füllt sich leere Ausdauer wieder, s (§7). */
export const ERHOLUNG_S = 4;
/** Nach Erschöpfung erst ab diesem Anteil wieder Sprint (Setzung HL-11). */
export const SPRINT_WIEDER_AB = 0.25;
/** Bis zu diesem Gewicht kostet Sprint keinen Aufschlag, kg (§7). */
export const VERBRAUCH_FREI_KG = 3;
/** Mehrverbrauch je kg über `VERBRAUCH_FREI_KG` (+4 %, §7). */
export const VERBRAUCH_JE_KG = 0.04;
/** Tempo-Faktor = clamp(TEMPO_BASIS − TEMPO_JE_KG × kg, TEMPO_MIN, TEMPO_MAX) (§7). */
export const TEMPO_BASIS = 1.1;
export const TEMPO_JE_KG = 0.03;
export const TEMPO_MIN = 0.8;
export const TEMPO_MAX = 1.1;

/** Ausrüstung für den Kopf-Platz. */
export interface KopfDef {
  id: string;
  name: string;
  gewichtKg: number;
}

/** Stahlhelm (§11): 1,3 kg, Schutz über `STAHLHELM_SCHUTZ` in `upgrades.ts`. */
export const stahlhelm: KopfDef = {
  id: "stahlhelm",
  name: "Stahlhelm",
  gewichtKg: 1.3,
};

/** Die vier Ausrüstungsplätze (§9). */
export type Platz = "langwaffe" | "nebenwaffe" | "nahkampf" | "kopf";

/**
 * Was der Mann in der Hand halten kann (HL-12): jeder Platz außer dem Kopf.
 * Reihenfolge Lang → Neben → Nahkampf (Tasten 1/2/3).
 */
export type Hand = Exclude<Platz, "kopf">;

/**
 * So lange dauert das Ziehen nach einem Wechsel, s (HL-12, [C]; §8 „P08
 * schnell ziehen“). Kein eigener Zustand: Die Sim setzt den Cooldown der
 * gezogenen Waffe auf mindestens diesen Wert.
 */
export const ZIEHEN_S: Readonly<Record<Hand, number>> = {
  langwaffe: 0.6,
  nebenwaffe: 0.3,
  nahkampf: 0.3,
};

/**
 * Hand-Faktor (HL-41, [C]): was in der Hand ist, macht schneller oder
 * langsamer. Wird mit dem Tempo-Faktor aus dem Gewicht malgenommen und gilt
 * für Gehen und Sprint. Nahkampf (auch die Fäuste bei leerem Platz, HL-43)
 * ×1,08 · P08 ×1,00 · jede Langwaffe ×0,92.
 */
export const HAND_TEMPO: Readonly<Record<Hand, number>> = {
  langwaffe: 0.92,
  nebenwaffe: 1,
  nahkampf: 1.08,
};

/** Die Defs, die in einen Platz dürfen (eine Liste je Platz). */
export interface PlatzDefs {
  langwaffe: readonly WeaponDef[];
  nebenwaffe: readonly WeaponDef[];
  nahkampf: readonly NahkampfDef[];
  kopf: readonly KopfDef[];
}

/** Was in welchen Platz darf; `PLATZ_IDS` und die `…Def`-Abfragen lesen hier. */
export const PLATZ_DEFS: Readonly<PlatzDefs> = {
  langwaffe: schusswaffen,
  nebenwaffe: nebenwaffen,
  nahkampf: nahkampfwaffen,
  kopf: [stahlhelm],
};

/** Welche Ids in welchen Platz dürfen (aus `PLATZ_DEFS`). */
export const PLATZ_IDS: Readonly<Record<Platz, readonly string[]>> = {
  langwaffe: PLATZ_DEFS.langwaffe.map((d) => d.id),
  nebenwaffe: PLATZ_DEFS.nebenwaffe.map((d) => d.id),
  nahkampf: PLATZ_DEFS.nahkampf.map((d) => d.id),
  kopf: PLATZ_DEFS.kopf.map((d) => d.id),
};

/** Wodurch eine Ausrüstung freigeschaltet ist (`null` = ab Start). */
export const FREI_DURCH: Readonly<Record<string, UpgradeId | null>> = {
  [langgewehrM98.id]: null,
  [sturmMp18.id]: null,
  [tankgewehrM1918.id]: null,
  [grabenspaten.id]: null,
  [pistoleP08.id]: "pistole",
  [enfeldMk3.id]: "enfeld",
  [karabinerM98.id]: "karabiner",
  [webbleyMk6.id]: "webbley",
  [grabenflinteM97.id]: "flinte",
  [grabendolch.id]: "grabendolch",
  [grabenkeule.id]: "grabenkeule",
  [scharfspaten.id]: "scharfspaten",
  [stahlhelm.id]: "stahlhelm",
};

/**
 * HL-71: Waffen, die eine andere im selben Platz ersetzen. Der Kauf legt sie
 * gleich in den Platz (`kaufe`), das Rechenmodell bleibt bei M98 und P08.
 */
export const WAHLWAFFEN: Readonly<
  Partial<Record<UpgradeId, { platz: Hand; id: string }>>
> = {
  enfeld: { platz: "langwaffe", id: enfeldMk3.id },
  karabiner: { platz: "langwaffe", id: karabinerM98.id },
  webbley: { platz: "nebenwaffe", id: webbleyMk6.id },
  flinte: { platz: "langwaffe", id: grabenflinteM97.id },
};

/** Gefundene Ausrüstung (HL-16, §10): in welchen Platz sie gehört und als was. */
export const FUND_AUSRUESTUNG: Readonly<
  Record<AusruestungsArt, { platz: Platz; id: string }>
> = {
  pistole: { platz: "nebenwaffe", id: pistoleP08.id },
  grabendolch: { platz: "nahkampf", id: grabendolch.id },
  stahlhelm: { platz: "kopf", id: stahlhelm.id },
};
