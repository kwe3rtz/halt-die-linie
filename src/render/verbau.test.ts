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

  it.each([
    ["x", "z", { x: 4, y: 2, z: 0.06 }],
    ["z", "x", { x: 0.06, y: 2, z: 3 }],
  ] as const)(
    "Wellblech entlang %s: An jedem Stoß liegt eine Tafel klar vor der anderen, auch zum nächsten Wandfeld",
    (laengs, quer, size) => {
      const p = punkte(baueWellblech("w", size, mitte, scene));
      // 24 Ecken je Tafel; Tiefe der Tafelmitte an ihren beiden Enden.
      const enden = Array.from({ length: p.length / 24 }, (_, i) => {
        const t = p.slice(i * 24, i * 24 + 24);
        const m = t.reduce((s, q) => s + q[laengs], 0) / t.length;
        const tiefe = (vorne: boolean) => {
          const e = t.filter((q) => q[laengs] > m === vorne);
          return e.reduce((s, q) => s + q[quer], 0) / e.length;
        };
        return { anfang: tiefe(false), ende: tiefe(true) };
      });
      // Jede Reihe von Tafeln, auch über das Feld hinaus: Ende gegen Anfang.
      for (const a of enden) {
        for (const b of enden) {
          expect(Math.abs(a.ende - b.anfang)).toBeGreaterThan(0.015);
        }
      }
    },
  );
});

/** Zerlegt ein Mesh aus gleich großen Säcken wieder in die einzelnen. */
const saeckeVon = (m: Mesh, anzahl: number) => {
  const p = punkte(m);
  const n = p.length / anzahl;
  expect(Number.isInteger(n)).toBe(true);
  return Array.from({ length: anzahl }, (_, i) => {
    const t = p.slice(i * n, (i + 1) * n);
    const werte = (a: "x" | "y" | "z") => t.map((q) => q[a]);
    return {
      minX: Math.min(...werte("x")),
      maxX: Math.max(...werte("x")),
      minY: Math.min(...werte("y")),
      maxY: Math.max(...werte("y")),
      minZ: Math.min(...werte("z")),
    };
  });
};

describe("Sandsäcke (HL-51)", () => {
  it("liegen im Verband: keine Fuge liegt über einer Fuge der Lage darunter", () => {
    const size = { x: 2.08, y: 0.35, z: 0.45 };
    // Oben und unten vier ganze Säcke, dazwischen drei ganze und zwei halbe.
    const s = saeckeVon(baueSackStapel("s", size, scene, 3), 13);
    const fugen = (lage: typeof s) =>
      lage.slice(1).map((r, i) => (lage[i]!.maxX + r.minX) / 2);
    const oben = fugen(s.slice(0, 4));
    const mitte = fugen(s.slice(4, 9));
    const unten = fugen(s.slice(9));
    expect(s[0]!.minY).toBeGreaterThan(s[4]!.minY);
    expect(s[4]!.minY).toBeGreaterThan(s[9]!.minY);
    for (const m of mitte) {
      for (const f of [...oben, ...unten]) {
        expect(Math.abs(m - f)).toBeGreaterThan(0.2);
      }
    }
    expect(Math.min(...s.map((k) => k.minX))).toBeGreaterThanOrEqual(-1.04);
    expect(Math.max(...s.map((k) => k.maxX))).toBeLessThanOrEqual(1.04);
  });

  it("heruntergerissene Säcke liegen einzeln auf: innen auf dem Feuertritt an der Wand, draußen auf dem Feld", () => {
    const opt = {
      breite: 1.4,
      innenTief: 1.38,
      aussenTief: 0.58,
      dicke: 1.2,
      feld: 1,
    };
    let gelehnt = 0;
    for (let saat = -25; saat < 25; saat += 1) {
      const [a, b, draussen] = saeckeVon(
        baueSackTruemmer("t", opt, scene, saat + 0.4),
        3,
      );
      // Jeder berührt den Boden (−1,38 bzw. −0,58), keiner schwebt.
      for (const [sack, boden] of [
        [a!, -1.38],
        [b!, -1.38],
        [draussen!, -0.58],
      ] as const) {
        expect(sack.minY, `Saat ${saat}`).toBeLessThan(boden + 0.02);
        expect(sack.minY, `Saat ${saat}`).toBeGreaterThan(boden - 0.07);
      }
      // Nicht im Weg: höchstens gut einen halben Meter vor der Wand.
      expect(Math.min(a!.minZ, b!.minZ)).toBeGreaterThan(-0.55);
      expect(draussen!.minZ).toBeGreaterThan(1.2);
      if (b!.maxY > a!.maxY + 0.05) {
        gelehnt += 1;
        // Der gelehnte liegt wirklich auf dem ersten.
        const ueber = Math.min(a!.maxX, b!.maxX) - Math.max(a!.minX, b!.minX);
        expect(ueber, `Saat ${saat}`).toBeGreaterThan(0.08);
      }
    }
    expect(gelehnt).toBeGreaterThan(10);
  });
});
