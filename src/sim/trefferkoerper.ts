// Trefferkörper der Toten (HL-33, design.md §8): Kapseln je Körperteil aus
// dem Körperbild – dieselbe Haltung, die der Renderer zeigt. Rein und
// deterministisch, ohne Babylon.
import type { Glied } from "../data/trefferkoerper-typen";
import type { EnemyZustand } from "./enemies";
import {
  artVon,
  bildRollen,
  bildStand,
  bildVersatz,
  type KoerperBild,
} from "./koerperbild";
import type { Vec3 } from "./math";
import { kapselnImModell, type ModellKapsel } from "./zombie-pose";

/** Kapsel in Weltkoordinaten. */
export interface WeltKapsel {
  glied: Glied;
  a: Vec3;
  b: Vec3;
  r: number;
}

/**
 * Kapseln aus Modell-Koordinaten in die Welt, genau wie der Renderer die Figur
 * stellt: der glTF-Lader spiegelt x (rechtshändig → linkshändig), dann
 * Rollen um die Blickachse (Taumeln), Drehung um y, Fußpunkt plus Versatz.
 */
export function koerperInWelt(
  kapseln: readonly ModellKapsel[],
  fuss: Vec3,
  dreh: number,
  rollen = 0,
  versatz: { x: number; z: number } = { x: 0, z: 0 },
): WeltKapsel[] {
  const s = Math.sin(dreh);
  const c = Math.cos(dreh);
  const rs = Math.sin(rollen);
  const rc = Math.cos(rollen);
  const welt = (p: readonly [number, number, number]): Vec3 => {
    const mx = -p[0];
    const x1 = mx * rc - p[1] * rs;
    const y1 = mx * rs + p[1] * rc;
    return {
      x: fuss.x + versatz.x + x1 * c + p[2] * s,
      y: fuss.y + y1,
      z: fuss.z + versatz.z - x1 * s + p[2] * c,
    };
  };
  return kapseln.map((k) => ({
    glied: k.glied,
    a: welt(k.a),
    b: welt(k.b),
    r: k.r,
  }));
}

/**
 * Hülle eines ganzen Trefferkörpers: Kugel um `HUELLE_MITTE_Y` über dem Fuß
 * (auch ein liegender Kriecher, HL-34, passt hinein).
 * Trifft ein Strahl sie nicht, trifft er keinen Körperteil – dann muss die
 * Haltung gar nicht erst berechnet werden (Leistung bei vielen Toten).
 */
export const HUELLE_MITTE_Y = 1;
export const HUELLE_RADIUS = 2.3;

/** Kann der Strahl den Körper mit Fuß `fuss` bis `maxDistanz` treffen? */
export function strahlNaheKoerper(
  o: Vec3,
  d: Vec3,
  fuss: Vec3,
  maxDistanz: number,
): boolean {
  const cx = fuss.x - o.x;
  const cy = fuss.y + HUELLE_MITTE_Y - o.y;
  const cz = fuss.z - o.z;
  const t = cx * d.x + cy * d.y + cz * d.z;
  if (t < -HUELLE_RADIUS || t - HUELLE_RADIUS > maxDistanz) return false;
  return cx * cx + cy * cy + cz * cz - t * t <= HUELLE_RADIUS * HUELLE_RADIUS;
}

/**
 * Eintrittsdistanz eines Strahls (`o`, normierte Richtung `d`) in die Kapsel
 * `a`–`b` mit Radius `r`, oder `undefined`. Startet der Strahl in der Kapsel
 * oder liegt sie hinter ihm, zählt das nicht.
 */
export function strahlKapsel(
  o: Vec3,
  d: Vec3,
  a: Vec3,
  b: Vec3,
  r: number,
): number | undefined {
  const bax = b.x - a.x;
  const bay = b.y - a.y;
  const baz = b.z - a.z;
  const oax = o.x - a.x;
  const oay = o.y - a.y;
  const oaz = o.z - a.z;
  const baba = bax * bax + bay * bay + baz * baz;
  const bard = bax * d.x + bay * d.y + baz * d.z;
  const baoa = bax * oax + bay * oay + baz * oaz;
  const rdoa = d.x * oax + d.y * oay + d.z * oaz;
  const oaoa = oax * oax + oay * oay + oaz * oaz;
  const k2 = baba - bard * bard;
  let ende: Vec3 | null = null;
  if (k2 > 1e-12) {
    const k1 = baba * rdoa - baoa * bard;
    const k0 = baba * oaoa - baoa * baoa - r * r * baba;
    const h = k1 * k1 - k2 * k0;
    if (h < 0) return undefined;
    const t = (-k1 - Math.sqrt(h)) / k2;
    const y = baoa + t * bard;
    if (y > 0 && y < baba) return t >= 0 ? t : undefined;
    ende = y <= 0 ? a : b;
  }
  // Endkugeln (auch für Strahlen entlang der Achse): die nähere zählt.
  const kugel = (m: Vec3): number | undefined => {
    const ox = o.x - m.x;
    const oy = o.y - m.y;
    const oz = o.z - m.z;
    const kb = d.x * ox + d.y * oy + d.z * oz;
    const kc = ox * ox + oy * oy + oz * oz - r * r;
    const h = kb * kb - kc;
    if (h < 0) return undefined;
    const t = -kb - Math.sqrt(h);
    return t >= 0 ? t : undefined;
  };
  if (ende) return kugel(ende);
  const ta = kugel(a);
  const tb = kugel(b);
  if (ta === undefined) return tb;
  if (tb === undefined) return ta;
  return Math.min(ta, tb);
}

/** Nächster getroffener Körperteil bis `maxDistanz` oder `undefined`. */
export function trefferImKoerper(
  o: Vec3,
  d: Vec3,
  kapseln: readonly WeltKapsel[],
  maxDistanz: number,
): { distanz: number; glied: Glied } | undefined {
  let best: { distanz: number; glied: Glied } | undefined;
  for (const k of kapseln) {
    const t = strahlKapsel(o, d, k.a, k.b, k.r);
    if (t === undefined || t > maxDistanz) continue;
    if (!best || t < best.distanz) best = { distanz: t, glied: k.glied };
  }
  return best;
}

/** Trefferkörper eines Gegners der Art `defId`; Tote haben keinen. */
export function koerperVon(
  defId: string,
  e: {
    zustand: EnemyZustand;
    pos: Vec3;
    bild: Readonly<KoerperBild> | null | undefined;
    /** Abgeschossene Glieder (HL-34): sie sind nicht mehr zu treffen. */
    verloren?: readonly Glied[] | undefined;
  },
): WeltKapsel[] {
  if (e.zustand === "tot" || !e.bild) return [];
  const art = artVon(defId);
  const weg = e.verloren ?? [];
  return koerperInWelt(
    kapselnImModell(art, bildStand(art, e.bild)).flatMap((k) =>
      !weg.includes(k.glied)
        ? [k]
        : k.rock
          ? [{ ...k, glied: "rumpf" as const }] // HL-44: der Rock bleibt
          : [],
    ),
    e.pos,
    e.bild.dreh,
    bildRollen(e.bild),
    bildVersatz(e.bild),
  );
}
