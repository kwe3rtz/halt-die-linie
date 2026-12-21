// Artilleriefeuer (#137): am Feldtelefon gegen Einsatz-Sold angefordert,
// einmal je Etappe. Nach dem Vorlauf schlagen die Granaten nacheinander im
// Vorfeld ein, jede dort, wo sie die meisten Toten erwischt – aber nie näher
// als `ARTILLERIE_MINDEST_M` an der Brüstung oder am Spieler. Deterministisch:
// Zufall nur aus dem übergebenen `Rng`.

import {
  ARTILLERIE_BROCKEN_ANTEIL,
  ARTILLERIE_GRANATEN,
  ARTILLERIE_MINDEST_M,
  ARTILLERIE_PREIS,
  ARTILLERIE_RADIUS_M,
  ARTILLERIE_STREU_M,
  ARTILLERIE_TAKT_S,
  ARTILLERIE_VORLAUF_S,
  EINSCHLAG_SICHTBAR_S,
} from "../data/artillerie";
import { abstandZurLinie } from "./bruestung";
import type { EnemyEntity } from "./enemies";
import type { Vec3 } from "./math";
import type { Rng } from "./rng";
import type { NischeDef } from "./sektor";

export interface Einschlag {
  id: number;
  pos: Vec3;
  /** Sekunden seit dem Einschlag. */
  alter: number;
}

export interface ArtillerieZustand {
  /** In dieser Etappe noch anforderbar. */
  verfuegbar: boolean;
  /** Sekunden bis zur nächsten Granate; nur sinnvoll, solange `offen` > 0. */
  bisEinschlag: number;
  /** Granaten, die noch kommen. */
  offen: number;
  /** Frische Einschläge fürs Bild (höchstens `EINSCHLAG_SICHTBAR_S` alt). */
  einschlaege: Einschlag[];
  naechsteId: number;
}

export function createArtillerie(): ArtillerieZustand {
  return {
    verfuegbar: false,
    bisEinschlag: 0,
    offen: 0,
    einschlaege: [],
    naechsteId: 1,
  };
}

/** Neue Etappe: wieder einmal anforderbar. */
export function artillerieNeueEtappe(z: ArtillerieZustand): void {
  z.verfuegbar = true;
  z.offen = 0;
  z.bisEinschlag = 0;
}

/**
 * Etappe vorbei (gebrochen, gefallen): nichts mehr anfordern, Rest fällt aus.
 * Auch die Einschläge gehen weg – im Stopp altert nichts mehr, sie stünden
 * sonst den ganzen Stopp über im Bild.
 */
export function artillerieWeg(z: ArtillerieZustand): void {
  z.einschlaege = [];
  z.verfuegbar = false;
  z.offen = 0;
  z.bisEinschlag = 0;
}

/** Die Feuerung läuft (angefordert, noch nicht alle Granaten unten). */
export function artillerieLaeuft(z: ArtillerieZustand): boolean {
  return z.offen > 0;
}

/**
 * Anruf am Feldtelefon: kostet `ARTILLERIE_PREIS` vom `sold`. Liefert den
 * neuen Sold oder `null`, wenn es nicht geht (schon angefordert oder zu
 * wenig Sold). Mutiert `z` nur bei Erfolg.
 */
export function fordereArtillerieAn(
  z: ArtillerieZustand,
  sold: number,
): number | null {
  if (!z.verfuegbar || sold < ARTILLERIE_PREIS) {
    return null;
  }
  z.verfuegbar = false;
  z.offen = ARTILLERIE_GRANATEN;
  z.bisEinschlag = ARTILLERIE_VORLAUF_S;
  return sold - ARTILLERIE_PREIS;
}

/**
 * Darf hier eine Granate einschlagen? Auf der Feldseite der nächsten Nische,
 * mindestens `ARTILLERIE_MINDEST_M` von jeder Brüstung und vom Spieler.
 */
export function imVorfeld(
  p: Vec3,
  nischen: readonly NischeDef[],
  spieler: Vec3,
): boolean {
  if (Math.hypot(p.x - spieler.x, p.z - spieler.z) < ARTILLERIE_MINDEST_M) {
    return false;
  }
  let naechste: NischeDef | null = null;
  let bester = Infinity;
  for (const n of nischen) {
    const d = abstandZurLinie(p, n.bruestungsLinie);
    if (d < ARTILLERIE_MINDEST_M) {
      return false;
    }
    if (d < bester) {
      bester = d;
      naechste = n;
    }
  }
  if (naechste === null) {
    return false;
  }
  // Feldseite: näher an der Angriffslinie (draußen) als an der Innenkante.
  return abstandZurLinie(p, naechste.angriffsLinie) < bester;
}

/** Trifft die Artillerie diesen Toten? Nur draußen, nie im Graben. */
export function draussen(e: EnemyEntity): boolean {
  return e.zustand !== "tot" && !e.drinnen && !e.nachzuegler;
}

const imRadius = (a: Vec3, b: Vec3): boolean =>
  Math.hypot(a.x - b.x, a.z - b.z) <= ARTILLERIE_RADIUS_M;

/**
 * Wohin die nächste Granate fällt: auf den Toten draußen, um den die meisten
 * im Radius stehen (bei Gleichstand der erste), leicht gestreut. Gibt es
 * keinen, irgendwo an den `ersatz`-Punkten (Feind-Anmarsch). `null`, wenn
 * auch das nicht im Vorfeld liegt.
 */
export function waehleEinschlag(
  enemies: readonly EnemyEntity[],
  nischen: readonly NischeDef[],
  spieler: Vec3,
  ersatz: readonly Vec3[],
  rng: Rng,
): Vec3 | null {
  const ziele = enemies.filter(
    (e) => draussen(e) && imVorfeld(e.pos, nischen, spieler),
  );
  let ziel: Vec3 | null = null;
  let meiste = 0;
  for (const z of ziele) {
    let n = 0;
    for (const e of enemies) {
      if (draussen(e) && imRadius(z.pos, e.pos)) n += 1;
    }
    if (n > meiste) {
      meiste = n;
      ziel = z.pos;
    }
  }
  if (ziel === null) {
    if (ersatz.length === 0) return null;
    ziel = ersatz[rng.int(0, ersatz.length - 1)]!;
  }
  const winkel = rng.range(0, Math.PI * 2);
  const weite = rng.range(0, ARTILLERIE_STREU_M);
  const gestreut = {
    x: ziel.x + Math.cos(winkel) * weite,
    y: 0,
    z: ziel.z + Math.sin(winkel) * weite,
  };
  if (imVorfeld(gestreut, nischen, spieler)) return gestreut;
  const genau = { x: ziel.x, y: 0, z: ziel.z };
  return imVorfeld(genau, nischen, spieler) ? genau : null;
}

/**
 * Schaden einer Granate: Schlurfer und Läufer im Radius sind tot, Brocken
 * verlieren `ARTILLERIE_BROCKEN_ANTEIL` ihrer vollen Lebenspunkte. Liefert
 * die Schadensmenge je getroffenem Toten (der Aufrufer zieht sie ab, schreibt
 * Kills gut und meldet sie).
 */
export function granatenSchaden(
  enemies: readonly EnemyEntity[],
  pos: Vec3,
): { gegner: EnemyEntity; menge: number }[] {
  const treffer: { gegner: EnemyEntity; menge: number }[] = [];
  for (const e of enemies) {
    if (!draussen(e) || !imRadius(pos, e.pos)) continue;
    const menge =
      e.def.id === "brocken" ? e.maxHp * ARTILLERIE_BROCKEN_ANTEIL : e.hp;
    treffer.push({ gegner: e, menge });
  }
  return treffer;
}

/**
 * Ein Tick der Feuerung: altert die sichtbaren Einschläge und liefert die
 * Punkte, an denen in diesem Tick Granaten einschlagen (`wahl` wird je
 * Granate gefragt; `null` = die Granate fällt aus). Mutiert `z`.
 */
export function artillerieTick(
  z: ArtillerieZustand,
  dt: number,
  wahl: () => Vec3 | null,
): Einschlag[] {
  for (const e of z.einschlaege) e.alter += dt;
  z.einschlaege = z.einschlaege.filter((e) => e.alter < EINSCHLAG_SICHTBAR_S);
  const neu: Einschlag[] = [];
  if (z.offen <= 0) return neu;
  z.bisEinschlag -= dt;
  while (z.offen > 0 && z.bisEinschlag <= 0) {
    z.offen -= 1;
    z.bisEinschlag += ARTILLERIE_TAKT_S;
    const pos = wahl();
    if (pos === null) continue;
    const e: Einschlag = { id: z.naechsteId++, pos, alter: 0 };
    z.einschlaege.push(e);
    neu.push(e);
  }
  if (z.offen <= 0) z.bisEinschlag = 0;
  return neu;
}
