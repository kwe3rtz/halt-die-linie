import { NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { langgewehrM98, pistoleP08 } from "../data/waffen";
import { AUSWURF_M98_MS, bewegung } from "./waffenmodelle";
import { erzeugeHuelsen, auswurfGeschwindigkeit } from "./huelsen";
import type { LevelBox } from "../sim/collision";

const boden: LevelBox = {
  center: { x: 0, y: -0.5, z: 0 },
  size: { x: 100, y: 1, z: 100 },
};

describe("HL-38: Hülsen", () => {
  it("variiert den Auswurf und übernimmt den Schwung des Spielers", () => {
    const steht = { x: 0, y: 0, z: 0 };
    const laeuft = { x: 2, y: 0.5, z: -3 };
    const a = auswurfGeschwindigkeit(false, 0, steht, () => 0.1);
    const b = auswurfGeschwindigkeit(false, 0, steht, () => 0.9);
    const c = auswurfGeschwindigkeit(false, 0, laeuft, () => 0.1);
    expect(a.x).toBeGreaterThan(0);
    expect(a.y).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
    expect(c.x - a.x).toBeCloseTo(2);
    expect(c.z - a.z).toBeCloseTo(-3);
    expect(c.y - a.y).toBeCloseTo(0.5);
  });

  function probe(boxen: LevelBox[], zufall = () => 0.5) {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const h = erzeugeHuelsen(scene, boxen, zufall);
    const punkt = () => new Vector3(0, 1, 0);
    const sichtbar = () => scene.meshes.filter((m) => m.isEnabled());
    const tick = (zeit: number, ort = punkt) =>
      h.aktualisieren(zeit, pistoleP08.id, ort, 0, 0);
    return {
      h,
      tick,
      sichtbar,
      ende: () => {
        h.dispose();
        engine.dispose();
      },
    };
  }

  it("prallt an einer dünnen Seitenwand ab, auch bei einem langsamen Frame", () => {
    const wand = {
      center: { x: 0.43, y: 1, z: 0 },
      size: { x: 0.04, y: 4, z: 8 },
    };
    const { h, tick, sichtbar, ende } = probe([boden, wand]);
    h.schuss(pistoleP08.id, 0);
    tick(0);
    tick(230);
    const vorher = sichtbar()[0]!.position.x;
    tick(400);
    expect(sichtbar()[0]!.position.x).toBeLessThan(vorher);
    for (let t = 420; t <= 3000; t += 20) {
      tick(t);
      expect(sichtbar()[0]!.position.x).toBeLessThan(0.39);
    }
    expect(sichtbar()[0]!.position.y).toBeCloseTo(0.012, 2);
    ende();
  });

  it("stoppt einen Auswurfpunkt hinter der Wand auf der Kameraseite", () => {
    const wand = {
      center: { x: 0.25, y: 1, z: 0 },
      size: { x: 0.04, y: 4, z: 8 },
    };
    const { h, sichtbar, ende } = probe([boden, wand]);
    h.schuss(pistoleP08.id, 0);
    h.aktualisieren(
      0,
      pistoleP08.id,
      () => new Vector3(0.4, 1, 0),
      0,
      0,
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
    );
    expect(sichtbar()[0]!.position.x).toBeLessThan(0.23);
    ende();
  });

  it("setzt auf einer Stufe auf, springt zurück und kommt zur Ruhe", () => {
    const stufe = {
      center: { x: 0, y: 0.2, z: 0 },
      size: { x: 8, y: 0.4, z: 8 },
    };
    const { h, tick, sichtbar, ende } = probe([boden, stufe]);
    h.schuss(pistoleP08.id, 0);
    tick(0);
    const hoehen = [];
    for (let t = 10; t <= 3000; t += 10) {
      tick(t);
      hoehen.push(sichtbar()[0]!.position.y);
    }
    expect(hoehen.every((y) => y >= 0.411)).toBe(true);
    expect(
      hoehen.slice(65, 110).some((y, i, a) => i > 0 && y > a[i - 1]! + 0.001),
    ).toBe(true);
    expect(hoehen.at(-1)).toBeCloseTo(0.412, 2);
    ende();
  });

  it("schiebt selbst gleich ausgeworfene Hülsen am Boden auseinander", () => {
    const { h, tick, sichtbar, ende } = probe([boden]);
    h.schuss(pistoleP08.id, 0);
    tick(0);
    for (let t = 10; t <= 2000; t += 10) tick(t);
    const erste = sichtbar()[0]!.position.clone();
    h.schuss(pistoleP08.id, 2000);
    tick(2000);
    for (let t = 2010; t <= 5000; t += 10) tick(t);
    const [a, b] = sichtbar();
    expect(Vector3.Distance(a!.position, b!.position)).toBeGreaterThan(0.035);
    expect(a!.position.y).toBeCloseTo(0.012, 2);
    expect(b!.position.y).toBeCloseTo(0.012, 2);
    expect(
      Vector3.Distance(a!.position, erste) +
        Vector3.Distance(b!.position, erste),
    ).toBeGreaterThan(0.035);
    ende();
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

it("M97: beim Zurückziehen fliegt genau eine Hülse aus", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const h = erzeugeHuelsen(scene, [boden]);
  const id = "grabenflinte-m97";
  h.schuss(id, 0);
  for (const t of [369, 370, 700]) {
    h.aktualisieren(t, id, () => new Vector3(0, 1, 0), 0, 0);
    expect(scene.meshes.filter((m) => m.isEnabled())).toHaveLength(
      t < 370 ? 0 : 1,
    );
  }
  h.dispose();
  engine.dispose();
});
