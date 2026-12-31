// Wellen einer Etappe (HL-05, design.md §6): `G(n) = 24 + 6 × (n − 1)` Gegner
// in vier Wellen (15 / 20 / 30 / 35 %), gestaffelt gespawnt. HL-79a: Die
// Etappe läuft nach einem Drehbuch. Jede Welle besteht aus Stößen (Trupps von
// derselben Seite): Kontakt, Seitenwechsel, Zange von beiden Außenseiten, dann
// Stille und die Krise in zwei Stößen. Ist die 4. Welle komplett tot (und
// nichts mehr zurückgehalten), „bricht die Welle“. Kein Regisseur: das
// Drehbuch hängt nur vom Zufallsstrom ab, nie vom Spieler. Alle Zahlen in
// `src/data/wirtschaft.ts`.
// Deterministisch: Zeit nur als `dt`, Zufall nur aus dem injizierten `Rng`.
import type { Vec3 } from "./math";
import type { Rng } from "./rng";
import type { SimEreignis } from "./ereignisse";
import {
  ERSTER_TRUPP_MAX_X,
  ERSTER_TRUPP_Z,
  ETAPPE_AUFBAU_S,
  ETAPPE_BASIS_GEGNER,
  ETAPPE_ZUWACHS_GEGNER,
  HP_ZUWACHS_JE_ETAPPE,
  KRISE_BROCKEN_AB_ETAPPE,
  KRISE_LAEUFER_ZUERST,
  KRISE_ZWEITER_FRUEHESTENS_S,
  KRISE_ZWEITER_REST,
  KRISE_ZWEITER_SPAETESTENS_S,
  MAX_LEBENDE_GEGNER,
  MISCHUNG,
  SPAWN_ABSTAND_S,
  SPAWN_STREUUNG,
  STILLE_S,
  STILLE_SPAETESTENS_S,
  TAUSCH_AB_ETAPPE,
  WELLE_SPAETESTENS_S,
  WELLE_START_REST,
  WELLEN_ANTEILE,
  ZANGE_VERSATZ_S,
} from "../data/wirtschaft";
import {
  FLANKE_AB_ETAPPE,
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
  /** HL-79a: geplante Trupps (Seite, Größe, Abstand danach), in Spawn-Reihenfolge. */
  plan: Trupp[];
  /** Sekunden, die der Kopf des Plans auf „vom ersten Stoß höchstens einer“ wartet. */
  gewartet: number;
  /** Seite des zuletzt geplanten Stoßes (−1: noch keiner). */
  letzteSeite: number;
  /** Tauschen Welle 2 und 3 in dieser Etappe? (HL-79a, ab Etappe 2.) */
  tausch: boolean;
  /** Ist der allererste Trupp der Etappe schon erschienen? */
  ersterErschienen: boolean;
}

/** Ein Trupp des Drehbuchs: 1 bis `SPAWN_TRUPP_MAX` Tote von einer Seite. */
export interface Trupp {
  /** Index der Seite (siehe `seitenPunkte`). */
  seite: number;
  /** Tote, die noch erscheinen sollen. */
  n: number;
  /** Sekunden bis zum nächsten Trupp, wenn dieser fertig ist. */
  danach: number;
  /** Erster Trupp eines Stoßes: meldet `stossBeginn`. */
  stossStart: boolean;
  /** Wartet auf den Rest des vorigen Stoßes (Krise, zweiter Stoß). */
  warte: boolean;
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
    plan: [],
    gewartet: 0,
    letzteSeite: -1,
    tausch: false,
    ersterErschienen: false,
  };
}

export interface WaveContext {
  /** Anzahl lebender (nicht toter) Gegner. */
  lebendeGegner: number;
  /** Mögliche Gegner-Startpositionen. */
  spawnPunkte: readonly Vec3[];
  /**
   * HL-40: Spawnplätze an den Flanken; ab `FLANKE_AB_ETAPPE` zählen sie als
   * eigene Seiten des Drehbuchs (HL-79a). Fehlt: nie.
   */
  flankenPunkte?: readonly Vec3[];
  rng: Rng;
  /**
   * `folgt` (HL-40): gehört zum Trupp des vorigen Spawns (dieselbe Nische).
   */
  spawn: (defId: string, pos: Vec3, hpFaktor: number, folgt?: boolean) => void;
  /** `welleStart` / `welleBricht`. */
  melde: (e: SimEreignis) => void;
}

/** Die Seiten des Drehbuchs: Spawnplätze, ab Etappe 3 danach die Flanken. */
export function seitenPunkte(
  etappe: number,
  ctx: Pick<WaveContext, "spawnPunkte" | "flankenPunkte">,
): readonly Vec3[] {
  return etappe >= FLANKE_AB_ETAPPE
    ? [...ctx.spawnPunkte, ...(ctx.flankenPunkte ?? [])]
    : ctx.spawnPunkte;
}

/** Zufällige Seite, nie eine der verbotenen (wenn es eine andere gibt). */
function waehleSeite(
  anzahl: number,
  verboten: readonly number[],
  rng: Rng,
): number {
  const frei = Array.from({ length: anzahl }, (_, i) => i).filter(
    (i) => !verboten.includes(i),
  );
  if (frei.length === 0) {
    return anzahl > 0 ? rng.int(0, anzahl - 1) : 0;
  }
  return frei[rng.int(0, frei.length - 1)] ?? 0;
}

/**
 * Plant einen Stoß: `anzahl` Tote in Trupps zu 1 bis `SPAWN_TRUPP_MAX` von
 * `seite`. Zwischen den Trupps liegt der Spawn-Takt (2,5 s je Toter, ±25 %);
 * `danach` ist der Abstand nach dem letzten Trupp, `warte` lässt den ersten
 * Trupp auf den Rest des vorigen Stoßes warten.
 */
function planeStoss(
  state: WaveState,
  rng: Rng,
  seite: number,
  anzahl: number,
  danach: number,
  warte = false,
): void {
  let rest = anzahl;
  let erster = true;
  while (rest > 0) {
    const n = Math.min(rest, rng.int(1, SPAWN_TRUPP_MAX));
    rest -= n;
    state.plan.push({
      seite,
      n,
      danach:
        rest > 0
          ? SPAWN_ABSTAND_S *
            n *
            rng.range(1 - SPAWN_STREUUNG, 1 + SPAWN_STREUUNG)
          : danach,
      stossStart: erster,
      warte: erster && warte,
    });
    erster = false;
  }
  state.letzteSeite = seite;
}

/**
 * Krise (Welle 4): ab Etappe 4 führt ein Brocken den ersten Stoß an, ab
 * Etappe 2 stehen Läufer am Anfang des zweiten. Die Mischung bleibt gleich:
 * es wird getauscht, nur fehlt die Klasse ganz, wird ein Toter umbesetzt.
 */
function ordneKrise(
  schlange: string[],
  von: number,
  erstenStoss: number,
  etappe: number,
): void {
  const tausche = (ziel: number, defId: string, ab: number, bis: number) => {
    if (ziel >= bis || ziel >= schlange.length) {
      return;
    }
    const j = schlange.findIndex((d, k) => k >= ab && k < bis && d === defId);
    if (j < 0) {
      schlange[ziel] = defId;
    } else if (j !== ziel) {
      [schlange[ziel], schlange[j]] = [
        schlange[j] ?? defId,
        schlange[ziel] ?? defId,
      ];
    }
  };
  const mitte = von + erstenStoss;
  if (etappe >= KRISE_BROCKEN_AB_ETAPPE) {
    tausche(von, "brocken", von, mitte);
  }
  if (etappe >= TAUSCH_AB_ETAPPE) {
    for (let k = 0; k < KRISE_LAEUFER_ZUERST; k += 1) {
      tausche(mitte + k, "laeufer", mitte + k, schlange.length);
    }
  }
}

/** Plant die Stöße der neuen Welle (design.md §6 „Das Drehbuch“). */
function planeWelle(state: WaveState, ctx: WaveContext, anzahl: number): void {
  const seiten = seitenPunkte(state.etappe, ctx);
  const sn = seiten.length;
  const haupt = ctx.spawnPunkte.length;
  const rng = ctx.rng;
  if (state.welle === 1) {
    planeStoss(
      state,
      rng,
      waehleSeite(sn, [state.letzteSeite], rng),
      anzahl,
      0,
    );
    return;
  }
  if (state.welle === 2 && state.etappe >= TAUSCH_AB_ETAPPE) {
    state.tausch = rng.next() < 0.5;
  }
  const zange =
    state.welle === 3 ? !state.tausch : state.welle === 2 && state.tausch;
  if (state.welle <= 3) {
    if (!zange) {
      planeStoss(
        state,
        rng,
        waehleSeite(sn, [state.letzteSeite], rng),
        anzahl,
        0,
      );
      return;
    }
    // Zange: beide Außenseiten, 5 s versetzt, die Reihenfolge wird gewürfelt.
    const aussen = haupt > 1 ? [0, haupt - 1] : [0];
    const a =
      aussen[
        waehleSeite(aussen.length, [aussen.indexOf(state.letzteSeite)], rng)
      ] ?? 0;
    const b = aussen.find((x) => x !== a) ?? a;
    const n1 = Math.floor(anzahl / 2);
    planeStoss(state, rng, a, n1, ZANGE_VERSATZ_S);
    planeStoss(state, rng, b, anzahl - n1, 0);
    return;
  }
  // Krise: zwei Stöße mit je der Hälfte, von zwei verschiedenen Seiten. Setzung:
  // Kommt der erste von einer Außenseite, kommt der zweite von der gegenüber
  // (so wie in der Messung, `docs/konzept/hl-79-messung`); kommt er aus der
  // Mitte, kommt der zweite von einer Außenseite.
  const a = waehleSeite(sn, [state.letzteSeite], rng);
  const aussen = haupt > 1 ? [0, haupt - 1] : [0];
  const gegenueber = aussen.find((x) => x !== a && aussen.includes(a));
  const b =
    aussen.length < 2
      ? waehleSeite(sn, [a], rng)
      : (gegenueber ??
        aussen[waehleSeite(aussen.length, [aussen.indexOf(a)], rng)] ??
        waehleSeite(sn, [a], rng));
  const n1 = Math.ceil(anzahl / 2);
  const ersterIdx = state.warteschlange.length - anzahl;
  planeStoss(state, rng, a, n1, KRISE_ZWEITER_FRUEHESTENS_S);
  planeStoss(state, rng, b, anzahl - n1, 0, true);
  ordneKrise(state.warteschlange, ersterIdx, n1, state.etappe);
}

/**
 * Startet die nächste Welle. Ein Rest der alten Warteschlange (Zeitgrenze)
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
  state.gewartet = 0;
  planeWelle(state, ctx, anzahl);
  ctx.melde({ art: "welleStart", etappe: state.etappe, welle: state.welle });
  if (state.welle === WELLEN_ANZAHL) {
    ctx.melde({ art: "nebel", zustand: "krise" });
  }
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
  const seiten = seitenPunkte(state.etappe, ctx);
  // Zur Sicherheit: fehlt der Plan (Rest einer Zeitgrenze), ein einzelner Trupp.
  if (state.plan.length === 0) {
    planeStoss(
      state,
      ctx.rng,
      waehleSeite(seiten.length, [state.letzteSeite], ctx.rng),
      state.warteschlange.length,
      0,
    );
  }
  const trupp = state.plan[0];
  if (!trupp) {
    return false;
  }
  if (trupp.warte) {
    // Krise, zweiter Stoß: sobald vom ersten höchstens einer lebt, spätestens
    // nach `KRISE_ZWEITER_SPAETESTENS_S`.
    state.gewartet += dt;
    if (
      ctx.lebendeGegner > KRISE_ZWEITER_REST &&
      state.gewartet < KRISE_ZWEITER_SPAETESTENS_S
    ) {
      return false;
    }
  }
  if (state.spawnTimer > 0 || ctx.lebendeGegner >= MAX_LEBENDE_GEGNER) {
    // Zurückgehalten: fällt einer, rückt der Nächste sofort nach.
    return false;
  }
  trupp.warte = false;
  state.gewartet = 0;
  const groesse = Math.min(
    trupp.n,
    state.warteschlange.length,
    MAX_LEBENDE_GEGNER - ctx.lebendeGegner,
  );
  let p = seiten[trupp.seite] ?? seiten[0];
  if (
    p &&
    state.welle === 1 &&
    !state.ersterErschienen &&
    p.z > ERSTER_TRUPP_Z
  ) {
    // Welle 1: der erste Trupp steht gleich im Feld, rund 20 m vor der Brüstung
    // (nur, wenn der Spawnplatz weiter hinten liegt).
    p = {
      x: Math.max(-ERSTER_TRUPP_MAX_X, Math.min(ERSTER_TRUPP_MAX_X, p.x)),
      y: p.y,
      z: ERSTER_TRUPP_Z,
    };
  }
  state.ersterErschienen = true;
  if (p && trupp.stossStart) {
    trupp.stossStart = false;
    ctx.melde({
      art: "stossBeginn",
      etappe: state.etappe,
      welle: state.welle,
      seite: trupp.seite,
      pos: { ...p },
    });
  }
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
  trupp.n -= groesse;
  if (trupp.n <= 0) {
    state.plan.shift();
    state.spawnTimer = trupp.danach;
  } else {
    // Von der 30er-Grenze gekürzt: der Rest des Trupps kommt als Nächster.
    state.spawnTimer = SPAWN_ABSTAND_S * groesse;
  }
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
      // Stille vor der Krise: 10 s, spätestens 65 s nach Beginn von Welle 3.
      state.phaseTimer -= dt;
      state.wellenZeit += dt;
      if (state.phaseTimer <= 0 || state.wellenZeit >= STILLE_SPAETESTENS_S) {
        starteWelle(state, ctx);
      }
      return;

    case "welle": {
      state.wellenZeit += dt;
      const letzte = state.welle >= WELLEN_ANZAHL;
      const frist =
        state.welle === WELLEN_ANZAHL - 1
          ? STILLE_SPAETESTENS_S
          : WELLE_SPAETESTENS_S;
      if (!letzte && state.wellenZeit >= frist) {
        // Die Wellen überlappen; die Lebenden bleiben.
        starteWelle(state, ctx);
        return;
      }
      if (spawneNaechsten(state, ctx, dt)) {
        return;
      }
      const alleDa = state.warteschlange.length === 0;
      if (
        !letzte &&
        state.welle < WELLEN_ANZAHL - 1 &&
        alleDa &&
        ctx.lebendeGegner <= WELLE_START_REST
      ) {
        // Welle 2 und 3: sofort, wenn alle erschienen sind und höchstens
        // einer noch lebt.
        starteWelle(state, ctx);
        return;
      }
      if (alleDa && ctx.lebendeGegner === 0) {
        if (letzte) {
          state.phase = "gebrochen";
          ctx.melde({ art: "welleBricht", etappe: state.etappe });
          ctx.melde({ art: "nebel", zustand: "ende" });
        } else {
          // Welle 3 ist tot: Stille vor der Krise.
          state.phase = "pause";
          state.phaseTimer = STILLE_S;
          ctx.melde({ art: "nebel", zustand: "stille" });
        }
      }
      return;
    }
  }
}
