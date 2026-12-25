// v1-Waffen — echte, spielbare Defs (im Gegensatz zu den Typ-Stubs in
// `beispiele.ts`). Alle Zahlen sind PLATZHALTER für den ersten Kampf-Loop
// (AP2), Balancing kommt später. Orientierung: WAFFEN.md „v1-Arsenal".
import { enfeldMk3, karabinerM98, webbleyMk6 } from "./neue-waffen";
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
 * Tankgewehr sowie Unbekanntes → `null`.
 */
export function bauart(id: string | undefined): Bauart | null {
  return id !== undefined && Object.hasOwn(BAUART, id)
    ? (BAUART[id] ?? null)
    : null;
}

/** Standard-Startwaffe des Spielers in AP2. */
export const standardWaffe: WeaponDef = langgewehrM98;

/**
 * Grabenspaten — die Nahkampfwaffe zum Start (design.md §6, HL-04). Ein
 * Schlag pro 0,8 s, 1,8 m Reichweite; ein überlebender Gegner wird 1,5 m
 * zurückgestoßen und 0,4 s betäubt.
 */
export const grabenspaten: NahkampfDef = {
  id: "grabenspaten",
  name: "Grabenspaten",
  schaden: 70,
  intervall: 0.8,
  reichweite: 2.2, // Spieltest 10.12.: 1,8 war zu knapp
  wucht: { rueckstoss: 1.5, betaeubung: 0.4 },
  gewichtKg: 1.4,
};

/**
 * Grabendolch (design.md §8): Nahkampf, Kauf ab Grabendolch I (HL-10), im
 * Spiel ab HL-12. Ein Stich pro 0,4 s, 1,4 m Reichweite, ohne Wucht (kein
 * Rückstoß, keine Betäubung).
 */
export const grabendolch: NahkampfDef = {
  id: "grabendolch",
  name: "Grabendolch",
  schaden: 45,
  intervall: 0.4,
  reichweite: 1.4,
  gewichtKg: 0.3,
};

/**
 * Grabenkeule (HL-72, WAFFEN.md „Nahkampf“): langsam und wuchtig. Erschlägt
 * einen Schlurfer der ersten Etappe mit einem Schlag und stößt Überlebende
 * weiter weg als der Spaten. Dafür kürzer, schwerer und träger. Werte [C].
 */
export const grabenkeule: NahkampfDef = {
  id: "grabenkeule",
  name: "Grabenkeule",
  schaden: 110,
  intervall: 1.1,
  reichweite: 1.9,
  wucht: { rueckstoss: 2, betaeubung: 0.6 },
  gewichtKg: 1.8,
};

/**
 * Geschärfter Spaten (HL-72, WAFFEN.md „Nahkampf“): schneidet statt zu stoßen.
 * Schneller als der Grabenspaten und weiter als der Dolch, schiebt aber kaum
 * und betäubt nicht. Werte [C].
 */
export const scharfspaten: NahkampfDef = {
  id: "scharfspaten",
  name: "Geschärfter Spaten",
  schaden: 65,
  intervall: 0.6,
  reichweite: 2,
  wucht: { rueckstoss: 0.5, betaeubung: 0 },
  gewichtKg: 1.4,
};

/**
 * Fäuste (HL-43, [C]): Taste 3 ohne Nahkampfwaffe im Platz. Ein Schlag pro
 * 0,6 s, 1,2 m Reichweite, stößt einen überlebenden Gegner 0,5 m zurück (ohne
 * Betäubung, Setzung); kein Gewicht. Nicht kaufbar und kein Platz-Inhalt,
 * darum nicht in `nahkampfwaffen`.
 */
export const faeuste: NahkampfDef = {
  id: "faeuste",
  name: "Fäuste",
  schaden: 15,
  intervall: 0.6,
  reichweite: 1.2,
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

/** Halber Öffnungswinkel des Schlag-Kegels um die Blickrichtung, Grad (Setzung). */
export const NAHKAMPF_KEGEL_GRAD = 40;

/**
 * Höhenfenster des Schlags: Gegner-Fuß zwischen Spieler-Fuß − dieser Wert und
 * + dieser Wert, m (Setzung) — so trifft man über die Brüstungskrone nach unten
 * oder oben (design.md §6).
 */
export const NAHKAMPF_HOEHE_M = 1.0;

/** In dieser Zeit legt ein gestoßener Gegner den Rückstoß zurück, s (Setzung). */
export const WUCHT_DAUER_S = 0.2;
