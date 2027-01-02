// Wahrnehmung der Toten (HL-25, design.md §6): Sicht, Gehör, Geruch. Reine
// Funktionen; der Aufrufer (`src/sim/index.ts`) sammelt je Tick den Lärm des
// Spielers, `updateEnemies` fragt damit, ob ein Toter im Graben ihn bemerkt.
// Deterministisch, kein Babylon/Math.random.
import type { Vec3 } from "./math";
import { sichtlinie, type CollisionWorld } from "./collision";
import { NORMALES_WESEN, type Wesen } from "./wesen";
import {
  LAERM_GEHEN_M,
  LAERM_NAHKAMPF_M,
  LAERM_SCHLEICHEN_M,
  LAERM_SPRINT_M,
  SCHUSS_LAERM_M,
  SCHUSS_LAERM_STANDARD_M,
  SICHT_HALBWINKEL_GRAD,
  SICHT_M,
  SINNE_JE_ETAPPE,
} from "../data/wahrnehmung";

/** Eine Lärmquelle in diesem Tick: hörbar bis `radius` m. */
export interface Laerm {
  pos: Vec3;
  radius: number;
  /** HL-90: ein Schuss; er lockt auch aus der Ferne an. */
  schuss?: boolean;
}

/**
 * Was ein Toter im Graben je Tick zum Wahrnehmen braucht. Fehlt der Kontext,
 * weiß jeder Tote im Graben, wo der Spieler ist (Verhalten vor HL-25).
 */
export interface WahrnehmungsKontext {
  /** Lärm dieses Ticks (Schritte, Schüsse, Schläge). */
  laerm: readonly Laerm[];
  /** Schärfe der Sinne (`sinnesFaktor(etappe)`), wirkt auf alle Reichweiten. */
  faktor: number;
  /**
   * Nächstes Streif-Ziel (Knoten-Id im Graben) für einen Toten, der den
   * Spieler verloren hat. Würfelt der Aufrufer aus seinem eigenen `Rng`.
   */
  neuesStreifZiel: (e: {
    pos: Vec3;
    ziel: string;
    streifZeit: number;
    faehrte: Vec3 | null;
    gedaechtnis: number;
  }) => string;
}

/** Augenhöhe über dem Fußpunkt (Toter und Spieler, Platzhalter). */
const AUGE = 1.6;
const COS_HALBWINKEL = Math.cos((SICHT_HALBWINKEL_GRAD * Math.PI) / 180);

/** Schärfe der Sinne in Etappe `n`: `1 + SINNE_JE_ETAPPE × (n − 1)`. */
export function sinnesFaktor(etappe: number): number {
  return 1 + SINNE_JE_ETAPPE * Math.max(0, etappe - 1);
}

/** Wie weit ein Schuss mit `waffeId` zu hören ist (m). */
export function schussLaerm(waffeId: string): number {
  return SCHUSS_LAERM_M[waffeId] ?? SCHUSS_LAERM_STANDARD_M;
}

/** Lärm der Schritte: 0 im Stand oder in der Luft. */
export function schrittLaerm(
  bewegt: boolean,
  sprintet: boolean,
  schleicht: boolean,
): number {
  if (!bewegt) {
    return 0;
  }
  if (sprintet) {
    return LAERM_SPRINT_M;
  }
  return schleicht ? LAERM_SCHLEICHEN_M : LAERM_GEHEN_M;
}

export { LAERM_NAHKAMPF_M };

/**
 * Was ein Toter bemerkt hat (HL-40): den Spieler selbst (Sicht oder Geruch,
 * `ort` = Spieler) oder nur ein Geräusch (`ort` = die Lärmquelle).
 */
export interface Bemerkt {
  art: "sicht" | "geruch" | "laerm";
  ort: Vec3;
  /**
   * Nur bei Lärm (HL-49): Abstand zur Quelle als Anteil der Hörweite (0 =
   * direkt daneben, 1 = gerade noch gehört). Bei Sicht und Geruch 0.
   */
  anteil: number;
  /** Nur bei Lärm (HL-90): Es war ein Schuss. */
  schuss?: boolean;
}

/**
 * Bemerkt ein Toter (Fußpunkt `pos`, Blickrichtung `blick` waagerecht) den
 * Spieler (Fußpunkt `spieler`) oder ein Geräusch? Geruch wirkt rundum und
 * durch Wände, Lärm ebenso bis zu seinem Radius, Sicht nur im Blickwinkel,
 * bis `SICHT_M` und mit freier Sichtlinie auf Augenhöhe. Das `wesen` des
 * Toten (HL-27a) setzt seine Riechweite und schärft oder stumpft Augen und
 * Ohren. Reihenfolge: Geruch, Sicht, dann das nächste hörbare Geräusch.
 */
export function bemerkt(
  pos: Vec3,
  blick: { x: number; z: number },
  spieler: Vec3,
  world: CollisionWorld,
  k: WahrnehmungsKontext,
  wesen: Readonly<Wesen> = NORMALES_WESEN,
): Bemerkt | null {
  const f = k.faktor;
  const fs = f * wesen.sinne;
  const dx = spieler.x - pos.x;
  const dz = spieler.z - pos.z;
  const d = Math.hypot(dx, dz);
  if (d <= wesen.geruchM * f) {
    return { art: "geruch", ort: { ...spieler }, anteil: 0 };
  }
  if (siehtSpieler(pos, blick, spieler, world, d, SICHT_M * fs)) {
    return { art: "sicht", ort: { ...spieler }, anteil: 0 };
  }
  let naechstes: Laerm | null = null;
  let naechsteD = Infinity;
  let anteil = 1;
  for (const l of k.laerm) {
    const ld = Math.hypot(l.pos.x - pos.x, l.pos.z - pos.z);
    if (
      ld <= l.radius * fs &&
      // Gleich weit weg (Schritt und Schuss): Der Schuss übertönt alles.
      (ld < naechsteD || (ld === naechsteD && l.schuss === true))
    ) {
      naechstes = l;
      naechsteD = ld;
      anteil = l.radius * fs > 0 ? ld / (l.radius * fs) : 0;
    }
  }
  return naechstes
    ? {
        art: "laerm",
        ort: { ...naechstes.pos },
        anteil,
        schuss: naechstes.schuss === true,
      }
    : null;
}

function siehtSpieler(
  pos: Vec3,
  blick: { x: number; z: number },
  spieler: Vec3,
  world: CollisionWorld,
  d: number,
  weite: number,
): boolean {
  if (d > weite) {
    return false;
  }
  const dx = spieler.x - pos.x;
  const dz = spieler.z - pos.z;
  const bl = Math.hypot(blick.x, blick.z);
  if (
    d > 1e-6 &&
    bl > 1e-6 &&
    (dx * blick.x + dz * blick.z) / (d * bl) < COS_HALBWINKEL
  ) {
    return false;
  }
  return sichtlinie(
    world,
    { x: pos.x, y: pos.y + AUGE, z: pos.z },
    { x: spieler.x, y: spieler.y + AUGE, z: spieler.z },
  );
}

/** Bemerkt der Tote irgendetwas (Spieler oder Geräusch)? Siehe `bemerkt`. */
export function nimmtWahr(
  pos: Vec3,
  blick: { x: number; z: number },
  spieler: Vec3,
  world: CollisionWorld,
  k: WahrnehmungsKontext,
  wesen: Readonly<Wesen> = NORMALES_WESEN,
): boolean {
  return bemerkt(pos, blick, spieler, world, k, wesen) !== null;
}
