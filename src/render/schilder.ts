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
export const SCHILD = { breite: 1.24, hoehe: 0.27, tiefe: 0.045, mitte: 1.62 };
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
    b.brett("holz", "#8a7350", [0, 0, tiefe / 2], [breite, hoehe, tiefe]);
    for (const s of [-1, 1]) {
      const x = s * (breite / 2 - 0.1);
      b.brett("holz", "#5b4a33", [x, 0, 0.012], [0.07, hoehe + 0.1, 0.03]);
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
  // Dunkel gestrichenes Holz mit ein paar Fasern; darauf helle Schrift.
  ctx.fillStyle = "#2b2219";
  ctx.fillRect(0, 0, ZEILE.breite, ZEILE.hoehe * zeilen.length);
  for (let i = 0; i < 60 * zeilen.length; i += 1) {
    ctx.fillStyle = streu(i) < 0.5 ? "#33291d" : "#231b13";
    ctx.fillRect(
      streu(i + 0.3) * ZEILE.breite,
      streu(i + 0.6) * ZEILE.hoehe * zeilen.length,
      60 + 180 * streu(i + 0.8),
      1 + 2 * streu(i + 0.9),
    );
  }
  ctx.fillStyle = "#e9dfc2";
  zeilen.forEach((z, i) => {
    const [text, pfeil] = z.split("|") as [string, string];
    const y = (i + 0.5) * ZEILE.hoehe;
    const links = pfeil === "links";
    const spitze = links ? 26 : ZEILE.breite - 26;
    const zurueck = links ? 1 : -1;
    ctx.beginPath?.();
    ctx.moveTo?.(spitze, y);
    ctx.lineTo?.(spitze + zurueck * 42, y - 32);
    ctx.lineTo?.(spitze + zurueck * 42, y - 11);
    ctx.lineTo?.(spitze + zurueck * 88, y - 11);
    ctx.lineTo?.(spitze + zurueck * 88, y + 11);
    ctx.lineTo?.(spitze + zurueck * 42, y + 11);
    ctx.lineTo?.(spitze + zurueck * 42, y + 32);
    ctx.fill?.();
    tex.drawText(
      text,
      links ? 136 : 30,
      y + 25,
      "bold 70px 'Arial Narrow', Arial, sans-serif",
      "#e9dfc2",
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
  mat.emissiveColor = new Color3(0.42, 0.4, 0.34);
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
