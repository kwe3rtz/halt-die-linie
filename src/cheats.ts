// HL-20: Cheats nur zum Testen (fliegt in HL-19 wieder raus). Reine
// Funktionen auf dem Fortschritt; sie schreiben nur bestehende Felder.
import { PERKS } from "./data/perks";
import { UPGRADES } from "./data/upgrades";
import type { Fortschritt } from "./sim/fortschritt";
import { ruesteGekauftesAus } from "./sim/upgrades";

/** Sold, den „+500 Sold“ gibt. */
export const CHEAT_SOLD = 500;

/** Der Fortschritt mit 500 Sold mehr; das Original bleibt unverändert. */
export function mitCheatSold(f: Fortschritt): Fortschritt {
  return { ...f, sold: f.sold + CHEAT_SOLD };
}

/**
 * Jedes Upgrade im Spiel auf Maximalstufe („kommt bald“ bleibt, wie es ist),
 * Gekauftes ausgerüstet (Reihenfolge `UPGRADES`). Alle Perks sind gekauft,
 * angelegt bleibt die eigene Wahl (HL-73). Der Sold bleibt gleich.
 */
export function allesFreigeschaltet(f: Fortschritt): Fortschritt {
  const upgrades = { ...f.upgrades };
  let ausruestung = f.ausruestung;
  for (const u of UPGRADES) {
    if (!u.imSpiel) {
      continue;
    }
    upgrades[u.id] = u.preise.length;
    ausruestung = ruesteGekauftesAus(ausruestung, u.id);
  }
  const perks = { ...f.perks, gekauft: PERKS.map((p) => p.id) };
  return { ...f, upgrades, perks, ausruestung };
}
