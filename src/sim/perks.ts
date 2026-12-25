// Perks kaufen, anlegen und ablegen (HL-73): reine Buchung auf dem
// Fortschritt, dazu die Wirkung als Faktoren. Verrechnet wird sie in
// `kampfwerte` (`upgrades.ts`), wie die Upgrades.
import {
  BANDELIER_RESERVE,
  PERK_PLAETZE_START,
  PERKS,
  RUHIGER_ATEM_SCHWANKEN,
  SCHNELLLADER_NACHLADEN,
  ZWEITER_PERK_PLATZ_AB_REKORD,
  type PerkDef,
  type PerkId,
} from "../data/perks";
import type { WeaponDef } from "../data/schema";
import type { Fortschritt } from "./fortschritt";
import { packungGroesse } from "./weapon";

export interface PerkStand {
  /** Dauerhaft freigeschaltet. */
  gekauft: readonly PerkId[];
  /** In den Perk-Plätzen; immer auch gekauft, höchstens `perkPlaetze`. */
  angelegt: readonly PerkId[];
}

export function keinePerks(): PerkStand {
  return { gekauft: [], angelegt: [] };
}

export function perkDef(id: PerkId): PerkDef {
  const def = PERKS.find((p) => p.id === id);
  if (def === undefined) {
    throw new Error(`Unbekannter Perk: ${id}`);
  }
  return def;
}

/** Zahl der Perk-Plätze: einer, ab Rekord Etappe 5 zwei. */
export function perkPlaetze(f: Pick<Fortschritt, "rekord">): number {
  return (
    PERK_PLAETZE_START + (f.rekord >= ZWEITER_PERK_PLATZ_AB_REKORD ? 1 : 0)
  );
}

/**
 * Schaltet den Perk frei und legt ihn gleich an, wenn ein Platz frei ist.
 * `f` bleibt unverändert; schon gekauft oder zu wenig Sold → dieselbe Referenz.
 */
export function kaufePerk(f: Fortschritt, id: PerkId): Fortschritt {
  const { preis } = perkDef(id);
  if (f.perks.gekauft.includes(id) || f.sold < preis) {
    return f;
  }
  return legePerkAn(
    {
      ...f,
      sold: f.sold - preis,
      perks: { ...f.perks, gekauft: [...f.perks.gekauft, id] },
    },
    id,
  );
}

/** Nicht gekauft, schon angelegt oder kein Platz frei → dieselbe Referenz. */
export function legePerkAn(f: Fortschritt, id: PerkId): Fortschritt {
  const { gekauft, angelegt } = f.perks;
  if (
    !gekauft.includes(id) ||
    angelegt.includes(id) ||
    angelegt.length >= perkPlaetze(f)
  ) {
    return f;
  }
  return { ...f, perks: { gekauft, angelegt: [...angelegt, id] } };
}

/** Nicht angelegt → dieselbe Referenz. */
export function legePerkAb(f: Fortschritt, id: PerkId): Fortschritt {
  const { gekauft, angelegt } = f.perks;
  if (!angelegt.includes(id)) {
    return f;
  }
  return {
    ...f,
    perks: { gekauft, angelegt: angelegt.filter((p) => p !== id) },
  };
}

/**
 * Perks aus dem gespeicherten Stand: Fehlt das Feld (Stände vor HL-73), gibt
 * es keine. Unbekanntes und Doppeltes fällt weg; angelegt bleibt nur
 * Gekauftes, solange Plätze da sind.
 */
export function bereinigePerks(roh: unknown, rekord: number): PerkStand {
  const o =
    typeof roh === "object" && roh !== null
      ? (roh as Record<string, unknown>)
      : {};
  const ids = (liste: unknown): PerkId[] =>
    Array.isArray(liste)
      ? PERKS.map((p) => p.id).filter((id) => liste.includes(id))
      : [];
  const gekauft = ids(o.gekauft);
  return {
    gekauft,
    angelegt: ids(o.angelegt)
      .filter((id) => gekauft.includes(id))
      .slice(0, perkPlaetze({ rekord })),
  };
}

/** Faktor auf die Nachladezeit jeder Schusswaffe (Schnelllader). */
export function perkNachladeFaktor(angelegt: readonly PerkId[]): number {
  return angelegt.includes("schnelllader") ? 1 - SCHNELLLADER_NACHLADEN : 1;
}

/** Faktor auf das Schwanken der Langwaffe (Ruhiger Atem). */
export function perkSchwankenFaktor(angelegt: readonly PerkId[]): number {
  return angelegt.includes("ruhigerAtem") ? 1 - RUHIGER_ATEM_SCHWANKEN : 1;
}

/**
 * Bandelier: die Langwaffe mit +50 % Reserve, gerundet auf ganze Streifen
 * oder Magazine (M98: 45 → 70). Ohne den Perk dieselbe Referenz.
 */
export function mitBandelier(
  def: WeaponDef,
  angelegt: readonly PerkId[],
): WeaponDef {
  if (!angelegt.includes("bandelier")) {
    return def;
  }
  const pack = packungGroesse(def);
  return {
    ...def,
    reserve: Math.round((def.reserve * (1 + BANDELIER_RESERVE)) / pack) * pack,
  };
}
