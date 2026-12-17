// HL-33: Babylon rechnet nach. Das echte Modell (GLB, durch den glTF-Lader
// mit seiner Spiegelung) wird so gestellt wie im Renderer – Kipp-Knoten mit
// Ort, Drehung und Rollen, Gelenke aus dem Körperbild –, und die Weltlage von
// Kopf, Hand und Knie muss genau auf den Trefferkörpern der Sim liegen.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF/2.0";
import {
  BAU,
  gelenkStand,
  mitZuck,
  kapselnImModell,
  type GelenkStand,
  type ZombieArt,
} from "../sim/zombie-pose";
import { koerperInWelt } from "../sim/trefferkoerper";

async function lade(art: ZombieArt) {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const glb = readFileSync(`public/assets/zombies/${art}.glb`);
  const c = await LoadAssetContainerAsync(
    `data:model/gltf-binary;base64,${glb.toString("base64")}`,
    scene,
    { pluginExtension: ".glb" },
  );
  c.addAllToScene();
  const wurzel = c.rootNodes[0] as TransformNode;
  const kipp = new TransformNode("kipp", scene);
  wurzel.parent = kipp;
  const knoten = (name: string): TransformNode => {
    const k = wurzel.getChildTransformNodes(false).find((x) => x.name === name);
    if (!k) throw new Error(`Gelenk fehlt: ${name}`);
    return k;
  };
  return { kipp, wurzel, knoten };
}

/** Wie `ZombieInstanz.stelle` im Renderer. */
function stelle(
  knoten: (name: string) => TransformNode,
  stand: GelenkStand,
): void {
  for (const [name, q] of Object.entries(stand.rot)) {
    const k = knoten(name);
    k.rotationQuaternion = new Quaternion(q[0], q[1], q[2], q[3]);
    if (name === "huefte") {
      k.position.set(stand.huefte[0], stand.huefte[1], stand.huefte[2]);
    }
  }
}

function weltPunkt(k: TransformNode, lokal: [number, number, number]) {
  let n: TransformNode | null = k;
  const kette: TransformNode[] = [];
  while (n) {
    kette.unshift(n);
    n = n.parent as TransformNode | null;
  }
  for (const x of kette) x.computeWorldMatrix(true);
  return Vector3.TransformCoordinates(
    new Vector3(...lokal),
    k.getWorldMatrix(),
  );
}

describe("Trefferkörper liegen auf der Babylon-Figur (HL-33)", () => {
  it.each(["schlurfer", "laeufer", "brocken"] as const)(
    "%s: Kopf, rechte Hand, linkes Knie – gedreht, gerollt, verschoben",
    async (art) => {
      const { kipp, knoten } = await lade(art);
      const pos = { x: 3, y: 0.4, z: -7 };
      const dreh = 1.1;
      const rollen = 0.15;
      const versatz = { x: 0.05, z: -0.03 };
      const stand = mitZuck(gelenkStand(art, "gehen", 0.3), 0.7);
      kipp.position.set(pos.x + versatz.x, pos.y, pos.z + versatz.z);
      kipp.rotation.set(0, dreh, rollen);
      stelle(knoten, stand);

      const welt = koerperInWelt(
        kapselnImModell(art, stand),
        pos,
        dreh,
        rollen,
        versatz,
      );
      const b = BAU[art];
      const naehe = (
        p: { x: number; y: number; z: number },
        v: Vector3,
      ): void => {
        expect(p.x).toBeCloseTo(v.x, 4);
        expect(p.y).toBeCloseTo(v.y, 4);
        expect(p.z).toBeCloseTo(v.z, 4);
      };
      const kopf = welt.find((k) => k.glied === "kopf");
      const kopfVon: Record<ZombieArt, number> = {
        schlurfer: 0.05,
        laeufer: 0.05,
        brocken: 0.03,
      };
      naehe(kopf!.a, weltPunkt(knoten("kopf"), [0, kopfVon[art], 0.015]));
      const armR = welt.filter((k) => k.glied === "armR")[1];
      naehe(
        armR!.b,
        weltPunkt(knoten("unterarmR"), [0, -b.unterarm - 0.08 * b.hand, 0]),
      );
      const beinL = welt.filter((k) => k.glied === "beinL")[0];
      naehe(
        beinL!.b,
        weltPunkt(knoten("oberschenkelL"), [0, -b.oberschenkel, 0]),
      );
    },
  );
});
