// Körperbild der Toten (HL-33): was der Körper eines lebenden Toten gerade
// macht – Animation und Zeitpunkt, Überblendung, Drehung, Zucken nach einem
// Treffer, Taumeln. Die Sim schreibt es je Tick fort; Trefferkörper und die
// Figur im Renderer entstehen beide daraus, damit sie immer übereinander
// liegen. Rein und deterministisch: Zeit nur als `dt`.
import type { EnemyZustand } from "./enemies";
import type { Vec3 } from "./math";
import {
  gelenkStand,
  mischeStand,
  mitZuck,
  tempoFaktor,
  zombieSollTempo,
  zuckRuck,
  type GelenkStand,
  type ZombieArt,
} from "./zombie-pose";
import { KRIECH_STURZ_S } from "../data/kriecher";

/** Bewegungen lebender Toter (nur diese haben einen Trefferkörper). */
export type LebendAnimation =
  "gehen" | "rennen" | "schlagen" | "klettern" | "kriechen" | "kriechSchlag";

export interface KoerperBild {
  anim: LebendAnimation;
  /** Sekunden in `anim` (Lauf-Animationen im Takt des Tempos). */
  zeit: number;
  /** Vorige Animation, eingefroren, solange überblendet wird. */
  vorher: LebendAnimation | null;
  vorherZeit: number;
  /** Gewicht von `anim` gegenüber `vorher`, 0..1. */
  blende: number;
  /** Dauer der laufenden Überblendung (s); der Sturz zum Kriecher ist länger. */
  blendeDauer: number;
  /** Gemessenes, geglättetes Tempo (m/s). */
  tempo: number;
  /** Drehung um y (rad): das Modell blickt entlang (sin, cos). */
  dreh: number;
  /** Sekunden seit dem letzten Treffer (Zucken). */
  seitTreffer: number;
  /** Tick des zuletzt gesehenen Treffers. */
  trefferTick: number;
  /** Richtung des Zuckens (weg vom Spieler), waagerecht. */
  stoss: { x: number; z: number };
  /** Sekunden seit Beginn des Taumelns und seine Stärke 0..1. */
  taumelZeit: number;
  taumelStaerke: number;
  letztePos: Vec3 | null;
}

/** Überblendung zweier Animationen, s (wie früher 0,12 je Bild bei 60 Hz). */
export const UEBERBLENDUNG_S = 0.14;
/** Anteil, um den sich Drehung und Tempo je 100 ms dem Ziel nähern. */
const DREH_ANTEIL_100MS = 0.35;
const TEMPO_ANTEIL_100MS = 0.3;
/** Ab diesem Tempo (m/s) blickt er in Laufrichtung. */
const LAUF_MIN_M_S = 0.12;

/** Ausschlag des Taumelns eines betäubten Gegners, rad (HL-04). */
export const TAUMEL_RAD = 0.18;
/** Periode einer Taumel-Schwingung, ms. */
export const TAUMEL_PERIODE_MS = 220;
/** So lange blendet das Taumeln ein bzw. aus, ms. */
export const TAUMEL_BLENDE_MS = 80;

/** Seitliches Kippen (Rollen) beim Taumeln, rad; `zeitMs` seit Beginn. */
export function taumelWinkel(zeitMs: number): number {
  return TAUMEL_RAD * Math.sin((2 * Math.PI * zeitMs) / TAUMEL_PERIODE_MS);
}

/** Stärke des Taumelns 0..1 nach `dtMs`: linear zu 1 (betäubt) bzw. 0. */
export function naechsteTaumelStaerke(
  staerke: number,
  betaeubt: boolean,
  dtMs: number,
): number {
  const schritt = Math.max(0, dtMs) / TAUMEL_BLENDE_MS;
  const ziel = betaeubt ? 1 : 0;
  return ziel > staerke
    ? Math.min(ziel, staerke + schritt)
    : Math.max(ziel, staerke - schritt);
}

export const ZUCK_MS = 120;
/** Größter Versatz eines getroffenen Gegners weg vom Schützen. */
export const ZUCK_MAX_M = 0.12;

/** Versatz in m: sofort voll, quadratisch abklingend auf 0 bei `ZUCK_MS`. */
export function zucken(alterMs: number): number {
  if (alterMs < 0 || alterMs >= ZUCK_MS) {
    return 0;
  }
  const rest = 1 - alterMs / ZUCK_MS;
  return ZUCK_MAX_M * rest * rest;
}

/** Arten, die im Anmarsch rennen. */
const RENNER: ReadonlySet<string> = new Set(["laeufer"]);

/**
 * Bewegung zum Zustand; `tot` → `null` (Sterben zeigt nur der Renderer). Ein
 * Kriecher (HL-34) kriecht auch durch die Lücke und schlägt vom Boden aus.
 */
export function lebendAnimation(
  defId: string,
  zustand: EnemyZustand,
  kriecht = false,
): LebendAnimation | null {
  if (kriecht && zustand !== "tot") {
    return zustand === "angriff" || zustand === "an_bruestung"
      ? "kriechSchlag"
      : "kriechen";
  }
  switch (zustand) {
    case "tot":
      return null;
    case "klettern":
      return "klettern";
    case "angriff":
    case "an_bruestung":
      return "schlagen";
    case "anmarsch":
    case "im_graben":
      return RENNER.has(defId) ? "rennen" : "gehen";
  }
}

const istKriechen = (a: LebendAnimation): boolean =>
  a === "kriechen" || a === "kriechSchlag";

export function artVon(defId: string): ZombieArt {
  return defId === "laeufer" || defId === "brocken" ? defId : "schlurfer";
}

const winkelVon = (r: { x: number; z: number }): number => Math.atan2(r.x, r.z);

/** Was die Sim je Tick über einen Toten weiß. */
export interface BildQuelle {
  defId: string;
  zustand: EnemyZustand;
  pos: Vec3;
  blick: { x: number; z: number };
  kletterRest: number;
  /** Dauer der Bahn über die Brüstung (`KLETTERN_S` bzw. Durchkriechen). */
  kletterDauer: number;
  kriecht: boolean;
  betaeubtRest: number;
  letzterTreffer: number;
}

/** Erstes Körperbild eines Toten (ohne Überblendung). */
export function neuesBild(q: BildQuelle): KoerperBild {
  const anim = lebendAnimation(q.defId, q.zustand, q.kriecht) ?? "gehen";
  return {
    anim,
    zeit: anim === "klettern" ? q.kletterDauer - q.kletterRest : 0,
    vorher: null,
    vorherZeit: 0,
    blende: 1,
    blendeDauer: UEBERBLENDUNG_S,
    tempo: 0,
    dreh: winkelVon(q.blick),
    seitTreffer: Infinity,
    trefferTick: q.letzterTreffer,
    stoss: { x: 0, z: 1 },
    taumelZeit: 0,
    taumelStaerke: 0,
    letztePos: null,
  };
}

/** Schreibt das Körperbild um `dt` fort (nur für lebende Tote). */
export function schreibeBild(
  b: KoerperBild,
  q: BildQuelle,
  spieler: Vec3,
  dt: number,
): void {
  const ziel = lebendAnimation(q.defId, q.zustand, q.kriecht);
  if (ziel === null || dt <= 0) return;

  // Tempo und Laufrichtung aus der Bewegung seit dem letzten Tick.
  const dx = b.letztePos ? q.pos.x - b.letztePos.x : 0;
  const dz = b.letztePos ? q.pos.z - b.letztePos.z : 0;
  const weg = Math.hypot(dx, dz);
  b.tempo +=
    (weg / dt - b.tempo) * Math.min(1, (TEMPO_ANTEIL_100MS * dt * 1000) / 100);
  b.letztePos = { ...q.pos };

  const zuSpieler = { x: spieler.x - q.pos.x, z: spieler.z - q.pos.z };
  const zielDreh =
    q.zustand === "angriff" && Math.hypot(zuSpieler.x, zuSpieler.z) > 1e-6
      ? winkelVon(zuSpieler)
      : weg / dt > LAUF_MIN_M_S
        ? winkelVon({ x: dx, z: dz })
        : winkelVon(q.blick);
  const diff = Math.atan2(
    Math.sin(zielDreh - b.dreh),
    Math.cos(zielDreh - b.dreh),
  );
  b.dreh += diff * Math.min(1, (DREH_ANTEIL_100MS * dt * 1000) / 100);

  // Animation: Wechsel blendet von der eingefrorenen vorigen über.
  if (ziel !== b.anim) {
    if (b.blende >= 0.5 || b.vorher === null) {
      b.vorher = b.anim;
      b.vorherZeit = b.zeit;
    }
    // Wer zum Kriecher wird, bricht zusammen: langsamer überblenden.
    const sturz = istKriechen(ziel) && !istKriechen(b.anim);
    b.blendeDauer = sturz ? KRIECH_STURZ_S : UEBERBLENDUNG_S;
    b.anim = ziel;
    b.zeit = 0;
    b.blende = 0;
  } else {
    const soll = zombieSollTempo(artVon(q.defId), ziel);
    b.zeit += dt * (soll ? tempoFaktor(b.tempo, soll) : 1);
  }
  if (ziel === "klettern") b.zeit = q.kletterDauer - q.kletterRest;
  b.blende = Math.min(1, b.blende + dt / b.blendeDauer);
  if (b.blende >= 1) b.vorher = null;

  // Zucken nach einem Treffer, weg vom Spieler.
  if (q.letzterTreffer !== b.trefferTick) {
    b.trefferTick = q.letzterTreffer;
    b.seitTreffer = 0;
    const len = Math.hypot(zuSpieler.x, zuSpieler.z);
    b.stoss =
      len > 1e-6
        ? { x: -zuSpieler.x / len, z: -zuSpieler.z / len }
        : { x: 0, z: 1 };
  } else {
    b.seitTreffer += dt;
  }

  // Taumeln (HL-04), solange betäubt.
  const betaeubt = q.betaeubtRest > 0;
  if (betaeubt && b.taumelStaerke === 0) b.taumelZeit = 0;
  else b.taumelZeit += dt;
  b.taumelStaerke = naechsteTaumelStaerke(b.taumelStaerke, betaeubt, dt * 1000);
}

/** Gelenkstand des Bildes: Animation, Überblendung, Zuck-Schicht. */
export function bildStand(
  art: ZombieArt,
  b: Readonly<KoerperBild>,
): GelenkStand {
  let stand = gelenkStand(art, b.anim, b.zeit);
  if (b.vorher !== null && b.blende < 1) {
    stand = mischeStand(
      gelenkStand(art, b.vorher, b.vorherZeit),
      stand,
      b.blende,
    );
  }
  return mitZuck(stand, zuckRuck(b.seitTreffer));
}

/** Versatz der Figur durch das Zucken (m, waagerecht). */
export function bildVersatz(b: Readonly<KoerperBild>): {
  x: number;
  z: number;
} {
  const z = zucken(b.seitTreffer * 1000);
  return { x: b.stoss.x * z, z: b.stoss.z * z };
}

/** Rollen um die Blickachse beim Taumeln, rad. */
export function bildRollen(b: Readonly<KoerperBild>): number {
  return b.taumelStaerke * taumelWinkel(b.taumelZeit * 1000);
}
