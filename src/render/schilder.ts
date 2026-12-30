// Holzschilder im Graben (HL-68): Bretter an der Wand, darauf gemalte Schrift
// und ein Pfeil. Alle Schriften teilen sich eine Textur, alle Schriftflächen
// ein Mesh. Reine Darstellung.
import {
  Color3,
  DynamicTexture,
  Mesh,
  StandardMaterial,
  VertexData,
  type Scene,
} from "@babylonjs/core";
import type { LevelBox } from "../sim/collision";
import type { SchildDef } from "../sim/sektor";
import { streu, type Bau } from "./gegenstandsformen";
import { wandPunkt, type Standort } from "./standort";

/** Maße eines Schilds (m) und Höhe seiner Mitte über der Sohle (Augenhöhe). */
export const SCHILD = { breite: 0.9, hoehe: 0.2, tiefe: 0.032, mitte: 1.53 };
/** So weit steht die Schriftfläche vor dem Brett: kein Flimmern. */
const VOR_DEM_BRETT = 0.004;
const ZEILE = { breite: 512, hoehe: 112 };

/** Platz an der Wand: `x`/`z` Rückseite des Bretts, `y` seine Mitte. */
export function schildOrt(boxen: readonly LevelBox[], s: SchildDef): Standort {
  const mitte = SCHILD.mitte - s.reihe * (SCHILD.hoehe + 0.05);
  const w = wandPunkt(boxen, s.pos, {
    breite: SCHILD.breite,
    vonY: mitte - SCHILD.hoehe / 2,
    bisY: mitte + SCHILD.hoehe / 2,
  });
  return { ...w, y: w.y + mitte };
}

/** Die Bretter: zwei Latten auf zwei Leisten, in den Bauplan `b` gesetzt. */
export function schildBrett(b: Bau, o: Standort): void {
  const { breite, hoehe, tiefe } = SCHILD;
  b.an({ x: o.x, y: o.y, z: o.z, ry: o.yaw }, () => {
    b.brett("holz", "#665740", [0, 0, tiefe / 2], [breite, hoehe, tiefe]);
    for (const s of [-1, 1]) {
      const x = s * (breite / 2 - 0.1);
      b.brett("holz", "#594b39", [x, 0, 0.012], [0.07, hoehe + 0.04, 0.03]);
    }
  });
}

/** Schriftflächen aller Schilder: ein Mesh, ein Material, eine Textur. */
export function baueSchriften(
  scene: Scene,
  schilder: readonly { def: SchildDef; ort: Standort }[],
  gruppe: number,
): { mesh: Mesh; dispose: () => void } {
  const zeilen = [
    ...new Set(schilder.map(({ def }) => `${def.text}|${def.pfeil}`)),
  ];
  const tex = new DynamicTexture(
    "schilder",
    { width: ZEILE.breite, height: ZEILE.hoehe * zeilen.length },
    scene,
    true,
  );
  tex.anisotropicFilteringLevel = 8;
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  // Verwittertes, ungestrichenes Holz mit matten Farbresten der Schrift.
  ctx.fillStyle = "#665740";
  ctx.fillRect(0, 0, ZEILE.breite, ZEILE.hoehe * zeilen.length);
  for (let i = 0; i < 60 * zeilen.length; i += 1) {
    ctx.fillStyle = streu(i) < 0.5 ? "#75634c" : "#514535";
    ctx.fillRect(
      streu(i + 0.3) * ZEILE.breite,
      streu(i + 0.6) * ZEILE.hoehe * zeilen.length,
      60 + 180 * streu(i + 0.8),
      1 + 2 * streu(i + 0.9),
    );
  }
  ctx.fillStyle = "#b5aa90";
  zeilen.forEach((z, i) => {
    const [text, pfeil] = z.split("|") as [string, string];
    const y = (i + 0.5) * ZEILE.hoehe;
    const links = pfeil === "links";
    const spitze = links ? 30 : ZEILE.breite - 30;
    const zurueck = links ? 1 : -1;
    ctx.beginPath?.();
    ctx.moveTo?.(spitze, y);
    ctx.lineTo?.(spitze + zurueck * 31, y - 21);
    ctx.lineTo?.(spitze + zurueck * 31, y - 6);
    ctx.lineTo?.(spitze + zurueck * 64, y - 6);
    ctx.lineTo?.(spitze + zurueck * 64, y + 6);
    ctx.lineTo?.(spitze + zurueck * 31, y + 6);
    ctx.lineTo?.(spitze + zurueck * 31, y + 21);
    ctx.fill?.();
    tex.drawText(
      text,
      links ? 118 : 30,
      y + 21,
      "600 58px 'Arial Narrow', Arial, sans-serif",
      "#b5aa90",
      null,
      true,
      false,
    );
  });
  tex.update(true);

  const p: number[] = [];
  const n: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (const { def, ort } of schilder) {
    const zeile = zeilen.indexOf(`${def.text}|${def.pfeil}`);
    const sin = Math.sin(ort.yaw);
    const cos = Math.cos(ort.yaw);
    const vor = SCHILD.tiefe + VOR_DEM_BRETT;
    const start = p.length / 3;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      // Von vorn gesehen liegt links bei +x des Bretts.
      const quer = (0.5 - u) * (SCHILD.breite - 0.04);
      p.push(
        ort.x + quer * cos + vor * sin,
        ort.y + (v - 0.5) * (SCHILD.hoehe - 0.03),
        ort.z - quer * sin + vor * cos,
      );
      n.push(sin, 0, cos);
      uv.push(u, 1 - (zeile + 1 - v) / zeilen.length);
    }
    idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  const daten = new VertexData();
  daten.positions = p;
  daten.normals = n;
  daten.uvs = uv;
  daten.indices = idx;
  const mesh = new Mesh("schilder_schrift", scene);
  daten.applyToMesh(mesh);
  const mat = new StandardMaterial("schilder_schrift", scene);
  mat.diffuseTexture = tex;
  mat.emissiveColor = new Color3(0.115, 0.105, 0.09);
  mat.specularColor = Color3.Black();
  mat.backFaceCulling = false;
  mesh.material = mat;
  mesh.isPickable = false;
  mesh.renderingGroupId = gruppe;
  mesh.freezeWorldMatrix();
  return {
    mesh,
    dispose() {
      mesh.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
