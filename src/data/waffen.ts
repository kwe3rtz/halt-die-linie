// v1-Waffen — echte, spielbare Defs (im Gegensatz zu den Typ-Stubs in
// `beispiele.ts`). Alle Zahlen sind PLATZHALTER für den ersten Kampf-Loop
// (AP2), Balancing kommt später. Orientierung: WAFFEN.md „v1-Arsenal".
import {
  enfeldMk3,
  grabenflinteM97,
  karabinerM98,
  webbleyMk6,
} from "./neue-waffen";
import { SCHLAG_HOEHE_M } from "./gegner";
import type { NachladeArt, NahkampfDef, WeaponDef } from "./schema";

export const FALLBESCHLEUNIGUNG = 9.81;
export const BAHN_ABSCHNITT_M = 5;

/**
 * Feuer-Puffer (#34): Ein Klick, während der Repetierer noch repetiert oder
 * nachlädt, wird so viele Sekunden vorgemerkt und löst aus, sobald die Waffe
 * bereit ist.
 */
export const FEUER_PUFFER_S = 0.2;

/**
 * Dauer eines Nachlade-Blocks je Nachlade-Art in s (WAFFEN.md „Nachlade-Arten“,
 * PLATZHALTER). Ladestreifen: je Streifen à 5, Einzeln: je Schuss, sonst ein
 * voller Wechsel. `WeaponDef.nachladeS` überschreibt den Wert je Waffe.
 */
export const NACHLADE_BLOCK_S: Readonly<Record<NachladeArt, number>> = {
  ladestreifen: 1.6,
  magazin: 2.2,
  trommel: 4.0,
  gurt: 6.0,
  revolver: 3.0,
  einzeln: 0.6,
};

/** Langgewehr M98 — Repetierer, Ladestreifen, die Referenzwaffe (WAFFEN.md). */
export const langgewehrM98: WeaponDef = {
  id: "langgewehr-m98",
  name: "Langgewehr M98",
  category: "repetiergewehr",
  feuerModus: "repetierer",
  basisSchaden: 85,
  durchschlag: 100,
  durchschlagZiele: 2,
  kadenz: 50, // effektive Schuss/Minute inkl. Kammerstängel (Platzhalter)
  magazin: 5,
  reserve: 45,
  nachladeArt: "ladestreifen",
  handling: {
    reichweiteOptimal: 60,
    muendungsV: 420,
    schadenAbfallMin: 0.8,
    reichweiteMax: 140,
    streuung: 0.03,
    rueckstoss: 0.5, // ALT/UNGENUTZT – maßgeblich ist gefuehl.rueckstoss
  },
  nation: "kaiserreich",
  wandwaffe: false,
  feelTags: ["hoher-schaden", "langsam", "praezise", "lange-reichweite"],
  // Großes Kaliber stößt stärker (Setzung HL-04).
  gefuehl: {
    rueckstoss: {
      rad: 0.05,
      dauerMs: 220,
      seit: 0.3,
      streuung: 0.25,
      klettern: 0.004,
      kletternAbklingMs: 600,
    },
  },
  gewichtKg: 4.1,
};

/**
 * Sturm-MP 18 — Vollauto-Maschinenpistole (WAFFEN.md „Sturm-MP 18", dort eine
 * Wandwaffe). Im Zielbild NICHT die Startwaffe; sie wird nur über `?mp18`
 * (`src/startwaffe.ts`) als Testwaffe an `createSim` gereicht, damit sich der
 * Nacht-Sektor mit etwas Automatischem anspielen lässt. Sim-Default und alle
 * Tests hängen weiter an `standardWaffe` (dem Langgewehr) → Golden-Anker
 * unberührt. Zahlen sind Platzhalter fürs Feel, kein Balancing.
 */
export const sturmMp18: WeaponDef = {
  id: "sturm-mp-18",
  name: "Sturm-MP 18",
  category: "maschinenpistole",
  feuerModus: "vollauto",
  basisSchaden: 28,
  durchschlag: 30,
  durchschlagZiele: 2,
  kadenz: 450,
  magazin: 20,
  reserve: 120,
  nachladeArt: "magazin",
  handling: {
    reichweiteOptimal: 22,
    muendungsV: 170,
    schadenAbfallMin: 0.5,
    reichweiteMax: 55,
    streuung: 0.06,
    rueckstoss: 0.9, // ALT/UNGENUTZT – maßgeblich ist gefuehl.rueckstoss
  },
  nation: "kaiserreich",
  wandwaffe: true,
  feelTags: [
    "schnelles-feuer",
    "dauerfeuer",
    "niedriger-schaden",
    "kurze-reichweite",
    "hoher-rueckstoss",
  ],
  // Kleiner Stoß je Schuss, der länger dauert als der Schussabstand
  // (60000 / 450 ≈ 133 ms) – die Stöße überlappen; dazu klettert ein
  // Rest-Versatz je Schuss, der erst nach dem Loslassen abklingt.
  gefuehl: {
    rueckstoss: {
      rad: 0.009,
      dauerMs: 280,
      seit: 0.5,
      streuung: 0.35,
      klettern: 0.006,
      kletternAbklingMs: 450,
    },
  },
  gewichtKg: 4.2, // ohne Spec-Wert (Setzung HL-11, nur Debug)
};

/**
 * Tankgewehr M1918 (HL-26): schwere Testwaffe. Wie die Sturm-MP 18
 * steht es über `schusswaffen` in `PLATZ_DEFS.langwaffe` und ist ab Start frei
 * (`FREI_DURCH` null), der Unterstand bietet aber nur das M98 an – spielbar
 * also über `?tankgewehr`; Kauf kommt später. Ein Schuss,
 * einzeln laden, enorme Durchschlagskraft: durch zwei Rümpfe zum dritten Toten.
 * Zahlen sind Platzhalter fürs Feel, kein Balancing.
 */
export const tankgewehrM1918: WeaponDef = {
  id: "tankgewehr-m1918",
  name: "Tankgewehr M1918",
  category: "repetiergewehr",
  feuerModus: "repetierer",
  basisSchaden: 200,
  durchschlag: 300,
  durchschlagZiele: 3,
  kadenz: 12, // Verschluss 5 s; praktisch begrenzt das Nachladen (4 s)
  magazin: 1,
  reserve: 20,
  nachladeArt: "einzeln",
  nachladeS: 4, // Spieltest 14.12.: lang nachladen ist gewollt
  handling: {
    reichweiteOptimal: 80,
    muendungsV: 380,
    schadenAbfallMin: 0.9,
    reichweiteMax: 160,
    streuung: 0.02,
    rueckstoss: 2, // ALT/UNGENUTZT – maßgeblich ist gefuehl.rueckstoss
  },
  nation: "kaiserreich",
  wandwaffe: false,
  feelTags: [
    "hoher-schaden",
    "langsam",
    "hoher-rueckstoss",
    "lange-reichweite",
  ],
  // Deutlich härter als das M98: großer, langer Stoß, kräftiges Klettern.
  gefuehl: {
    rueckstoss: {
      rad: 0.15, // Spieltest 14.12.: 0,08 war zu brav – jetzt 3× M98
      dauerMs: 520,
      seit: 0.6,
      streuung: 0.25,
      klettern: 0.035,
      kletternAbklingMs: 700,
    },
  },
  gewichtKg: 15.9,
};

/**
 * Die Langwaffen mit Id (`PLATZ_DEFS.langwaffe`). Neue Langwaffen hier
 * eintragen; die P08 steht in `alleSchusswaffen` (HL-12).
 */
export const schusswaffen: readonly WeaponDef[] = [
  langgewehrM98,
  sturmMp18,
  tankgewehrM1918,
  enfeldMk3,
  karabinerM98,
  grabenflinteM97,
];

/**
 * Pistole P08 (design.md §8): Nebenwaffe, Kauf ab Pistole I (HL-10), im Spiel
 * ab HL-12. Halbauto, höchstens 3 Schuss/s (Kadenz 180), 8 Schuss, Magazin in
 * 1,6 s. Steht bewusst NICHT in `schusswaffen` (sonst wäre sie als Langwaffe
 * wählbar), aber in `alleSchusswaffen`. Handling und Gefühl sind Platzhalter.
 */
export const pistoleP08: WeaponDef = {
  id: "pistole-p08",
  name: "Pistole P08",
  category: "pistole",
  feuerModus: "halbauto",
  basisSchaden: 34,
  durchschlag: 35,
  durchschlagZiele: 2,
  kadenz: 180,
  magazin: 8,
  reserve: 48,
  nachladeArt: "magazin",
  nachladeS: 1.6,
  handling: {
    reichweiteOptimal: 22,
    muendungsV: 170,
    schadenAbfallMin: 0.5,
    reichweiteMax: 55,
    streuung: 0.05,
    rueckstoss: 0.4, // ALT/UNGENUTZT – maßgeblich ist gefuehl.rueckstoss
  },
  nation: "kaiserreich",
  wandwaffe: false,
  feelTags: ["handlich", "niedriger-schaden", "kurze-reichweite"],
  gefuehl: {
    rueckstoss: {
      rad: 0.02,
      dauerMs: 160,
      seit: 0.4,
      streuung: 0.3,
      klettern: 0.003,
      kletternAbklingMs: 400,
    },
    muendung: 0.6,
  },
  gewichtKg: 0.9,
};

/** Die Nebenwaffen mit Id (`PLATZ_DEFS.nebenwaffe`, HL-71). */
export const nebenwaffen: readonly WeaponDef[] = [pistoleP08, webbleyMk6];

/**
 * Alle Schusswaffen mit Id, Langwaffen und Nebenwaffen (HL-12) – die
 * Darstellung sucht hier ihr `gefuehl`.
 */
export const alleSchusswaffen: readonly WeaponDef[] = [
  ...schusswaffen,
  ...nebenwaffen,
];

/** Bauart einer Schusswaffe: was Bild, Ton und Schwanken gemeinsam haben. */
export type Bauart = "gewehr" | "pistole" | "revolver";

const BAUART: Readonly<Record<string, Bauart>> = {
  [langgewehrM98.id]: "gewehr",
  [enfeldMk3.id]: "gewehr",
  [karabinerM98.id]: "gewehr",
  [pistoleP08.id]: "pistole",
  [webbleyMk6.id]: "revolver",
};

/**
 * HL-71: „gewehr“ = Repetierer mit Ladestreifen wie das M98 (auch
 * Spitzgeschoss und Ladedrill gelten dafür). Die Testwaffen MP 18 und
 * Tankgewehr, die Flinte (bis HL-94) sowie Unbekanntes → `null`.
 */
export function bauart(id: string | undefined): Bauart | null {
  return id !== undefined && Object.hasOwn(BAUART, id)
    ? (BAUART[id] ?? null)
    : null;
}

/** Standard-Startwaffe des Spielers in AP2. */
export const standardWaffe: WeaponDef = langgewehrM98;

// Nahkampf (HL-84): Jede Waffe hat ihre Rolle. Im Graben schlagen Tote bis
// 1,6 m weit, jede Waffe reicht also mindestens etwas weiter. Werte [C].

/** Grabenspaten — die Waffe zum Start: weit, stößt zurück und betäubt. */
export const grabenspaten: NahkampfDef = {
  id: "grabenspaten",
  name: "Grabenspaten",
  schaden: 70,
  intervall: 0.8,
  ausholenS: 0.15,
  reichweite: 2.4,
  faecherGrad: 40,
  zieleMax: 1,
  wucht: { rueckstoss: 1.5, betaeubung: 0.4 },
  gewichtKg: 1.4,
};

/** Grabendolch — am schnellsten, kurz und genau: ein Toter, keine Wucht. */
export const grabendolch: NahkampfDef = {
  id: "grabendolch",
  name: "Grabendolch",
  schaden: 35,
  intervall: 0.32,
  ausholenS: 0.05,
  reichweite: 1.8,
  faecherGrad: 25,
  zieleMax: 1,
  gewichtKg: 0.3,
};

/**
 * Grabenkeule (HL-72) — langsam und wuchtig: holt lange aus, erschlägt einen
 * Schlurfer der ersten Etappe mit einem Schlag und räumt bis zu drei ab.
 */
export const grabenkeule: NahkampfDef = {
  id: "grabenkeule",
  name: "Grabenkeule",
  schaden: 120,
  intervall: 1.2,
  ausholenS: 0.3,
  reichweite: 2.1,
  faecherGrad: 50,
  zieleMax: 3,
  wucht: { rueckstoss: 2, betaeubung: 0.6 },
  gewichtKg: 1.8,
};

/** Geschärfter Spaten (HL-72) — schneidet im weiten Bogen durch zwei Tote. */
export const scharfspaten: NahkampfDef = {
  id: "scharfspaten",
  name: "Geschärfter Spaten",
  schaden: 60,
  intervall: 0.6,
  ausholenS: 0.1,
  reichweite: 2.2,
  faecherGrad: 60,
  zieleMax: 2,
  wucht: { rueckstoss: 0.5, betaeubung: 0 },
  gewichtKg: 1.4,
};

/**
 * Fäuste (HL-43): Taste 3 ohne Nahkampfwaffe im Platz. Der Notbehelf; nicht
 * kaufbar und kein Platz-Inhalt, darum nicht in `nahkampfwaffen`.
 */
export const faeuste: NahkampfDef = {
  id: "faeuste",
  name: "Fäuste",
  schaden: 20,
  intervall: 0.5,
  ausholenS: 0.05,
  reichweite: 1.7,
  faecherGrad: 30,
  zieleMax: 1,
  wucht: { rueckstoss: 0.5, betaeubung: 0 },
  gewichtKg: 0,
};

/** Alle Nahkampfwaffen mit Id (HL-12). */
export const nahkampfwaffen: readonly NahkampfDef[] = [
  grabenspaten,
  grabendolch,
  grabenkeule,
  scharfspaten,
];

/** Anzeigename einer Schuss- oder Nahkampfwaffe; unbekannte Id → die Id. */
export function waffenName(id: string): string {
  return (
    alleSchusswaffen.find((w) => w.id === id)?.name ??
    nahkampfwaffen.find((w) => w.id === id)?.name ??
    (id === faeuste.id ? faeuste.name : id)
  );
}

/** Schaden am zweiten und dritten Getroffenen, Anteil (HL-84, Setzung). */
export const NAHKAMPF_WEITERE_ANTEIL = 0.6;

/** Ein Klick so kurz (s) vor dem nächsten Schlag wird gemerkt (HL-84). */
export const NAHKAMPF_KLICKPUFFER_S = 0.2;

/**
 * Höhenfenster des Schlags: Gegner-Fuß höchstens so viel höher oder tiefer als
 * der Spieler-Fuß, m. Gleich dem der Toten (HL-84): Wer dich trifft, den
 * triffst du auch.
 */
export const NAHKAMPF_HOEHE_M = SCHLAG_HOEHE_M;

/** In dieser Zeit legt ein gestoßener Gegner den Rückstoß zurück, s (Setzung). */
export const WUCHT_DAUER_S = 0.2;
