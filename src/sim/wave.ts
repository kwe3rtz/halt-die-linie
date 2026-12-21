// Wellen einer Etappe (HL-05, design.md §6): `G(n) = 24 + 6 × (n − 1)` Gegner
// in vier Wellen (15 / 20 / 30 / 35 %), gestaffelt gespawnt. Die nächste Welle
// kommt 4 s nach dem Tod der letzten, spätestens 45 s nach Wellenbeginn. Ist
// die 4. Welle komplett tot (und nichts mehr zurückgehalten), „bricht die
// Welle“. Alle Zahlen in `src/data/wirtschaft.ts`.
// Deterministisch: Zeit nur als `dt`, Zufall nur aus dem injizierten `Rng`.
import type { Vec3 } from "./math";
import type { Rng } from "./rng";
import { waehleGewichtet } from "./druck";
import type { SimEreignis } from "./ereignisse";
import {
  ETAPPE_AUFBAU_S,
  ETAPPE_BASIS_GEGNER,
  ETAPPE_ZUWACHS_GEGNER,
  HP_ZUWACHS_JE_ETAPPE,
  MAX_LEBENDE_GEGNER,
  MISCHUNG,
  SPAWN_ABSTAND_S,
  SPAWN_STREUUNG,
  WELLE_SPAETESTENS_S,
  WELLEN_ANTEILE,
  WELLEN_PAUSE_S,
} from "../data/wirtschaft";
import {
  FLANKE_AB_ETAPPE,
  FLANKE_CHANCE,
  SPAWN_TRUPP_ABSTAND_M,
  SPAWN_TRUPP_MAX,
} from "../data/wahrnehmung";

export type WavePhase = "aufbau" | "welle" | "pause" | "gebrochen";

export interface WaveState {
  etappe: number;
  /** 1..4 (0 im Aufbau). */
  welle: number;
  phase: WavePhase;
  /** Sekunden bis zum Ende von `aufbau` bzw. `pause`. */
  phaseTimer: number;
  /** Sekunden seit Beginn der laufenden Welle. */
  wellenZeit: number;
  /** defIds der laufenden Welle, noch nicht gespawnt. */
  warteschlange: string[];
  /** Sekunden bis zum nächsten gestaffelten Spawn. */
  spawnTimer: number;
}

/** Anzahl Wellen je Etappe (= Länge von `WELLEN_ANTEILE`). */
export const WELLEN_ANZAHL = WELLEN_ANTEILE.length;

function etappeNr(etappe: number): number {
  return Math.max(1, Math.floor(etappe));
}

/** Gegner einer Etappe: `24 + 6 × (n − 1)`. */
export function gegnerAnzahl(etappe: number): number {
  return ETAPPE_BASIS_GEGNER + ETAPPE_ZUWACHS_GEGNER * (etappeNr(etappe) - 1);
}

/** HP-Faktor der Gegner einer Etappe: `1 + 0,20 × (n − 1)`. */
export function hpFaktor(etappe: number): number {
  return 1 + HP_ZUWACHS_JE_ETAPPE * (etappeNr(etappe) - 1);
}

/**
 * Gegner je Welle: Anteil abgerundet, der Rundungsrest kommt in die letzte
 * Welle — die Summe ist immer exakt `gegnerAnzahl`. (Das `1e-9` fängt
 * Gleitkomma-Reste wie `0,15 × 60 = 8,999…` ab.)
 */
export function wellenGroessen(etappe: number): readonly number[] {
  const g = gegnerAnzahl(etappe);
  const groessen = WELLEN_ANTEILE.map((a) => Math.floor(g * a + 1e-9));
  const rest = g - groessen.reduce((s, n) => s + n, 0);
  groessen[groessen.length - 1] = (groessen.at(-1) ?? 0) + rest;
  return groessen;
}

/** Eine Gegner-Klasse der Mischung mit ihrem relativen Gewicht. */
export interface GegnerAnteil {
  defId: string;
  gewicht: number;
}

/** Gegner-Mischung einer Etappe: Läufer ab Etappe 2, Brocken ab Etappe 4. */
export function gegnerMischung(etappe: number): readonly GegnerAnteil[] {
  const n = etappeNr(etappe);
  return MISCHUNG.filter((m) => m.abEtappe <= n).map((m) => ({
    defId: m.defId,
    gewicht: m.gewicht,
  }));
}

/** Zieht gewichtet eine Klasse — genau ein Rng-Wert je Ziehung. */
function waehleGegner(mischung: readonly GegnerAnteil[], rng: Rng): string {
  const summe = mischung.reduce((s, a) => s + a.gewicht, 0);
  let rest = rng.next() * summe;
  for (const anteil of mischung) {
    rest -= anteil.gewicht;
    if (rest < 0) {
      return anteil.defId;
    }
  }
  // Nur bei Rundungsrest exakt am oberen Rand erreichbar.
  return mischung.at(-1)?.defId ?? "schlurfer";
}

/**
 * Noch nicht gespawnte Gegner der ganzen Etappe: Warteschlange plus die
 * Größen der Wellen, die noch nicht begonnen haben. Zusammen mit den
 * lebenden Wellen-Gegnern ergibt das den Rest der Etappe (24 → 0 in Etappe 1).
 */
export function ausstehend(state: WaveState): number {
  const kommend = wellenGroessen(state.etappe)
    .slice(state.welle)
    .reduce((s, n) => s + n, 0);
  return state.warteschlange.length + kommend;
}

export function createEtappenWellen(etappe: number): WaveState {
  return {
    etappe: etappeNr(etappe),
    welle: 0,
    phase: "aufbau",
    phaseTimer: ETAPPE_AUFBAU_S,
    wellenZeit: 0,
    warteschlange: [],
    spawnTimer: 0,
  };
}

export interface WaveContext {
  /** Anzahl lebender (nicht toter) Gegner. */
  lebendeGegner: number;
  /** Mögliche Gegner-Startpositionen. */
  spawnPunkte: readonly Vec3[];
  /**
   * HL-40: Spawnplätze an den Flanken; ab `FLANKE_AB_ETAPPE` kommt dort ab und
   * zu ein Trupp heraus. Fehlt: nie.
   */
  flankenPunkte?: readonly Vec3[];
  /**
   * HL-49: leichter Schubs beim Erscheinen – Gewicht eines Spawnplatzes
   * (nicht der Flanken). Fehlt: alle gleich.
   */
  spawnGewicht?: (p: Vec3) => number;
  rng: Rng;
  /**
   * `folgt` (HL-40): gehört zum Trupp des vorigen Spawns (dieselbe Nische).
   */
  spawn: (defId: string, pos: Vec3, hpFaktor: number, folgt?: boolean) => void;
  /** `welleStart` / `welleBricht`. */
  melde: (e: SimEreignis) => void;
}

/**
 * Startet die nächste Welle. Ein Rest der alten Warteschlange (45-s-Grenze)
 * bleibt vorn stehen und kommt zuerst (Setzung) — es geht kein Gegner verloren.
 */
function starteWelle(state: WaveState, ctx: WaveContext): void {
  state.welle += 1;
  state.phase = "welle";
  state.wellenZeit = 0;
  const anzahl = wellenGroessen(state.etappe)[state.welle - 1] ?? 0;
  const mischung = gegnerMischung(state.etappe);
  for (let i = 0; i < anzahl; i += 1) {
    state.warteschlange.push(waehleGegner(mischung, ctx.rng));
  }
  state.spawnTimer = 0; // erster Spawn sofort
  ctx.melde({ art: "welleStart", etappe: state.etappe, welle: state.welle });
}

/**
 * Gestaffelter Spawn aus der Warteschlange, nur unter der 30er-Grenze.
 * Liefert `true`, wenn in diesem Tick gespawnt wurde — der Neue steckt dann
 * noch nicht in `ctx.lebendeGegner`, Phasenwechsel warten einen Tick.
 */
function spawneNaechsten(
  state: WaveState,
  ctx: WaveContext,
  dt: number,
): boolean {
  // Ohne Spawnpunkt bleibt die Warteschlange stehen — kein Gegner wird
  // verbraucht oder als gespawnt gezählt.
  if (state.warteschlange.length === 0 || ctx.spawnPunkte.length === 0) {
    return false;
  }
  state.spawnTimer = Math.max(0, state.spawnTimer - dt);
  if (state.spawnTimer > 0 || ctx.lebendeGegner >= MAX_LEBENDE_GEGNER) {
    // Zurückgehalten: fällt einer, rückt der Nächste sofort nach.
    return false;
  }
  // HL-40: einzeln oder im kleinen Trupp (1 bis `SPAWN_TRUPP_MAX`) am selben
  // Platz, nebeneinander. Der Takt wächst mit der Truppgröße, die Etappe
  // dauert im Mittel so lange wie vorher.
  const groesse = Math.min(
    ctx.rng.int(1, SPAWN_TRUPP_MAX),
    state.warteschlange.length,
    MAX_LEBENDE_GEGNER - ctx.lebendeGegner,
  );
  const flanke =
    state.etappe >= FLANKE_AB_ETAPPE &&
    (ctx.flankenPunkte?.length ?? 0) > 0 &&
    ctx.rng.next() < FLANKE_CHANCE;
  const punkte =
    flanke && ctx.flankenPunkte ? ctx.flankenPunkte : ctx.spawnPunkte;
  const gewicht = flanke ? undefined : ctx.spawnGewicht;
  const idx = gewicht
    ? waehleGewichtet(punkte.map(gewicht), ctx.rng)
    : ctx.rng.int(0, punkte.length - 1);
  const p = punkte[idx] ?? punkte[0];
  for (let i = 0; i < groesse; i += 1) {
    const defId = state.warteschlange.shift();
    if (defId !== undefined && p) {
      const versatz = (i - (groesse - 1) / 2) * SPAWN_TRUPP_ABSTAND_M;
      ctx.spawn(
        defId,
        { x: p.x + versatz, y: p.y, z: p.z },
        hpFaktor(state.etappe),
        i > 0,
      );
    }
  }
  state.spawnTimer =
    SPAWN_ABSTAND_S *
    groesse *
    ctx.rng.range(1 - SPAWN_STREUUNG, 1 + SPAWN_STREUUNG);
  return true;
}

/** Treibt die Wellen um `dt` weiter. Mutiert `state`. */
export function updateWave(
  state: WaveState,
  ctx: WaveContext,
  dt: number,
): void {
  switch (state.phase) {
    case "gebrochen":
      return;

    case "aufbau":
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        starteWelle(state, ctx);
      }
      return;

    case "pause":
      // Spätestens 45 s nach Wellenbeginn, auch wenn die Pause noch läuft.
      state.phaseTimer -= dt;
      state.wellenZeit += dt;
      if (state.phaseTimer <= 0 || state.wellenZeit >= WELLE_SPAETESTENS_S) {
        starteWelle(state, ctx);
      }
      return;

    case "welle": {
      state.wellenZeit += dt;
      const letzte = state.welle >= WELLEN_ANZAHL;
      if (!letzte && state.wellenZeit >= WELLE_SPAETESTENS_S) {
        // Die Wellen überlappen; die Lebenden bleiben.
        starteWelle(state, ctx);
        return;
      }
      if (spawneNaechsten(state, ctx, dt)) {
        return;
      }
      if (state.warteschlange.length === 0 && ctx.lebendeGegner === 0) {
        if (letzte) {
          state.phase = "gebrochen";
          ctx.melde({ art: "welleBricht", etappe: state.etappe });
        } else {
          state.phase = "pause";
          state.phaseTimer = WELLEN_PAUSE_S;
        }
      }
      return;
    }
  }
}
