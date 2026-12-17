// HL-33: Drahtgitter der Trefferkörper (Debug-Ansicht im Cheat-Menü). Reine
// Geometrie ohne Babylon: je Kapsel ein Ring an beiden Enden (quer zur Achse)
// und vier Längslinien.
import type { Vec3 } from "../sim/math";
import type { WeltKapsel } from "../sim/trefferkoerper";

/** Ecken je Ring. */
export const RING_ECKEN = 8;

/** Linienzüge einer Kapsel: zwei geschlossene Ringe, vier Längslinien. */
export function kapselLinien(k: WeltKapsel): Vec3[][] {
  const ax = k.b.x - k.a.x;
  const ay = k.b.y - k.a.y;
  const az = k.b.z - k.a.z;
  const len = Math.hypot(ax, ay, az);
  const n =
    len > 1e-9
      ? { x: ax / len, y: ay / len, z: az / len }
      : { x: 0, y: 1, z: 0 };
  // Zwei Querachsen u, v senkrecht zur Achse n.
  const hilf =
    Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let ux = hilf.y * n.z - hilf.z * n.y;
  let uy = hilf.z * n.x - hilf.x * n.z;
  let uz = hilf.x * n.y - hilf.y * n.x;
  const ul = Math.hypot(ux, uy, uz);
  ux /= ul;
  uy /= ul;
  uz /= ul;
  const vx = n.y * uz - n.z * uy;
  const vy = n.z * ux - n.x * uz;
  const vz = n.x * uy - n.y * ux;
  const punkt = (m: Vec3, w: number): Vec3 => {
    const c = Math.cos(w) * k.r;
    const s = Math.sin(w) * k.r;
    return {
      x: m.x + ux * c + vx * s,
      y: m.y + uy * c + vy * s,
      z: m.z + uz * c + vz * s,
    };
  };
  const ring = (m: Vec3): Vec3[] =>
    Array.from({ length: RING_ECKEN + 1 }, (_, i) =>
      punkt(m, (i / RING_ECKEN) * Math.PI * 2),
    );
  const laengs = [0, 1, 2, 3].map((i) => {
    const w = (i / 4) * Math.PI * 2;
    return [punkt(k.a, w), punkt(k.b, w)];
  });
  return [ring(k.a), ring(k.b), ...laengs];
}
