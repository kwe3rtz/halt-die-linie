// HL-83: Waffenbilder fürs HUD, gerechnet aus den 3D-Modellen
// des Spiels (HL-61, HL-71b, HL-72). So sieht jede Waffe im Bild aus wie in der
// Hand. Neu erzeugen, wenn sich ein Modell ändert: `npm run assets:waffenbilder`.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import {
  Matrix,
  NullEngine,
  Scene,
  TransformNode,
  Vector3,
  VertexBuffer,
  type AbstractMesh,
} from "@babylonjs/core";
import { enfeldMk3, karabinerM98, webbleyMk6 } from "../src/data/neue-waffen";
import {
  faeuste,
  grabendolch,
  grabenkeule,
  grabenspaten,
  langgewehrM98,
  pistoleP08,
  scharfspaten,
} from "../src/data/waffen";
import { baueWaffen } from "../src/render/waffenmodelle";

const ZIEL = "public/assets/icons/waffen";
/** Bildgröße in Pixeln; im Unterstand etwa halb so groß, im HUD kleiner. */
const BREITE = 416;
const HOEHE = 144;
const RAND = 6;
/** Überabtastung für weiche Kanten. */
const FEIN = 3;
/** Papierton der Oberfläche. */
const TON = [236, 223, 188] as const;
/** Helligkeit je Material: Stahl hell, Holz dunkler, damit man Teile trennt. */
const HELL: Readonly<Record<string, number>> = {
  Nussbaum: 0.5,
  Griffschalen: 0.42,
  Brünierung: 0.88,
  Blankstahl: 1,
  Kornstahl: 1,
  Eisen: 0.7,
  Messing: 0.8,
  Haut: 0.9,
};

type Dreieck = { p: [number, number, number][]; hell: number };

const engine = new NullEngine();
const scene = new Scene(engine);
const m = baueWaffen(scene, new TransformNode("kamera", scene), 0);

/** Schusswaffe von rechts (Lauf nach rechts) bzw. Nahkampf liegend. */
type Lage = "lauf" | "liegend" | "stehend";
function dreiecke(knoten: TransformNode, lage: Lage, haut: boolean): Dreieck[] {
  knoten.position.setAll(0);
  knoten.rotation.setAll(0);
  knoten.setEnabled(true);
  knoten.computeWorldMatrix(true);
  const aus: Dreieck[] = [];
  const innen = (mesh: AbstractMesh) => {
    for (let n = mesh.parent; n && n !== knoten; n = n.parent)
      if (/Ladestreifen/.test(n.name)) return false;
    return true;
  };
  for (const mesh of knoten.getChildMeshes()) {
    const mat = mesh.material?.name ?? "";
    if (!mesh.isEnabled(false) || !innen(mesh)) continue;
    if (mat === "Feldgrau" || (mat === "Haut" && !haut)) continue; // Ärmel nie
    const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
    const idx = mesh.getIndices();
    if (!pos || !idx) continue;
    const w: Matrix = mesh.computeWorldMatrix(true);
    const ecke = (i: number) => {
      const v = Vector3.TransformCoordinates(
        new Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]),
        w,
      );
      // Bild-x, Bild-y (nach oben), Tiefe (größer = näher).
      if (lage === "lauf") return [v.z, v.y, v.x] as [number, number, number];
      if (lage === "liegend")
        return [v.y, v.x, -v.z] as [number, number, number];
      return [v.x, v.y, -v.z] as [number, number, number];
    };
    for (let i = 0; i < idx.length; i += 3) {
      const p = [idx[i], idx[i + 1], idx[i + 2]].map((k) => ecke(k!));
      const [a, b, c] = p as [number, number, number][];
      const u = [b![0] - a![0], b![1] - a![1], b![2] - a![2]];
      const v = [c![0] - a![0], c![1] - a![1], c![2] - a![2]];
      let n = [
        u[1]! * v[2]! - u[2]! * v[1]!,
        u[2]! * v[0]! - u[0]! * v[2]!,
        u[0]! * v[1]! - u[1]! * v[0]!,
      ];
      const l = Math.hypot(...n);
      if (l < 1e-12) continue;
      n = n.map((x) => x / l);
      if (n[2]! < 0) n = n.map((x) => -x); // beidseitig
      const licht = 0.62 + 0.26 * n[2]! + 0.3 * n[1]!;
      aus.push({ p: p as Dreieck["p"], hell: (HELL[mat] ?? 0.8) * licht });
    }
  }
  knoten.setEnabled(false);
  return aus;
}

function masse(d: readonly Dreieck[]) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of d)
    for (const [x, y] of t.p) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  return { x0, y0, x1, y1, b: x1 - x0, h: y1 - y0 };
}

function zeichne(d: readonly Dreieck[], massstab: number): Buffer {
  const B = BREITE * FEIN;
  const H = HOEHE * FEIN;
  const tiefe = new Float32Array(B * H).fill(-Infinity);
  const hell = new Float32Array(B * H);
  const g = masse(d);
  const s = massstab * FEIN;
  const ox = B / 2 - ((g.x0 + g.x1) / 2) * s;
  const oy = H / 2 + ((g.y0 + g.y1) / 2) * s;
  for (const t of d) {
    const [a, b, c] = t.p.map(([x, y, z]) => [ox + x * s, oy - y * s, z]) as [
      number[],
      number[],
      number[],
    ];
    const fl =
      (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!);
    if (Math.abs(fl) < 1e-9) continue;
    const xs = [a[0]!, b[0]!, c[0]!];
    const ys = [a[1]!, b[1]!, c[1]!];
    for (
      let y = Math.max(0, Math.floor(Math.min(...ys)));
      y <= Math.min(H - 1, Math.ceil(Math.max(...ys)));
      y += 1
    )
      for (
        let x = Math.max(0, Math.floor(Math.min(...xs)));
        x <= Math.min(B - 1, Math.ceil(Math.max(...xs)));
        x += 1
      ) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 =
          ((b[0]! - px) * (c[1]! - py) - (b[1]! - py) * (c[0]! - px)) / fl;
        const w1 =
          ((c[0]! - px) * (a[1]! - py) - (c[1]! - py) * (a[0]! - px)) / fl;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * a[2]! + w1 * b[2]! + w2 * c[2]!;
        const i = y * B + x;
        if (z > tiefe[i]!) {
          tiefe[i] = z;
          hell[i] = t.hell;
        }
      }
  }
  // Verkleinern: Deckkraft = Anteil getroffener Unterpunkte.
  const roh = Buffer.alloc(HOEHE * (1 + BREITE * 4));
  for (let y = 0; y < HOEHE; y += 1)
    for (let x = 0; x < BREITE; x += 1) {
      let n = 0;
      let summe = 0;
      for (let j = 0; j < FEIN; j += 1)
        for (let i = 0; i < FEIN; i += 1) {
          const k = (y * FEIN + j) * B + x * FEIN + i;
          if (tiefe[k]! > -Infinity) {
            n += 1;
            summe += hell[k]!;
          }
        }
      const o = y * (1 + BREITE * 4) + 1 + x * 4;
      const l = n ? Math.min(1, summe / n) : 0;
      TON.forEach((f, i) => (roh[o + i] = Math.round(f * l)));
      roh[o + 3] = Math.round((255 * n) / (FEIN * FEIN));
    }
  return png(roh);
}

function png(roh: Buffer): Buffer {
  const crc = (b: Buffer) => {
    let c = ~0;
    for (const x of b) {
      c ^= x;
      for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return ~c >>> 0;
  };
  const block = (art: string, inhalt: Buffer) => {
    const kopf = Buffer.concat([Buffer.from(art), inhalt]);
    const aus = Buffer.alloc(kopf.length + 8);
    aus.writeUInt32BE(inhalt.length, 0);
    kopf.copy(aus, 4);
    aus.writeUInt32BE(crc(kopf), kopf.length + 4);
    return aus;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(BREITE, 0);
  ihdr.writeUInt32BE(HOEHE, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    block("IHDR", ihdr),
    block("IDAT", deflateSync(roh, { level: 9 })),
    block("IEND", Buffer.alloc(0)),
  ]);
}

const knoten = (name: string) =>
  scene.getTransformNodeByName(name) as TransformNode;
/** Je Gruppe ein Maßstab: So bleibt der Karabiner kürzer als das M98. */
const gruppen: { lage: Lage; haut?: boolean; waffen: [string, string][] }[] = [
  {
    lage: "lauf",
    waffen: [
      [langgewehrM98.id, "M98"],
      [enfeldMk3.id, "Enfeld"],
      [karabinerM98.id, "Karabiner"],
    ],
  },
  {
    lage: "lauf",
    waffen: [
      [pistoleP08.id, "P08"],
      [webbleyMk6.id, "Webbley"],
    ],
  },
  {
    lage: "liegend",
    waffen: [
      [grabenspaten.id, "Spaten"],
      [scharfspaten.id, "Geschärfter Spaten"],
      [grabenkeule.id, "Grabenkeule"],
    ],
  },
  { lage: "liegend", waffen: [[grabendolch.id, "Dolch"]] },
  { lage: "stehend", haut: true, waffen: [[faeuste.id, "Faust"]] },
];

mkdirSync(ZIEL, { recursive: true });
for (const g of gruppen) {
  const alle = g.waffen.map(([id, name]) => ({
    id,
    d: dreiecke(knoten(name), g.lage, g.haut === true),
  }));
  const massstab = Math.min(
    ...alle.map(({ d }) => {
      const x = masse(d);
      return Math.min((BREITE - 2 * RAND) / x.b, (HOEHE - 2 * RAND) / x.h);
    }),
  );
  for (const { id, d } of alle) {
    const bild = zeichne(d, massstab);
    writeFileSync(`${ZIEL}/${id}.png`, bild);
    console.log(`${id}: ${d.length} Dreiecke, ${bild.length} Byte`);
  }
}
m.dispose();
