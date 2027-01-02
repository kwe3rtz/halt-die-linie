// Datenschema-Stubs für die Gameplay-Definitionen (Waffen, Nationen, Klassen,
// Gegner). NUR Typen — keine Logik, kein Loader, keine Laufzeit-Validierung
// (kommt in einem späteren Arbeitspaket). Beispiele in `./beispiele.ts`.
//
// Quellen: KONZEPT.md §4 (Klassen/Waffen/Nation), §5 (Gegner), WAFFEN.md
// (Waffenmodell, v1-Arsenal, Nachlade-Arten). Werte sind Platzhalter.

/** Freitext-Kennung, z. B. `"langgewehr-m98"`, `"schuetze"`. */
export type Id = string;

// ---------------------------------------------------------------------------
// Waffen — WAFFEN.md
// ---------------------------------------------------------------------------

/** Waffenkategorie. WAFFEN.md „v1-Arsenal" / KONZEPT.md §4 (Bonus-Tabelle). */
export type WeaponCategory =
  | "repetiergewehr"
  | "karabiner"
  | "leichtes-mg"
  | "pistole"
  | "maschinenpistole"
  | "grabenflinte"
  | "flammenwerfer";

/** Feuerart. WAFFEN.md „Feuerart"-Spalten. */
export type FeuerModus = "repetierer" | "halbauto" | "vollauto" | "pump";

/** Nachlade-Handling. WAFFEN.md „Nachlade-Arten". */
export type NachladeArt =
  "ladestreifen" | "magazin" | "trommel" | "gurt" | "revolver" | "einzeln";

/** Nation einer Waffe — inkl. `"neutral"` (kein Vertrautheits-Bonus). WAFFEN.md. */
export type WeaponNation = NationId | "neutral";

/** Grobe „Feel"-Etiketten. KONZEPT.md §4 „Feel gemischt nach Waffe". Wächst. */
export type FeelTag =
  | "hoher-schaden"
  | "niedriger-schaden"
  | "langsam"
  | "schnelles-feuer"
  | "dauerfeuer"
  | "praezise"
  | "lange-reichweite"
  | "kurze-reichweite"
  | "handlich"
  | "schwer"
  | "hoher-rueckstoss";

/** Grobe Reichweiten-/Streuungswerte. Feinbau in der Balance-Runde (§9.2). */
export interface WeaponHandling {
  /** Meter, innerhalb derer der volle Schaden greift. */
  reichweiteOptimal: number;
  /** Meter, ab denen der Schaden am Minimum ist. */
  reichweiteMax: number;
  /** Geschwindigkeit im Spiel (m/s). */
  muendungsV: number;
  /** Anteil des Schadens an der Reichweitengrenze (0..1). */
  schadenAbfallMin: number;
  /** Grobe Streuung 0..1 (0 = punktgenau). */
  streuung: number;
  /**
   * Grober Rückstoß 0..1. ALT/UNGENUTZT: wird nirgends gelesen; maßgeblich für
   * den Kamerastoß ist `WeaponDef.gefuehl.rueckstoss` (HL-04). Bleibt vorerst
   * stehen.
   */
  rueckstoss: number;
}

/**
 * Rückstoß-Gefühl einer Schusswaffe (HL-04, nur Darstellung): der Kamerastoß
 * je Schuss. Überlappende Stöße summieren sich, so klettert Dauerfeuer von
 * allein. Werte in rad bzw. ms (Setzung, Feinbau im Spieltest).
 */
export interface RueckstossGefuehl {
  /** Grundstoß nach oben, rad. */
  rad: number;
  /** Bis der Stoß abgeklungen ist, ms. */
  dauerMs: number;
  /** Größter seitlicher Anteil (± × rad). */
  seit: number;
  /** Die Höhe streut um ± diesen Anteil. */
  streuung: number;
  /**
   * Langsames Klettern: so viel rad kommt je Schuss auf einen Rest-Versatz
   * nach oben (dazu eine kleine Seitendrift ± `seit` × `klettern`).
   */
  klettern: number;
  /** In dieser Zeit klingt der Rest-Versatz nach dem letzten Schuss auf 0 ab, ms. */
  kletternAbklingMs: number;
}

/** Wie sich eine Waffe anfühlt (nur Client, die Sim liest das nicht). */
export interface WaffenGefuehl {
  rueckstoss: RueckstossGefuehl;
  /**
   * Faktor auf Intensität und Reichweite des Mündungslichts (HL-12),
   * Standard 1. Die P08 blitzt kleiner (0,6).
   */
  muendung?: number;
}

export interface WeaponDef {
  id: Id;
  /** Mittel fiktionalisierter Anzeigename. WAFFEN.md „Benennung". */
  name: string;
  category: WeaponCategory;
  feuerModus: FeuerModus;
  /** Basisschaden pro Treffer (Platzhalter-Einheit). */
  basisSchaden: number;
  /**
   * Durchschlagskraft (HL-26): wird je getroffener Zone um deren Dicke
   * (`ZONEN`) aufgebraucht; solange > 0, geht die Kugel zum nächsten Toten.
   */
  durchschlag: number;
  /** Höchstens so viele Tote trifft ein Schuss (HL-26, design.md §8 „2 bis 3“). */
  durchschlagZiele: number;
  /** Kadenz in Schuss/Minute. */
  kadenz: number;
  /** Kapazität geladen (Magazin/Streifen/Trommel/Gurt). */
  magazin: number;
  /** Mitgeführte Reservemunition. WAFFEN.md „Munition & Auffüllen". */
  reserve: number;
  nachladeArt: NachladeArt;
  /**
   * Dauer eines Nachlade-Blocks in s (HL-10); überschreibt die Art-Dauer aus
   * `NACHLADE_BLOCK_S` (P08: 1,6 s nach design.md §8).
   */
  nachladeS?: number;
  handling: WeaponHandling;
  /** WAFFEN.md „Vertrautheit je Nation". */
  nation: WeaponNation;
  /** Nur im Einsatz zu finden/kaufen, nicht im Loadout. WAFFEN.md „Wandwaffen". */
  wandwaffe: boolean;
  feelTags: FeelTag[];
  /** Darstellungswerte (HL-04): Kamerastoß je Schuss. */
  gefuehl: WaffenGefuehl;
  /** Gewicht in kg (design.md §7, HL-11). */
  gewichtKg: number;
  /**
   * HL-93: Schrotladung. Ein Schuss sind `zahl` Schrote, `basisSchaden` gilt je
   * Schrot. Einer fliegt genau auf die Zielmitte, der Rest streut in einem Kegel
   * mit dem halben Öffnungswinkel `kegelRad`.
   */
  schrote?: { zahl: number; kegelRad: number };
  /**
   * HL-93: Wer das Einzelladen abbricht, lässt die Patrone fallen, die er
   * gerade in der Hand hat (sie liegt am Boden und lässt sich aufheben).
   */
  abbruchVerliertPatrone?: true;
  /** HL-71: eigener Hand-Faktor aufs Tempo statt `HAND_TEMPO` des Platzes. */
  handTempo?: number;
  /** HL-71: eigene Ziehzeit in s statt `ZIEHEN_S` des Platzes. */
  ziehenS?: number;
}

// ---------------------------------------------------------------------------
// Nationen — KONZEPT.md §4 „Nation als leichter Trait", WAFFEN.md „Nationen"
// ---------------------------------------------------------------------------

/** Spielbare Nationen v1. KONZEPT.md §4. */
export type NationId = "kaiserreich" | "albion";

/** Kleiner Passiv-Effekt-Stub. Feinbau später (§9.3). */
export interface PassiveStub {
  id: Id;
  name: string;
  beschreibung: string;
}

export interface NationTrait {
  id: NationId;
  /** Fiktionalisierter Name, z. B. „Das Kaiserreich" / „Albion". */
  name: string;
  // realer Bezug: siehe Kommentar am jeweiligen Beispiel (WAFFEN.md „Nationen").
  /** Kleiner Passiv-Bonus (Stub). */
  passive: PassiveStub;
  /** Waffen-`Id`s mit Handhabungs-Bonus. WAFFEN.md „Vertrautheit je Nation". */
  vertrauteWaffen: Id[];
}

// ---------------------------------------------------------------------------
// Klassen — KONZEPT.md §4 „Startaufstellung: 4 Klassen"
// ---------------------------------------------------------------------------

/** Startklassen. Sturmtruppler bewusst noch nicht (Backlog). KONZEPT.md §4. */
export type ClassId = "schuetze" | "mg-schuetze" | "pionier" | "sanitaeter";

/** Körper-Stats als relative Faktoren (1 = Referenz „Schütze 100/100/100"). */
export interface KoerperStats {
  tempo: number;
  hp: number;
  ausdauer: number;
}

/** Signatur-Ausrüstung (Stub). KONZEPT.md §4 je Klasse. */
export interface SignatureStub {
  id: Id;
  name: string;
  beschreibung: string;
}

/** Aktive Fähigkeit (Stub) — startet gesperrt, Quest-Freischaltung. KONZEPT.md §4. */
export interface AbilityStub {
  id: Id;
  name: string;
  /** Kosten je Nutzung nach Freischaltung, in Nachschub-Ladungen. */
  nachschubKosten: number;
  /** Kurzer Hinweis auf die Freischalt-Quest (1–2 Schritte). */
  questHinweis: string;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  /** Waffenkategorie mit Klassen-Bonus. KONZEPT.md §4 Bonus-Tabelle. */
  bonusKategorie: WeaponCategory;
  koerper: KoerperStats;
  signature: SignatureStub;
  ability: AbilityStub;
  passive: PassiveStub;
}

// ---------------------------------------------------------------------------
// Gegner — KONZEPT.md §5 „Der Feind"
// ---------------------------------------------------------------------------

export interface EnemyDef {
  id: Id;
  name: string;
  hp: number;
  /** Faktor auf `BASIS_TEMPO` (sim/enemies). */
  tempo: number;
  /** Schaden pro Nahkampfschlag. */
  schaden: number;
  /** Sekunden zwischen zwei Schlägen. */
  schlagIntervall: number;
}

// ---------------------------------------------------------------------------
// Nahkampf — design.md §6 (Grabenspaten, HL-04)
// ---------------------------------------------------------------------------

export interface NahkampfDef {
  id: Id;
  name: string;
  /** Schaden pro Schlag am ersten Getroffenen (kein Kopftreffer-Faktor). */
  schaden: number;
  /** Sekunden zwischen zwei Schlägen: schneller kann man nicht klicken. */
  intervall: number;
  /** Ausholen (HL-84): Sekunden vom Klick bis zum Treffer. */
  ausholenS: number;
  /** Meter, waagerecht Mitte–Mitte (Spieler-Fuß ↔ Gegner-Fuß). */
  reichweite: number;
  /** Fächer (HL-84): halber Öffnungswinkel um die Blickrichtung, Grad. */
  faecherGrad: number;
  /** So viele Tote trifft ein Schlag höchstens (HL-84). */
  zieleMax: number;
  /** Rückstoß in m und Betäubung in s für einen überlebenden Gegner. */
  wucht?: { rueckstoss: number; betaeubung: number };
  /** Gewicht in kg (design.md §7, HL-11). */
  gewichtKg: number;
}
