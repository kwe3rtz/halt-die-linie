import { it, expect } from "vitest";
import { NullEngine, Scene, TransformNode } from "@babylonjs/core";
import { baueWaffen } from "./waffenmodelle";
import { langgewehrM98, pistoleP08 } from "../data/waffen";
import { Laufwippen } from "./spielerarme";

it("HL-54: beide Hände und Ärmel sind am aktiven Modell, die andere Waffe ist unsichtbar", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const m = baueWaffen(scene, new TransformNode("kamera", scene), 1);
  try {
    for (const [def, modell, inaktiv] of [
      [langgewehrM98, m.gewehr, m.pistole],
      [pistoleP08, m.pistole, m.gewehr],
    ] as const) {
      m.zeige(def.id, 0, Infinity, 0, 1);
      const haende = modell
        .getChildMeshes()
        .filter((mesh) => mesh.name.startsWith("Spielerhand"));
      const aermel = modell
        .getChildMeshes()
        .filter((mesh) => mesh.name.startsWith("Spielerärmel"));
      expect(haende).toHaveLength(2);
      expect(aermel).toHaveLength(2);
      for (const mesh of [...haende, ...aermel]) {
        expect(mesh.isEnabled()).toBe(true);
        expect(mesh.isPickable).toBe(false);
        expect(mesh.renderingGroupId).toBe(1);
        expect(mesh.getTotalIndices()).toBeGreaterThan(0);
        mesh.computeWorldMatrix(true);
        const box = mesh.getBoundingInfo().boundingBox;
        expect(box.maximumWorld.y).toBeLessThan(0.001);
      }
      expect(inaktiv.getChildMeshes().every((mesh) => !mesh.isEnabled())).toBe(
        true,
      );
    }
    for (const modell of [m.dolch, m.spaten]) {
      expect(
        modell
          .getChildMeshes()
          .some((mesh) => mesh.name.startsWith("Spielerhand")),
      ).toBe(true);
      expect(
        modell
          .getChildMeshes()
          .some((mesh) => mesh.name.startsWith("Spielerärmel")),
      ).toBe(true);
    }
  } finally {
    m.dispose();
    engine.dispose();
  }
});

it("HL-54: rechte Hand folgt der Kammer, linke Hand dem P08-Magazin; beide kehren zum Griff zurück", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const m = baueWaffen(scene, new TransformNode("kamera", scene), 1);
  try {
    m.zeige(langgewehrM98.id, 0, Infinity, 0);
    const rechts = scene.getTransformNodeByName("Spielergriff M98 rechts")!;
    const ruhe = rechts.position.clone();
    m.zeige(langgewehrM98.id, 0, 480, 0);
    expect(rechts.position.subtract(ruhe).length()).toBeGreaterThan(0.05);
    m.zeige(langgewehrM98.id, 0, 1150, 0);
    expect(rechts.position.subtract(ruhe).length()).toBeLessThan(0.00001);
    m.zeige(langgewehrM98.id, 0, Infinity, 0.5);
    expect(rechts.position.subtract(ruhe).length()).toBeGreaterThan(0.05);
    m.zeige(pistoleP08.id, 0, Infinity, 0);
    const links = scene.getTransformNodeByName("Spielergriff P08 links")!;
    const ruheLinks = links.position.clone();
    m.zeige(pistoleP08.id, 0, Infinity, 0.6);
    expect(links.position.subtract(ruheLinks).length()).toBeGreaterThan(0.04);
    m.zeige(pistoleP08.id, 0, Infinity, 0);
    expect(links.position.subtract(ruheLinks).length()).toBeLessThan(0.00001);
  } finally {
    m.dispose();
    engine.dispose();
  }
});

it("HL-54: Wippen wächst weich mit Bewegung, klingt ab, beim vollen Zielen immer null", () => {
  const w = new Laufwippen();
  expect(w.schritt(0, 0, 0)).toEqual({ x: 0, y: 0, roll: 0 });
  const bewegt = w.schritt(100, 4.5, 0);
  expect(Math.abs(bewegt.x) + Math.abs(bewegt.y)).toBeGreaterThan(0);
  expect(w.schritt(200, 4.5, 1)).toEqual({ x: 0, y: 0, roll: 0 });
  for (let t = 300; t <= 3000; t += 100) w.schritt(t, 0, 0);
  expect(w.schritt(3100, 0, 0)).toEqual({ x: 0, y: 0, roll: 0 });
});
