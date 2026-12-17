// Trefferkörper der Toten (HL-33, design.md §8): Kapseln je Körperteil in
// einer festen Haltung je Zustand, gedreht in die Blickrichtung. Rein und
// deterministisch, ohne Babylon.
import { TREFFER_KOERPER } from "../data/trefferkoerper";
import type {
  Glied,
  TrefferHaltung,
  TrefferKoerperArt,
} from "../data/trefferkoerper-typen";
import { KLETTERN_S } from "../data/wirtschaft";
import type { EnemyZustand } from "./enemies";
import type { Vec3 } from "./math";

/** Kapsel in Weltkoordinaten. */
export interface WeltKapsel {
  glied: Glied;
  a: Vec3;
  b: Vec3;
  r: number;
}

/** Arten, die im Anmarsch rennen (wie die Lauf-Animation im Renderer). */
const RENNER: ReadonlySet<string> = new Set(["laeufer"]);

/**
 * Feste Haltung zum Zustand (`tot` → `null`: keine Treffer). Klettern in vier
 * Abschnitten nach der verbleibenden Kletterzeit `kletterRest`.
 */
export function haltungFuer(
  defId: string,
  zustand: EnemyZustand,
  kletterRest: number,
): TrefferHaltung | null {
  switch (zustand) {
    case "tot":
      return null;
    case "klettern": {
      const anteil = Math.min(1, Math.max(0, 1 - kletterRest / KLETTERN_S));
      const viertel = Math.min(3, Math.floor(anteil * 4));
      return (["klettern1", "klettern2", "klettern3", "klettern4"] as const)[
        viertel
      ] as TrefferHaltung;
    }
    case "angriff":
    case "an_bruestung":
      return "schlagen";
    case "anmarsch":
    case "im_graben":
      return RENNER.has(defId) ? "rennen" : "gehen";
  }
}

function artVon(defId: string): TrefferKoerperArt {
  return defId === "laeufer" || defId === "brocken" ? defId : "schlurfer";
}

/**
 * Trefferkörper in der Welt: Haltung der Art `defId`, Fußpunkt `fuss`, das
 * Modell (blickt lokal entlang +z) in Blickrichtung `blick` gedreht.
 */
export function koerperInWelt(
  defId: string,
  haltung: TrefferHaltung,
  fuss: Vec3,
  blick: { x: number; z: number },
): WeltKapsel[] {
  const len = Math.hypot(blick.x, blick.z);
  const s = len > 0 ? blick.x / len : 0;
  const c = len > 0 ? blick.z / len : 1;
  const welt = (p: readonly [number, number, number]): Vec3 => ({
    x: fuss.x + p[0] * c + p[2] * s,
    y: fuss.y + p[1],
    z: fuss.z - p[0] * s + p[2] * c,
  });
  return TREFFER_KOERPER[artVon(defId)][haltung].map((k) => ({
    glied: k.g,
    a: welt(k.a),
    b: welt(k.b),
    r: k.r,
  }));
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
    kletterRest: number;
    pos: Vec3;
    blick: { x: number; z: number };
  },
): WeltKapsel[] {
  const h = haltungFuer(defId, e.zustand, e.kletterRest);
  return h ? koerperInWelt(defId, h, e.pos, e.blick) : [];
}
