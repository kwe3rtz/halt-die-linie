import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { NullEngine, Scene } from "@babylonjs/core";
import "@babylonjs/loaders/glTF/2.0";
import { ladeZombies } from "./zombies";
import { gelenkStand, zombieDauer } from "../sim/zombie-pose";

vi.mock("@babylonjs/core", async (importOriginal) => {
  const b = await importOriginal<typeof import("@babylonjs/core")>();
  return {
    ...b,
    LoadAssetContainerAsync: (url: string, scene: Scene) =>
      b.LoadAssetContainerAsync(
        "data:model/gltf-binary;base64," +
          readFileSync("public/" + url).toString("base64"),
        scene,
        { pluginExtension: ".glb" },
      ),
  };
});

describe("HL-55b: echte GLB-Kopie im Renderer", () => {
  it("hat keine überflüssigen Animationsgruppen und beginnt den Tod genau aus der Kletterpose", async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const vorlagen = ladeZombies(scene, "", () => {});
    try {
      await vi.waitFor(() => expect(vorlagen.bereit).toBe(true));
      const zombie = vorlagen.erzeuge("laeufer")!;
      const anderer = vorlagen.erzeuge("laeufer")!;
      const huefte = zombie.wurzel
        .getChildTransformNodes(false)
        .find((k) => k.name === "huefte")!;
      const arm = zombie.wurzel
        .getChildTransformNodes(false)
        .find((k) => k.name === "oberarmL")!;
      const vorher = gelenkStand("laeufer", "klettern", 0.6);
      zombie.stelle(vorher);
      expect(huefte.position.asArray()).toEqual(vorher.huefte);
      const q = arm.rotationQuaternion!.asArray();
      expect(q).toEqual(vorher.rot.oberarmL);
      zombie.spiele("sterbenVorn", 1, 1000);
      expect(arm.rotationQuaternion!.asArray()).toEqual(q);
      expect(huefte.position.asArray()).toEqual(vorher.huefte);
      zombie.spiele("sterbenVorn", 1, 1200);
      expect(arm.rotationQuaternion!.asArray()).not.toEqual(q);
      zombie.spiele("sterbenVorn", 1, 3000);
      expect(huefte.position.asArray()).toEqual(
        gelenkStand(
          "laeufer",
          "sterbenVorn",
          zombieDauer("laeufer", "sterbenVorn"),
        ).huefte,
      );
      // Eigenständige Skelette – die zweite Kopie bleibt unverändert.
      expect(
        anderer.wurzel
          .getChildTransformNodes(false)
          .find((k) => k.name === "huefte")!
          .position.asArray(),
      ).not.toEqual(huefte.position.asArray());
      expect(scene.animationGroups).toHaveLength(0);
      zombie.dispose();
      anderer.dispose();
    } finally {
      vorlagen.dispose();
      engine.dispose();
    }
  });
});
