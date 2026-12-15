// Panzerung der Toten (HL-27b, design.md §6 „Gepanzerte Tote“, §8 Durchschlag).
// Alle Werte sind Startwerte **[C]**.
import type { Zone } from "./treffer";

/** Chance, gepanzert zu sein: `PANZER_CHANCE_JE_ETAPPE × Etappe`, höchstens `PANZER_CHANCE_MAX`. */
export const PANZER_CHANCE_JE_ETAPPE = 0.06;
export const PANZER_CHANCE_MAX = 0.5;

/** Schutz einer Zone: Anteil des Schadens, der geschluckt wird, und Zusatzdicke (verbraucht Durchschlagskraft). */
export interface ZonenSchutz {
  schluck: number;
  dicke: number;
}

export type PanzerArt = "stahlhelm" | "brustplatte" | "grabenpanzer";

export interface PanzerDef {
  id: PanzerArt;
  name: string;
  /** Erst ab dieser Etappe im Wurf. */
  abEtappe: number;
  /** Gewicht im Wurf. */
  gewicht: number;
  schutz: Readonly<Partial<Record<Zone, ZonenSchutz>>>;
}

export const PANZER_ARTEN: readonly PanzerDef[] = [
  {
    id: "stahlhelm",
    name: "Stahlhelm",
    abEtappe: 1,
    gewicht: 50,
    schutz: { kopf: { schluck: 0.6, dicke: 40 } },
  },
  {
    id: "brustplatte",
    name: "Brustplatte aus Tankblech",
    abEtappe: 1,
    gewicht: 35,
    schutz: { rumpf: { schluck: 0.5, dicke: 80 } },
  },
  {
    id: "grabenpanzer",
    name: "Grabenpanzer",
    abEtappe: 3,
    gewicht: 15,
    schutz: {
      kopf: { schluck: 0.5, dicke: 40 },
      rumpf: { schluck: 0.5, dicke: 80 },
      arm: { schluck: 0.3, dicke: 20 },
    },
  },
];

/** Güte des Stücks, gleichverteilt: Faktor auf `schluck` (Ergebnis höchstens `SCHLUCK_MAX`). */
export const GUETE_MIN = 0.8;
export const GUETE_MAX = 1.2;
export const SCHLUCK_MAX = 0.85;

/** Rechenmodell: so viel mehr Haltbarkeit hat ein gepanzerter Toter im Mittel (klein gewählt, damit der Korridor §16.4 hält: Panzerung deckt nur eine Zone). */
export const PANZER_MODELL_ZUSCHLAG = 0.05;
