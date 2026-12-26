import { NullEngine, Scene, VertexBuffer, type Mesh } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { baueSackStapel, baueSackTruemmer } from "./grabengrafik";
import { baueFlechtwerk, baueWellblech } from "./verbau";

let engine: NullEngine;
let scene: Scene;
beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
});
afterEach(() => {
  scene.dispose();
  engine.dispose();
});

const punkte = (m: Mesh) => {
  const p = m.getVerticesData(VertexBuffer.PositionKind)!;
  return Array.from({ length: p.length / 3 }, (_, i) => ({
    x: p[i * 3]!,
    y: p[i * 3 + 1]!,
    z: p[i * 3 + 2]!,
  }));
};

describe("Flechtwerk und Wellblech (HL-51)", () => {
  const mitte = { x: 3, y: -1, z: 9 };

  it.each([
    ["Wand entlang x, Graben nach +z", { x: 4, y: 2, z: 0.06 }, 1],
    ["Wand entlang x, Graben nach −z", { x: 4, y: 2, z: 0.06 }, -1],
    ["Wand entlang z, Graben nach +x", { x: 0.06, y: 2, z: 4 }, 1],
    ["Wand entlang z, Graben nach −x", { x: 0.06, y: 2, z: 4 }, -1],
  ] as const)("Flechtwerk zeigt in den Graben: %s", (_n, size, vorn) => {
    const m = baueFlechtwerk("f", size, mitte, vorn, scene);
    const p = punkte(m);
    const idx = m.getIndices()!;
    const quer = size.x > size.z ? "z" : "x";
    // Babylon ist linkshändig: Die Vorderseite liegt (b−a)×(c−a) gegenüber.
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [p[idx[i]!]!, p[idx[i + 1]!]!, p[idx[i + 2]!]!];
      const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
      const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
      const n = quer === "z" ? u.x * v.y - u.y * v.x : u.y * v.z - u.z * v.y;
      expect(Math.sign(-n)).toBe(vorn);
    }
    // Die Ruten schwingen um die Staken, bleiben aber dicht an der Wand.
    const tiefen = p.map((q) => q[quer]);
    expect(Math.max(...tiefen) - Math.min(...tiefen)).toBeGreaterThan(0.05);
    expect(Math.max(...tiefen.map(Math.abs))).toBeLessThan(0.06);
  });

  it("Wellblech besteht aus einzelnen Tafeln, verschieden hoch, über die ganze Wand", () => {
    const m = baueWellblech("w", { x: 4, y: 2, z: 0.06 }, mitte, scene);
    const p = punkte(m);
    expect(p.length).toBe(4 * 24);
    expect(Math.min(...p.map((q) => q.x))).toBeLessThan(-1.98);
    expect(Math.max(...p.map((q) => q.x))).toBeGreaterThan(1.98);
    const hoehen = new Set(p.filter((q) => q.y > 0).map((q) => q.y.toFixed(2)));
    expect(hoehen.size).toBeGreaterThan(2);
  });
});

describe("Sandsäcke (HL-51)", () => {
  it("liegen im Verband: über jeder Fuge der unteren Lage liegt ein Sack", () => {
    const size = { x: 2.08, y: 0.35, z: 0.45 };
    const p = punkte(baueSackStapel("s", size, scene, 3));
    // Belegung an einer Stelle x: höchster Sackrücken je Lage.
    const dicke = (x: number, von: number, bis: number) => {
      const q = p.filter(
        (k) => Math.abs(k.x - x) < 0.03 && k.y > von && k.y < bis,
      );
      return q.length === 0
        ? 0
        : Math.max(...q.map((k) => k.y)) - Math.min(...q.map((k) => k.y));
    };
    // Oben sind bei ±0,52 Fugen, in der mittleren Lage bei ±0,26.
    expect(dicke(0.52, 0.03, 0.2)).toBeLessThan(dicke(0.26, 0.03, 0.2));
    const xs = p.map((k) => k.x);
    expect(Math.max(...xs)).toBeLessThanOrEqual(1.04);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-1.04);
  });

  it("heruntergerissene Säcke liegen auf dem Feuertritt an der Wand und draußen auf dem Feld", () => {
    const opt = {
      breite: 1.4,
      innenTief: 1.38,
      aussenTief: 0.58,
      dicke: 1.2,
      feld: 1,
    };
    for (let saat = 0; saat < 12; saat += 1) {
      const p = punkte(baueSackTruemmer("t", opt, scene, saat));
      const innen = p.filter((q) => q.z < 0);
      const aussen = p.filter((q) => q.z > 1.2);
      expect(innen.length).toBe(2 * aussen.length);
      // Nicht im Weg: höchstens gut einen halben Meter vor der Wand.
      expect(Math.min(...innen.map((q) => q.z))).toBeGreaterThan(-0.55);
      // Sie liegen auf, statt zu schweben oder zu versinken.
      expect(Math.min(...innen.map((q) => q.y))).toBeGreaterThan(-1.46);
      expect(Math.min(...innen.map((q) => q.y))).toBeLessThan(-1.36);
      expect(Math.min(...aussen.map((q) => q.y))).toBeLessThan(-0.56);
    }
  });
});
