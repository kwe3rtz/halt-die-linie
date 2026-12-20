import { describe, expect, it } from "vitest";
import { KAPSELN_JE_TOTEN } from "./trefferkoerper-debug";
import { gelenkStand, kapselnImModell, ZOMBIE_ARTEN } from "../sim/zombie-pose";
import { kapselLinien, RING_ECKEN } from "./trefferkoerper-linien";

describe("Drahtgitter der Trefferkörper (HL-33)", () => {
  it("zwei geschlossene Ringe im Radius, vier Längslinien", () => {
    const k = {
      glied: "rumpf" as const,
      a: { x: 1, y: 1, z: 2 },
      b: { x: 1, y: 1.5, z: 2 },
      r: 0.15,
    };
    const linien = kapselLinien(k);
    expect(linien).toHaveLength(6);
    const [unten, oben] = linien;
    expect(unten).toHaveLength(RING_ECKEN + 1);
    expect(unten?.[0]).toEqual(unten?.[RING_ECKEN]);
    for (const p of unten ?? []) {
      expect(Math.hypot(p.x - 1, p.z - 2)).toBeCloseTo(0.15, 6);
      expect(p.y).toBeCloseTo(1, 6);
    }
    for (const p of oben ?? []) expect(p.y).toBeCloseTo(1.5, 6);
    for (const l of linien.slice(2)) expect(l).toHaveLength(2);
  });

  it("schräge Achse: Ringpunkte stehen senkrecht zur Achse", () => {
    const k = {
      glied: "armL" as const,
      a: { x: 0, y: 0, z: 0 },
      b: { x: 1, y: 1, z: 0 },
      r: 0.05,
    };
    const [ring] = kapselLinien(k);
    for (const p of ring ?? []) {
      expect(p.x + p.y).toBeCloseTo(0, 6);
      expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(0.05, 6);
    }
  });
});

describe("Debug-Gitter (HL-44)", () => {
  it("hat Platz für jeden Trefferkörper", () => {
    for (const art of ZOMBIE_ARTEN) {
      for (const anim of ["gehen", "rennen", "kriechen"] as const) {
        const stand = gelenkStand(art, anim, 0);
        expect(kapselnImModell(art, stand).length).toBeLessThanOrEqual(
          KAPSELN_JE_TOTEN,
        );
      }
    }
  });
});
