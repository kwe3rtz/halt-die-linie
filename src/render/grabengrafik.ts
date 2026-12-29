// HL-42: ausschließlich Form und Textur der vorhandenen Level-Geometrie.
import {
  Color3,
  Mesh,
  MeshBuilder,
  Texture,
  VertexBuffer,
  Vector3,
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
  | "wellblech"
  | "metall";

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

/** Reproduzierbare optische Variation, ohne Einfluss auf den Sim-Zufall. */
export function muster(x: number, y: number, z: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

export function faerbeMesh(mesh: Mesh, ton: number): void {
  const farben: number[] = [];
  for (let i = 0; i < mesh.getTotalVertices(); i++) {
    farben.push(ton, ton * 0.99, ton * 0.97, 1);
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, farben);
}

/** Erdfläche als Netz statt flacher Box. Großräumige Unregelmäßigkeit,
 * mit einer zweiten kleinen Welle gegen die regelmäßigen Kachelmuster.
 * Die Verformung bleibt wenige Zentimeter um die vorhandene Kollision.
 * `erde(p)` sagt, ob ein Punkt in einem anderen Erdblock liegt (HL-50): An
 * solchen Berührflächen bleibt die Kante, wo sie ist (keine Fuge zwischen zwei
 * Blöcken), und ganz verdeckte Stücke entfallen. */
export function baueErdwand(
  name: string,
  size: Vec3,
  mitte: Vec3,
  scene: Scene,
  kachel: number,
  erde: (p: Vec3) => boolean = () => false,
): Mesh {
  const positionen: number[] = [];
  const uvs: number[] = [];
  const indizes: number[] = [];
  const farben: number[] = [];
  const achsen = ["x", "y", "z"] as const;
  /** Liegt das Viereck samt Rand ganz an einem anderen Erdblock an? */
  const verdeckt = (
    ecken: readonly number[],
    n: "x" | "z",
    seite: number,
  ): boolean => {
    const quer = n === "x" ? "z" : "x";
    return ecken.every((k) =>
      [-0.15, 0.15].every((rand) => {
        const p = {
          x: positionen[k * 3]! + mitte.x,
          y:
            Math.min(positionen[k * 3 + 1]! + mitte.y, halb.y + mitte.y) - 0.02,
          z: positionen[k * 3 + 2]! + mitte.z,
        };
        p[n] = mitte[n] + seite * (halb[n] + 0.05);
        p[quer] += rand;
        return erde({ ...p, y: Math.max(p.y, mitte.y - halb.y + 0.02) });
      }),
    );
  };
  const halb = { x: size.x / 2, y: size.y / 2, z: size.z / 2 };
  for (let achse = 0; achse < 3; achse++) {
    const n = achsen[achse]!;
    const u = achsen[(achse + 1) % 3]!;
    const v = achsen[(achse + 2) % 3]!;
    const nU = Math.max(2, Math.min(140, Math.ceil(size[u] / 0.42)));
    const nV = Math.max(2, Math.min(140, Math.ceil(size[v] / 0.42)));
    for (const seite of [-1, 1]) {
      const basis = positionen.length / 3;
      for (let j = 0; j <= nV; j++) {
        for (let i = 0; i <= nU; i++) {
          const p = { x: 0, y: 0, z: 0 };
          p[n] = halb[n] * seite;
          p[u] = (i / nU - 0.5) * size[u];
          p[v] = (j / nV - 0.5) * size[v];
          const welt = { x: p.x + mitte.x, y: p.y + mitte.y, z: p.z + mitte.z };
          const gross = Math.sin(welt.x * 2.45 + welt.z * 1.9 + welt.y * 1.5);
          const klein = Math.cos(welt.x * 5.3 - welt.z * 3.9 + welt.y * 4.1);
          // Gemeinsame Ecken/Flächenränder erhalten dieselben Verschiebungen.
          for (const a of achsen) {
            if (Math.abs(Math.abs(p[a]) - halb[a]) < 1e-6) {
              const richtung = Math.sign(p[a]);
              // Knapp unter der Oberkante gemessen: Ein gleich hoher Nachbar
              // schließt bündig an.
              const daneben = {
                ...welt,
                y: Math.min(welt.y, mitte.y + halb.y - 0.02),
              };
              daneben[a] += richtung * 0.05;
              if (a !== "y" && erde(daneben)) continue;
              // An freiliegenden Wänden läuft Erde am Fuß unregelmäßig
              // aus. Die Kollider und der freie Laufweg bleiben unverändert.
              const fuss =
                a === "y"
                  ? 0
                  : Math.max(0, 1 - (welt.y - (mitte.y - halb.y)) / 0.85);
              const faktor = a === "y" ? 0.045 : 0.07;
              const boeschung = fuss * (0.025 + 0.025 * gross);
              const tiefe = a === "y" && richtung < 0 ? 0 : faktor;
              const relief = tiefe * (gross * 0.7 + klein * 0.3) + boeschung;
              // Die Vorderseite der Bohlen liegt 5 cm vor der Box. Das
              // Erdrelief darf dort nicht durch die Holzfläche stoßen.
              p[a] += richtung * (a === "y" ? relief : Math.min(0.035, relief));
            }
          }
          positionen.push(p.x, p.y, p.z);
          uvs.push(
            (welt[u] +
              gross * 0.14 +
              Math.sin(welt[u] * 0.59 + welt[v] * 0.41) * 0.37) /
              kachel,
            (welt[v] +
              klein * 0.11 +
              Math.cos(welt[v] * 0.51 - welt[u] * 0.37) * 0.29) /
              kachel,
          );
          const ton =
            0.87 +
            gross * 0.065 +
            klein * 0.035 +
            muster(welt.x, welt.y, welt.z) * 0.1;
          farben.push(ton, ton * 0.99, ton * 0.97, 1);
        }
      }
      for (let j = 0; j < nV; j++) {
        for (let i = 0; i < nU; i++) {
          const a = basis + j * (nU + 1) + i;
          const b = a + 1;
          const c = a + nU + 1;
          const d = c + 1;
          if (n !== "y" && verdeckt([a, b, c, d], n, seite)) continue;
          if (seite > 0) indizes.push(a, c, b, b, c, d);
          else indizes.push(a, b, c, b, d, c);
        }
      }
    }
  }
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  const normalen: number[] = [];
  VertexData.ComputeNormals(positionen, indizes, normalen);
  data.positions = positionen;
  data.indices = indizes;
  data.normals = normalen;
  data.uvs = uvs;
  data.colors = farben;
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  return mesh;
}

/** Sanfte, ortsfeste Bodenwellen: größere Dellen statt Zufall pro Frame. */
function bodenWelle(x: number, z: number): number {
  return (
    0.55 * Math.sin(x * 1.4 + z * 0.89) +
    0.3 * Math.cos(x * 2.73 - z * 1.92) +
    0.15 * Math.sin(x * 4.1 + z * 3.8)
  );
}

/** Sichtbare Schlammschicht unter dem Laufrost. Nur eine dünne, statische
 * Oberfläche über der unveränderten Sohle; die Ränder schließen bündig an.
 * Tiefere Stellen bekommen dunkleren nassen Erdton. Keine Einzelobjekte
 * für Pfützen und keine zusätzliche Materialgruppe. */
export function baueSchlamm(
  name: string,
  size: Vec3,
  mitte: Vec3,
  scene: Scene,
): Mesh {
  const nx = Math.max(2, Math.min(64, Math.ceil(size.x / 0.6)));
  const nz = Math.max(2, Math.min(64, Math.ceil(size.z / 0.6)));
  const positionen: number[] = [];
  const uvs: number[] = [];
  const farben: number[] = [];
  const indizes: number[] = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * size.x;
      const z = (j / nz - 0.5) * size.z;
      const wx = x + mitte.x;
      const wz = z + mitte.z;
      const welle = bodenWelle(wx, wz);
      const rand = Math.min(
        1,
        (size.x / 2 - Math.abs(x)) / 0.6,
        (size.z / 2 - Math.abs(z)) / 0.6,
      );
      const relief = (0.025 + 0.024 * welle) * rand;
      positionen.push(x, -size.y / 2 + 0.006 + relief, z);
      uvs.push((wx + welle * 0.17) / 1.8, (wz + welle * 0.13) / 1.8);
      const ton = 0.73 + 0.24 * welle + 0.05 * muster(wx, mitte.y, wz);
      farben.push(ton, ton * 0.96, ton * 0.89, 1);
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      indizes.push(a, b, c, b, d, c);
    }
  }
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  const normalen: number[] = [];
  VertexData.ComputeNormals(positionen, indizes, normalen);
  data.positions = positionen;
  data.indices = indizes;
  data.normals = normalen;
  data.uvs = uvs;
  data.colors = farben;
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  return mesh;
}

/** Einzelne Bohlen quer zur Laufrichtung. Kurze Abschnitte, wechselnde
 * Fugen, einige fehlende Stücke, Höhen nur optisch wenige Zentimeter. */
export function laufrostBretter(size: Vec3, mitte: Vec3): LevelBox[] {
  const entlangX = size.x >= size.z;
  const lang = entlangX ? "x" : "z";
  const quer = entlangX ? "z" : "x";
  const laenge = size[lang];
  const breite = size[quer];
  const reihen = Math.max(1, Math.ceil(laenge / 0.23));
  const abschnitte = Math.max(1, Math.ceil(breite / 1.65));
  const raster = laenge / reihen;
  const out: LevelBox[] = [];
  for (let r = 0; r < reihen; r++) {
    const zufall = (i: number) =>
      muster(mitte.x + r * 0.37, mitte.z + i * 0.71, mitte.y + i);
    let links = -breite / 2;
    for (let i = 0; i < abschnitte; i++) {
      const rechts =
        i === abschnitte - 1
          ? breite / 2
          : -breite / 2 +
            (breite * (i + 1)) / abschnitte +
            (zufall(i) - 0.5) * (breite / abschnitte) * 0.35;
      const luecke = Math.min(0.075, (rechts - links) * 0.1);
      const b = rechts - links - luecke;
      const d = raster * (0.76 + zufall(i + 15) * 0.18);
      const center = {
        x: 0,
        y: 0,
        z: 0,
        [lang]: -laenge / 2 + raster * (r + 0.5),
        [quer]: (links + rechts) / 2,
      };
      center.y =
        bodenWelle(mitte.x + center.x, mitte.z + center.z) * 0.019 +
        (zufall(i + 30) - 0.5) * 0.022;
      const mass = { x: 0, y: 0.055, z: 0, [lang]: d, [quer]: b };
      if (zufall(i + 45) > 0.055 || reihen < 5)
        out.push({ center, size: mass });
      links = rechts;
    }
  }
  return out;
}

/** Innenbereiche der sechs Bretter der vorhandenen Textur, ohne gemalte Fugen. */
const BRETT_STREIFEN = [
  [0.02, 0.154],
  [0.2, 0.345],
  [0.39, 0.515],
  [0.56, 0.68],
  [0.73, 0.85],
  [0.9, 0.985],
] as const;

export function istWandbohle(box: LevelBox): boolean {
  return (
    box.oberflaeche === "holz" &&
    box.nurRender === true &&
    box.size.y <= 0.3 &&
    Math.min(box.size.x, box.size.z) <= 0.061 &&
    Math.max(box.size.x, box.size.z) >= 0.15
  );
}

/** Holzmaserung längs jeder echten Wandbohle, an Feldgrenzen durchgehend.
 * Die Samen hängen von der Bohlenhöhe und Wandebene ab, nicht vom Boxindex. */
export function baueWandbohle(
  name: string,
  size: Vec3,
  mitte: Vec3,
  scene: Scene,
): Mesh {
  const mesh = baueTexturBox(name, size, 1, scene);
  const entlangX = size.x >= size.z;
  const lang = entlangX ? 0 : 2;
  const tief = entlangX ? 2 : 0;
  const q = entlangX ? size.z : size.x;
  const weltLang = entlangX ? mitte.x : mitte.z;
  const zufall = muster(
    entlangX ? 0 : mitte.x,
    mitte.y,
    entlangX ? mitte.z : 0,
  );
  const [u0, u1] = BRETT_STREIFEN[Math.floor(zufall * BRETT_STREIFEN.length)]!;
  const p = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const n = mesh.getVerticesData(VertexBuffer.NormalKind)!;
  const uv: number[] = [];
  for (let k = 0; k < p.length; k += 3) {
    const quer =
      Math.abs(n[k + 1]!) > 0.5 ? p[k + tief]! / q : p[k + 1]! / size.y;
    const laengs =
      Math.abs(n[k + lang]!) > 0.5
        ? p[k + tief]! / 1.15
        : (p[k + lang]! + weltLang) / 1.15;
    uv.push(
      u0 + (u1 - u0) * Math.max(0, Math.min(1, quer + 0.5)),
      laengs + zufall * 2.7,
    );
  }
  mesh.setVerticesData(VertexBuffer.UVKind, uv);
  faerbeMesh(mesh, 0.79 + zufall * 0.17);
  return mesh;
}

export function baueLaufrost(
  name: string,
  size: Vec3,
  mitte: Vec3,
  scene: Scene,
): Mesh {
  const bretter = laufrostBretter(size, mitte).map((b, i) => {
    const mesh = baueTexturBox(name + "_" + i, b.size, 0.85, scene, "rost", {
      x: mitte.x + b.center.x,
      y: mitte.y,
      z: mitte.z + b.center.z,
    });
    const zufall = muster(mitte.x + b.center.x, mitte.y, mitte.z + b.center.z);
    // Die vorhandene Bretter-Textur enthält mehrere senkrechte Bretter.
    // Pro echter Bohle nur das Innere EINES Textur-Bretts abtasten, damit
    // keine aufgemalten Fugen oder Querstege auf der neuen Geometrie bleiben.
    const [u0, u1] =
      BRETT_STREIFEN[Math.floor(zufall * BRETT_STREIFEN.length)]!;
    const p = mesh.getVerticesData(VertexBuffer.PositionKind)!;
    const n = mesh.getVerticesData(VertexBuffer.NormalKind)!;
    const kurz = b.size.x > b.size.z ? 2 : 0;
    const lang = kurz === 0 ? 2 : 0;
    const kurzeSeite = kurz === 0 ? b.size.x : b.size.z;
    const uv: number[] = [];
    for (let k = 0; k < p.length; k += 3) {
      const quer =
        Math.abs(n[k + kurz]!) > 0.5
          ? p[k + 1]! / b.size.y
          : p[k + kurz]! / kurzeSeite;
      const laengs =
        Math.abs(n[k + lang]!) > 0.5 ? p[k + 1]! / 0.8 : p[k + lang]! / 1.15;
      uv.push(
        u0 + (u1 - u0) * Math.max(0, Math.min(1, quer + 0.5)),
        laengs + zufall * 2.7,
      );
    }
    mesh.setVerticesData(VertexBuffer.UVKind, uv);
    faerbeMesh(mesh, 0.66 + zufall * 0.34);
    mesh.position.set(b.center.x, b.center.y, b.center.z);
    // Ein paar Bretter stehen leicht schief oder liegen tiefer im Schlamm.
    mesh.rotation.x = (zufall - 0.5) * 0.037;
    mesh.rotation.z = (muster(b.center.x, 3.1, b.center.z) - 0.5) * 0.037;
    return mesh;
  });
  const mesh = Mesh.MergeMeshes(bretter, true, true)!;
  mesh.name = name;
  return mesh;
}

/** Runde Stoffkissen, etwas kantiger als eine Kugel. Die alte Oberkante bleibt. */
function baueSack(name: string, size: Vec3, scene: Scene, segments = 6): Mesh {
  const mesh = MeshBuilder.CreateSphere(name, { segments, diameter: 2 }, scene);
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

/** Länge eines Sacks im Verband (m). */
const SACK_LAENGE = 0.52;

/** Drei Lagen im Verband (HL-51): Jeder Sack der mittleren Lage liegt über der
 * Fuge der beiden darunter, die unteren stehen weiter vor. Unter derselben
 * Oberkante, ein schaltbares Mesh je Brüstungsblock wie bisher. */
export function baueSackStapel(
  name: string,
  size: Vec3,
  scene: Scene,
  saat: number,
): Mesh {
  const laengs = size.x >= size.z ? "x" : "z";
  const quer = laengs === "x" ? "z" : "x";
  const saecke: Mesh[] = [];
  const hoehe = size.y * 0.62;
  const ganze = Math.max(1, Math.round(size[laengs] / SACK_LAENGE));
  const teilung = size[laengs] / ganze;
  for (let lage = 0; lage < 3; lage++) {
    // Mittlere Lage um einen halben Sack versetzt, an den Enden halbe Säcke.
    const versetzt = lage === 1 && ganze > 1;
    const fugen = Array.from(
      { length: ganze + (versetzt ? 2 : 1) },
      (_, i) =>
        -size[laengs] / 2 +
        teilung * Math.max(0, Math.min(ganze, versetzt ? i - 0.5 : i)),
    );
    for (let i = 0; i + 1 < fugen.length; i++) {
      const w = muster(saat, lage, i);
      const links = fugen[i]!;
      const rechts = fugen[i + 1]!;
      const h = hoehe * (0.86 + 0.14 * w);
      const sack = baueSack(
        name + "_" + lage + "_" + i,
        {
          ...size,
          [laengs]: (rechts - links) * 0.99,
          [quer]: size[quer] * (0.93 + lage * 0.14),
          y: h,
        },
        scene,
        4,
      );
      sack.position[laengs] = (links + rechts) / 2;
      sack.position[quer] = (w - 0.5) * 0.055;
      sack.position.y = size.y / 2 - h / 2 - lage * hoehe * 0.86 - w * 0.015;
      faerbeMesh(sack, 0.69 + w * 0.31);
      // Verschiedene UV-Positionen, nicht jeder Sack hat den gleichen Fleck.
      const uv = sack.getVerticesData(VertexBuffer.UVKind)!;
      for (let j = 0; j < uv.length; j++)
        uv[j] = uv[j]! + w * (j % 2 === 0 ? 0.7 : 0.3);
      sack.setVerticesData(VertexBuffer.UVKind, uv);
      saecke.push(sack);
    }
  }
  const mesh = Mesh.MergeMeshes(saecke, true, true)!;
  mesh.name = name;
  mesh.isPickable = false;
  return mesh;
}

/** Heruntergerissene Säcke eines Brüstungsblocks (HL-51), Ursprung an der
 * Innenkante der Brustwehr in Kronenhöhe: zwei liegen innen auf dem Feuertritt,
 * einer ist nach draußen gerutscht. `feld` zeigt zur Feindseite (±1 auf z). */
export function baueSackTruemmer(
  name: string,
  opt: {
    breite: number;
    /** Höhe über dem Feuertritt bzw. über dem Feld, Dicke der Brustwehr. */
    innenTief: number;
    aussenTief: number;
    dicke: number;
    feld: number;
  },
  scene: Scene,
  saat: number,
): Mesh {
  const { breite, innenTief, aussenTief, dicke, feld } = opt;
  const hoehe = 0.19;
  const lage = (i: number) => muster(saat, 7.3, i);
  // Der zweite liegt neben dem ersten oder lehnt schräg an ihm: das eine Ende
  // auf dem Sack, das andere am Boden.
  const seite = lage(3) > 0.5 ? 1 : -1;
  const lehnt = lage(1) > 0.4;
  const ersterX = -seite * breite * (0.12 + 0.12 * lage(0));
  const orte = [
    { x: ersterX, hoch: 0.44, kipp: (lage(0) - 0.5) * 0.12 },
    lehnt
      ? { x: ersterX + seite * 0.33, hoch: 0.7, kipp: -seite * 0.34 }
      : { x: ersterX + seite * 0.56, hoch: 0.44, kipp: 0 },
    { x: breite * (lage(2) - 0.5), hoch: 0.44, kipp: (lage(2) - 0.5) * 0.24 },
  ];
  const saecke = orte.map(({ x, hoch, kipp }, i) => {
    const w = lage(i);
    const sack = baueSack(
      `${name}_${i}`,
      { x: 0.5, y: hoehe, z: 0.32 },
      scene,
      4,
    );
    const innen = i < 2;
    sack.position.set(
      x,
      -(innen ? innenTief : aussenTief) + hoehe * hoch,
      feld * (innen ? -0.21 : dicke + 0.27 + w * 0.2),
    );
    // Innen fast längs an der Wand, dort steht der Spieler; draußen kreuz und quer.
    sack.rotation.set(0, (w - 0.5) * (innen ? 0.6 : 2.4), kipp);
    faerbeMesh(sack, 0.55 + w * 0.3);
    return sack;
  });
  const mesh = Mesh.MergeMeshes(saecke, true, true)!;
  mesh.name = name;
  mesh.isPickable = false;
  return mesh;
}

/** Rostiger Draht als feine Röhren mit unregelmäßiger Durchbiegung und
 * kurzen Stacheln. Alles pro Nische in einem Mesh zusammengefasst. */
export function baueDraht(
  name: string,
  linien: Vector3[][],
  scene: Scene,
): Mesh {
  const teile: Mesh[] = [];
  const rohr = (path: Vector3[], radius: number) => {
    teile.push(
      MeshBuilder.CreateTube(name, { path, radius, tessellation: 4 }, scene),
    );
  };
  for (const linie of linien) {
    for (let i = 1; i < linie.length; i++) {
      const a = linie[i - 1]!,
        b = linie[i]!;
      const laenge = Vector3.Distance(a, b);
      if (laenge < 0.002) continue;
      const mitte = Vector3.Lerp(a, b, 0.5);
      mitte.y -= Math.min(0.09, laenge * 0.042);
      rohr([a, mitte, b], 0.009);
      const stacheln = Math.max(1, Math.floor(laenge / 0.43));
      for (let j = 0; j < stacheln; j++) {
        const t = (j + 0.5) / stacheln;
        const punkt =
          t < 0.5
            ? Vector3.Lerp(a, mitte, t * 2)
            : Vector3.Lerp(mitte, b, t * 2 - 1);
        const seite = j % 2 === 0 ? 1 : -1;
        const delta = new Vector3(0.025, seite * 0.045, 0.034);
        rohr([punkt.subtract(delta), punkt.add(delta)], 0.006);
      }
    }
  }
  const mesh = Mesh.MergeMeshes(teile, true, true)!;
  mesh.name = name;
  mesh.isPickable = false;
  return mesh;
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
