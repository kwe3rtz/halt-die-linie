// HL-66: Wo ein Gegenstand steht. Die Plätze kommen aus den Daten; hier wird
// nur für die Darstellung abgeleitet, auf welcher Höhe der Boden liegt, wie
// herum er zur nächsten Wand steht und ob er dafür etwas rücken muss, damit
// nichts in der Wand, im Feuertritt oder in der Luft steckt.
import type { LevelBox } from "../sim/collision";
import type { Vec3 } from "../sim/math";

/** Fertiger Platz: Fußpunkt und Drehung. Die Vorderseite zeigt nach +z. */
export interface Standort {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
/** Standfläche: Breite quer, Tiefe längs der Vorderseite, dazu die Höhe. */
export interface Standflaeche {
  breite: number;
  tiefe: number;
  hoehe: number;
}

/** So weit ragen die Bohlen des Laufrosts über die Mitte seiner Deckplatte. */
const ROST_UEBERSTAND = 0.045;
/** Die unruhigen Erdwände stehen bis zu so viel vor ihrer Box. */
const RAND = 0.05;
/** Bis hierher gilt eine Wand als „hinter“ dem Gegenstand. */
const WAND_SUCHE = 1.4;

const unten = (b: LevelBox) => b.center.y - b.size.y / 2;
const oben = (b: LevelBox) =>
  b.oberflaeche === "laufrost"
    ? b.center.y + ROST_UEBERSTAND
    : b.center.y + b.size.y / 2;
const sichtbar = (b: LevelBox) =>
  !b.unsichtbar && !(b.oberflaeche === "laufrost" && b.nurRender);
const trifft = (b: LevelBox, x: number, z: number) =>
  Math.abs(x - b.center.x) <= b.size.x / 2 &&
  Math.abs(z - b.center.z) <= b.size.z / 2;

/** Sichtbare Bodenhöhe unter einem Punkt, höchstens `yMax`. */
export function bodenHoehe(
  boxen: readonly LevelBox[],
  x: number,
  z: number,
  yMax: number,
): number | null {
  let y: number | null = null;
  for (const b of boxen) {
    if (!sichtbar(b) || !trifft(b, x, z)) continue;
    const o = oben(b);
    if (o <= yMax && (y === null || o > y)) y = o;
  }
  return y;
}

/** Überschneidet die gedrehte Standfläche den Grundriss der Box? */
function stoesst(s: Standort, f: Standflaeche, b: LevelBox): boolean {
  const sin = Math.sin(s.yaw);
  const cos = Math.cos(s.yaw);
  const hb = f.breite / 2;
  const ht = f.tiefe / 2;
  const dx = b.center.x - s.x;
  const dz = b.center.z - s.z;
  const hx = b.size.x / 2 + RAND;
  const hz = b.size.z / 2 + RAND;
  const as = Math.abs(sin);
  const ac = Math.abs(cos);
  return (
    Math.abs(dx) < hx + hb * ac + ht * as &&
    Math.abs(dz) < hz + hb * as + ht * ac &&
    Math.abs(dx * cos - dz * sin) < hb + hx * ac + hz * as &&
    Math.abs(dx * sin + dz * cos) < ht + hx * as + hz * ac
  );
}

/** Drehung mit dem Rücken zur nächsten Wand; `null` ohne Wand in der Nähe. */
export function wandRuecken(
  boxen: readonly LevelBox[],
  p: Vec3,
  boden: number,
): number | null {
  let nah = WAND_SUCHE;
  let yaw: number | null = null;
  for (const b of boxen) {
    if (!sichtbar(b) || b.nurRender) continue;
    if (oben(b) < boden + 1 || unten(b) > boden + 0.5) continue;
    const dx = p.x - b.center.x;
    const dz = p.z - b.center.z;
    const wx = Math.abs(dx) - b.size.x / 2;
    const wz = Math.abs(dz) - b.size.z / 2;
    if (wx <= 0 && wz >= 0 && wz < nah) {
      nah = wz;
      yaw = dz > 0 ? 0 : Math.PI;
    } else if (wz <= 0 && wx >= 0 && wx < nah) {
      nah = wx;
      yaw = dx > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }
  return yaw;
}

/**
 * Der nächste freie, ebene Platz zu `p` (Marker, bis zu 0,2 m über dem Boden).
 * Erst mit dem Rücken zur Wand, sonst in fester, nur optischer Drehung; reicht
 * das nicht, werden weitere Drehungen und kleine Verschiebungen probiert.
 */
export function findeStandort(
  boxen: readonly LevelBox[],
  p: Vec3,
  f: Standflaeche,
): Standort {
  const nah = boxen.filter(
    (b) =>
      sichtbar(b) &&
      Math.abs(b.center.x - p.x) < b.size.x / 2 + 3 &&
      Math.abs(b.center.z - p.z) < b.size.z / 2 + 3,
  );
  const grund = bodenHoehe(nah, p.x, p.z, p.y + 0.15) ?? p.y;
  const wand = wandRuecken(nah, p, grund);
  // Fest aus dem Ort abgeleitet: kein Zufall im Renderer.
  const frei = (p.x * 0.7 + p.z * 0.3) % Math.PI;
  const start = wand ?? frei;
  const drehungen = [0, 0.12, -0.12, 0.5, -0.5, 1, -1, Math.PI / 2].map(
    (d) => start + d,
  );
  let bester: Standort | null = null;
  let beste = Infinity;
  for (let r = 0; r <= 10; r += 1) {
    const weg = r * 0.12;
    if (beste <= weg) break;
    const n = r === 0 ? 1 : 16;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const x = p.x + Math.sin(a) * weg;
      const z = p.z + Math.cos(a) * weg;
      const y = bodenHoehe(nah, x, z, grund + 0.05);
      if (y === null) continue;
      drehungen.forEach((yaw, k) => {
        const kosten = weg + k * 0.07 + Math.abs(y - grund);
        if (beste <= kosten) return;
        const s = { x, y, z, yaw };
        if (
          nah.some(
            (b) =>
              oben(b) > y + 0.06 && unten(b) < y + f.hoehe && stoesst(s, f, b),
          )
        )
          return;
        // Alle vier Ecken brauchen denselben Boden.
        const sin = Math.sin(yaw);
        const cos = Math.cos(yaw);
        for (const u of [-1, 1])
          for (const v of [-1, 1]) {
            const qx = (u * f.breite) / 2;
            const qz = (v * f.tiefe) / 2;
            const h = bodenHoehe(
              nah,
              x + qx * cos + qz * sin,
              z - qx * sin + qz * cos,
              y + 0.06,
            );
            if (h === null || h < y - 0.07) return;
          }
        bester = s;
        beste = kosten;
      });
    }
  }
  return bester ?? { x: p.x, y: grund, z: p.z, yaw: start };
}

/** Punkt an der Wand hinter `p`, vor dem Verbau, für aufgehängte Dinge. */
export function wandPunkt(
  boxen: readonly LevelBox[],
  p: Vec3,
  f: { breite: number; vonY: number; bisY: number },
): Standort {
  const grund = bodenHoehe(boxen, p.x, p.z, p.y + 0.15) ?? p.y;
  const yaw = wandRuecken(boxen, p, grund) ?? 0;
  const nx = Math.round(Math.sin(yaw));
  const nz = Math.round(Math.cos(yaw));
  // Die vorderste Fläche von Wand, Bohlen und Pfosten auf dieser Breite.
  let vorn = -Infinity;
  for (const b of boxen) {
    if (!sichtbar(b)) continue;
    if (oben(b) < grund + f.vonY || unten(b) > grund + f.bisY) continue;
    const quer = nz !== 0 ? b.center.x - p.x : b.center.z - p.z;
    const halbQuer = (nz !== 0 ? b.size.x : b.size.z) / 2;
    if (Math.abs(quer) > halbQuer + f.breite / 2) continue;
    const face =
      nz !== 0
        ? (b.center.z - p.z) * nz + b.size.z / 2
        : (b.center.x - p.x) * nx + b.size.x / 2;
    if (face <= 0.25 && face > -WAND_SUCHE) vorn = Math.max(vorn, face);
  }
  if (vorn === -Infinity) vorn = 0;
  return { x: p.x + nx * vorn, y: grund, z: p.z + nz * vorn, yaw };
}
