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
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF/2.0";
import {
  BAU,
  GELENKE,
  GLIED_GELENKE,
  gelenkStand,
  mitZuck,
  kapselnImModell,
  type GelenkStand,
  type ZombieAnimation,
  type ZombieArt,
} from "../sim/zombie-pose";
import { koerperInWelt, type WeltKapsel } from "../sim/trefferkoerper";
import { setzeStumpf } from "./zombies";
import type { Gliedmasse } from "../data/kriecher";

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

/** Abstand eines Punkts zur Oberfläche der nächsten Kapsel (innen negativ). */
function abstandZumKoerper(p: Vector3, ks: readonly WeltKapsel[]): number {
  let best = Infinity;
  for (const k of ks) {
    const ab = new Vector3(k.b.x - k.a.x, k.b.y - k.a.y, k.b.z - k.a.z);
    const ap = new Vector3(p.x - k.a.x, p.y - k.a.y, p.z - k.a.z);
    const t = Math.max(
      0,
      Math.min(1, Vector3.Dot(ap, ab) / Math.max(1e-9, ab.lengthSquared())),
    );
    const q = new Vector3(k.a.x + ab.x * t, k.a.y + ab.y * t, k.a.z + ab.z * t);
    best = Math.min(best, Vector3.Distance(p, q) - k.r);
  }
  return best;
}

describe("Die sichtbare Figur liegt in den Trefferkörpern (HL-33)", () => {
  it.each(["schlurfer", "laeufer", "brocken"] as const)(
    "%s: verformtes Netz in Gang, Lauf, Schlag, Klettern und Kriechen (mit Stümpfen)",
    async (art) => {
      // Wie im Renderer: Kopie aus dem Container, Gelenke gestellt, Skelett
      // verformt das Netz; gezählt werden die Punkte der Figur.
      const engine = new NullEngine();
      const scene = new Scene(engine);
      new FreeCamera("kamera", new Vector3(0, 1, -5), scene);
      const glb = readFileSync(`public/assets/zombies/${art}.glb`);
      const c = await LoadAssetContainerAsync(
        `data:model/gltf-binary;base64,${glb.toString("base64")}`,
        scene,
        { pluginExtension: ".glb" },
      );
      const kopie = c.instantiateModelsToScene((n) => n, false, {
        doNotInstantiate: true,
      });
      for (const g of kopie.animationGroups) g.stop();
      const wurzel = kopie.rootNodes[0] as TransformNode;
      const kipp = new TransformNode("kipp", scene);
      wurzel.parent = kipp;
      const gelenke = wurzel
        .getChildTransformNodes(false)
        .filter((k) => (GELENKE as readonly string[]).includes(k.name));
      const netz = wurzel
        .getChildMeshes(false)
        .find((m) => (m as Mesh).skeleton) as Mesh | undefined;
      if (!netz) throw new Error("kein verformtes Netz");
      const fuss = { x: 2, y: 0.3, z: 5 };
      const dreh = 0.7;
      kipp.position.set(fuss.x, fuss.y, fuss.z);
      kipp.rotation.set(0, dreh, 0);

      const faelle: {
        anim: ZombieAnimation;
        verloren: readonly Gliedmasse[];
      }[] = [
        { anim: "gehen", verloren: [] },
        { anim: "rennen", verloren: [] },
        { anim: "schlagen", verloren: [] },
        { anim: "klettern", verloren: [] },
        // HL-34: Kriecher ohne Bein und Arm – Stumpf statt Glied.
        { anim: "kriechen", verloren: ["beinL", "armR"] },
        { anim: "kriechSchlag", verloren: ["beinR", "beinL", "armL"] },
      ];
      for (const { anim, verloren } of faelle) {
        const karte = new Map(gelenke.map((k) => [k.name, k] as const));
        for (const k of gelenke) k.scaling.setAll(1);
        for (const g of verloren) setzeStumpf(karte, g);
        for (const zeit of [0, 0.3, 0.6, 0.9]) {
          const stand = gelenkStand(art, anim, zeit);
          stelle((name) => gelenke.find((k) => k.name === name)!, stand);
          scene.render();
          const punkte = netz.getPositionData(true, true);
          if (!punkte) throw new Error("keine Punkte");
          const welt = netz.computeWorldMatrix(true);
          const ks = koerperInWelt(
            kapselnImModell(art, stand).filter(
              (k) => !(verloren as readonly string[]).includes(k.glied),
            ),
            fuss,
            dreh,
          );
          // Je Punkt sein Gelenk (Reihenfolge der Knochen = `GELENKE`).
          const gelenkNr = netz.getVerticesData("matricesIndices");
          if (!gelenkNr) throw new Error("keine Gelenke");
          const ansatz = new Set(
            verloren.map((g) => GELENKE.indexOf(GLIED_GELENKE[g][0])),
          );
          const rest = new Set(
            verloren.map((g) => GELENKE.indexOf(GLIED_GELENKE[g][1])),
          );
          let aussen = 0;
          let gezaehlt = 0;
          const restPunkte = new Map<number, Vector3[]>();
          for (let i = 0; i < punkte.length; i += 3) {
            const p = Vector3.TransformCoordinates(
              new Vector3(punkte[i], punkte[i + 1], punkte[i + 2]),
              welt,
            );
            const g = gelenkNr[(i / 3) * 4] ?? -1;
            if (rest.has(g)) {
              restPunkte.set(g, [...(restPunkte.get(g) ?? []), p]);
              continue;
            }
            // Der Stumpf gehört nicht mehr zum Trefferkörper.
            if (ansatz.has(g)) continue;
            gezaehlt += 1;
            if (abstandZumKoerper(p, ks) > 0.05) aussen += 1;
          }
          // Übrig bleiben Schuhspitzen, Finger und Helmrand. Liegt der breite
          // Brocken (Gasmaske, dicker Rumpf) am Boden, ragen Flanken und Maske
          // weiter aus den Kapseln: Kriecher sind bewusst etwas schwerer zu
          // treffen (Issue: „schwer, aber fair“).
          const grenze = anim.startsWith("kriech") ? 0.16 : 0.08;
          expect(aussen / gezaehlt, `${anim} ${zeit}`).toBeLessThan(grenze);
          // Vom Rest eines verlorenen Glieds ist nichts zu sehen: ein Punkt.
          for (const [g, ps] of restPunkte) {
            const a = ps[0]!;
            for (const p of ps) {
              expect(Vector3.Distance(a, p), `${GELENKE[g]}`).toBeLessThan(
                0.001,
              );
            }
          }
        }
      }
      engine.dispose();
    },
    30000,
  );
});
