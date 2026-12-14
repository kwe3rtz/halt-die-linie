// Upgrades kaufen (HL-10): reine Buchung auf dem Fortschritt. Die Sperre für
// „kommt bald“ (`imSpiel`) sitzt im Spielablauf, nicht hier; das Rechenmodell
// kauft alles.
//
// `kampfwerte` rechnet ALLE Upgrade-Wirkungen an einer Stelle aus (Design §11);
// Sim (`simOptionen`), Rechenmodell und Stopp-Hinweis lesen nur diese Werte.
import { stahlhelm } from "../data/mann";
import type { NahkampfDef, WeaponDef } from "../data/schema";
import {
  AUSDAUER_ERHOLUNG,
  AUSDAUER_SPRINT,
  BRUESTUNG_HP_JE_STUFE,
  DRAHT_SCHADEN_PRO_S,
  DRAHT_TEMPO,
  LADEDRILL_NACHLADEN,
  LADEDRILL_TAKT_PROZENT,
  LEUCHTRAKETEN_JE_ETAPPE,
  NAHKAMPFDRILL_P08_NACHLADEN,
  NAHKAMPFDRILL_SCHADEN,
  NAHKAMPFDRILL_TEMPO,
  SPITZGESCHOSS_PROZENT,
  STAHLHELM_SCHUTZ,
  UPGRADES,
  type UpgradeDef,
  type UpgradeId,
} from "../data/upgrades";
import {
  grabendolch,
  grabenspaten,
  langgewehrM98,
  pistoleP08,
} from "../data/waffen";
import {
  kopfDef,
  langwaffeDef,
  type Ausruestung,
  type Fortschritt,
} from "./fortschritt";
import type { SimOptions } from "./index";
import { ausdauerWerte } from "./ausdauer";
import { gewicht, tempoFaktor } from "./gewicht";
import { nachladeVollS } from "./weapon";

export type UpgradeStufen = Readonly<Record<UpgradeId, number>>;

const NACH_ID = new Map<UpgradeId, UpgradeDef>(UPGRADES.map((u) => [u.id, u]));

export function upgradeDef(id: UpgradeId): UpgradeDef {
  const def = NACH_ID.get(id);
  if (def === undefined) {
    throw new Error(`Unbekanntes Upgrade: ${id}`);
  }
  return def;
}

/** Alle Stufen vollständig; fehlende zählen als 0. */
export function stufen(u: Fortschritt["upgrades"]): UpgradeStufen {
  const aus = {} as Record<UpgradeId, number>;
  for (const def of UPGRADES) {
    aus[def.id] = u[def.id] ?? 0;
  }
  return aus;
}

/** Preis der nächsten Stufe; `null` = Maximalstufe erreicht. */
export function naechsterPreis(
  f: Pick<Fortschritt, "upgrades">,
  id: UpgradeId,
): number | null {
  const stufe = f.upgrades[id] ?? 0;
  return upgradeDef(id).preise[stufe] ?? null;
}

/** Alle Upgrades auf Maximalstufe. */
export function vollausbau(): UpgradeStufen {
  const aus = {} as Record<UpgradeId, number>;
  for (const def of UPGRADES) {
    aus[def.id] = def.preise.length;
  }
  return aus;
}

/**
 * Kauft die nächste Stufe. `f` bleibt unverändert; Sold wird nie negativ.
 * Gekauftes belegt keinen Lagerplatz (§9); der Stahlhelm kommt gleich auf den
 * Kopf, wenn der Platz leer ist.
 */
export function kaufe(
  f: Fortschritt,
  id: UpgradeId,
):
  | { ok: true; f: Fortschritt }
  | { ok: false; grund: "zu_wenig_sold" | "maximal" } {
  const preis = naechsterPreis(f, id);
  if (preis === null) {
    return { ok: false, grund: "maximal" };
  }
  if (f.sold < preis) {
    return { ok: false, grund: "zu_wenig_sold" };
  }
  const aufsetzen = id === "stahlhelm" && f.ausruestung.kopf === null;
  return {
    ok: true,
    f: {
      ...f,
      sold: f.sold - preis,
      upgrades: { ...f.upgrades, [id]: (f.upgrades[id] ?? 0) + 1 },
      ausruestung: aufsetzen
        ? { ...f.ausruestung, kopf: { art: "gekauft", id: stahlhelm.id } }
        : f.ausruestung,
    },
  };
}

// ---------------------------------------------------------------------------
// Kampfwerte (HL-10)
// ---------------------------------------------------------------------------

/** Eine Schusswaffe mit allen Upgrades. */
export interface SchussWerte {
  /** Wirksame Def (Schaden, Kadenz); ohne Upgrade dieselbe Referenz wie die Daten. */
  def: WeaponDef;
  /** Faktor auf jede Nachlade-Block-Dauer (1 = unverändert). */
  nachladeFaktor: number;
  /** Leeres Magazin voll laden in s, inklusive Faktor. */
  nachladeS: number;
}

/** Die Nahkampfwaffe mit allen Upgrades. */
export interface NahkampfWerte {
  /** Wirksame Def (Schaden, Intervall). */
  def: NahkampfDef;
  risikoArt: "spaten" | "dolch";
}

export interface Kampfwerte {
  stufen: UpgradeStufen;
  ausruestung: Ausruestung;
  /** `null`, wenn keine Langwaffe ausgerüstet ist. */
  langwaffe: SchussWerte | null;
  /** P08 ab Pistole I, sonst `null`. */
  nebenwaffe: SchussWerte | null;
  /** Dolch ab Grabendolch I, sonst Spaten. */
  nahkampf: NahkampfWerte;
  /** Brüstung verstärken: 1 + 0,30 · Stufe. */
  bruestungHpFaktor: number;
  /** Stacheldraht: Tempo-Faktor der Gegner im Draht. */
  drahtTempoFaktor: number;
  /** Stacheldraht: Schaden je Sekunde im Draht (0 ohne Draht). */
  drahtSchadenProS: number;
  /** Leuchtraketen je Etappe. */
  leuchtraketen: number;
  /** Getragenes Gewicht in kg (`gewicht`). */
  gewichtKg: number;
  /** Tempo-Faktor aus dem Gewicht (`tempoFaktor`), für Gehen und Sprint. */
  tempoFaktor: number;
  /** Stahlhelm: Faktor auf erlittenen Schaden; < 1 nur mit Helm auf dem Kopf. */
  erlittenFaktor: number;
  /** Ausdauer: Faktor auf die Sprintdauer. */
  sprintFaktor: number;
  /** Ausdauer: Faktor auf die Erholungszeit. */
  erholungFaktor: number;
}

/** `wert × (100 + prozent) / 100`, halbe Werte abgerundet (110,5 → 110). */
function mitProzent(wert: number, prozent: number): number {
  return Math.ceil((wert * (100 + prozent)) / 100 - 0.5);
}

function schussWerte(
  def: WeaponDef,
  schadenProzent: number,
  taktProzent: number,
  nachladeFaktor: number,
): SchussWerte {
  const wirksam =
    schadenProzent === 0 && taktProzent === 0
      ? def
      : {
          ...def,
          basisSchaden: mitProzent(def.basisSchaden, schadenProzent),
          kadenz: Math.round((def.kadenz * (100 + taktProzent)) / 100),
        };
  return {
    def: wirksam,
    nachladeFaktor,
    nachladeS: nachladeVollS(def) * nachladeFaktor,
  };
}

/** Alle Upgrade-Wirkungen für einen Stand und eine Ausrüstung (§11). */
export function kampfwerte(
  f: Pick<Fortschritt, "upgrades">,
  a: Ausruestung,
): Kampfwerte {
  const s = stufen(f.upgrades);

  // Spitzgeschoss und Ladedrill gelten nur für den Waffentyp M98 (§11).
  let langwaffe: SchussWerte | null = null;
  const def = langwaffeDef(a);
  if (def !== null) {
    langwaffe =
      def.id === langgewehrM98.id
        ? schussWerte(
            def,
            SPITZGESCHOSS_PROZENT * s.spitzgeschoss,
            LADEDRILL_TAKT_PROZENT * s.ladedrill,
            1 - LADEDRILL_NACHLADEN * s.ladedrill,
          )
        : schussWerte(def, 0, 0, 1);
  }

  // Nahkampfdrill: P08 und jede Nahkampfwaffe.
  const nebenwaffe =
    s.pistole > 0
      ? schussWerte(
          pistoleP08,
          0,
          0,
          1 - NAHKAMPFDRILL_P08_NACHLADEN * s.nahkampfdrill,
        )
      : null;
  const nahDef = s.grabendolch > 0 ? grabendolch : grabenspaten;
  const nahDrill: NahkampfDef =
    s.nahkampfdrill === 0
      ? nahDef
      : {
          ...nahDef,
          schaden: Math.round(
            nahDef.schaden * (1 + NAHKAMPFDRILL_SCHADEN * s.nahkampfdrill),
          ),
          intervall:
            nahDef.intervall / (1 + NAHKAMPFDRILL_TEMPO * s.nahkampfdrill),
        };

  // Gekauftes ist immer 100 % (§9); der Fund-Zustand kommt mit HL-16.
  const helmAuf = kopfDef(a)?.id === stahlhelm.id && s.stahlhelm >= 1;
  const gewichtKg = gewicht(a);

  return {
    stufen: s,
    ausruestung: a,
    langwaffe,
    nebenwaffe,
    nahkampf: {
      def: nahDrill,
      risikoArt: s.grabendolch > 0 ? "dolch" : "spaten",
    },
    bruestungHpFaktor: 1 + BRUESTUNG_HP_JE_STUFE * s.bruestung,
    drahtTempoFaktor: DRAHT_TEMPO[s.stacheldraht] ?? 1,
    drahtSchadenProS: s.stacheldraht > 0 ? DRAHT_SCHADEN_PRO_S : 0,
    leuchtraketen: LEUCHTRAKETEN_JE_ETAPPE * s.leuchtraketen,
    gewichtKg,
    tempoFaktor: tempoFaktor(gewichtKg),
    erlittenFaktor: helmAuf ? 1 - STAHLHELM_SCHUTZ : 1,
    sprintFaktor: 1 + AUSDAUER_SPRINT * s.ausdauer,
    erholungFaktor: 1 - AUSDAUER_ERHOLUNG * s.ausdauer,
  };
}

/**
 * Die Sim-Optionen aus den Kampfwerten: Langwaffe, Ladedrill, Brüstung (HL-10),
 * Tempo, Ausdauer und Helm-Schutz (HL-11). Ohne Langwaffe ist `weapon` `null`:
 * Die Sim spielt dann nur mit dem Spaten (kein Rückfall auf die Standardwaffe).
 */
export function simOptionen(
  k: Kampfwerte,
): Required<
  Pick<
    SimOptions,
    | "weapon"
    | "nachladeFaktor"
    | "bruestungHpFaktor"
    | "tempoFaktor"
    | "ausdauer"
    | "erlittenFaktor"
  >
> {
  return {
    weapon: k.langwaffe?.def ?? null,
    nachladeFaktor: k.langwaffe?.nachladeFaktor ?? 1,
    bruestungHpFaktor: k.bruestungHpFaktor,
    tempoFaktor: k.tempoFaktor,
    ausdauer: ausdauerWerte(k.gewichtKg, k.sprintFaktor, k.erholungFaktor),
    erlittenFaktor: k.erlittenFaktor,
  };
}
