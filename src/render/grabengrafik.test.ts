import { NullEngine, Scene, Vector3, VertexBuffer } from "@babylonjs/core";
import { expect, it } from "vitest";
import {
  baueSackReihe,
  baueSackStapel,
  baueErdwand,
  baueWandbohle,
  baueSchlamm,
  laufrostBretter,
  baueLaufrost,
  baueDraht,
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

it("Erdwände haben echte unregelmäßige Silhouetten und bleiben nahe am Kollider", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const size = { x: 8, y: 3, z: 1.4 };
  const mitte = { x: 12, y: -1, z: 20 };
  const a = baueErdwand("a", size, mitte, scene, 2);
  const b = baueErdwand("b", size, mitte, scene, 2);
  const p = a.getVerticesData(VertexBuffer.PositionKind)!;
  expect(p).toEqual(b.getVerticesData(VertexBuffer.PositionKind));
  expect(a.getTotalVertices()).toBeGreaterThan(24);
  const oben = p.filter((y, i) => i % 3 === 1 && y > 1.3);
  expect(Math.max(...oben) - Math.min(...oben)).toBeGreaterThan(0.035);
  expect(Math.max(...oben)).toBeLessThan(1.59);
  expect(a.getVerticesData(VertexBuffer.ColorKind)).not.toBeNull();
  scene.dispose();
  engine.dispose();
});

it("Wandbohlen verwenden echtes Holz pro Brett und setzen die Maserung über Feldgrenzen fort", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  for (const [size, lang] of [
    [{ x: 4, y: 0.26, z: 0.06 }, "x"],
    [{ x: 0.06, y: 0.26, z: 4 }, "z"],
  ] as const) {
    const mit = { x: 2, y: -1.5, z: 10 };
    const a = baueWandbohle("a", size, mit, scene);
    const b = baueWandbohle(
      "b",
      size,
      { ...mit, [lang]: mit[lang] + size[lang] },
      scene,
    );
    const uvA = a.getVerticesData(VertexBuffer.UVKind)!;
    const uvB = b.getVerticesData(VertexBuffer.UVKind)!;
    const u = (uv: typeof uvA) => Array.from(uv).filter((_, i) => i % 2 === 0);
    expect(u(uvA)).toEqual(u(uvB));
    expect(Math.max(...u(uvA)) - Math.min(...u(uvA))).toBeLessThan(0.16);
    const rand = (m: typeof a, seite: number) => {
      const p = m.getVerticesData(VertexBuffer.PositionKind)!;
      const n = m.getVerticesData(VertexBuffer.NormalKind)!;
      const uv = m.getVerticesData(VertexBuffer.UVKind)!;
      const v: number[] = [];
      const l = lang === "x" ? 0 : 2;
      for (let i = 0; i < p.length / 3; i++)
        if (
          Math.abs(n[i * 3 + l]!) < 0.5 &&
          Math.abs(p[i * 3 + l]! - seite * 2) < 1e-6
        )
          v.push(uv[i * 2 + 1]!);
      return v;
    };
    const rechts = rand(a, 1);
    const links = rand(b, -1);
    expect(rechts.length).toBeGreaterThan(0);
    expect(links.length).toBe(rechts.length);
    for (const v of rechts) expect(v).toBeCloseTo(links[0]!);
    expect(a.isPickable).toBe(false);
  }
  scene.dispose();
  engine.dispose();
});

it("seitliches Erdrelief bleibt hinter der Vorderseite von Holzbohlen", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const size = { x: 8, y: 3, z: 1.4 };
  const mitte = { x: 12, y: -1, z: 20 };
  const mesh = baueErdwand("wand", size, mitte, scene, 2);
  const p = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  // Die Bohlen stehen 5 cm vor der Erde; das Relief darf sie nicht durchstoßen.
  for (let i = 0; i < p.length; i += 3) {
    expect(Math.abs(p[i]!)).toBeLessThanOrEqual(size.x / 2 + 0.04 + 1e-6);
    expect(Math.abs(p[i + 2]!)).toBeLessThanOrEqual(size.z / 2 + 0.04 + 1e-6);
  }
  scene.dispose();
  engine.dispose();
});

it("Laufroste bestehen aus versetzten Brettern mit echten Fugen und leicht unebenen Oberkanten", () => {
  const size = { x: 12, y: 0.04, z: 3.2 };
  const mitte = { x: 0, y: -2.7, z: 18 };
  const a = laufrostBretter(size, mitte);
  expect(a).toEqual(laufrostBretter(size, mitte));
  expect(a.length).toBeGreaterThan(35);
  expect(new Set(a.map((b) => b.size.x.toFixed(3))).size).toBeGreaterThan(4);
  expect(new Set(a.map((b) => b.center.y.toFixed(3))).size).toBeGreaterThan(4);
  for (const b of a) {
    expect(Math.abs(b.center.x) + b.size.x / 2).toBeLessThanOrEqual(
      size.x / 2 + 0.00001,
    );
    expect(Math.abs(b.center.z) + b.size.z / 2).toBeLessThanOrEqual(
      size.z / 2 + 0.00001,
    );
    expect(b.center.y + b.size.y / 2).toBeLessThan(0.06);
  }
  expect(a.reduce((sum, b) => sum + b.size.x * b.size.z, 0)).toBeLessThan(
    size.x * size.z * 0.91,
  );
});

it("Schlammboden besitzt flache Mulden und nasse Stellen, bleibt bündig und günstig", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const size = { x: 8, y: 0.04, z: 3 };
  const mitte = { x: 2, y: -2.68, z: 18 };
  const mesh = baueSchlamm("schlamm", size, mitte, scene);
  const wieder = baueSchlamm("wieder", size, mitte, scene);
  const p = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const farben = mesh.getVerticesData(VertexBuffer.ColorKind)!;
  expect(p).toEqual(wieder.getVerticesData(VertexBuffer.PositionKind));
  expect(mesh.isPickable).toBe(false);
  expect(mesh.getTotalIndices() / 3).toBeLessThan(400);
  const hoehen: number[] = [];
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = [p[i]!, p[i + 1]!, p[i + 2]!];
    expect(Math.abs(x)).toBeLessThanOrEqual(size.x / 2 + 0.00001);
    expect(Math.abs(z)).toBeLessThanOrEqual(size.z / 2 + 0.00001);
    expect(y).toBeGreaterThan(-size.y / 2);
    expect(y).toBeLessThan(0.038);
    if (
      Math.abs(x) > size.x / 2 - 0.00001 ||
      Math.abs(z) > size.z / 2 - 0.00001
    )
      expect(y).toBeCloseTo(-size.y / 2 + 0.006);
    hoehen.push(y);
  }
  expect(Math.max(...hoehen) - Math.min(...hoehen)).toBeGreaterThan(0.025);
  const toene = Array.from(farben).filter((_, i) => i % 4 === 0);
  expect(Math.max(...toene) - Math.min(...toene)).toBeGreaterThan(0.25);
  const normalen = mesh.getVerticesData(VertexBuffer.NormalKind)!;
  expect(normalen[1]).toBeGreaterThan(0.9);
  scene.dispose();
  engine.dispose();
});

it("gestaffelte Sandsacklagen behalten die Oberkante und bilden eine tiefere Brüstung", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const size = { x: 1.3, y: 0.35, z: 0.45 };
  const reihe = baueSackReihe("reihe", size, scene);
  const stapel = baueSackStapel("stapel", size, scene, 17);
  expect(stapel.getTotalVertices()).toBeGreaterThan(
    reihe.getTotalVertices() * 1.5,
  );
  const b = stapel.getBoundingInfo().boundingBox;
  expect(b.maximum.y).toBeLessThanOrEqual(0.176);
  expect(b.minimum.y).toBeLessThan(-0.3);
  expect(b.maximum.x - b.minimum.x).toBeLessThanOrEqual(1.31);
  expect(stapel.getVerticesData(VertexBuffer.ColorKind)).not.toBeNull();
  scene.dispose();
  engine.dispose();
});

it("Draht besteht aus texturierbaren Röhren samt Stacheln statt flachen Linien", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const mesh = baueDraht(
    "draht",
    [[new Vector3(0, 1, 0), new Vector3(2, 1, 0)]],
    scene,
  );
  expect(mesh.getTotalVertices()).toBeGreaterThan(50);
  expect(mesh.getVerticesData(VertexBuffer.UVKind)).not.toBeNull();
  expect(mesh.getBoundingInfo().boundingBox.minimum.y).toBeLessThan(0.95);
  scene.dispose();
  engine.dispose();
});

it("jede Laufrostbohle verwendet einen einzelnen Holzstreifen ohne aufgemalte Fugen", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const mesh = baueLaufrost(
    "rost",
    { x: 2, y: 0.04, z: 1.4 },
    { x: 0, y: -2.7, z: 18 },
    scene,
  );
  const uv = mesh.getVerticesData(VertexBuffer.UVKind)!;
  // Ein Quader hat 24 Vertices, jeweils zwei UV-Komponenten.
  for (let i = 0; i < uv.length; i += 48) {
    const u = Array.from(uv.slice(i, i + 48)).filter((_, j) => j % 2 === 0);
    expect(Math.max(...u) - Math.min(...u)).toBeLessThan(0.16);
  }
  scene.dispose();
  engine.dispose();
});

it("Erdblöcke schließen bündig an: keine Fuge an der Berührfläche, Verdecktes entfällt (HL-50)", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const size = { x: 4, y: 3, z: 4 };
  const mitte = { x: 0, y: 0, z: 0 };
  // Ein gleich hoher Nachbar liegt an der Ostseite an (x > 2).
  const frei = baueErdwand("frei", size, mitte, scene, 2);
  const neben = baueErdwand("neben", size, mitte, scene, 2, (p) => p.x > 2);
  const ost = (m: typeof frei) =>
    m
      .getVerticesData(VertexBuffer.PositionKind)!
      .filter((x, i) => i % 3 === 0 && x > 1.8);
  expect(ost(frei).some((x) => Math.abs(x - 2) > 0.02)).toBe(true);
  expect(ost(neben).every((x) => Math.abs(x - 2) < 1e-6 || x < 1.95)).toBe(
    true,
  );
  expect(neben.getTotalIndices()).toBeLessThan(frei.getTotalIndices());
  scene.dispose();
  engine.dispose();
});
