import { describe, expect, it } from "vitest";
import { KLETTERN_S } from "../data/wirtschaft";
import {
  bildRollen,
  bildStand,
  bildVersatz,
  lebendAnimation,
  neuesBild,
  schreibeBild,
  UEBERBLENDUNG_S,
  type BildQuelle,
} from "./koerperbild";
import { gelenkStand } from "./zombie-pose";

const DT = 1 / 60;
const SPIELER = { x: 0, y: 1.6, z: 0 };

function quelle(teil: Partial<BildQuelle> = {}): BildQuelle {
  return {
    defId: "schlurfer",
    zustand: "anmarsch",
    pos: { x: 0, y: 0, z: 10 },
    blick: { x: 0, z: -1 },
    kletterRest: 0,
    kletterDauer: KLETTERN_S,
    kriecht: false,
    betaeubtRest: 0,
    letzterTreffer: -1,
    ...teil,
  };
}

describe("Körperbild (HL-33)", () => {
  it("Bewegung je Zustand", () => {
    expect(lebendAnimation("schlurfer", "anmarsch")).toBe("gehen");
    expect(lebendAnimation("laeufer", "anmarsch")).toBe("rennen");
    expect(lebendAnimation("brocken", "angriff")).toBe("schlagen");
    expect(lebendAnimation("brocken", "an_bruestung")).toBe("schlagen");
    expect(lebendAnimation("schlurfer", "klettern")).toBe("klettern");
    expect(lebendAnimation("schlurfer", "tot")).toBeNull();
  });

  it("blickt beim Gehen in Laufrichtung und läuft im Takt", () => {
    const q = quelle({ blick: { x: 1, z: 0 } });
    const b = neuesBild(q);
    for (let i = 0; i < 120; i++) {
      q.pos = { ...q.pos, z: q.pos.z - 2.6 * DT };
      schreibeBild(b, q, SPIELER, DT);
    }
    expect(Math.abs(Math.abs(b.dreh) - Math.PI)).toBeLessThan(0.05);
    expect(b.tempo).toBeCloseTo(2.6, 1);
    expect(b.zeit).toBeGreaterThan(1.5);
  });

  it("Zustandswechsel blendet über und endet nach der Überblendung", () => {
    const q = quelle();
    const b = neuesBild(q);
    schreibeBild(b, q, SPIELER, DT);
    q.zustand = "angriff";
    schreibeBild(b, q, SPIELER, DT);
    expect(b.anim).toBe("schlagen");
    expect(b.vorher).toBe("gehen");
    expect(b.blende).toBeGreaterThan(0);
    expect(b.blende).toBeLessThan(1);
    const mitte = bildStand("schlurfer", b).rot.oberarmR;
    const rein = gelenkStand("schlurfer", "schlagen", b.zeit).rot.oberarmR;
    expect(mitte).not.toEqual(rein);
    for (let t = 0; t < UEBERBLENDUNG_S + DT; t += DT) {
      schreibeBild(b, q, SPIELER, DT);
    }
    expect(b.blende).toBe(1);
    expect(b.vorher).toBeNull();
  });

  it("Klettern folgt dem Kletterfortschritt der Sim", () => {
    const q = quelle({ zustand: "klettern", kletterRest: KLETTERN_S * 0.4 });
    const b = neuesBild(q);
    expect(b.zeit).toBeCloseTo(KLETTERN_S * 0.6, 6);
    q.kletterRest = KLETTERN_S * 0.1;
    schreibeBild(b, q, SPIELER, DT);
    expect(b.zeit).toBeCloseTo(KLETTERN_S * 0.9, 6);
  });

  it("Treffer: Zucken weg vom Spieler, dann abgeklungen", () => {
    const q = quelle();
    const b = neuesBild(q);
    q.letzterTreffer = 5;
    schreibeBild(b, q, SPIELER, DT);
    expect(b.seitTreffer).toBe(0);
    expect(bildVersatz(b).z).toBeGreaterThan(0.05);
    for (let i = 0; i < 30; i++) schreibeBild(b, q, SPIELER, DT);
    expect(Math.hypot(bildVersatz(b).x, bildVersatz(b).z)).toBe(0);
  });

  it("betäubt: taumelt seitlich", () => {
    const q = quelle({ betaeubtRest: 1 });
    const b = neuesBild(q);
    let max = 0;
    for (let i = 0; i < 30; i++) {
      schreibeBild(b, q, SPIELER, DT);
      max = Math.max(max, Math.abs(bildRollen(b)));
    }
    expect(max).toBeGreaterThan(0.1);
  });

  it("deterministisch: gleiche Eingaben, gleiches Bild", () => {
    const lauf = () => {
      const q = quelle();
      const b = neuesBild(q);
      for (let i = 0; i < 90; i++) {
        q.pos = { ...q.pos, x: q.pos.x + 0.01, z: q.pos.z - 0.03 };
        if (i === 40) q.zustand = "angriff";
        schreibeBild(b, q, SPIELER, DT);
      }
      return b;
    };
    expect(lauf()).toEqual(lauf());
  });
});
