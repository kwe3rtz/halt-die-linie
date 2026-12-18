// HL-44: Treffen muss sich ehrlich anfühlen. Aus der Hüfte auf die Brustmitte
// eines gehenden Toten, gemessen mit den echten Trefferkörpern.
import { describe, expect, it } from "vitest";
import { neuesBild, schreibeBild, type BildQuelle } from "./koerperbild";
import { koerperVon, trefferImKoerper } from "./trefferkoerper";
import { streueRichtung, streuWinkel } from "./zielen";
import { createRng } from "./rng";
import { langgewehrM98, pistoleP08 } from "../data/waffen";
import type { WeaponDef } from "../data/schema";
import type { Glied } from "../data/trefferkoerper-typen";
import type { Vec3 } from "./math";

const AUGE: Vec3 = { x: 0, y: 1.6, z: 0 };

function trefferQuote(
  art: string,
  abstand: number,
  glied: Glied,
  waffe: WeaponDef,
  anteil: number,
): number {
  const q: BildQuelle = {
    defId: art,
    zustand: "anmarsch",
    pos: { x: 0, y: 0, z: abstand },
    blick: { x: 0, z: -1 },
    kletterRest: 0,
    kletterDauer: 1.5,
    kriecht: false,
    betaeubtRest: 0,
    letzterTreffer: -1,
  };
  const bild = neuesBild(q);
  for (let i = 0; i < 20; i++) {
    q.pos = { x: 0, y: 0, z: abstand - i * 0.02 };
    schreibeBild(bild, q, AUGE, 1 / 60);
  }
  const k = koerperVon(art, { zustand: "anmarsch", pos: q.pos, bild });
  const kap = k.filter((x) => x.glied === glied);
  const mitte = {
    x: kap.reduce((s, c) => s + c.a.x + c.b.x, 0) / (2 * kap.length),
    y: kap.reduce((s, c) => s + c.a.y + c.b.y, 0) / (2 * kap.length),
    z: kap.reduce((s, c) => s + c.a.z + c.b.z, 0) / (2 * kap.length),
  };
  const l = Math.hypot(mitte.x - AUGE.x, mitte.y - AUGE.y, mitte.z - AUGE.z);
  const dir = {
    x: (mitte.x - AUGE.x) / l,
    y: (mitte.y - AUGE.y) / l,
    z: (mitte.z - AUGE.z) / l,
  };
  const rng = createRng(5);
  let treffer = 0;
  const n = 2000;
  for (let i = 0; i < n; i++) {
    const d = streueRichtung(dir, streuWinkel(waffe, anteil), rng);
    if (trefferImKoerper(AUGE, d, k, 100)?.glied === glied) treffer++;
  }
  return treffer / n;
}

describe("Treffgenauigkeit aus der Hüfte (HL-44)", () => {
  it.each(["schlurfer", "laeufer", "brocken"])(
    "%s: M98 auf 20 m trifft die Brust zu ≥ 95 %",
    (art) => {
      expect(
        trefferQuote(art, 20, "rumpf", langgewehrM98, 0),
      ).toBeGreaterThanOrEqual(0.95);
    },
  );

  it.each(["schlurfer", "laeufer", "brocken"])(
    "%s: P08 auf 15 m trifft die Brust zu ≥ 90 %",
    (art) => {
      expect(
        trefferQuote(art, 15, "rumpf", pistoleP08, 0),
      ).toBeGreaterThanOrEqual(0.9);
    },
  );

  it.each([
    [langgewehrM98, 50],
    [pistoleP08, 25],
  ] as const)("%s: weit draußen ist gezielt am Kopf klar besser", (w, m) => {
    const huefte = trefferQuote("schlurfer", m, "kopf", w, 0);
    const gezielt = trefferQuote("schlurfer", m, "kopf", w, 1);
    expect(gezielt).toBeGreaterThan(huefte + 0.15);
    expect(gezielt).toBeGreaterThanOrEqual(0.9);
  });
});
