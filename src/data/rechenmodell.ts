// Annahmen des Rechenmodells (design.md §16.2, Kalibrier-Entwurf). Grob mit
// Absicht; nach jedem Spieltest wird Können kalibriert, nicht das Modell.
import {
  enfeldMk3,
  grabenflinteM97,
  karabinerM98,
  webbleyMk6,
} from "./neue-waffen";
import type { UpgradeId } from "./upgrades";
import { langgewehrM98, pistoleP08 } from "./waffen";

/** So lange hält die Stellung ohne Stellungs-Upgrades, s. */
export const HALTEZEIT_S = 120;

/** Zuschlag auf die Haltezeit je Upgrade-Stufe. */
export const HALTEZEIT_GEWICHT: Readonly<Partial<Record<UpgradeId, number>>> = {
  bruestung: 0.1,
  stacheldraht: 0.12,
  stahlhelm: 0.12,
  ausdauer: 0.04,
};

/** Trefferquote und Kopfanteil eines Durchschnittsspielers je Schusswaffe. */
export interface ModellSchuss {
  treffer: number;
  kopf: number;
}

/** Je Waffen-Id; andere Schusswaffen rechnen mit den M98-Werten. */
export const MODELL_SCHUSS: Readonly<Record<string, ModellSchuss>> = {
  [langgewehrM98.id]: { treffer: 0.7, kopf: 0.25 },
  [pistoleP08.id]: { treffer: 0.6, kopf: 0.2 },
  // HL-71 (Setzung): Streuung und Reichweite kosten etwas Treffer.
  [enfeldMk3.id]: { treffer: 0.69, kopf: 0.24 },
  [karabinerM98.id]: { treffer: 0.67, kopf: 0.23 },
  [webbleyMk6.id]: { treffer: 0.58, kopf: 0.2 },
  // HL-93 (Setzung): trifft wie das M98, aber selten sauber den Kopf.
  [grabenflinteM97.id]: { treffer: 0.7, kopf: 0.1 },
};

/**
 * HL-93 (Setzung): So viel der Schrotladung kommt im Mittel an. Gemessen auf die
 * Brust: auf 5 m fast alles, auf 8 m rund die Hälfte; geschossen wird meist nah.
 */
export const MODELL_SCHROT_ANTEIL = 0.7;

/** Trefferquote im Nahkampf. */
export const NAHKAMPF_TREFFER = 0.85;

/** Nahkampf setzt den Spieler aus: nur dieser Anteil zählt. */
export const NAHKAMPF_RISIKO: Readonly<
  Record<"faeuste" | "spaten" | "dolch", number>
> = {
  // HL-43: Fäuste sind am kürzesten, also am riskantesten (Setzung).
  faeuste: 0.5,
  spaten: 0.55,
  dolch: 0.6,
};

/** Schütze: Anteil der besten Nebenwaffe/Nahkampfwaffe neben der Langwaffe. */
export const SCHUETZE_NEBEN_ANTEIL = 0.25;
/** Grabenkämpfer: Anteil von P08 und Nahkampf. */
export const GRABEN_ANTEIL = 0.55;
/** Grabenkämpfer: Tempo-Bonus je Ausdauer-Stufe. */
export const GRABEN_AUSDAUER_BONUS = 0.04;
/** Leuchtraketen: bessere Trefferlage je Stufe. */
export const LICHT_BONUS = 0.06;
/**
 * Fester Anteil der Etappendauer, s. Vor HL-79a: 4 Wellen × (Anmarsch 15 s +
 * Pause 4 s) = 75. Mit dem Drehbuch (1 s Aufbau, Stille 10 s, zweiter Stoß der
 * Krise mit 4 bis 30 s Abstand) dauert Etappe 1 im Bot-Lauf rund 155 s statt
 * 148 s (`tools/duell.ts`, 200 Saaten); das ergibt 85.
 */
export const ANMARSCH_FIX_S = 85;

/** Unter dieser L/D ist eine haltbare Etappe „knapp“. */
export const KNAPP_SCHWELLE = 1.2;
/** Referenzspieler: Todeswahrscheinlichkeit in einer knappen Etappe. */
export const TODESRISIKO_KNAPP = 0.25;
/** Referenzspieler: Zeit je Unterstand, s. */
export const UNTERSTAND_S = 30;
/** Referenzspieler: höchstens so viele Einsätze. */
export const MAX_EINSAETZE = 60;
/** Können des Durchschnittsspielers (Stopp-Hinweis, Korridor). */
export const REFERENZ_KOENNEN = 1;

/**
 * Kaufreihenfolge des Referenzspielers (18 Käufe, §16.2). Grabenkeule und
 * Geschärfter Spaten (HL-72) fehlen mit Absicht: Sie sind eine Wahl statt des
 * Dolchs, keine weitere Stufe, und nur eine Nahkampfwaffe passt in den Platz.
 */
export const REFERENZ_REIHENFOLGE: readonly UpgradeId[] = [
  "pistole",
  "bruestung",
  "spitzgeschoss",
  "grabendolch",
  "stahlhelm",
  "ausdauer",
  "stacheldraht",
  "spitzgeschoss",
  "nahkampfdrill",
  "bruestung",
  "ladedrill",
  "leuchtraketen",
  "stacheldraht",
  "spitzgeschoss",
  "ausdauer",
  "nahkampfdrill",
  "bruestung",
  "ladedrill",
];

/**
 * Hardcore-Nachladen (HL-21): Der Durchschnittsspieler lädt im Mittel mit
 * diesem Anteil Rest im Magazin nach und verliert ihn.
 */
export const NACHLADE_VERLUST_ANTEIL = 0.05;
