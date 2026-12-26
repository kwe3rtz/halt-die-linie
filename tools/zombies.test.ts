import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { liesGlb, pngAusRgba, pruefeGlb } from "./glb";
import { maengel, MAX_DREIECKE, pruefeOrdner } from "./assets-pruefen";
import {
  baueZombie,
  farbTafelPixel,
  kopfMitteGehen,
  ZOMBIE_ARTEN,
} from "./zombie-modelle";
import { ZOMBIE_ANIMATIONEN } from "../src/render/zombie-animation";
import { zombieDauer } from "../src/sim/zombie-pose";

const { breite, hoehe, rgba } = farbTafelPixel();
const png = pngAusRgba(breite, hoehe, rgba);

describe("Zombie-Modelle (HL-07)", () => {
  it.each(ZOMBIE_ARTEN)(
    "%s: ≤ 4.000 Dreiecke, eine Textur, sechs Animationen",
    (art) => {
      const b = pruefeGlb(baueZombie(art, png));
      expect(b.dreiecke).toBeGreaterThan(300);
      expect(b.dreiecke).toBeLessThanOrEqual(MAX_DREIECKE);
      expect(b.texturen).toBe(1);
      expect([...b.animationen].sort()).toEqual([...ZOMBIE_ANIMATIONEN].sort());
    },
  );

  it.each(ZOMBIE_ARTEN)("%s: Füße stehen auf dem Boden, Größe passt", (art) => {
    const { json } = liesGlb(baueZombie(art, png));
    const pos =
      json.accessors[json.meshes[0].primitives[0].attributes.POSITION];
    expect(pos.min[1]).toBeCloseTo(0, 1);
    expect(pos.max[1]).toBeGreaterThan(1.65);
    expect(pos.max[1]).toBeLessThan(2.05);
  });

  it.each(ZOMBIE_ARTEN)(
    "%s: Kopf liegt beim Gehen in der Kopfzone der Sim (1,55–1,80 m)",
    (art) => {
      for (const t of [0, 0.125, 0.25, 0.375, 0.5]) {
        const { y, z } = kopfMitteGehen(art, t);
        expect(y).toBeGreaterThan(1.58);
        expect(y).toBeLessThan(1.77);
        expect(Math.abs(z)).toBeLessThan(0.22);
      }
    },
  );

  it("gleiche Eingabe, gleiche Datei; eingecheckte Dateien sind aktuell", () => {
    for (const art of ZOMBIE_ARTEN) {
      const neu = baueZombie(art, png);
      expect(Buffer.from(baueZombie(art, png)).equals(Buffer.from(neu))).toBe(
        true,
      );
      const datei = new Uint8Array(
        readFileSync(`public/assets/zombies/${art}.glb`),
      );
      expect(
        Buffer.from(datei).equals(Buffer.from(neu)),
        `${art}.glb neu erzeugen: npm run assets:zombies`,
      ).toBe(true);
    }
  });

  it("assets:pruefen findet keine Mängel im Repo", () => {
    expect(
      pruefeOrdner("public/assets/zombies", readFileSync("CREDITS.md", "utf8")),
    ).toEqual([]);
  });

  it("assets:pruefen meldet fehlende Credits", () => {
    const glb = baueZombie("schlurfer", png);
    expect(maengel("x/schlurfer.glb", glb, "")).toEqual([
      "x/schlurfer.glb: fehlt in CREDITS.md",
    ]);
  });
});

describe("HL-55b: Zeitraster der GLB-Animationen", () => {
  it.each(ZOMBIE_ARTEN)(
    "%s: alle Clips in Sim-Dauer, mindestens 30 Stützstellen je Sekunde",
    (art) => {
      const { json } = liesGlb(baueZombie(art, png));
      for (const anim of ZOMBIE_ANIMATIONEN) {
        const clip = json.animations.find(
          (a: { name: string }) => a.name === anim,
        );
        const zeit = json.accessors[clip.samplers[0].input];
        const dauer = zombieDauer(art, anim);
        expect(zeit.max[0]).toBeCloseTo(dauer, 5);
        expect(zeit.count - 1).toBeGreaterThanOrEqual(Math.ceil(dauer * 30));
      }
    },
  );
});
