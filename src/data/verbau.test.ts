// HL-51: der Verbau im gebrochenen Graben als Daten.
import { describe, expect, it } from "vitest";
import { createSim, type InputCommand } from "../sim/index";
import { createCollisionWorld, type LevelBox } from "../sim/collision";
import { HINTERER_GRABEN, NISCHEN_FORM, OFFEN, VERBINDUNGEN } from "./graben";
import { GRABEN_SOHLE, verkleidung } from "./module";
import { sektorGreybox } from "./sektor";

const boxen = sektorGreybox.boxes;
const platten = boxen.filter(
  (b) => b.oberflaeche === "flechtwerk" || b.oberflaeche === "wellblech",
);
const unten = (b: LevelBox) => b.center.y - b.size.y / 2;
const offen = (x: number, z: number) =>
  OFFEN.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ);
/** Balken der Stützrahmen: liegendes Holz über der Krone. */
const balken = boxen.filter(
  (b) =>
    b.oberflaeche === "holz" && b.nurRender && b.size.y < 0.2 && unten(b) > 0.2,
);

describe("Verbau (HL-51)", () => {
  it("Flechtwerk und Wellblech stehen vor der Erde im Graben und haben keinen Kollider", () => {
    expect(platten.some((b) => b.oberflaeche === "flechtwerk")).toBe(true);
    expect(platten.some((b) => b.oberflaeche === "wellblech")).toBe(true);
    expect(platten.every((b) => b.nurRender === true)).toBe(true);
    const welt = createCollisionWorld(sektorGreybox);
    expect(welt.boxes.length).toBe(boxen.filter((b) => !b.nurRender).length);
    for (const b of platten) {
      const laengsX = b.size.x >= b.size.z;
      const seiten = [-0.2, 0.2].map((d) =>
        offen(b.center.x + (laengsX ? 0 : d), b.center.z + (laengsX ? d : 0)),
      );
      // Genau eine Seite ist der Graben, die andere die Erde.
      expect(seiten.filter(Boolean).length, JSON.stringify(b.center)).toBe(1);
    }
  });

  it("jede Nische hat ihren eigenen Verbau an der Brustwehr", () => {
    for (const n of NISCHEN_FORM) {
      const an = platten.filter(
        (b) =>
          b.size.x > b.size.z &&
          Math.abs(b.center.z - n.bruestungZ) < 0.2 &&
          Math.abs(b.center.x - n.bruestungX) < 3.5,
      );
      const arten = new Set(an.map((b) => b.oberflaeche));
      expect([...arten], n.knoten).toEqual(
        n.verbau === "bohlen" ? [] : [n.verbau],
      );
    }
    expect(new Set(NISCHEN_FORM.map((n) => n.verbau)).size).toBe(3);
  });

  it("Flechtwerk und Blech bilden zusammenhängende Brustwehren statt wechselnder Felder in den Laufgängen", () => {
    for (const b of platten) {
      expect(b.size.x).toBeGreaterThan(b.size.z);
      const nische = NISCHEN_FORM.find((n) =>
        n.stuecke.some(
          (s) =>
            b.center.x > s.minX &&
            b.center.x < s.maxX &&
            Math.abs(b.center.z - s.maxZ) < 0.2,
        ),
      );
      expect(nische?.verbau, JSON.stringify(b.center)).toBe(b.oberflaeche);
    }
  });

  it("Bohlen decken die Wand bis zum freien Kronenstreifen mit schmalen Erdfugen ab", () => {
    const s = {
      a: { x: 0, z: 0 },
      b: { x: 4, z: 0 },
      normale: { x: 0, z: -1 },
      sohle: GRABEN_SOHLE,
      krone: 0.5,
    };
    const bohlen = verkleidung(s, { art: "bohlen", kroneFrei: 0.36 })
      .filter((b) => b.size.x > 3)
      .sort((a, b) => a.center.y - b.center.y);
    expect(bohlen.length).toBeGreaterThan(4);
    expect(unten(bohlen[0]!) - s.sohle).toBeLessThan(0.03);
    for (let i = 1; i < bohlen.length; i++) {
      const davor = bohlen[i - 1]!;
      const luecke = unten(bohlen[i]!) - (davor.center.y + davor.size.y / 2);
      expect(luecke).toBeGreaterThan(0);
      expect(luecke).toBeLessThanOrEqual(0.04);
    }
    const letzte = bohlen.at(-1)!;
    expect(
      s.krone - (letzte.center.y + letzte.size.y / 2),
    ).toBeGreaterThanOrEqual(0.36);
    expect(bohlen.every((b) => b.nurRender)).toBe(true);
  });

  it("Stützrahmen stehen nur in den schmalen Gängen, nie in einer Einmündung", () => {
    expect(balken.length).toBeGreaterThan(6);
    for (const b of balken) {
      const { x, z } = b.center;
      expect(
        [...HINTERER_GRABEN, ...VERBINDUNGEN].some(
          (r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ,
        ),
      ).toBe(true);
      // Beide Enden liegen auf Erde auf.
      const querX = b.size.x > b.size.z;
      for (const s of [-1, 1]) {
        const ex = x + (querX ? (s * b.size.x) / 2 : 0);
        const ez = z + (querX ? 0 : (s * b.size.z) / 2);
        expect(offen(ex, ez), `${x}/${z}`).toBe(false);
      }
    }
  });

  it("auch beim Springen bleibt der Kopf unter den Balken: keiner steht im Bild", () => {
    const sim = createSim(1, sektorGreybox);
    const b = balken[0]!;
    sim._setSpielerPos({
      x: b.center.x,
      y: GRABEN_SOHLE + 0.05,
      z: b.center.z,
    });
    const springen = {
      wechsel: null,
      move: { x: 0, y: 0 },
      look: { dx: 0, dy: 0 },
      buttons: {
        fire: false,
        aim: false,
        sprint: false,
        interact: false,
        ability: false,
        jump: true,
        reload: false,
        nahkampf: false,
      },
    } as InputCommand;
    let hoch = -Infinity;
    for (let t = 0; t < 120; t += 1) {
      sim.tick(springen, 1 / 60);
      hoch = Math.max(hoch, sim.getState().player.pos.y);
    }
    expect(hoch).toBeGreaterThan(GRABEN_SOHLE + 0.8);
    // Auge 1,6 m, davor die Nahebene der Kamera (0,1 m).
    expect(hoch + 1.6 + 0.1).toBeLessThan(Math.min(...balken.map(unten)));
  });
});
