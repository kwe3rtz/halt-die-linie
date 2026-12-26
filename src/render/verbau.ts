// HL-51: Flechtwerk und Wellblech an den Grabenwänden. Reine Darstellung: Die
// Sim kennt nur die Erdwand dahinter. Beide Bauteile füllen eine Platte aus den
// Leveldaten (`verkleidung`), entlang x oder z; `vorn` zeigt in den Graben.
import { Mesh, VertexBuffer, VertexData, type Scene } from "@babylonjs/core";
import type { Vec3 } from "../sim/math";
import { baueTexturBox, faerbeMesh, muster } from "./grabengrafik";

/** Höhe einer Rute und Abstand der Staken, um die sie sich windet (m). */
const RUTE = 0.1;
const STAKE = 0.56;
/** So weit schwingt eine Rute vor und hinter die Mitte der Platte. */
const SCHWUNG = 0.024;
const RUTE_BAUCH = 0.026;

/** Geflochtene Ruten: Jede läuft abwechselnd vor und hinter den Staken her, die
 * nächste genau umgekehrt. Nur die Vorderseite, hinten ist Erde. */
export function baueFlechtwerk(
  name: string,
  size: Vec3,
  mitte: Vec3,
  vorn: 1 | -1,
  scene: Scene,
): Mesh {
  const entlangX = size.x >= size.z;
  const laenge = entlangX ? size.x : size.z;
  const n = Math.max(2, Math.round((laenge / STAKE) * 2));
  const reihen = Math.max(1, Math.round(size.y / RUTE));
  const h = size.y / reihen;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  // Gespiegelt je nach Wandrichtung: Die Dreiecke müssen in den Graben zeigen.
  const rechtsherum = entlangX ? vorn < 0 : vorn > 0;
  const punkt = (
    l: number,
    y: number,
    q: number,
    ny: number,
    ton: number,
    uv: [number, number],
  ) => {
    const tief = q * vorn;
    const nq = Math.sqrt(1 - ny * ny) * vorn;
    if (entlangX) {
      positions.push(l, y, tief);
      normals.push(0, ny, nq);
    } else {
      positions.push(tief, y, l);
      normals.push(nq, ny, 0);
    }
    uvs.push(...uv);
    colors.push(ton, ton * 0.98, ton * 0.94, 1);
  };
  const viereck = (a: number, b: number, c: number, d: number) => {
    // a–b unten, c–d oben (jeweils entlang der Wand).
    if (rechtsherum) indices.push(a, b, c, b, d, c);
    else indices.push(a, c, b, b, c, d);
  };
  for (let r = 0; r < reihen; r++) {
    const basis = positions.length / 3;
    const w = muster(mitte.x + r * 0.7, r, mitte.z);
    const y0 = -size.y / 2 + r * h;
    const ton = 0.62 + 0.38 * w;
    for (let i = 0; i <= n; i++) {
      const l = -laenge / 2 + (i / n) * laenge;
      // Gerade i: an einer Stake, abwechselnd davor und dahinter.
      const welle = i % 2 === 0 ? ((i / 2 + r) % 2 === 0 ? 1 : -1) : 0;
      const q = welle * SCHWUNG;
      const wackel = (muster(l, r, mitte.x) - 0.5) * 0.02;
      const u = w * 3 + l / 1.3;
      punkt(l, y0 + wackel, q, -0.75, ton * 0.4, [w, u]);
      punkt(l, y0 + h / 2 + wackel, q + RUTE_BAUCH, 0.1, ton, [w + 0.05, u]);
      punkt(l, y0 + h + wackel, q, 0.75, ton * 0.55, [w + 0.1, u]);
    }
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 2; k++) {
        const a = basis + i * 3 + k;
        viereck(a, a + 3, a + 1, a + 4);
      }
    }
  }
  // Staken: Sie schauen heraus, wo die Rute dahinter läuft.
  for (let i = 0; i <= n; i += 2) {
    const l = -laenge / 2 + (i / n) * laenge;
    const basis = positions.length / 3;
    const ton = 0.55 + 0.3 * muster(l, 2.2, mitte.z);
    for (const y of [-size.y / 2, size.y / 2]) {
      punkt(l - 0.03, y, -0.01, 0, ton * 0.5, [0, y]);
      punkt(l, y, 0.024, 0, ton, [0.05, y]);
      punkt(l + 0.03, y, -0.01, 0, ton * 0.5, [0.1, y]);
    }
    for (let k = 0; k < 2; k++) {
      viereck(basis + k, basis + k + 1, basis + k + 3, basis + k + 4);
    }
  }
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  Object.assign(data, { positions, normals, uvs, colors, indices });
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  return mesh;
}

/** Breite einer Wellblechtafel (m). */
const TAFEL = 0.95;

/** Wellblechtafeln nebeneinander, jede anders hoch, leicht schief und verdreht. */
export function baueWellblech(
  name: string,
  size: Vec3,
  mitte: Vec3,
  scene: Scene,
): Mesh {
  const entlangX = size.x >= size.z;
  const laenge = entlangX ? size.x : size.z;
  const n = Math.max(1, Math.round(laenge / TAFEL));
  const breite = laenge / n;
  const tafeln = Array.from({ length: n }, (_, i) => {
    const l = -laenge / 2 + breite * (i + 0.5);
    const w = muster(mitte.x + l, 1.7, mitte.z + i);
    const hoehe = size.y - w * 0.12;
    const b = breite + 0.03; // überlappt die Nachbarin
    const mass = entlangX
      ? { x: b, y: hoehe, z: 0.02 }
      : { x: 0.02, y: hoehe, z: b };
    const tafel = baueTexturBox(`${name}_${i}`, mass, 0.9, scene);
    const uv = tafel.getVerticesData(VertexBuffer.UVKind)!;
    for (let k = 0; k < uv.length; k++) uv[k] = uv[k]! + w * 5;
    tafel.setVerticesData(VertexBuffer.UVKind, uv);
    faerbeMesh(tafel, 0.6 + w * 0.4);
    tafel.position.set(
      entlangX ? l : 0,
      (hoehe - size.y) / 2,
      entlangX ? 0 : l,
    );
    // Wie Schindeln leicht verdreht: Am Stoß liegt immer dieselbe Kante vorn,
    // auch zur ersten Tafel des nächsten Wandfelds. Sonst flimmert es dort.
    tafel.rotation.y = 0.022;
    if (entlangX) tafel.rotation.z = (w - 0.5) * 0.03;
    else tafel.rotation.x = (w - 0.5) * 0.03;
    return tafel;
  });
  const mesh = Mesh.MergeMeshes(tafeln, true, true)!;
  mesh.name = name;
  mesh.isPickable = false;
  return mesh;
}
