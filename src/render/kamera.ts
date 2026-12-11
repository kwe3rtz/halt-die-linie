// Spielerkamera (Fix aus Spieltest 10.12., „Bild schief"): Babylon setzt den
// Up-Vektor einer TargetCamera nur dann aus der Drehung neu, wenn sich
// `rotation.z` ändert – und zwar aus der ganzen Drehung dieses Moments. Nach
// einem Roll-Ruck (Spatenwucht) bliebe der Up-Vektor mit dem damaligen
// Blickwinkel stehen; dreht man sich weiter, kippt der Horizont dauerhaft.
// `updateUpVectorFromRotation` rechnet ihn stattdessen in jedem Bild neu.
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";

export function erzeugeSpielerKamera(
  scene: Scene,
  augenhoehe: number,
): FreeCamera {
  const camera = new FreeCamera("player", new Vector3(0, augenhoehe, 0), scene);
  camera.updateUpVectorFromRotation = true;
  return camera;
}

/** Setzt Blick und Roll (rad); Babylon: positives x blickt nach unten. */
export function richteKamera(
  camera: FreeCamera,
  pitch: number,
  yaw: number,
  roll: number,
): void {
  camera.rotation.set(-pitch, yaw, roll);
}
