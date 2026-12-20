// HL-42: ausschließlich Form und Textur der vorhandenen Level-Geometrie.
import {
  Color3,
  Mesh,
  MeshBuilder,
  Texture,
  VertexBuffer,
  VertexData,
  type Scene,
  type StandardMaterial,
} from "@babylonjs/core";
import type { LevelBox } from "../sim/collision";
import type { Vec3 } from "../sim/math";
import type { ZonenId } from "../sim/sektor";

export type GrabenTextur =
  | "erde"
  | "bretter"
  | "balken"
  | "laufrost"
  | "sandsack"
  | "niemandsland"
  | "pfahl"
  | "wellblech";

/** Eine gemeinsame Textur pro Material, wiederholt und mit Mipmaps. */
export function texturiere(
  mat: StandardMaterial,
  datei: GrabenTextur,
  ton: readonly [number, number, number],
): void {
  const tex = new Texture(`assets/texturen/${datei}.webp`, mat.getScene());
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 4;
  mat.diffuseTexture = tex;
  mat.diffuseColor = new Color3(...ton);
  // Die Texturen sind schon dunkel; schwaches Eigenlicht lässt die Struktur
  // auch zwischen den Laternen sichtbar, ohne den Nachtkontrast zu verlieren.
  mat.emissiveColor = new Color3(0.035, 0.032, 0.028);
}

/** UVs in Metern, je Quaderfläche aus ihren beiden Tangentialachsen. */
export function baueTexturBox(
  name: string,
  size: Vec3,
  kachel: number,
  scene: Scene,
  richtung: "erde" | "bretter" | "rost" = "erde",
  mitte: Vec3 = { x: 0, y: 0, z: 0 },
): Mesh {
  const mesh = MeshBuilder.CreateBox(
    name,
    { width: size.x, height: size.y, depth: size.z },
    scene,
  );
  const p = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const n = mesh.getVerticesData(VertexBuffer.NormalKind)!;
  const uv: number[] = [];
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i]! + mitte.x;
    const y = p[i + 1]! + mitte.y;
    const z = p[i + 2]! + mitte.z;
    let u: number, v: number;
    if (Math.abs(n[i + 1]!) > 0.5) {
      u = x;
      v = z;
      if (richtung === "rost" && size.x > size.z) [u, v] = [v, u];
    } else {
      u = Math.abs(n[i]!) > 0.5 ? z : x;
      v = y;
      // Maserung der länglichen Bohlen läuft entlang ihrer langen Achse.
      if (richtung === "bretter" && Math.max(size.x, size.z) > size.y)
        [u, v] = [v, u];
    }
    uv.push(u / kachel, v / kachel);
  }
  mesh.setVerticesData(VertexBuffer.UVKind, uv);
  mesh.isPickable = false;
  return mesh;
}

/** Runde Stoffkissen, etwas kantiger als eine Kugel. Die alte Oberkante bleibt. */
function baueSack(name: string, size: Vec3, scene: Scene): Mesh {
  const mesh = MeshBuilder.CreateSphere(
    name,
    { segments: 6, diameter: 2 },
    scene,
  );
  const p = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const n: number[] = [];
  const rund = (v: number, mass: number) =>
    (Math.sign(v) * Math.pow(Math.abs(v), 0.63) * mass) / 2;
  for (let i = 0; i < p.length; i += 3) {
    p[i] = rund(p[i]!, size.x);
    p[i + 1] = rund(p[i + 1]!, size.y);
    p[i + 2] = rund(p[i + 2]!, size.z);
  }
  VertexData.ComputeNormals(p, mesh.getIndices()!, n);
  mesh.setVerticesData(VertexBuffer.PositionKind, p);
  mesh.setVerticesData(VertexBuffer.NormalKind, n);
  mesh.refreshBoundingInfo();
  mesh.isPickable = false;
  return mesh;
}

/** Eine Lage bleibt ein Mesh (auch bei mehreren Säcken), damit das Flicken
 * und der Schaden weiterhin genau dieselbe Lage ein-/ausblenden. */
export function baueSackReihe(name: string, size: Vec3, scene: Scene): Mesh {
  const entlangX = size.x >= size.z;
  const laenge = entlangX ? size.x : size.z;
  const anzahl = Math.max(1, Math.round(laenge / 0.53));
  const breite = laenge / anzahl;
  const saecke = Array.from({ length: anzahl }, (_, i) => {
    const l = breite - (anzahl > 1 ? 0.025 : 0);
    const sack = baueSack(
      `${name}_${i}`,
      entlangX ? { ...size, x: l } : { ...size, z: l },
      scene,
    );
    const ort = -laenge / 2 + breite * (i + 0.5);
    if (entlangX) sack.position.x = ort;
    else sack.position.z = ort;
    return sack;
  });
  const gruppe =
    saecke.length === 1 ? saecke[0]! : Mesh.MergeMeshes(saecke, true, true)!;
  gruppe.name = name;
  gruppe.isPickable = false;
  return gruppe;
}

export function istStrebe(box: LevelBox): boolean {
  return (
    box.oberflaeche === "holz" &&
    box.nurRender === true &&
    box.size.y > 2 * Math.max(box.size.x, box.size.z)
  );
}

/** Bereits vorhandene, übersteigbare kleine Deckungen im Vorfeld. */
export function istTrichter(box: LevelBox, zone: ZonenId | null): boolean {
  const { size, center } = box;
  const top = center.y + size.y / 2;
  return (
    zone === "niemandsland" &&
    !box.oberflaeche &&
    !box.tag &&
    !box.unsichtbar &&
    top > 0.05 &&
    top <= 0.45 &&
    Math.min(size.x, size.z) >= 2 &&
    Math.max(size.x, size.z) <= 6
  );
}

/** Gezackter niedriger Trichterrand, innerhalb der alten Quadergrenzen. */
export function trichterForm(size: Vec3) {
  const ecken = 12;
  // Mitte, Innenhang, Rand, Außenhang. Die Sohle liegt nur optisch tiefer.
  const positions = [0, -size.y * 0.04, 0];
  const uvs = [0, 0];
  const indices: number[] = [];
  for (const [radius, hoehe] of [
    [0.35, -0.02],
    [0.72, 0.5],
    [1, -0.12],
  ] as const) {
    for (let i = 0; i < ecken; i++) {
      const a = (i / ecken) * Math.PI * 2;
      const d = 0.92 + 0.08 * Math.cos(i * 2.4);
      const x = (Math.cos(a) * size.x * radius * d) / 2;
      const z = (Math.sin(a) * size.z * radius * d) / 2;
      positions.push(x, hoehe * size.y, z);
      uvs.push(x / 2.5, z / 2.5);
    }
  }
  for (let i = 0; i < ecken; i++) {
    const j = (i + 1) % ecken;
    indices.push(0, 1 + i, 1 + j);
    for (let k = 0; k < 2; k++) {
      const a = 1 + k * ecken + i;
      const b = 1 + k * ecken + j;
      indices.push(a, a + ecken, b, b, a + ecken, b + ecken);
    }
  }
  return { positions, indices, uvs };
}

export function baueTrichter(name: string, size: Vec3, scene: Scene): Mesh {
  const mesh = new Mesh(name, scene);
  const form = trichterForm(size);
  const data = new VertexData();
  data.positions = form.positions;
  data.indices = form.indices;
  data.uvs = form.uvs;
  const normals: number[] = [];
  VertexData.ComputeNormals(form.positions, form.indices, normals);
  data.normals = normals;
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  return mesh;
}
