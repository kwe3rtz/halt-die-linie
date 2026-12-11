import { describe, expect, it } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { erzeugeSpielerKamera, richteKamera } from "./kamera";

/** Roll des Bildes: wie weit die Bild-Rechte aus der Waagerechten kippt. */
function bildRoll(kam: ReturnType<typeof erzeugeSpielerKamera>): number {
  const view = kam.getViewMatrix(true);
  const inv = view.clone().invert();
  const rechts = Vector3.TransformNormal(new Vector3(1, 0, 0), inv);
  return Math.asin(Math.max(-1, Math.min(1, rechts.y)));
}

describe("Spielerkamera (Spieltest 10.12.: Bild schief)", () => {
  it("nach einem Roll-Ruck bleibt der Horizont beim Weiterdrehen gerade", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const kam = erzeugeSpielerKamera(scene, 1.6);

    // Leicht nach unten blicken, kurzer Ruck (Spatenwucht) …
    richteKamera(kam, -0.3, 0, 0.025);
    kam.getViewMatrix(true);
    // … Ruck vorbei, Blick unverändert …
    richteKamera(kam, -0.3, 0, 0);
    kam.getViewMatrix(true);
    // … dann nach rechts drehen: der Horizont muss waagerecht bleiben.
    richteKamera(kam, -0.3, 1.4, 0);
    expect(Math.abs(bildRoll(kam))).toBeLessThan(1e-6);

    scene.dispose();
    engine.dispose();
  });
});
