// HL-44: Modell gegen Trefferkörper – ein Strahlenraster (1 cm) schießt von
// vorn bzw. von der Seite auf das gestellte Modell und auf die Kapseln. So
// zeigt sich, wo man etwas sieht, aber nicht trifft (und umgekehrt).
// Werkzeug für Test und Messung, nicht im Spiel.
import { liesGlb } from "./glb";
import { strahlKapsel } from "../src/sim/trefferkoerper";
import {
  BAU,
  GELENKE,
  gelenkLagen,
  gelenkVersatz,
  kapselnImModell,
  weltLage,
  type GelenkStand,
  type Quat,
  type ZombieArt,
} from "../src/sim/zombie-pose";

export type Ansicht = "vorn" | "seite";

/** Ein Rasterpunkt: b = beides, m = nur Modell, k = nur Kapsel, . = nichts. */
export type Punkt = "b" | "m" | "k" | ".";

export interface Vergleich {
  raster: string[];
  /** Anteil der sichtbaren Fläche, die man nicht treffen kann. */
  nichtTreffbar: number;
  /** Treffbare Fläche ohne Modell, im Verhältnis zur sichtbaren. */
  ohneModell: number;
}

const RUHE: Quat = [0, 0, 0, 1];

/** Gelenkstand der Ruhehaltung (wie im Modell gespeichert). */
export function ruheStand(art: ZombieArt): GelenkStand {
  const rot = {} as GelenkStand["rot"];
  for (const g of GELENKE) rot[g] = RUHE;
  return { rot, huefte: gelenkVersatz(BAU[art]).huefte };
}

function drehe(
  q: Quat,
  x: number,
  y: number,
  z: number,
): [number, number, number] {
  const [qx, qy, qz, qw] = q;
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  return [
    x + qw * tx + (qy * tz - qz * ty),
    y + qw * ty + (qz * tx - qx * tz),
    z + qw * tz + (qx * ty - qy * tx),
  ];
}

/** Dreiecke des Hauptmodells (starr je Gelenk) im Gelenkstand `stand`. */
export function gestellteDreiecke(
  glb: Uint8Array,
  art: ZombieArt,
  stand: GelenkStand,
): Float32Array {
  const { json, bin } = liesGlb(glb);
  const prim = json.meshes[0].primitives[0];
  const lies = (i: number) => {
    const acc = json.accessors[i];
    const view = json.bufferViews[acc.bufferView];
    return { acc, off: (view.byteOffset ?? 0) + (acc.byteOffset ?? 0) };
  };
  const p = lies(prim.attributes.POSITION);
  const j = lies(prim.attributes.JOINTS_0);
  const pos = new Float32Array(
    bin.buffer.slice(
      bin.byteOffset + p.off,
      bin.byteOffset + p.off + p.acc.count * 12,
    ),
  );
  const gel = new Uint8Array(
    bin.buffer.slice(
      bin.byteOffset + j.off,
      bin.byteOffset + j.off + j.acc.count * 4,
    ),
  );
  const ind = lies(prim.indices);
  const indizes =
    ind.acc.componentType === 5125
      ? new Uint32Array(
          bin.buffer.slice(
            bin.byteOffset + ind.off,
            bin.byteOffset + ind.off + ind.acc.count * 4,
          ),
        )
      : new Uint16Array(
          bin.buffer.slice(
            bin.byteOffset + ind.off,
            bin.byteOffset + ind.off + ind.acc.count * 2,
          ),
        );
  const bind = weltLage(BAU[art]);
  const lagen = gelenkLagen(art, stand);
  for (let v = 0; v < p.acc.count; v++) {
    const g = GELENKE[gel[v * 4]!]!;
    const b = bind[g];
    const l = lagen[g];
    const r = drehe(
      l.dreh,
      pos[v * 3]! - b[0],
      pos[v * 3 + 1]! - b[1],
      pos[v * 3 + 2]! - b[2],
    );
    pos[v * 3] = l.ort[0] + r[0];
    pos[v * 3 + 1] = l.ort[1] + r[1];
    pos[v * 3 + 2] = l.ort[2] + r[2];
  }
  // Je Dreieck die drei Ecken hintereinander (über die Indizes).
  const tris = new Float32Array(indizes.length * 3);
  indizes.forEach((e, i) => {
    tris[i * 3] = pos[e * 3]!;
    tris[i * 3 + 1] = pos[e * 3 + 1]!;
    tris[i * 3 + 2] = pos[e * 3 + 2]!;
  });
  return tris;
}

/** Trifft ein waagerechter Strahl (Achse −z bzw. −x) ein Dreieck? */
function trifftDreieck(
  ansicht: Ansicht,
  a: number,
  y: number,
  t: Float32Array,
  i: number,
): boolean {
  // In die Bildebene projizieren: vorn (x, y), seitlich (−z, y).
  const u = (k: number) =>
    ansicht === "vorn" ? t[i + k * 3]! : -t[i + k * 3 + 2]!;
  const v = (k: number) => t[i + k * 3 + 1]!;
  const d0 = (u(1) - u(0)) * (y - v(0)) - (v(1) - v(0)) * (a - u(0));
  const d1 = (u(2) - u(1)) * (y - v(1)) - (v(2) - v(1)) * (a - u(1));
  const d2 = (u(0) - u(2)) * (y - v(2)) - (v(0) - v(2)) * (a - u(2));
  const neg = d0 < 0 || d1 < 0 || d2 < 0;
  const pos = d0 > 0 || d1 > 0 || d2 > 0;
  return !(neg && pos);
}

/** Vergleicht Modell und Kapseln im Gelenkstand `stand` aus einer Ansicht. */
export function vergleiche(
  glb: Uint8Array,
  art: ZombieArt,
  stand: GelenkStand,
  ansicht: Ansicht,
): Vergleich {
  const tris = gestellteDreiecke(glb, art, stand);
  const kapseln = kapselnImModell(art, stand);
  // Rahmen je Dreieck in der Bildebene: so wird nur geprüft, was in Frage kommt.
  const n = tris.length / 9;
  const rahmen = new Float32Array(n * 4);
  for (let t = 0; t < n; t++) {
    let uMin = Infinity,
      uMax = -Infinity,
      yMin = Infinity,
      yMax = -Infinity;
    for (let e = 0; e < 3; e++) {
      const i = t * 9 + e * 3;
      const u = ansicht === "vorn" ? tris[i]! : -tris[i + 2]!;
      const y = tris[i + 1]!;
      uMin = Math.min(uMin, u);
      uMax = Math.max(uMax, u);
      yMin = Math.min(yMin, y);
      yMax = Math.max(yMax, y);
    }
    rahmen.set([uMin, uMax, yMin, yMax], t * 4);
  }
  const raster: string[] = [];
  let b = 0;
  let m = 0;
  let k = 0;
  const richtung =
    ansicht === "vorn" ? { x: 0, y: 0, z: -1 } : { x: -1, y: 0, z: 0 };
  for (let iy = 209; iy >= 0; iy--) {
    let zeile = "";
    const y = iy / 100;
    for (let ix = 0; ix < 140; ix++) {
      const a = -0.7 + ix / 100;
      let modell = false;
      for (let t = 0; t < n && !modell; t++) {
        if (
          a < rahmen[t * 4]! ||
          a > rahmen[t * 4 + 1]! ||
          y < rahmen[t * 4 + 2]! ||
          y > rahmen[t * 4 + 3]!
        )
          continue;
        modell = trifftDreieck(ansicht, a, y, tris, t * 9);
      }
      const o = ansicht === "vorn" ? { x: a, y, z: 3 } : { x: 3, y, z: -a };
      const kapsel = kapseln.some(
        (c) =>
          strahlKapsel(
            o,
            richtung,
            { x: c.a[0], y: c.a[1], z: c.a[2] },
            { x: c.b[0], y: c.b[1], z: c.b[2] },
            c.r,
          ) !== undefined,
      );
      const z: Punkt =
        modell && kapsel ? "b" : modell ? "m" : kapsel ? "k" : ".";
      if (z === "b") b++;
      else if (z === "m") m++;
      else if (z === "k") k++;
      zeile += z;
    }
    raster.push(zeile);
  }
  const sichtbar = Math.max(1, b + m);
  return { raster, nichtTreffbar: m / sichtbar, ohneModell: k / sichtbar };
}
