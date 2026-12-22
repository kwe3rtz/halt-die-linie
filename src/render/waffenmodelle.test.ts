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
it("vier getrennte Modelle, nur die aktive Schusswaffe sichtbar, keine Kollisionsziele", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  for (const gruppe of [m.gewehr, m.pistole, m.dolch, m.spaten, m.faust]) {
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
it("zielen (HL-39): Waffe in der Bildmitte, Korn und Kimme auf der Sichtlinie", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  for (const [id, modell] of [
    [langgewehrM98.id, m.gewehr],
    [pistoleP08.id, m.pistole],
  ] as const) {
    m.zeige(id, 0, Infinity, 0, 0);
    expect(modell.position.x).toBeGreaterThan(0.1);
    m.zeige(id, 0, Infinity, 0, 1);
    expect(modell.position.x).toBeCloseTo(0, 6);
    expect(modell.rotation.y).toBeCloseTo(0, 6);
    const oben = (name: string) => {
      const teile = modell.getChildMeshes().filter((x) => x.name === name);
      expect(teile.length).toBeGreaterThan(0);
      return teile.map((t) => {
        t.computeWorldMatrix(true);
        const b = t.getBoundingInfo().boundingBox;
        return { y: b.maximumWorld.y, z: b.centerWorld.z, x: b.centerWorld.x };
      });
    };
    for (const k of oben("Korn")) {
      expect(Math.abs(k.y)).toBeLessThan(0.002);
      expect(Math.abs(k.x)).toBeLessThan(0.002);
    }
    // Nichts zwischen Auge und Korn ragt über die Sichtlinie (außer den
    // Backen der Kimme neben der Kerbe).
    const korn = oben("Korn")[0]!;
    for (const t of modell.getChildMeshes()) {
      if (t.name === "Kimme" || t.name === "Korn" || !t.isEnabled()) continue;
      t.computeWorldMatrix(true);
      const b = t.getBoundingInfo().boundingBox;
      const vorAuge = b.maximumWorld.z > 0.1 && b.minimumWorld.z < korn.z;
      const aufLinie = b.minimumWorld.x < 0.003 && b.maximumWorld.x > -0.003;
      if (vorAuge && aufLinie) {
        expect(b.maximumWorld.y, `${id} ${t.name}`).toBeLessThan(0.0005);
      }
    }
    // Die Kimme liegt vor der Kamera (nicht hinter der Nahebene 0,1 m) und
    // reicht bis knapp über die Sichtlinie; die Kerbe ist frei.
    for (const k of oben("Kimme")) {
      expect(k.z).toBeGreaterThan(0.12);
      expect(k.y).toBeGreaterThan(-0.002);
      expect(k.y).toBeLessThan(0.01);
      expect(Math.abs(k.x)).toBeGreaterThan(0.004);
    }
  }
  m.dispose();
  engine.dispose();
});

it("HL-38: der Auswurfpunkt folgt dem sichtbaren Verschluss in Weltkoordinaten", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  m.zeige(langgewehrM98.id, 0, 480, 0);
  const punkt = m.auswurfPunkt(langgewehrM98.id)!;
  expect(punkt.x).toBeGreaterThan(0);
  expect(punkt.z).toBeGreaterThan(0.5);
  kamera.position.set(3, 2, 1);
  kamera.rotation.y = Math.PI / 2;
  kamera.computeWorldMatrix(true);
  const gedreht = m.auswurfPunkt(langgewehrM98.id)!;
  expect(gedreht.x).toBeCloseTo(3 + punkt.z);
  expect(gedreht.y).toBeCloseTo(2 + punkt.y);
  expect(gedreht.z).toBeCloseTo(1 - punkt.x);
  m.zeige(pistoleP08.id, 0, 0, 0);
  expect(m.auswurfPunkt(langgewehrM98.id)).toBeNull();
  expect(m.auswurfPunkt(pistoleP08.id)).not.toBeNull();
  m.dispose();
  engine.dispose();
});

it("HL-45: Abwurf sitzt am vollständig gelösten Magazin bzw. leeren Streifen", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const kamera = new TransformNode("kamera", scene);
  const m = baueWaffen(scene, kamera, 1);
  m.zeige(pistoleP08.id, 0, Infinity, 0.999);
  const magazin = scene.getMeshByName("Magazin")!;
  magazin.computeWorldMatrix(true);
  const unten = m.magazinAuswurfPunkt(pistoleP08.id)!;
  expect(magazin.position.y).toBeLessThan(-0.2);
  expect(unten.subtract(magazin.getAbsolutePosition()).length()).toBeLessThan(
    0.005,
  );
  expect(m.magazinAuswurfPunkt(langgewehrM98.id)).toBeNull();

  m.zeige(langgewehrM98.id, 0, Infinity, 0.999);
  const halter = scene.getMeshByName("Halter")!;
  halter.computeWorldMatrix(true);
  expect(halter.isEnabled()).toBe(true);
  expect(
    scene.meshes.filter((x) => x.name === "Patrone" && x.isEnabled()),
  ).toHaveLength(0);
  const oben = m.magazinAuswurfPunkt(langgewehrM98.id)!;
  expect(oben.subtract(halter.getAbsolutePosition()).length()).toBeLessThan(
    0.005,
  );
  expect(oben.y).toBeGreaterThan(m.gewehr.position.y);
  m.zeige(langgewehrM98.id, 0, Infinity, 0);
  expect(halter.isEnabled()).toBe(false);
  m.dispose();
  engine.dispose();
});
