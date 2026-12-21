// Der Veteran (HL-48, design.md §6): ein seltener Toter mit Kampferfahrung.
// Hat ihn der Spieler lange gezielt im Visier, bleibt er kurz stehen und
// schaut her (das Zeichen); drückt der Spieler dann ab, duckt er sich oder
// macht einen Seitschritt, und der Schuss geht vorbei. Höchstens ein- bis
// zweimal, danach ist er normal treffbar. Aus der Hüfte nie.
// Deterministisch: Zufall nur aus dem übergebenen `Rng`.
import { sichtlinie, type CollisionWorld } from "./collision";
import type { EnemyEntity } from "./enemies";
import type { Vec3 } from "./math";
import type { Rng } from "./rng";
import {
  AUSWEICHEN_AB_S,
  DUCKEN_RAMPE_S,
  DUCKEN_S,
  DUCKEN_TIEFE_M,
  SEITSCHRITT_M,
  SEITSCHRITT_S,
  VETERAN_AB_ETAPPE,
  VETERAN_AUSWEICHEN_MAX,
  VETERAN_AUSWEICHEN_MIN,
  VETERAN_CHANCE,
  VISIER_ABBAU,
  VISIER_HOEHE_M,
  VISIER_RADIUS_M,
  ZEICHEN_AB_S,
  ZEICHEN_S,
} from "../data/veteran";

export type AusweichArt = "ducken" | "seit";

export interface Veteran {
  /** So oft weicht er noch aus. */
  rest: number;
  /** Wie lange (s) der Spieler ihn schon gezielt im Visier hat. */
  visierS: number;
  /** Restzeit (s) des Zeichens: stehen und herschauen. */
  zeichenRest: number;
  /** Das Zeichen kam schon für dieses Anvisieren. */
  zeichenGegeben: boolean;
  /** Laufendes Ausweichen oder `null`. */
  ausweichen: AusweichArt | null;
  /** Sekunden seit Beginn des Ausweichens. */
  ausweichZeit: number;
}

export function neuerVeteran(rest: number): Veteran {
  return {
    rest,
    visierS: 0,
    zeichenRest: 0,
    zeichenGegeben: false,
    ausweichen: null,
    ausweichZeit: 0,
  };
}

/**
 * Würfelt, ob ein neuer Toter ein Veteran ist (ab `VETERAN_AB_ETAPPE`, mit
 * `VETERAN_CHANCE`; `erzwingen`: immer) und wie oft er ausweicht. Zieht immer
 * genau zwei Zahlen aus `rng`.
 */
export function wuerfleVeteran(
  rng: Rng,
  etappe: number,
  erzwingen = false,
): Veteran | null {
  const wurf = rng.next();
  const anzahl = rng.next();
  const ist =
    erzwingen || (etappe >= VETERAN_AB_ETAPPE && wurf < VETERAN_CHANCE);
  if (!ist) {
    return null;
  }
  const spanne = VETERAN_AUSWEICHEN_MAX - VETERAN_AUSWEICHEN_MIN + 1;
  return neuerVeteran(
    VETERAN_AUSWEICHEN_MIN + Math.min(spanne - 1, Math.floor(anzahl * spanne)),
  );
}

/**
 * Liegt das Fadenkreuz (Strahl ab `auge` entlang `blick`, normiert) auf
 * seiner Brust, höchstens `VISIER_RADIUS_M` daneben, mit freier Sicht?
 */
export function imVisier(
  auge: Vec3,
  blick: Vec3,
  e: Pick<EnemyEntity, "pos">,
  world: CollisionWorld,
): boolean {
  const ziel = { x: e.pos.x, y: e.pos.y + VISIER_HOEHE_M, z: e.pos.z };
  const v = { x: ziel.x - auge.x, y: ziel.y - auge.y, z: ziel.z - auge.z };
  const t = v.x * blick.x + v.y * blick.y + v.z * blick.z;
  if (t <= 0) {
    return false;
  }
  const quer = Math.hypot(
    v.x - t * blick.x,
    v.y - t * blick.y,
    v.z - t * blick.z,
  );
  return quer <= VISIER_RADIUS_M && sichtlinie(world, auge, ziel);
}

/**
 * Ein Tick für einen Veteranen: Zielzeit auf- oder abbauen (nur gezielt
 * zählt), Zeichen geben und halten (Blick zum Spieler), Ausweichen
 * fortschreiben. Ohne Veteran ein No-op. Mutiert `e`.
 */
export function beobachteVisier(
  e: EnemyEntity,
  imBlick: boolean,
  gezielt: boolean,
  spieler: Vec3,
  dt: number,
): void {
  const v = e.veteran;
  if (!v) {
    return;
  }
  if (v.ausweichen !== null) {
    v.ausweichZeit += dt;
    const dauer = v.ausweichen === "ducken" ? DUCKEN_S : SEITSCHRITT_S;
    if (v.ausweichZeit >= dauer) {
      v.ausweichen = null;
      v.ausweichZeit = 0;
    }
  }
  if (v.rest > 0 && imBlick && gezielt && v.ausweichen === null) {
    v.visierS += dt;
  } else {
    v.visierS = Math.max(0, v.visierS - VISIER_ABBAU * dt);
  }
  if (v.visierS === 0) {
    v.zeichenGegeben = false;
  }
  v.zeichenRest = Math.max(0, v.zeichenRest - dt);
  if (v.visierS >= ZEICHEN_AB_S && !v.zeichenGegeben) {
    v.zeichenGegeben = true;
    v.zeichenRest = ZEICHEN_S;
  }
  if (v.zeichenRest > 0) {
    const dx = spieler.x - e.pos.x;
    const dz = spieler.z - e.pos.z;
    const l = Math.hypot(dx, dz);
    if (l > 1e-6) {
      e.blick = { x: dx / l, z: dz / l };
    }
  }
}

/** Darf er jetzt einem Schuss ausweichen? Nur gezielt und nach der Zielzeit. */
export function kannAusweichen(e: EnemyEntity, gezielt: boolean): boolean {
  const v = e.veteran;
  return (
    v !== null &&
    gezielt &&
    v.rest > 0 &&
    v.ausweichen === null &&
    v.visierS >= AUSWEICHEN_AB_S &&
    !e.kriecht &&
    e.stossRest === 0 &&
    e.betaeubtRest === 0 &&
    (e.zustand === "anmarsch" ||
      e.zustand === "an_bruestung" ||
      e.zustand === "angriff" ||
      e.zustand === "im_graben")
  );
}

/**
 * Er weicht aus: Ducken oder Seitschritt quer zum Spieler (Seite gewürfelt).
 * Zieht genau zwei Zahlen aus `rng`. Der Seitschritt läuft über den
 * Rückstoß der Sim (Wände halten), ohne Betäubung. Mutiert `e`.
 */
export function weicheAus(
  e: EnemyEntity,
  spieler: Vec3,
  rng: Rng,
): AusweichArt {
  const art: AusweichArt = rng.next() < 0.5 ? "ducken" : "seit";
  const links = rng.next() < 0.5;
  const v = e.veteran;
  if (!v) {
    return art;
  }
  v.ausweichen = art;
  v.ausweichZeit = 0;
  v.rest -= 1;
  v.visierS = 0;
  v.zeichenRest = 0;
  v.zeichenGegeben = false;
  if (art === "seit") {
    const dx = spieler.x - e.pos.x;
    const dz = spieler.z - e.pos.z;
    const l = Math.hypot(dx, dz) || 1;
    const s = links ? 1 : -1;
    const tempo = SEITSCHRITT_M / SEITSCHRITT_S;
    e.stossVel = { x: (-dz / l) * s * tempo, y: 0, z: (dx / l) * s * tempo };
    e.stossRest = SEITSCHRITT_S;
    e.stillstand = 0;
  }
  return art;
}

/** Während er ausweicht, trifft ihn kein Schuss. */
export function ungreifbar(e: Pick<EnemyEntity, "veteran">): boolean {
  return e.veteran !== null && e.veteran.ausweichen !== null;
}

/** Wie tief (m) er gerade geduckt ist (Renderer). */
export function duckTiefe(v: Readonly<Veteran> | null): number {
  if (!v || v.ausweichen !== "ducken") {
    return 0;
  }
  const t = v.ausweichZeit;
  const anteil = Math.min(
    1,
    t / DUCKEN_RAMPE_S,
    (DUCKEN_S - t) / DUCKEN_RAMPE_S,
  );
  return DUCKEN_TIEFE_M * Math.max(0, anteil);
}
