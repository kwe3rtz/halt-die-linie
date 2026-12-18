import { describe, expect, it } from "vitest";
import type { Glied } from "../data/trefferkoerper-typen";
import { pistoleP08 } from "../data/waffen";
import { createCollisionWorld } from "./collision";
import { neuesBild, type BildQuelle, type KoerperBild } from "./koerperbild";
import type { Vec3 } from "./math";
import { createWeaponState, fire } from "./weapon";
import {
  HUELLE_MITTE_Y,
  HUELLE_RADIUS,
  koerperInWelt,
  koerperVon,
  strahlKapsel,
  strahlNaheKoerper,
  trefferImKoerper,
  type WeltKapsel,
} from "./trefferkoerper";
import {
  gelenkStand,
  kapselnImModell,
  ZOMBIE_ARTEN,
  ZOMBIE_DAUER_S,
  type ModellKapsel,
  type ZombieAnimation,
} from "./zombie-pose";

const LEBEND: readonly ZombieAnimation[] = [
  "gehen",
  "rennen",
  "schlagen",
  "klettern",
];
/** Zeitpunkte je Animation als Anteil der Dauer. */
const ANTEILE = [0, 0.25, 0.5, 0.75];

/** Körper in der Welt: Fuß im Ursprung, Blick nach +z (zum Schützen). */
function koerper(
  art: (typeof ZOMBIE_ARTEN)[number],
  anim: ZombieAnimation,
  anteil: number,
): WeltKapsel[] {
  const stand = gelenkStand(art, anim, anteil * ZOMBIE_DAUER_S[anim]);
  return koerperInWelt(kapselnImModell(art, stand), { x: 0, y: 0, z: 0 }, 0);
}

const mitte = (k: WeltKapsel): Vec3 => ({
  x: (k.a.x + k.b.x) / 2,
  y: (k.a.y + k.b.y) / 2,
  z: (k.a.z + k.b.z) / 2,
});

function kopfVon(ks: readonly WeltKapsel[]): WeltKapsel {
  const k = ks.find((x) => x.glied === "kopf");
  if (!k) throw new Error("kein Kopf");
  return k;
}

/** Schuss aus 10 m vor dem Toten (Augenhöhe 1,6 m) genau auf `ziel`. */
function schussAuf(ks: readonly WeltKapsel[], ziel: Vec3): Glied | undefined {
  const o = { x: ziel.x, y: 1.6, z: 10 };
  const d = { x: ziel.x - o.x, y: ziel.y - o.y, z: ziel.z - o.z };
  const l = Math.hypot(d.x, d.y, d.z);
  return trefferImKoerper(o, { x: d.x / l, y: d.y / l, z: d.z / l }, ks, 50)
    ?.glied;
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

describe("koerperInWelt", () => {
  const k: ModellKapsel[] = [
    { glied: "kopf", a: [0.1, 1, 0.2], b: [0, 0, 0], r: 0.1 },
  ];
  it("spiegelt x wie der glTF-Lader und verschiebt zum Fuß", () => {
    const [w] = koerperInWelt(k, { x: 1, y: 0.5, z: 2 }, 0);
    expect(w?.a.x).toBeCloseTo(0.9, 6);
    expect(w?.a.y).toBeCloseTo(1.5, 6);
    expect(w?.a.z).toBeCloseTo(2.2, 6);
  });
  it("dreht mit dem Blick und addiert den Versatz", () => {
    const [w] = koerperInWelt(k, { x: 0, y: 0, z: 0 }, Math.PI / 2, 0, {
      x: 0.5,
      z: 0,
    });
    expect(w?.a.x).toBeCloseTo(0.7, 6);
    expect(w?.a.z).toBeCloseTo(0.1, 6);
  });
  it("Rollen kippt um die Blickachse", () => {
    const [w] = koerperInWelt(k, { x: 0, y: 0, z: 0 }, 0, 0.3);
    expect(w?.a.y).toBeLessThan(1);
    expect(w?.a.z).toBeCloseTo(0.2, 6);
  });
});

describe("Trefferkörper aus der Haltung (HL-33)", () => {
  for (const art of ZOMBIE_ARTEN) {
    for (const anim of LEBEND) {
      for (const anteil of ANTEILE) {
        it(`${art} ${anim} bei ${anteil}: Kopfmitte ist „kopf“`, () => {
          const ks = koerper(art, anim, anteil);
          expect(schussAuf(ks, mitte(kopfVon(ks)))).toBe("kopf");
        });
      }
    }
  }

  for (const art of ZOMBIE_ARTEN) {
    for (const anim of ["gehen", "rennen"] as const) {
      for (const anteil of ANTEILE) {
        it(`${art} ${anim} bei ${anteil}: 5 cm neben dem Kopf ist kein Treffer`, () => {
          const ks = koerper(art, anim, anteil);
          const k = kopfVon(ks);
          const m = mitte(k);
          const x = Math.max(k.a.x, k.b.x) + k.r + 0.05;
          const o = { x, y: m.y, z: 10 };
          expect(
            trefferImKoerper(o, { x: 0, y: 0, z: -1 }, ks, 50),
          ).toBeUndefined();
        });

        it(`${art} ${anim} bei ${anteil}: Bein unter 0,8 m ist „bein“`, () => {
          const ks = koerper(art, anim, anteil);
          const beine = ks.filter(
            (k) => k.glied.startsWith("bein") && mitte(k).y < 0.8,
          );
          expect(beine.length).toBeGreaterThan(0);
          for (const b of beine) {
            expect(schussAuf(ks, mitte(b))).toMatch(/^bein/);
          }
        });
      }
    }
  }

  it("Brocken-Kopf ist von vorn auf Augenhöhe treffbar", () => {
    const ks = koerper("brocken", "gehen", 0);
    const m = mitte(kopfVon(ks));
    const o = { x: m.x, y: m.y, z: 10 };
    expect(trefferImKoerper(o, { x: 0, y: 0, z: -1 }, ks, 50)?.glied).toBe(
      "kopf",
    );
  });

  it("folgt dem Gangzyklus: Füße und Hände wandern mit der Zeit", () => {
    for (const art of ZOMBIE_ARTEN) {
      const a = koerper(art, "gehen", 0);
      const b = koerper(art, "gehen", 0.5);
      const fuss = (ks: WeltKapsel[]) =>
        ks.filter((k) => k.glied === "beinR").map((k) => k.b.z)[1] ?? 0;
      expect(Math.abs(fuss(a) - fuss(b))).toBeGreaterThan(0.1);
    }
    const s0 = koerper("schlurfer", "schlagen", 0.1);
    const s1 = koerper("schlurfer", "schlagen", 0.5);
    const hand = (ks: WeltKapsel[]) =>
      ks.filter((k) => k.glied === "armR")[1]?.b ?? { x: 0, y: 0, z: 0 };
    const h0 = hand(s0);
    const h1 = hand(s1);
    expect(Math.hypot(h0.x - h1.x, h0.y - h1.y, h0.z - h1.z)).toBeGreaterThan(
      0.1,
    );
  });

  it("nächster Körperteil gewinnt, Reichweite begrenzt", () => {
    const ks = koerper("schlurfer", "gehen", 0);
    const m = mitte(kopfVon(ks));
    const o = { x: m.x, y: m.y, z: 6 };
    const d = { x: 0, y: 0, z: -1 };
    expect(trefferImKoerper(o, d, ks, 3)).toBeUndefined();
    const t = trefferImKoerper(o, d, ks, 50);
    expect(t?.distanz).toBeGreaterThan(5.5);
    expect(t?.distanz).toBeLessThan(6);
  });
});

describe("Hülle des Trefferkörpers (HL-33)", () => {
  it("umschließt jeden Körperteil in jeder Bewegung, mit Platz für Zucken und Taumeln", () => {
    let weitester = 0;
    for (const art of ZOMBIE_ARTEN) {
      for (const anim of [...LEBEND, "kriechen", "kriechSchlag"] as const) {
        for (let n = 0; n < 40; n += 1) {
          for (const k of koerper(art, anim, n / 40)) {
            for (const p of [k.a, k.b]) {
              const d = Math.hypot(p.x, p.y - HUELLE_MITTE_Y, p.z) + k.r;
              weitester = Math.max(weitester, d);
            }
          }
        }
      }
    }
    // Zucken versetzt um höchstens 0,12 m, Taumeln kippt um höchstens 0,18 rad.
    expect(weitester + 0.12 + 0.18 * 2).toBeLessThan(HUELLE_RADIUS);
  });

  it("Strahl nahe dem Körper ja, weit daneben, dahinter oder zu weit weg nein", () => {
    const fuss = { x: 0, y: 0, z: 10 };
    const d = { x: 0, y: 0, z: 1 };
    expect(strahlNaheKoerper({ x: 1.5, y: 1.6, z: 0 }, d, fuss, 50)).toBe(true);
    expect(strahlNaheKoerper({ x: 2.5, y: 1.6, z: 0 }, d, fuss, 50)).toBe(
      false,
    );
    expect(strahlNaheKoerper({ x: 0, y: 1.6, z: 13 }, d, fuss, 50)).toBe(false);
    expect(strahlNaheKoerper({ x: 0, y: 1.6, z: 0 }, d, fuss, 7)).toBe(false);
  });
});

describe("Schuss gegen den Trefferkörper (HL-33)", () => {
  const welt = createCollisionWorld({ boxes: [], spawnPoints: [] });
  const PRESS = { gedrueckt: true, flanke: true };
  const quelle: BildQuelle = {
    defId: "brocken",
    zustand: "anmarsch",
    pos: { x: 0, y: 0, z: 10 },
    blick: { x: 0, z: -1 },
    kletterRest: 0,
    kletterDauer: 1.5,
    kriecht: false,
    betaeubtRest: 0,
    letzterTreffer: -1,
  };
  const bild: KoerperBild = neuesBild(quelle);
  const gegner = { zustand: quelle.zustand, pos: quelle.pos, bild };
  const ks = koerperVon("brocken", gegner);
  const k = kopfVon(ks);
  const m = mitte(k);
  const schuss = (x: number) =>
    fire(
      createWeaponState(pistoleP08),
      welt,
      { x, y: m.y, z: 0 },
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
          koerper: () => koerperVon("brocken", gegner),
        },
      ],
    );

  it("Kopf getroffen: Körperteil „kopf“", () => {
    expect(schuss(m.x).gegnerTreffer?.[0]).toMatchObject({
      enemyId: 7,
      glied: "kopf",
    });
  });

  it("5 cm neben dem Kopf: kein Treffer", () => {
    const x = Math.max(k.a.x, k.b.x) + k.r + 0.05;
    expect(schuss(x).gegnerTreffer).toBeUndefined();
  });

  it("ohne Bein bleibt die Rockhälfte treffbar und zählt als Rumpf (HL-44)", () => {
    const voll = koerperVon("schlurfer", gegner);
    const ohne = koerperVon("schlurfer", { ...gegner, verloren: ["beinR"] });
    expect(ohne.some((k) => k.glied === "beinR")).toBe(false);
    // Unterschenkel, Oberschenkel und Stiefel weg, der Rock bleibt.
    const beinR = voll.filter((k) => k.glied === "beinR").length;
    expect(ohne.length).toBe(voll.length - beinR + 1);
    expect(ohne.filter((k) => k.glied === "rumpf").length).toBe(
      voll.filter((k) => k.glied === "rumpf").length + 1,
    );
  });

  it("Tote und Gegner ohne Körperbild haben keinen Trefferkörper", () => {
    expect(koerperVon("brocken", { ...gegner, zustand: "tot" })).toEqual([]);
    expect(koerperVon("brocken", { ...gegner, bild: null })).toEqual([]);
  });
});
