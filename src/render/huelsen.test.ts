import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { langgewehrM98, pistoleP08 } from "../data/waffen";
import { AUSWURF_M98_MS, bewegung } from "./waffenmodelle";
import { erzeugeHuelsen, huelsenBahn, huelsenLandung } from "./huelsen";
import type { LevelBox } from "../sim/collision";

const start = { x: 0, y: 1, z: 0 };
const geschw = { x: 1, y: 1, z: 0.5 };
const boden: LevelBox = {
  center: { x: 0, y: -0.5, z: 0 },
  size: { x: 20, y: 1, z: 20 },
};

describe("HL-38: Hülsen", () => {
  it("fliegt seitwärts, steigt kurz und fällt unter Schwerkraft bis zum Boden", () => {
    const landung = huelsenLandung(start, geschw, [boden], 0);
    expect(huelsenBahn(start, geschw, 0, landung)).toEqual(start);
    const oben = huelsenBahn(start, geschw, 0.1, landung);
    expect(oben.x).toBeCloseTo(0.1);
    expect(oben.y).toBeGreaterThan(start.y);
    expect(huelsenBahn(start, geschw, 0.4, landung).y).toBeLessThan(start.y);
    const unten = huelsenBahn(start, geschw, 10, landung);
    expect(unten.y).toBeCloseTo(0.012);
    expect(huelsenBahn(start, geschw, 20, landung)).toEqual(unten);
    expect(unten.x).toBeGreaterThan(oben.x);
  });

  it("landet auf der obersten getroffenen Stufe, nicht auf einer entfernten Box", () => {
    const stufe = {
      center: { x: 0.5, y: 0.2, z: 0 },
      size: { x: 2, y: 0.4, z: 2 },
    };
    const fern = {
      center: { x: 10, y: 0.5, z: 0 },
      size: { x: 1, y: 1, z: 1 },
    };
    const landung = huelsenLandung(start, geschw, [boden, stufe, fern], 0);
    expect(huelsenBahn(start, geschw, 10, landung).y).toBeCloseTo(0.412);
  });

  it("wirft beim M98 erst mit geöffnetem Verschluss, bei der P08 sofort aus und nur einmal je Schuss", () => {
    expect(bewegung(AUSWURF_M98_MS, 0).weg).toBeCloseTo(1);
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const h = erzeugeHuelsen(scene, [boden]);
    const punkt = () => new Vector3(0, 1, 0);
    const sichtbar = () => scene.meshes.filter((m) => m.isEnabled());
    h.schuss(langgewehrM98.id, 100);
    h.aktualisieren(100 + AUSWURF_M98_MS - 1, langgewehrM98.id, punkt, 0, 0);
    expect(sichtbar()).toHaveLength(0);
    h.aktualisieren(100 + AUSWURF_M98_MS, langgewehrM98.id, punkt, 0, 0);
    expect(sichtbar()).toHaveLength(1);
    h.aktualisieren(800, langgewehrM98.id, punkt, 0, 0);
    expect(sichtbar()).toHaveLength(1);
    h.schuss(pistoleP08.id, 900);
    h.aktualisieren(900, pistoleP08.id, punkt, Math.PI / 2, 0);
    expect(sichtbar()).toHaveLength(2);
    expect(
      sichtbar().every((m) => !m.isPickable && m.renderingGroupId === 0),
    ).toBe(true);
    h.aktualisieren(1000, pistoleP08.id, punkt, Math.PI / 2, 0);
    expect(sichtbar()[1]!.position.z).toBeLessThan(0);
    // Der nächste Schuss verdrängt ab 20 Stück die älteste Hülse.
    for (let i = 0; i < 21; i++) {
      h.schuss(pistoleP08.id, 2000 + i * 400);
      h.aktualisieren(
        2000 + i * 400,
        pistoleP08.id,
        () => new Vector3(i, 1, 0),
        0,
        0,
      );
    }
    expect(sichtbar()).toHaveLength(20);
    expect(sichtbar().some((m) => m.position.x === 20)).toBe(true);
    expect(sichtbar().every((m) => m.position.x > 0)).toBe(true);
    h.zuruecksetzen();
    expect(sichtbar()).toHaveLength(0);
    h.dispose();
    expect(scene.meshes).toHaveLength(0);
    engine.dispose();
  });

  it("blendet eine gelandete Hülse nach 20 Sekunden aus", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const h = erzeugeHuelsen(scene, [boden]);
    const punkt = () => new Vector3(0, 1, 0);
    h.schuss(pistoleP08.id, 0);
    h.aktualisieren(0, pistoleP08.id, punkt, 0, 0);
    h.aktualisieren(20000, pistoleP08.id, punkt, 0, 0);
    expect(scene.meshes.filter((m) => m.isEnabled())).toHaveLength(1);
    h.aktualisieren(21000, pistoleP08.id, punkt, 0, 0);
    expect(scene.meshes.filter((m) => m.isEnabled())).toHaveLength(0);
    h.dispose();
    engine.dispose();
  });

  it("verwirft den noch ausstehenden Repetiervorgang bei einem Waffenwechsel", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const h = erzeugeHuelsen(scene, [boden]);
    const punkt = () => new Vector3(0, 1, 0);
    h.schuss(langgewehrM98.id, 0);
    h.aktualisieren(100, pistoleP08.id, punkt, 0, 0);
    h.aktualisieren(800, langgewehrM98.id, punkt, 0, 0);
    expect(scene.meshes.every((m) => !m.isEnabled())).toBe(true);
    h.dispose();
    engine.dispose();
  });
});
