// HL-34: Gliedmaßen abschießen – Kriecher.
import { describe, expect, it } from "vitest";
import { createCollisionWorld } from "./collision";
import {
  schlagSchaden,
  spawnEnemy,
  trifftGlied,
  updateEnemies,
  verloreneGlieder,
  type BruestungsKontext,
  type EnemyEntity,
} from "./enemies";
import type { NischeDef } from "./sektor";
import { createBruestung } from "./bruestung";
import { brocken, schlurfer } from "../data/gegner";
import {
  ARM_VERLUST_SCHADEN,
  GLIED_HP_ANTEIL,
  KRIECH_DURCH_S,
  KRIECH_STURZ_S,
  KRIECH_TEMPO,
} from "../data/kriecher";
import { BRUESTUNG_SCHADEN_PRO_S } from "../data/wirtschaft";
import { langgewehrM98 } from "../data/waffen";
import type { Glied } from "../data/trefferkoerper-typen";
import type { LevelData } from "../data/schema";
import { createSim, type InputCommand, type Sim } from "./index";
import { koerperVon } from "./trefferkoerper";

const DT = 1 / 60;
const welt = createCollisionWorld({
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } }],
  spawnPoints: [],
});

function lauf(
  e: EnemyEntity,
  spieler: { x: number; y: number; z: number },
  ticks: number,
) {
  for (let i = 0; i < ticks; i += 1) {
    updateEnemies([e], welt, spieler, true, () => {}, DT);
  }
}

describe("Gliedtreffer (HL-34)", () => {
  it("Glieder haben Trefferpunkte als Anteil der Lebenspunkte", () => {
    const e = spawnEnemy(brocken, 1, { x: 0, y: 0, z: 0 });
    expect(e.gliedHp.armL).toBe(Math.round(180 * GLIED_HP_ANTEIL.arm));
    expect(e.gliedHp.beinR).toBe(Math.round(180 * GLIED_HP_ANTEIL.bein));
    expect(verloreneGlieder(e)).toEqual([]);
  });

  it("Beintreffer bis 0 → bricht zusammen und kriecht", () => {
    const e = spawnEnemy(schlurfer, 1, { x: 0, y: 0, z: 10 });
    expect(trifftGlied(e, "beinL", 20)).toBe(false);
    expect(e.kriecht).toBe(false);
    expect(trifftGlied(e, "beinL", 20)).toBe(true);
    expect(e.kriecht).toBe(true);
    expect(e.sturzRest).toBe(KRIECH_STURZ_S);
    expect(verloreneGlieder(e)).toEqual(["beinL"]);
    // Ein verlorenes Glied fällt nicht zweimal.
    expect(trifftGlied(e, "beinL", 50)).toBe(false);
  });

  it("Kopf und Rumpf sind keine Glieder", () => {
    const e = spawnEnemy(schlurfer, 1, { x: 0, y: 0, z: 10 });
    expect(trifftGlied(e, "kopf", 999)).toBe(false);
    expect(trifftGlied(e, "rumpf", 999)).toBe(false);
    expect(verloreneGlieder(e)).toEqual([]);
  });

  it("beim Zusammenbrechen bleibt er liegen, danach kriecht er mit Tempo ×0,35", () => {
    const spieler = { x: 0, y: 0, z: -50 };
    const normal = spawnEnemy(schlurfer, 1, { x: 0, y: 0, z: 10 });
    const kriecher = spawnEnemy(schlurfer, 2, { x: 0, y: 0, z: 10 });
    trifftGlied(kriecher, "beinR", 999);
    lauf(kriecher, spieler, Math.round(KRIECH_STURZ_S / DT) - 1);
    expect(kriecher.pos.z).toBeCloseTo(10, 6);
    lauf(kriecher, spieler, 2);
    const start = kriecher.pos.z;
    lauf(kriecher, spieler, 120);
    lauf(normal, spieler, 120);
    const weg = start - kriecher.pos.z;
    expect(weg / (10 - normal.pos.z)).toBeCloseTo(KRIECH_TEMPO, 2);
  });

  it("Armverlust → Schaden ×0,6, beide Arme ×0,36", () => {
    const e = spawnEnemy(schlurfer, 1, { x: 0, y: 0, z: 1 });
    expect(schlagSchaden(e)).toBe(10);
    trifftGlied(e, "armR", 999);
    expect(schlagSchaden(e)).toBeCloseTo(10 * ARM_VERLUST_SCHADEN, 6);
    trifftGlied(e, "armL", 999);
    expect(schlagSchaden(e)).toBeCloseTo(10 * ARM_VERLUST_SCHADEN ** 2, 6);
    // Der Kriecher schlägt den Spieler mit dem verringerten Schaden.
    const treffer: number[] = [];
    updateEnemies(
      [e],
      welt,
      { x: 0, y: 0, z: 0 },
      true,
      (m) => treffer.push(m),
      DT,
    );
    expect(treffer).toEqual([10 * ARM_VERLUST_SCHADEN ** 2]);
  });
});

describe("Kriecher an der Brüstung (HL-34)", () => {
  const nische: NischeDef = {
    id: "nische-x",
    bruestungsLinie: {
      a: { x: -3.5, y: 0.58, z: 3 },
      b: { x: 3.5, y: 0.58, z: 3 },
    },
    angriffsLinie: { a: { x: -3.5, y: 0, z: 5 }, b: { x: 3.5, y: 0, z: 5 } },
    kroneAussen: {
      a: { x: -3.5, y: 0.58, z: 4.6 },
      b: { x: 3.5, y: 0.58, z: 4.6 },
    },
    kletterPunkt: { x: 0, y: 0, z: 5.6 },
    landePunkt: { x: 0, y: 0, z: 2 },
    vorKnoten: "vor-x",
    grabenKnoten: "graben-x",
  };
  const kontext = (): BruestungsKontext => ({
    nischen: [nische],
    segmente: createBruestung([nische], 1),
    spielerAmSegment: [false],
  });
  const fern = { x: 0, y: 0, z: -20 };
  const kriecherAn = (): EnemyEntity => {
    const e = spawnEnemy(schlurfer, 1, { x: 0.5, y: 0, z: 5.4 }, 1, 0);
    trifftGlied(e, "beinL", 999);
    e.sturzRest = 0;
    return e;
  };

  it("Kriecher klettert nicht: durch die offene Lücke kriecht er, das dauert länger", () => {
    const b = kontext();
    b.segmente[0]!.hp = 0;
    b.segmente[0]!.offen = true;
    const e = kriecherAn();
    updateEnemies([e], welt, fern, true, () => {}, DT, undefined, b);
    expect(e.zustand).toBe("klettern");
    expect(e.kletterDauer).toBe(KRIECH_DURCH_S);
    let ticks = 1;
    while (e.zustand === "klettern" && ticks < 1000) {
      updateEnemies([e], welt, fern, true, () => {}, DT, undefined, b);
      ticks += 1;
    }
    expect(ticks * DT).toBeGreaterThan(KRIECH_DURCH_S - 0.05);
    expect(e.drinnen).toBe(true);
    expect(e.kriecht).toBe(true);
  });

  it("am geschlossenen Segment kratzt er an den Sandsäcken, über die Brüstung schlägt er nicht", () => {
    // Sandsäcke zwischen ihm und dem Spieler (verdecken die Kniehöhe).
    const mitWand = createCollisionWorld({
      boxes: [
        { center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } },
        { center: { x: 0, y: 0.3, z: 3.95 }, size: { x: 7, y: 0.6, z: 1.3 } },
      ],
      spawnPoints: [],
    });
    const spieler = { x: 0.5, y: 0, z: 3.2 };
    const schlaege = (e: EnemyEntity, b: BruestungsKontext): number[] => {
      const treffer: number[] = [];
      for (let i = 0; i < 60; i += 1) {
        updateEnemies(
          [e],
          mitWand,
          spieler,
          true,
          (m) => treffer.push(m),
          DT,
          undefined,
          b,
        );
      }
      return treffer;
    };
    // Gegenprobe: ein stehender Toter schlägt über die Brüstung.
    const stehend = { ...kontext(), spielerAmSegment: [true] };
    expect(
      schlaege(
        spawnEnemy(schlurfer, 1, { x: 0.5, y: 0, z: 5.4 }, 1, 0),
        stehend,
      ),
    ).toEqual([10]);
    const b = { ...kontext(), spielerAmSegment: [true] };
    const e = kriecherAn();
    trifftGlied(e, "armL", 999);
    expect(schlaege(e, b)).toEqual([]);
    expect(b.segmente[0]!.hp).toBeCloseTo(
      300 - BRUESTUNG_SCHADEN_PRO_S * ARM_VERLUST_SCHADEN,
      4,
    );
  });
});

describe("Schüsse auf Glieder in der Sim (HL-34)", () => {
  const halle: LevelData = {
    boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 60, y: 1, z: 60 } }],
    spawnPoints: [{ x: 0, y: 1, z: 0 }],
  };
  const LOOK = 0.0022; // wie LOOK_SENSITIVITY in src/sim/index.ts
  const ohneAbfall = {
    ...langgewehrM98,
    handling: { ...langgewehrM98.handling, muendungsV: 1e9 },
  };
  const befehl = (
    look: { dx: number; dy: number },
    fire: boolean,
  ): InputCommand => ({
    move: { x: 0, y: 0 },
    look,
    buttons: {
      fire,
      aim: false,
      sprint: false,
      interact: false,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: false,
    },
  });
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

  /** Zielt genau auf die Mitte eines Körperteils (aus der Ansicht) und schießt. */
  function schiesseAuf(sim: Sim, glied: Glied): void {
    const st = sim.getState();
    const g = st.enemies[0]!;
    const k = koerperVon(g.defId, g).find((x) => x.glied === glied)!;
    const ziel = {
      x: (k.a.x + k.b.x) / 2,
      y: (k.a.y + k.b.y) / 2,
      z: (k.a.z + k.b.z) / 2,
    };
    const auge = {
      x: st.player.pos.x,
      y: st.player.pos.y + 1.6,
      z: st.player.pos.z,
    };
    const dx = ziel.x - auge.x;
    const dy = ziel.y - auge.y;
    const dz = ziel.z - auge.z;
    const len = Math.hypot(dx, dy, dz);
    sim.tick(
      befehl(
        {
          dx: wrap(Math.atan2(dx, dz) - st.player.yaw) / LOOK,
          dy: -(Math.asin(dy / len) - st.player.pitch) / LOOK,
        },
        true,
      ),
      DT,
    );
  }

  function aufbau(): Sim {
    const sim = createSim(1, halle, {
      weapon: ohneAbfall,
      enemies: [{ defId: "schlurfer", pos: { x: 0, y: 0, z: 12 } }],
    });
    for (let i = 0; i < 30; i += 1)
      sim.tick(befehl({ dx: 0, dy: 0 }, false), DT);
    return sim;
  }

  it("ein Gewehrschuss ins Bein: Bein ab, er überlebt und kriecht", () => {
    const sim = aufbau();
    schiesseAuf(sim, "beinL");
    const g = sim.getState().enemies[0]!;
    expect(g.zustand).not.toBe("tot");
    expect(g.kriecht).toBe(true);
    expect(g.verloren).toEqual(["beinL"]);
    // Das verlorene Bein ist kein Ziel mehr.
    expect(koerperVon(g.defId, g).some((k) => k.glied === "beinL")).toBe(false);
  });

  it("Kopfschuss tötet einen Kriecher wie sonst", () => {
    const sim = aufbau();
    schiesseAuf(sim, "beinR");
    expect(sim.getState().enemies[0]!.kriecht).toBe(true);
    // Zusammenbrechen abwarten, dann liegt er; nachladen.
    for (let i = 0; i < 200; i += 1)
      sim.tick(befehl({ dx: 0, dy: 0 }, false), DT);
    const g = sim.getState().enemies[0]!;
    expect(g.bild?.anim).toBe("kriechen");
    // Der Kriecher ist nur bis 0,6 m hoch zu treffen.
    for (const k of koerperVon(g.defId, g)) {
      expect(Math.max(k.a.y, k.b.y) + k.r - g.pos.y).toBeLessThanOrEqual(0.6);
    }
    schiesseAuf(sim, "kopf");
    const kills = sim.getState().ereignisse.filter((e) => e.art === "kill");
    expect(kills).toEqual([expect.objectContaining({ kopf: true })]);
  });
});
