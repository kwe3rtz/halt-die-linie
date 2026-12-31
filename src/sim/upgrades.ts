// Upgrades kaufen (HL-10): reine Buchung auf dem Fortschritt. Die Sperre für
// „kommt bald“ (`imSpiel`) sitzt im Spielablauf, nicht hier; das Rechenmodell
// kauft alles.
//
// `kampfwerte` rechnet ALLE Upgrade-Wirkungen an einer Stelle aus (Design §11);
// Sim (`simOptionen`), Rechenmodell und Stopp-Hinweis lesen nur diese Werte.
import { HAND_TEMPO, stahlhelm, WAHLWAFFEN } from "../data/mann";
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
  bauart,
  faeuste,
  grabendolch,
  grabenspaten,
  pistoleP08,
} from "../data/waffen";
import { zustandsFaktor } from "./funde";
import {
  freigeschaltet,
  istFund,
  kopfDef,
  langwaffeDef,
  nahkampfDef,
  nebenwaffeDef,
  platzZustand,
  type Ausruestung,
  type AusruestungsRef,
  type Fortschritt,
} from "./fortschritt";
import type { SimOptions } from "./index";
import type { PerkId } from "../data/perks";
import { ausdauerWerte } from "./ausdauer";
import { mitBandelier, perkNachladeFaktor, perkSchwankenFaktor } from "./perks";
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

function gekauft(id: string): AusruestungsRef {
  return { art: "gekauft", id };
}

/**
 * Legt Gekauftes in seinen Platz, wenn der frei ist (HL-12): P08 in die leere
 * Nebenwaffe, Nahkampfwaffen in einen leeren Platz oder statt des Spatens,
 * Stahlhelm auf den leeren Kopf. Sonst (oder ohne Platz) dieselbe Referenz.
 */
export function ruesteGekauftesAus(a: Ausruestung, id: UpgradeId): Ausruestung {
  switch (id) {
    case "pistole":
      return a.nebenwaffe === null
        ? { ...a, nebenwaffe: gekauft(pistoleP08.id) }
        : a;
    case "grabendolch":
    case "grabenkeule":
    case "scharfspaten": {
      // Upgrade- und Waffen-Id sind hier gleich.
      const n = a.nahkampf;
      const frei =
        n === null || (n.art === "gekauft" && n.id === grabenspaten.id);
      return frei ? { ...a, nahkampf: gekauft(id) } : a;
    }
    case "stahlhelm":
      return a.kopf === null ? { ...a, kopf: gekauft(stahlhelm.id) } : a;
    default:
      return a;
  }
}

/**
 * Die Ausrüstung, wenn man alles Gekaufte trägt (Rechenmodell: „er trägt, was
 * er kauft“). Wendet `ruesteGekauftesAus` auf jedes Upgrade mit Stufe ≥ 1 an,
 * in der Reihenfolge von `UPGRADES`.
 */
export function traegtGekauftes(
  u: Fortschritt["upgrades"],
  basis: Ausruestung,
): Ausruestung {
  let a = basis;
  for (const def of UPGRADES) {
    if ((u[def.id] ?? 0) >= 1) {
      a = ruesteGekauftesAus(a, def.id);
    }
  }
  return a;
}

/**
 * Legt eine gerade gekaufte Wahlwaffe (HL-71) in ihren Platz, auch statt einer
 * anderen gekauften. Ein getragener Fund bleibt.
 */
function nimmWahlwaffe(a: Ausruestung, id: UpgradeId): Ausruestung {
  const w = WAHLWAFFEN[id];
  return w === undefined || a[w.platz]?.art === "fund"
    ? a
    : { ...a, [w.platz]: gekauft(w.id) };
}

/**
 * Kauft die nächste Stufe. `f` bleibt unverändert; Sold wird nie negativ.
 * Gekauftes belegt keinen Lagerplatz (§9) und kommt gleich in seinen Platz,
 * wenn der frei ist (`ruesteGekauftesAus`).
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
  return {
    ok: true,
    f: {
      ...f,
      sold: f.sold - preis,
      upgrades: { ...f.upgrades, [id]: (f.upgrades[id] ?? 0) + 1 },
      ausruestung: nimmWahlwaffe(ruesteGekauftesAus(f.ausruestung, id), id),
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
  /** Keule und Geschärfter Spaten (HL-72) rechnen wie der Spaten. */
  risikoArt: "faeuste" | "spaten" | "dolch";
}

export interface Kampfwerte {
  stufen: UpgradeStufen;
  /** Angelegte Perks (HL-73), in den Werten schon verrechnet. */
  perks: readonly PerkId[];
  ausruestung: Ausruestung;
  /** `null`, wenn keine Langwaffe ausgerüstet ist. */
  langwaffe: SchussWerte | null;
  /** P08 oder Webbley, wenn sie im Nebenwaffen-Platz liegt und gekauft oder gefunden ist, sonst `null`. */
  nebenwaffe: SchussWerte | null;
  /** Die Waffe im Nahkampf-Platz; leer → Fäuste, nicht gekauft → Spaten. */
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
  /** Ruhiger Atem: Faktor auf das Schwanken der Langwaffe. */
  schwankenFaktor: number;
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
  zustand = 1,
): SchussWerte {
  const wirksam =
    schadenProzent === 0 && taktProzent === 0 && zustand === 1
      ? def
      : {
          ...def,
          basisSchaden: Math.round(
            mitProzent(def.basisSchaden, schadenProzent) *
              zustandsFaktor(zustand),
          ),
          kadenz: Math.round((def.kadenz * (100 + taktProzent)) / 100),
        };
  return {
    def: wirksam,
    nachladeFaktor,
    nachladeS: nachladeVollS(def) * nachladeFaktor,
  };
}

/**
 * Alle Wirkungen von Upgrades und angelegten Perks für einen Stand und eine
 * Ausrüstung (§11). Ohne `perks` wirken keine.
 */
export function kampfwerte(
  f: Pick<Fortschritt, "upgrades"> & Partial<Pick<Fortschritt, "perks">>,
  a: Ausruestung,
): Kampfwerte {
  const s = stufen(f.upgrades);
  const perks = f.perks?.angelegt ?? [];
  const perkNachladen = perkNachladeFaktor(perks);

  // Spitzgeschoss und Ladedrill gelten für die Repetierer mit Ladestreifen:
  // M98, Enfeld und Karabiner (§11, HL-71).
  // (Testwaffen MP 18 und Tankgewehr: ohne Upgrades.)
  let langwaffe: SchussWerte | null = null;
  const imLangPlatz = langwaffeDef(a);
  if (imLangPlatz !== null) {
    const def = mitBandelier(imLangPlatz, perks);
    langwaffe =
      bauart(def.id) === "gewehr"
        ? schussWerte(
            def,
            SPITZGESCHOSS_PROZENT * s.spitzgeschoss,
            LADEDRILL_TAKT_PROZENT * s.ladedrill,
            (1 - LADEDRILL_NACHLADEN * s.ladedrill) * perkNachladen,
          )
        : schussWerte(def, 0, 0, perkNachladen);
  }

  // Nebenwaffe und Nahkampf aus der Ausrüstung (HL-12). Der Nahkampfdrill
  // gilt dem Waffentyp: P08, Webbley und jeder Nahkampfwaffe, auch gefundenen
  // (HL-16). Ein Fund braucht keinen Kauf; sein Zustand wirkt auf den Schaden.
  const nebenZustand = platzZustand(a, "nebenwaffe");
  const neben = nebenwaffeDef(a);
  const nebenwaffe =
    neben !== null && (freigeschaltet(f, neben.id) || istFund(a, "nebenwaffe"))
      ? schussWerte(
          neben,
          0,
          0,
          (1 - NAHKAMPFDRILL_P08_NACHLADEN * s.nahkampfdrill) * perkNachladen,
          nebenZustand,
        )
      : null;
  const imPlatz = nahkampfDef(a);
  const nahFund = istFund(a, "nahkampf");
  // HL-43: Leerer Platz → Fäuste, die braucht man nicht zu kaufen.
  const nahDef =
    nahFund || imPlatz.id === faeuste.id || freigeschaltet(f, imPlatz.id)
      ? imPlatz
      : grabenspaten;
  const nahFaktor = nahFund ? zustandsFaktor(platzZustand(a, "nahkampf")) : 1;
  const nahDrill: NahkampfDef =
    s.nahkampfdrill === 0 && nahFaktor === 1
      ? nahDef
      : {
          ...nahDef,
          schaden: Math.round(
            nahDef.schaden *
              (1 + NAHKAMPFDRILL_SCHADEN * s.nahkampfdrill) *
              nahFaktor,
          ),
          intervall:
            nahDef.intervall / (1 + NAHKAMPFDRILL_TEMPO * s.nahkampfdrill),
          ausholenS:
            nahDef.ausholenS / (1 + NAHKAMPFDRILL_TEMPO * s.nahkampfdrill),
        };

  // Gekauftes ist immer 100 % (§9); ein gefundener Helm schützt × Zustand (§10).
  const kopfFund = istFund(a, "kopf");
  const helmAuf =
    kopfDef(a)?.id === stahlhelm.id && (s.stahlhelm >= 1 || kopfFund);
  const helmSchutz = STAHLHELM_SCHUTZ * zustandsFaktor(platzZustand(a, "kopf"));
  const gewichtKg = gewicht(a);

  return {
    stufen: s,
    perks,
    ausruestung: a,
    langwaffe,
    nebenwaffe,
    nahkampf: {
      def: nahDrill,
      risikoArt:
        nahDef.id === grabendolch.id
          ? "dolch"
          : nahDef.id === faeuste.id
            ? "faeuste"
            : "spaten",
    },
    bruestungHpFaktor: 1 + BRUESTUNG_HP_JE_STUFE * s.bruestung,
    drahtTempoFaktor: DRAHT_TEMPO[s.stacheldraht] ?? 1,
    drahtSchadenProS: DRAHT_SCHADEN_PRO_S[s.stacheldraht] ?? 0,
    leuchtraketen: LEUCHTRAKETEN_JE_ETAPPE * s.leuchtraketen,
    gewichtKg,
    tempoFaktor: tempoFaktor(gewichtKg),
    erlittenFaktor: helmAuf ? 1 - helmSchutz : 1,
    sprintFaktor: 1 + AUSDAUER_SPRINT * s.ausdauer,
    erholungFaktor: 1 - AUSDAUER_ERHOLUNG * s.ausdauer,
    schwankenFaktor: perkSchwankenFaktor(perks),
  };
}

/**
 * Die Sim-Optionen aus den Kampfwerten: Langwaffe, Ladedrill, Brüstung (HL-10),
 * Tempo, Ausdauer und Helm-Schutz (HL-11), Nebenwaffe mit Drill-Nachladen und
 * Nahkampfwaffe mit Drill (HL-12). Ohne Langwaffe ist `weapon` `null` (kein
 * Rückfall auf die Standardwaffe); ohne P08 ist `nebenwaffe` `null`.
 */
export function simOptionen(
  k: Kampfwerte,
): Required<
  Pick<
    SimOptions,
    | "weapon"
    | "nachladeFaktor"
    | "nebenwaffe"
    | "nebenNachladeFaktor"
    | "nahkampf"
    | "bruestungHpFaktor"
    | "tempoFaktor"
    | "handTempo"
    | "ausdauer"
    | "erlittenFaktor"
    | "draht"
    | "leuchtraketen"
    | "schwankenFaktor"
  >
> {
  return {
    weapon: k.langwaffe?.def ?? null,
    nachladeFaktor: k.langwaffe?.nachladeFaktor ?? 1,
    nebenwaffe: k.nebenwaffe?.def ?? null,
    nebenNachladeFaktor: k.nebenwaffe?.nachladeFaktor ?? 1,
    nahkampf: k.nahkampf.def,
    bruestungHpFaktor: k.bruestungHpFaktor,
    tempoFaktor: k.tempoFaktor,
    handTempo: HAND_TEMPO,
    ausdauer: ausdauerWerte(k.gewichtKg, k.sprintFaktor, k.erholungFaktor),
    erlittenFaktor: k.erlittenFaktor,
    draht: {
      tempoFaktor: k.drahtTempoFaktor,
      schadenProS: k.drahtSchadenProS,
    },
    leuchtraketen: k.leuchtraketen,
    schwankenFaktor: k.schwankenFaktor,
  };
}
