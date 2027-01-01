// Einsatz über Etappen (HL-08, design.md §4/§5/§16): Etappe → Stopp (die
// Welle bricht, Grundsold) → Vorrücken → Übergang (Nachzügler) → nächste
// Etappe … bis der Mann heimkehrt oder fällt. Hier stehen der Automat und die
// Sold-Buchführung; Atempause und Nachzügler-Spawn setzt die Sim.
//
// Rein/in-place, kein Babylon, Zeit nur als `dt`, Zufall nur aus dem
// übergebenen `Rng` (goldene Regel).
import {
  NACHZUEGLER_ABSTAND_S,
  NACHZUEGLER_ANZAHL,
  UEBERGANG_DAUER_S,
} from "../data/wirtschaft";
import type { Fund, FundeStand, Fundstelle } from "./funde";
import type { Rng } from "./rng";
import type { WavePhase } from "./wave";
import type { KillArt } from "../data/wirtschaft";
import {
  etappenGrundsold,
  killSold,
  liniensold,
  todesGutschrift,
} from "./wirtschaft";

export type EinsatzPhase = "etappe" | "stopp" | "uebergang" | "gefallen";

/**
 * Was der Mann nach Hause bringt (`heimkehren`).
 * HL-15: `brotbeutel` (nach dem Tod leer); HL-16 ergänzt
 * `getrageneFunde: LagerEintrag[]`.
 */
export interface EinsatzStand {
  etappe: number;
  einsatzSold: number;
  gehalten: number;
  brotbeutel: Fund[];
}

export interface EinsatzState extends FundeStand {
  phase: EinsatzPhase;
  /** Laufende bzw. zuletzt erreichte Etappe. */
  etappe: number;
  /** Sold des ganzen Einsatzes. */
  einsatzSold: number;
  /** Sold der laufenden bzw. eben gehaltenen Etappe. */
  etappenSold: number;
  /** Tiefste gehaltene Etappe dieses Einsatzes, 0 = keine. */
  gehalten: number;
  /** Atempause am Stopp (`{ vorher, nachher }`), nur in `stopp`; sonst null. */
  atempause: { vorher: number; nachher: number } | null;
  /** Sekunden bis zur nächsten Etappe, > 0 nur in `uebergang`. */
  uebergangRest: number;
  /** Nachzügler, die im Übergang noch kommen. */
  nachzueglerOffen: number;
  /** Sekunden bis zum nächsten Nachzügler. */
  nachzueglerTimer: number;
  /** Funde dieses Einsatzes (HL-15), höchstens `BROTBEUTEL_PLAETZE`. */
  brotbeutel: Fund[];
  /** Fundstellen der laufenden Etappe (HL-15), geleerte mit `fund: null`. */
  fundstellen: Fundstelle[];
  /** HL-79d: „Linie gehalten“ der zuletzt beendeten Etappe (Segmente, die nie offen waren). */
  linie: { gehalten: number; gesamt: number; sold: number };
}

/** Kontext, den `updateEinsatz` je Tick bekommt. */
export interface EinsatzKontext {
  wavePhase: WavePhase;
  /** Der Spieler ist tot. */
  spielerTot: boolean;
  dt: number;
  /** Spawnt einen Nachzügler; nur in `uebergang` aufgerufen. */
  spawneNachzuegler: () => void;
  /** HL-79d: Segmente, die in der Etappe nie offen waren, und alle Segmente. */
  linie?: { gehalten: number; gesamt: number };
}

export function createEinsatzState(etappe = 1): EinsatzState {
  return {
    phase: "etappe",
    etappe,
    einsatzSold: 0,
    etappenSold: 0,
    gehalten: 0,
    atempause: null,
    uebergangRest: 0,
    nachzueglerOffen: 0,
    nachzueglerTimer: 0,
    brotbeutel: [],
    fundstellen: [],
    linie: { gehalten: 0, gesamt: 0, sold: 0 },
  };
}

/**
 * Schreibt den Einsatz fort. Mutiert `e`. Der Tod geht vor: fallen Tod und
 * Bruch in denselben Tick, gilt `gefallen` (ohne Grundsold). `stopp` und
 * `gefallen` ändern sich hier nicht.
 */
export function updateEinsatz(e: EinsatzState, ctx: EinsatzKontext): void {
  switch (e.phase) {
    case "etappe": {
      if (ctx.spielerTot) {
        e.phase = "gefallen";
      } else if (ctx.wavePhase === "gebrochen") {
        e.phase = "stopp";
        e.gehalten = Math.max(e.gehalten, e.etappe);
        const grundsold = etappenGrundsold(e.etappe);
        e.einsatzSold += grundsold;
        e.etappenSold += grundsold;
        const l = ctx.linie ?? { gehalten: 0, gesamt: 0 };
        const sold = liniensold(e.etappe, l.gehalten);
        e.linie = { gehalten: l.gehalten, gesamt: l.gesamt, sold };
        e.einsatzSold += sold;
        e.etappenSold += sold;
      }
      return;
    }
    case "uebergang": {
      if (ctx.spielerTot) {
        e.phase = "gefallen";
        return;
      }
      e.nachzueglerTimer -= ctx.dt;
      while (e.nachzueglerOffen > 0 && e.nachzueglerTimer <= 0) {
        ctx.spawneNachzuegler();
        e.nachzueglerOffen -= 1;
        e.nachzueglerTimer += NACHZUEGLER_ABSTAND_S;
      }
      e.uebergangRest -= ctx.dt;
      if (e.uebergangRest <= 0) {
        e.etappe += 1;
        e.phase = "etappe";
        e.uebergangRest = 0;
        e.nachzueglerOffen = 0;
      }
      return;
    }
    case "stopp":
    case "gefallen":
      return;
  }
}

/**
 * Kill-Sold gutschreiben: Schuss 1, Kopfschuss 2, Nahkampf 3 (HL-22). Zählt
 * nur in `etappe` und `uebergang` (Kills im Übergang gehören zur folgenden
 * Etappe).
 */
export function schreibeKillGut(e: EinsatzState, art: KillArt): void {
  if (e.phase !== "etappe" && e.phase !== "uebergang") {
    return;
  }
  const sold = killSold(art);
  e.einsatzSold += sold;
  e.etappenSold += sold;
}

/**
 * Vorrücken aus dem Stopp in den Übergang: Dauer und Zahl der Nachzügler
 * werden aus `rng` gewürfelt. Außerhalb von `stopp` ein No-op ohne Rng-Zug
 * (ein Doppelklick rückt nur einmal vor).
 */
export function vorruecken(e: EinsatzState, rng: Rng): void {
  if (e.phase !== "stopp") {
    return;
  }
  e.phase = "uebergang";
  e.etappenSold = 0;
  e.linie = { gehalten: 0, gesamt: 0, sold: 0 };
  e.atempause = null;
  e.uebergangRest = rng.range(UEBERGANG_DAUER_S.min, UEBERGANG_DAUER_S.max);
  e.nachzueglerOffen = rng.int(NACHZUEGLER_ANZAHL.min, NACHZUEGLER_ANZAHL.max);
  e.nachzueglerTimer = 0;
}

/**
 * Heimkehren: am Stopp mit dem vollen Einsatz-Sold und dem Brotbeutel, nach
 * dem Tod mit der Gutschrift nach der Verlustregel und ohne Funde. In `etappe`/`uebergang` ein Fehler (den
 * Abbruch regelt HL-09).
 */
export function heimkehren(e: EinsatzState): EinsatzStand {
  if (e.phase === "stopp") {
    return {
      etappe: e.etappe,
      einsatzSold: e.einsatzSold,
      gehalten: e.gehalten,
      brotbeutel: e.brotbeutel.map((f) => ({ ...f })),
    };
  }
  if (e.phase === "gefallen") {
    return {
      etappe: e.etappe,
      einsatzSold: todesGutschrift(e.einsatzSold),
      gehalten: e.gehalten,
      brotbeutel: [],
    };
  }
  throw new Error(`heimkehren ist in Phase „${e.phase}“ nicht möglich`);
}

/** Rekord nach einem Einsatz: die tiefste je gehaltene Etappe. */
export function rekordNach(bisher: number, stand: EinsatzStand): number {
  return Math.max(bisher, stand.gehalten);
}
