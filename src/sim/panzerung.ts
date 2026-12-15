// Gewürfelte Panzerung der Toten (HL-27b, design.md §6). Rein und
// deterministisch: gewürfelt nur aus dem injizierten `Rng`.
import {
  GUETE_MAX,
  GUETE_MIN,
  PANZER_ARTEN,
  PANZER_CHANCE_JE_ETAPPE,
  PANZER_CHANCE_MAX,
  PANZER_MODELL_ZUSCHLAG,
  SCHLUCK_MAX,
  type PanzerArt,
  type ZonenSchutz,
} from "../data/panzerung";
import type { Zone } from "../data/treffer";
import type { Rng } from "./rng";

export interface Panzerung {
  art: PanzerArt;
  schutz: Readonly<Partial<Record<Zone, ZonenSchutz>>>;
}

/** Chance, dass ein Toter der Etappe gepanzert ist. */
export function panzerChance(etappe: number): number {
  return Math.min(
    PANZER_CHANCE_MAX,
    PANZER_CHANCE_JE_ETAPPE * Math.max(1, etappe),
  );
}

/** Würfelt die Panzerung; zieht immer genau drei Zahlen aus `rng`. */
export function wuerflePanzerung(rng: Rng, etappe: number): Panzerung | null {
  const gepanzert = rng.next() < panzerChance(etappe);
  const artWurf = rng.next();
  const guete = GUETE_MIN + (GUETE_MAX - GUETE_MIN) * rng.next();
  if (!gepanzert) return null;
  const arten = PANZER_ARTEN.filter((a) => a.abEtappe <= etappe);
  const summe = arten.reduce((s, a) => s + a.gewicht, 0);
  let rest = artWurf * summe;
  const art =
    arten.find((a) => (rest -= a.gewicht) < 0) ?? arten[arten.length - 1];
  if (!art) return null;
  const schutz: Partial<Record<Zone, ZonenSchutz>> = {};
  for (const [zone, s] of Object.entries(art.schutz) as [Zone, ZonenSchutz][]) {
    schutz[zone] = {
      schluck: Math.min(SCHLUCK_MAX, s.schluck * guete),
      dicke: s.dicke,
    };
  }
  return { art: art.id, schutz };
}

/** Mittlerer Haltbarkeits-Faktor der Toten der Etappe (Rechenmodell). */
export function panzerFaktor(etappe: number): number {
  return 1 + panzerChance(etappe) * PANZER_MODELL_ZUSCHLAG;
}
