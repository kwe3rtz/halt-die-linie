// Upgrades kaufen (HL-10): reine Buchung auf dem Fortschritt. Die Sperre für
// „kommt bald“ (`imSpiel`) sitzt im Spielablauf, nicht hier; das Rechenmodell
// kauft alles.
import { UPGRADES, type UpgradeDef, type UpgradeId } from "../data/upgrades";
import type { Fortschritt } from "./fortschritt";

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

/** Kauft die nächste Stufe. `f` bleibt unverändert; Sold wird nie negativ. */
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
    },
  };
}
