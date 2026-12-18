import { it, expect } from "vitest";
import { NullEngine, Scene, TransformNode } from "@babylonjs/core";
import { baueWaffen, bewegung } from "./waffenmodelle";
import { pistoleP08, langgewehrM98 } from "../data/waffen";
it("Kammer öffnet vor dem Rücklauf, schließt und ruht wieder", () => {
  expect(bewegung(0, 0).hub).toBe(0);
  expect(bewegung(240, 0).hub).toBeGreaterThan(0);
  expect(bewegung(240, 0).weg).toBe(0);
  expect(bewegung(490, 0).weg).toBeGreaterThan(0);
  expect(bewegung(1150, 0)).toEqual(bewegung(Infinity, 0));
  expect(bewegung(Infinity, 0.5).ladung).toBeCloseTo(1);
  expect(bewegung(Infinity, 1).ladung).toBe(0);
});
it("Zielen holt die Waffe in die Bildmitte (HL-39)", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const m = baueWaffen(scene, new TransformNode("kamera", scene), 1);
  m.zeige(langgewehrM98.id, 0, Infinity, 0, 0);
  const hueft = m.gewehr.position.clone();
  expect(hueft.x).not.toBe(0);
  m.zeige(langgewehrM98.id, 0, Infinity, 0, 1);
  expect(m.gewehr.position.x).toBeCloseTo(0, 10);
  expect(m.gewehr.position.y).toBeGreaterThan(hueft.y);
  m.dispose();
  engine.dispose();
});
it("vier getrennte Modelle, nur die aktive Schusswaffe sichtbar, keine Kollisionsziele", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  for (const gruppe of [m.gewehr, m.pistole, m.dolch, m.spaten]) {
    expect(gruppe.getChildMeshes().length).toBeGreaterThanOrEqual(5);
    expect(
      gruppe
        .getChildMeshes()
        .every((mesh) => !mesh.isPickable && mesh.renderingGroupId === 1),
    ).toBe(true);
  }
  m.zeige(langgewehrM98.id, 0, 490, 0);
  expect(m.gewehr.isEnabled()).toBe(true);
  expect(m.pistole.isEnabled()).toBe(false);
  m.zeige(pistoleP08.id, 0, Infinity, 0.5);
  expect(m.gewehr.isEnabled()).toBe(false);
  expect(m.pistole.isEnabled()).toBe(true);
  m.zeige(null, 0, Infinity, 0);
  expect(m.pistole.isEnabled()).toBe(false);
  m.dispose();
  expect(scene.meshes).toHaveLength(0);
  engine.dispose();
});
