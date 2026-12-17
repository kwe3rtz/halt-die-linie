import { describe, expect, it } from "vitest";
import { TREFFER_KOERPER } from "../data/trefferkoerper";
import {
  TREFFER_HALTUNGEN,
  type TrefferHaltung,
  type TrefferKoerperArt,
} from "../data/trefferkoerper-typen";
import { KLETTERN_S } from "../data/wirtschaft";
import { pistoleP08 } from "../data/waffen";
import { createCollisionWorld } from "./collision";
import type { Vec3 } from "./math";
import { createWeaponState, fire } from "./weapon";
import {
  haltungFuer,
  koerperInWelt,
  koerperVon,
  strahlKapsel,
  trefferImKoerper,
} from "./trefferkoerper";

const ARTEN: readonly TrefferKoerperArt[] = ["schlurfer", "laeufer", "brocken"];
const SUED = { x: 0, z: -1 };

function kopfMitte(art: TrefferKoerperArt, h: TrefferHaltung): Vec3 {
  const k = TREFFER_KOERPER[art][h].find((x) => x.g === "kopf");
  if (!k) throw new Error("kein Kopf");
  return {
    x: (k.a[0] + k.b[0]) / 2,
    y: (k.a[1] + k.b[1]) / 2,
    z: (k.a[2] + k.b[2]) / 2,
  };
}

/** Waagrechter Schuss entlang +x auf Höhe y, z, aus 5 m Abstand. */
function schussSeitlich(ziel: Vec3): { o: Vec3; d: Vec3 } {
  return {
    o: { x: ziel.x - 5, y: ziel.y, z: ziel.z },
    d: { x: 1, y: 0, z: 0 },
  };
}

describe("strahlKapsel", () => {
  const a = { x: 0, y: 0, z: 0 };
  const b = { x: 0, y: 1, z: 0 };
  it("trifft den Mantel von vorn", () => {
    const t = strahlKapsel(
      { x: -2, y: 0.5, z: 0 },
      { x: 1, y: 0, z: 0 },
      a,
      b,
      0.2,
    );
    expect(t).toBeCloseTo(1.8, 6);
  });
  it("trifft die Kugel am Ende", () => {
    const t = strahlKapsel(
      { x: -2, y: 1.1, z: 0 },
      { x: 1, y: 0, z: 0 },
      a,
      b,
      0.2,
    );
    expect(t).toBeDefined();
    expect(t ?? 0).toBeGreaterThan(1.8);
  });
  it("geht knapp vorbei", () => {
    expect(
      strahlKapsel({ x: -2, y: 0.5, z: 0.21 }, { x: 1, y: 0, z: 0 }, a, b, 0.2),
    ).toBeUndefined();
    expect(
      strahlKapsel({ x: -2, y: 1.21, z: 0 }, { x: 1, y: 0, z: 0 }, a, b, 0.2),
    ).toBeUndefined();
  });
  it("Strahl entlang der Achse trifft die Endkugel", () => {
    const t = strahlKapsel(
      { x: 0, y: 3, z: 0 },
      { x: 0, y: -1, z: 0 },
      a,
      b,
      0.2,
    );
    expect(t).toBeCloseTo(1.8, 6);
  });
  it("hinter dem Ursprung zählt nicht", () => {
    expect(
      strahlKapsel({ x: 2, y: 0.5, z: 0 }, { x: 1, y: 0, z: 0 }, a, b, 0.2),
    ).toBeUndefined();
  });
});

describe("haltungFuer", () => {
  it("Lauf, Schlag, Klettern in Vierteln, tot ohne Körper", () => {
    expect(haltungFuer("schlurfer", "anmarsch", 0)).toBe("gehen");
    expect(haltungFuer("laeufer", "anmarsch", 0)).toBe("rennen");
    expect(haltungFuer("laeufer", "im_graben", 0)).toBe("rennen");
    expect(haltungFuer("brocken", "im_graben", 0)).toBe("gehen");
    expect(haltungFuer("brocken", "angriff", 0)).toBe("schlagen");
    expect(haltungFuer("schlurfer", "an_bruestung", 0)).toBe("schlagen");
    expect(haltungFuer("schlurfer", "klettern", KLETTERN_S)).toBe("klettern1");
    expect(haltungFuer("schlurfer", "klettern", KLETTERN_S * 0.6)).toBe(
      "klettern2",
    );
    expect(haltungFuer("schlurfer", "klettern", KLETTERN_S * 0.3)).toBe(
      "klettern3",
    );
    expect(haltungFuer("schlurfer", "klettern", 0)).toBe("klettern4");
    expect(haltungFuer("schlurfer", "tot", 0)).toBeNull();
  });
});

describe("koerperInWelt", () => {
  it("dreht mit dem Blick und verschiebt zum Fuß", () => {
    const lokal = TREFFER_KOERPER.brocken.gehen;
    const welt = koerperInWelt(
      "brocken",
      "gehen",
      { x: 10, y: 2, z: 5 },
      {
        x: 1,
        z: 0,
      },
    );
    // Blick +x: lokales +z wird Welt +x, lokales +x (links) wird Welt −z.
    const l = lokal[0];
    const w = welt[0];
    expect(w?.a.x).toBeCloseTo(10 + (l?.a[2] ?? 0), 6);
    expect(w?.a.y).toBeCloseTo(2 + (l?.a[1] ?? 0), 6);
    expect(w?.a.z).toBeCloseTo(5 - (l?.a[0] ?? 0), 6);
  });
  it("unbekannte Art nimmt den Schlurfer", () => {
    expect(koerperInWelt("xyz", "gehen", { x: 0, y: 0, z: 0 }, SUED)).toEqual(
      koerperInWelt("schlurfer", "gehen", { x: 0, y: 0, z: 0 }, SUED),
    );
  });
});

describe("Trefferkörper (HL-33)", () => {
  const fuss = { x: 0, y: 0, z: 0 };

  it.each(ARTEN)("%s: Kopfmitte in jeder Haltung ist „kopf“", (art) => {
    for (const h of TREFFER_HALTUNGEN) {
      const ks = koerperInWelt(art, h, fuss, SUED);
      const m = kopfMitte(art, h);
      // Lokal → Welt bei Blick nach Süden: x → −x, z → −z.
      const ziel = { x: -m.x, y: m.y, z: -m.z };
      // von vorn (Süden) und von der Seite
      const vorn = trefferImKoerper(
        { x: ziel.x, y: ziel.y, z: ziel.z - 6 },
        { x: 0, y: 0, z: 1 },
        ks,
        50,
      );
      expect(vorn?.glied, `${art}/${h} von vorn`).toBe("kopf");
      // Von der Seite verdecken beim Klettern die hochgestreckten Arme den Kopf.
      if (!h.startsWith("klettern")) {
        const s = schussSeitlich(ziel);
        expect(trefferImKoerper(s.o, s.d, ks, 50)?.glied, `${art}/${h}`).toBe(
          "kopf",
        );
      }
    }
  });

  it.each(ARTEN)("%s: 5 cm seitlich neben dem Kopf kein Treffer", (art) => {
    for (const h of ["gehen", "rennen", "schlagen"] as const) {
      const ks = koerperInWelt(art, h, fuss, SUED);
      const kopf = ks.find((k) => k.glied === "kopf");
      if (!kopf) throw new Error("kein Kopf");
      const mitte = {
        x: (kopf.a.x + kopf.b.x) / 2,
        y: (kopf.a.y + kopf.b.y) / 2,
        z: (kopf.a.z + kopf.b.z) / 2,
      };
      // Senkrechter Abstand zur Kopfachse in x-Richtung (Schuss von vorn).
      const neben = { ...mitte, x: mitte.x + kopf.r + 0.05 };
      const t = trefferImKoerper(
        { x: neben.x, y: neben.y, z: neben.z - 6 },
        { x: 0, y: 0, z: 1 },
        ks,
        50,
      );
      expect(t, `${art}/${h}`).toBeUndefined();
    }
  });

  it("Brocken-Kopf trifft von vorn auf Augenhöhe", () => {
    const ks = koerperInWelt("brocken", "gehen", { x: 3, y: 0, z: 10 }, SUED);
    const m = kopfMitte("brocken", "gehen");
    const t = trefferImKoerper(
      { x: 3 - m.x, y: m.y, z: 0 },
      { x: 0, y: 0, z: 1 },
      ks,
      50,
    );
    expect(t?.glied).toBe("kopf");
  });

  it.each(ARTEN)("%s: Bein unter 0,8 m ist „bein“", (art) => {
    for (const h of ["gehen", "rennen", "schlagen"] as const) {
      const ks = koerperInWelt(art, h, fuss, SUED);
      for (const g of ["beinL", "beinR"] as const) {
        const ober = ks.find((k) => k.glied === g);
        if (!ober) throw new Error("kein Bein");
        // Punkt auf dem Oberschenkel bei 0,7 m Höhe.
        const s = (0.7 - ober.a.y) / (ober.b.y - ober.a.y);
        const p = {
          x: ober.a.x + (ober.b.x - ober.a.x) * s,
          z: ober.a.z + (ober.b.z - ober.a.z) * s,
        };
        const t = trefferImKoerper(
          { x: p.x, y: 0.7, z: p.z - 6 },
          { x: 0, y: 0, z: 1 },
          ks,
          50,
        );
        expect(t?.glied, `${art}/${h}/${g}`).toMatch(/^bein/);
      }
    }
  });

  it("nächster Körperteil gewinnt, Reichweite begrenzt", () => {
    const ks = koerperInWelt("schlurfer", "gehen", fuss, SUED);
    const m = kopfMitte("schlurfer", "gehen");
    const o = { x: -m.x, y: m.y, z: -6 };
    expect(trefferImKoerper(o, { x: 0, y: 0, z: 1 }, ks, 3)).toBeUndefined();
    const t = trefferImKoerper(o, { x: 0, y: 0, z: 1 }, ks, 50);
    expect(t?.distanz).toBeGreaterThan(5);
    expect(t?.distanz).toBeLessThan(6.2);
  });
});

describe("Schuss gegen den Trefferkörper (HL-33)", () => {
  const welt = createCollisionWorld({ boxes: [], spawnPoints: [] });
  const PRESS = { gedrueckt: true, flanke: true };
  // Kletternder Brocken (Mitte der Bahn) 10 m vor dem Schützen, Blick zu ihm.
  const gegner = {
    zustand: "klettern" as const,
    kletterRest: KLETTERN_S * 0.6,
    pos: { x: 0, y: 0.4, z: 10 },
    blick: SUED,
  };
  const koerper = koerperVon("brocken", gegner);
  const kopf = koerper.find((k) => k.glied === "kopf");
  if (!kopf) throw new Error("kein Kopf");
  const mitte = {
    x: (kopf.a.x + kopf.b.x) / 2,
    y: (kopf.a.y + kopf.b.y) / 2,
  };
  const schuss = (x: number, ks = koerper, y = mitte.y) =>
    fire(
      createWeaponState(pistoleP08),
      welt,
      { x, y, z: 0 },
      { x: 0, y: 0, z: 1 },
      // ohne Geschossabfall, damit die Höhe exakt bleibt
      { ...pistoleP08, handling: { ...pistoleP08.handling, muendungsV: 1e9 } },
      PRESS,
      [
        {
          id: 7,
          pos: gegner.pos,
          radius: 0.35,
          height: 1.8,
          koerper: () => ks,
        },
      ],
    );

  it("Kopf eines Kletternden: Treffer mit Körperteil „kopf“", () => {
    const r = schuss(mitte.x);
    expect(r.gegnerTreffer?.[0]).toMatchObject({ enemyId: 7, glied: "kopf" });
  });

  it("5 cm neben dem Kopf: beim Klettern höchstens der Arm daneben", () => {
    const r = schuss(mitte.x + kopf.r + 0.05);
    expect(r.gegnerTreffer?.[0]?.glied).not.toBe("kopf");
  });

  it("5 cm neben dem Kopf eines Gehenden: kein Treffer", () => {
    const geht = koerperVon("brocken", { ...gegner, zustand: "anmarsch" });
    const k = geht.find((x) => x.glied === "kopf");
    if (!k) throw new Error("kein Kopf");
    const y = (k.a.y + k.b.y) / 2;
    const x = (k.a.x + k.b.x) / 2;
    expect(schuss(x, geht, y).gegnerTreffer?.[0]?.glied).toBe("kopf");
    const rechts = Math.max(k.a.x, k.b.x) + k.r + 0.05;
    expect(schuss(rechts, geht, y).gegnerTreffer).toBeUndefined();
  });

  it("Tote haben keinen Trefferkörper", () => {
    expect(koerperVon("brocken", { ...gegner, zustand: "tot" })).toEqual([]);
  });
});
