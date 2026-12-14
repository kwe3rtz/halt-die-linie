// HL-27a: Gewürfelte Eigenschaften der Toten (design.md §6 „Arten mit eigenem
// Wesen“).
import { describe, expect, it } from "vitest";
import { createRng } from "./rng";
import { NORMALES_WESEN, jagdTempo, wuerfleWesen, type Wesen } from "./wesen";
import { nimmtWahr, type Laerm, type WahrnehmungsKontext } from "./wahrnehmung";
import { createCollisionWorld } from "./collision";
import { spawnEnemy, updateEnemies, type EnemyEntity } from "./enemies";
import type { NavGraph } from "./sektor";
import type { Vec3 } from "./math";
import { createSim } from "./index";
import { schlurfer } from "../data/gegner";
import { sektorGreybox } from "../data/sektor";
import {
  AGGRESSION_MAX,
  AGGRESSION_MIN,
  FEINE_NASE_CHANCE,
  FEINE_NASE_M,
  GEDAECHTNIS_S,
  GERUCH_M,
  SINNE_MAX,
  SINNE_MIN,
} from "../data/wahrnehmung";

const welt = createCollisionWorld(sektorGreybox);
const leer = createCollisionWorld({ ...sektorGreybox, boxes: [] });

function kontext(laerm: Laerm[] = []): WahrnehmungsKontext {
  return { laerm, faktor: 1, neuesStreifZiel: () => "front-fw" };
}

const meta = sektorGreybox.meta;
function navKontext() {
  const graph: NavGraph = {
    knoten: meta.navGraph.knoten,
    kanten: meta.navGraph.kanten.map((k) => ({ ...k })),
  };
  return {
    graph,
    zielFuer: (x: EnemyEntity) =>
      meta.nischen[x.nische]?.grabenKnoten ?? "front-w",
    reinfKnoten: meta.frontLinie.reinfKnoten,
  };
}

/** Ein Toter im Graben auf dem Feuertritt der Nische 2 (x −7), wie in jagen.test. */
function toterImGraben(wesen: Wesen, id = 1): EnemyEntity {
  const e = spawnEnemy(
    schlurfer,
    id,
    { x: -7, y: -2.5, z: 20.6 },
    1,
    1,
    undefined,
    wesen,
  );
  e.drinnen = true;
  e.zustand = "im_graben";
  return e;
}

/** Spieler im Laufgang hinter Nische 4 (x 21), 28 m weg, hinter Traversen. */
const FERN = { x: 21, y: -2.6, z: 18.2 };

function tick(list: EnemyEntity[], spieler: Vec3, laerm: Laerm[]) {
  return updateEnemies(
    list,
    welt,
    spieler,
    true,
    () => {},
    1 / 60,
    navKontext(),
    undefined,
    kontext(laerm),
  );
}

describe("Wesen der Toten (HL-27a)", () => {
  it("gleicher Seed → gleiche Eigenschaften", () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 50; i++) {
      expect(wuerfleWesen(a)).toEqual(wuerfleWesen(b));
    }
  });

  it("Spannweiten aus den Daten werden eingehalten, alle Bereiche kommen vor", () => {
    const rng = createRng(7);
    let feine = 0;
    let aMin = Infinity;
    let aMax = -Infinity;
    let sMin = Infinity;
    let sMax = -Infinity;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const w = wuerfleWesen(rng);
      expect(w.aggression).toBeGreaterThanOrEqual(AGGRESSION_MIN);
      expect(w.aggression).toBeLessThanOrEqual(AGGRESSION_MAX);
      expect(w.sinne).toBeGreaterThanOrEqual(SINNE_MIN);
      expect(w.sinne).toBeLessThanOrEqual(SINNE_MAX);
      expect([GERUCH_M, FEINE_NASE_M]).toContain(w.geruchM);
      if (w.geruchM === FEINE_NASE_M) feine++;
      aMin = Math.min(aMin, w.aggression);
      aMax = Math.max(aMax, w.aggression);
      sMin = Math.min(sMin, w.sinne);
      sMax = Math.max(sMax, w.sinne);
    }
    expect(aMin).toBeLessThan(AGGRESSION_MIN + 0.05);
    expect(aMax).toBeGreaterThan(AGGRESSION_MAX - 0.05);
    expect(sMin).toBeLessThan(SINNE_MIN + 0.05);
    expect(sMax).toBeGreaterThan(SINNE_MAX - 0.05);
    expect(feine / n).toBeGreaterThan(FEINE_NASE_CHANCE * 0.7);
    expect(feine / n).toBeLessThan(FEINE_NASE_CHANCE * 1.3);
  });

  it("feine Nase: riecht den Spieler auf 30 m, auch durch Wände; ein normaler nicht", () => {
    const pos = { x: 0, y: 0, z: 0 };
    const spieler = { x: 0, y: 0, z: 29.5 };
    // Blick weg vom Spieler: Sicht zählt nicht, nur der Geruch.
    const weg = { x: 0, z: -1 };
    const fein = { ...NORMALES_WESEN, geruchM: FEINE_NASE_M };
    expect(nimmtWahr(pos, weg, spieler, welt, kontext(), fein)).toBe(true);
    expect(nimmtWahr(pos, weg, spieler, welt, kontext(), NORMALES_WESEN)).toBe(
      false,
    );
    const zuWeit = { x: 0, y: 0, z: 30.5 };
    expect(nimmtWahr(pos, weg, zuWeit, welt, kontext(), fein)).toBe(false);
  });

  it("scharfe Augen sehen weiter, stumpfe weniger weit", () => {
    const pos = { x: 0, y: 0, z: 0 };
    const blick = { x: 0, z: 1 };
    const spieler = { x: 0, y: 0, z: 20 }; // jenseits der 18 m
    const scharf = { ...NORMALES_WESEN, sinne: SINNE_MAX };
    const stumpf = { ...NORMALES_WESEN, sinne: SINNE_MIN };
    expect(nimmtWahr(pos, blick, spieler, leer, kontext(), scharf)).toBe(true);
    expect(nimmtWahr(pos, blick, spieler, leer, kontext())).toBe(false);
    const nah = { x: 0, y: 0, z: 16 };
    expect(nimmtWahr(pos, blick, nah, leer, kontext())).toBe(true);
    expect(nimmtWahr(pos, blick, nah, leer, kontext(), stumpf)).toBe(false);
  });

  it("feine Nase im Graben: nimmt die Spur des Spielers 28 m entfernt hinter den Traversen auf, ein normaler nicht", () => {
    const fein = toterImGraben({ ...NORMALES_WESEN, geruchM: FEINE_NASE_M });
    const normal = toterImGraben(NORMALES_WESEN, 2);
    const list = tick([fein, normal], FERN, []);
    expect(list[0]!.faehrte).not.toBeNull();
    expect(list[1]!.faehrte).toBeNull();
  });

  it("Aggression: längeres Gedächtnis und schnellere Jagd", () => {
    expect(jagdTempo(NORMALES_WESEN)).toBe(1);
    expect(
      jagdTempo({ ...NORMALES_WESEN, aggression: AGGRESSION_MAX }),
    ).toBeGreaterThan(1);
    expect(
      jagdTempo({ ...NORMALES_WESEN, aggression: AGGRESSION_MIN }),
    ).toBeLessThan(1);

    const schuss = [{ pos: FERN, radius: 40 }];
    const wild = { ...NORMALES_WESEN, aggression: AGGRESSION_MAX };
    const ruhig = { ...NORMALES_WESEN, aggression: AGGRESSION_MIN };
    const nachSchuss = tick(
      [toterImGraben(wild), toterImGraben(ruhig, 2)],
      FERN,
      schuss,
    );
    expect(nachSchuss[0]!.gedaechtnis).toBeCloseTo(
      GEDAECHTNIS_S * AGGRESSION_MAX,
    );
    expect(nachSchuss[1]!.gedaechtnis).toBeCloseTo(
      GEDAECHTNIS_S * AGGRESSION_MIN,
    );

    // Je für sich (kein Gedränge): 2 s jagen, Schuss in jedem Tick.
    const weg = (w: typeof wild) => {
      let l = [toterImGraben(w)];
      const start = { ...l[0]!.pos };
      for (let t = 0; t < 120; t++) l = tick(l, FERN, schuss);
      return Math.hypot(l[0]!.pos.x - start.x, l[0]!.pos.z - start.z);
    };
    expect(weg(wild)).toBeGreaterThan(weg(ruhig) * 1.1);
  });

  it("ohne Wurf: normales Wesen (Verhalten vor HL-27a)", () => {
    expect(spawnEnemy(schlurfer, 2, { x: 0, y: 0, z: 0 }).wesen).toEqual(
      NORMALES_WESEN,
    );
  });

  it("die Sim würfelt jedem Toten ein Wesen, deterministisch je Seed", () => {
    const wesenListe = (seed: number) => {
      const s = createSim(seed);
      for (let i = 0; i < 20; i++) {
        s.spawnEnemy("schlurfer", { x: i, y: 0, z: 40 });
      }
      return s.getState().enemies.map((e) => e.wesen);
    };
    const a = wesenListe(3);
    expect(wesenListe(3)).toEqual(a);
    expect(wesenListe(4)).not.toEqual(a);
    expect(new Set(a.map((w) => w.aggression)).size).toBeGreaterThan(1);
  });
});
