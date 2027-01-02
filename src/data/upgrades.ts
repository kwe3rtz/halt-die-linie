// Upgrades (Design §11): drei Stränge, 12 Upgrades, 20 Stufen, Summe 2.130 Sold.
// Dazu die Wahlwaffen (`wahl`, HL-71), die nicht zum Ausbau zählen.
// Alle Preise und Wirkungen je Stufe stehen hier; Logik und UI lesen nur.

export type Strang = "waffe" | "stellung" | "mann";

export type UpgradeId =
  | "spitzgeschoss"
  | "ladedrill"
  | "pistole"
  | "grabendolch"
  | "grabenkeule"
  | "scharfspaten"
  | "nahkampfdrill"
  | "enfeld"
  | "karabiner"
  | "webbley"
  | "flinte"
  | "bruestung"
  | "stacheldraht"
  | "leuchtraketen"
  | "stahlhelm"
  | "ausdauer";

export interface UpgradeDef {
  id: UpgradeId;
  strang: Strang;
  ast?: "schuetze" | "grabenkaempfer";
  name: string;
  /** Kurzname für den Hinweis („Brüstung“ statt „Brüstung verstärken“). */
  kurz: string;
  /** Kaufbar und wirksam im Spiel; sonst „kommt bald“ (HL-11/12/14 schalten um). */
  imSpiel: boolean;
  /**
   * HL-71: Waffe zur Wahl statt Ausbau. Sie ersetzt eine andere im selben
   * Platz und zählt nicht zu „alles gekauft“ im Rechenmodell.
   */
  wahl?: true;
  /** Preis je Stufe in Sold; Länge = Maximalstufe. */
  preise: readonly number[];
}

export const UPGRADES: readonly UpgradeDef[] = [
  {
    id: "spitzgeschoss",
    strang: "waffe",
    ast: "schuetze",
    name: "Spitzgeschoss",
    kurz: "Spitzgeschoss",
    imSpiel: true,
    preise: [50, 120, 220],
  },
  {
    id: "ladedrill",
    strang: "waffe",
    ast: "schuetze",
    name: "Ladedrill",
    kurz: "Ladedrill",
    imSpiel: true,
    preise: [90, 190],
  },
  {
    id: "enfeld",
    strang: "waffe",
    ast: "schuetze",
    name: "Enfeld-Kurzgewehr Mk III",
    kurz: "Enfeld",
    imSpiel: true,
    wahl: true,
    preise: [110],
  },
  {
    id: "karabiner",
    strang: "waffe",
    ast: "schuetze",
    name: "Karabiner M98",
    kurz: "Karabiner",
    imSpiel: true,
    wahl: true,
    preise: [70],
  },
  {
    id: "pistole",
    strang: "waffe",
    ast: "grabenkaempfer",
    name: "Pistole P08",
    kurz: "Pistole P08",
    imSpiel: true,
    preise: [40],
  },
  {
    id: "grabendolch",
    strang: "waffe",
    ast: "grabenkaempfer",
    name: "Grabendolch",
    kurz: "Grabendolch",
    imSpiel: true,
    preise: [50],
  },
  {
    id: "grabenkeule",
    strang: "waffe",
    ast: "grabenkaempfer",
    name: "Grabenkeule",
    kurz: "Grabenkeule",
    imSpiel: true,
    preise: [70],
  },
  {
    id: "scharfspaten",
    strang: "waffe",
    ast: "grabenkaempfer",
    name: "Geschärfter Spaten",
    kurz: "Geschärfter Spaten",
    imSpiel: true,
    preise: [60],
  },
  {
    id: "nahkampfdrill",
    strang: "waffe",
    ast: "grabenkaempfer",
    name: "Nahkampfdrill",
    kurz: "Nahkampfdrill",
    imSpiel: true,
    preise: [90, 200],
  },
  {
    id: "webbley",
    strang: "waffe",
    ast: "grabenkaempfer",
    name: "Webbley-Revolver Mk VI",
    kurz: "Webbley",
    imSpiel: true,
    wahl: true,
    preise: [80],
  },
  {
    id: "flinte",
    strang: "waffe",
    ast: "grabenkaempfer",
    name: "Grabenflinte M97",
    kurz: "Flinte",
    imSpiel: true,
    wahl: true,
    preise: [100],
  },
  {
    id: "bruestung",
    strang: "stellung",
    name: "Brüstung verstärken",
    kurz: "Brüstung",
    imSpiel: true,
    preise: [40, 110, 200],
  },
  {
    id: "stacheldraht",
    strang: "stellung",
    name: "Stacheldraht",
    kurz: "Stacheldraht",
    imSpiel: true,
    preise: [80, 170],
  },
  {
    id: "leuchtraketen",
    strang: "stellung",
    name: "Leuchtraketen",
    kurz: "Leuchtraketen",
    imSpiel: true,
    preise: [80],
  },
  {
    id: "stahlhelm",
    strang: "mann",
    name: "Stahlhelm",
    kurz: "Stahlhelm",
    imSpiel: true,
    preise: [100],
  },
  {
    id: "ausdauer",
    strang: "mann",
    name: "Ausdauer",
    kurz: "Ausdauer",
    imSpiel: true,
    preise: [50, 120],
  },
];

// Wirkungen je Stufe (§11). Prozente als ganze Zahlen, Anteile als Bruchzahl.
/** Spitzgeschoss: +15 % Schaden je Stufe (M98, Enfeld, Karabiner). */
export const SPITZGESCHOSS_PROZENT = 15;
/** Ladedrill: +12 % Takt je Stufe (M98, Enfeld, Karabiner). */
export const LADEDRILL_TAKT_PROZENT = 12;
/** Ladedrill: −20 % Nachladezeit je Stufe (M98, Enfeld, Karabiner). */
export const LADEDRILL_NACHLADEN = 0.2;
/** Nahkampfdrill: +20 % Nahkampfschaden je Stufe. */
export const NAHKAMPFDRILL_SCHADEN = 0.2;
/** Nahkampfdrill: +15 % Nahkampftempo je Stufe. */
export const NAHKAMPFDRILL_TEMPO = 0.15;
/** Nahkampfdrill: −20 % Nachladezeit der Nebenwaffe je Stufe. */
export const NAHKAMPFDRILL_P08_NACHLADEN = 0.2;
/** Brüstung verstärken: +30 % Haltepunkte je Stufe. */
export const BRUESTUNG_HP_JE_STUFE = 0.3;
/** Stacheldraht: Tempo-Faktor der Gegner je Stufe (Index = Stufe). Spieltest S4MW 15.12.: −40 % / −55 %. */
export const DRAHT_TEMPO: readonly number[] = [1, 0.6, 0.45];
/** Stacheldraht: Schaden je Sekunde am Gegner im Draht, je Stufe (Index = Stufe). Spieltest S4MW 15.12. */
export const DRAHT_SCHADEN_PRO_S: readonly number[] = [0, 8, 12];
/** Leuchtraketen je Etappe. */
export const LEUCHTRAKETEN_JE_ETAPPE = 2;
/** Dauer einer Leuchtrakete in Sekunden. */
export const LEUCHTRAKETE_DAUER_S = 20;
/** Leuchtrakete: steht so weit vor dem Spieler über dem Vorfeld (Richtung Feind), in m. [C] */
export const LEUCHTRAKETE_VORAUS_M = 22;
/** Stahlhelm: −25 % erlittener Schaden. */
export const STAHLHELM_SCHUTZ = 0.25;
/** Ausdauer: +40 % Sprintdauer je Stufe. */
export const AUSDAUER_SPRINT = 0.4;
/** Ausdauer: −20 % Erholungszeit je Stufe. */
export const AUSDAUER_ERHOLUNG = 0.2;
