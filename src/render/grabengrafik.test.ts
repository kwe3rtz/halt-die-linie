import { NullEngine, Scene, VertexBuffer } from "@babylonjs/core";
import { expect, it } from "vitest";
import {
  baueSackReihe,
  baueTexturBox,
  istTrichter,
  trichterForm,
  istStrebe,
} from "./grabengrafik";
import type { LevelBox } from "../sim/collision";

it("große Flächen tragen gekachelte statt über die ganze Box gestreckte UVs", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const box = baueTexturBox("Erde", { x: 8, y: 1, z: 4 }, 2, scene);
  const uv = box.getVerticesData(VertexBuffer.UVKind)!;
  expect(Math.max(...uv) - Math.min(...uv)).toBeGreaterThanOrEqual(4);
  expect(box.getBoundingInfo().boundingBox.extendSize.x).toBeCloseTo(4);
  expect(box.getBoundingInfo().boundingBox.extendSize.y).toBeCloseTo(0.5);
  scene.dispose();
  engine.dispose();
});

it("breite Brüstungsblöcke werden in einzelne Säcke geteilt und behalten ihre Maße", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const einzel = baueSackReihe("einzeln", { x: 0.5, y: 0.35, z: 0.45 }, scene);
  const reihe = baueSackReihe("breit", { x: 1.3, y: 0.35, z: 0.45 }, scene);
  expect(reihe.getTotalVertices()).toBeGreaterThan(einzel.getTotalVertices());
  const b = reihe.getBoundingInfo().boundingBox;
  expect(b.extendSize.x).toBeCloseTo(0.65, 1);
  expect(b.extendSize.y).toBeCloseTo(0.175, 2);
  expect(b.extendSize.z).toBeCloseTo(0.225, 2);
  expect(einzel.isPickable).toBe(false);
  expect(reihe.isPickable).toBe(false);
  scene.dispose();
  engine.dispose();
});

it("nur kleine, niedrige Vorfeld-Deckungen werden als Trichter gestaltet", () => {
  const box: LevelBox = {
    center: { x: 0, y: 0.05, z: 0 },
    size: { x: 4, y: 0.7, z: 3 },
  };
  expect(istTrichter(box, "niemandsland")).toBe(true);
  expect(istTrichter(box, "frontlinie")).toBe(false);
  expect(
    istTrichter({ ...box, size: { ...box.size, y: 3 } }, "niemandsland"),
  ).toBe(false);
  expect(
    istTrichter({ ...box, size: { ...box.size, x: 70 } }, "niemandsland"),
  ).toBe(false);
  const form = trichterForm(box.size);
  const y = form.positions.filter((_, i) => i % 3 === 1);
  expect(Math.max(...y)).toBeCloseTo(box.size.y / 2);
  expect(y[0]).toBeLessThan(Math.max(...y)); // abgesenkter Mittelpunkt
  expect(form.indices.length).toBeGreaterThan(0);
});

it("nur senkrechte, schmale Holzdetails erhalten die Balkentextur", () => {
  const pfosten: LevelBox = {
    center: { x: 0, y: 0, z: 0 },
    size: { x: 0.15, y: 2, z: 0.15 },
    oberflaeche: "holz",
    nurRender: true,
  };
  expect(istStrebe(pfosten)).toBe(true);
  expect(istStrebe({ ...pfosten, size: { x: 3, y: 0.2, z: 0.06 } })).toBe(
    false,
  );
});
