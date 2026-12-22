// HL-03: Sim-Ereignisse (schuss/treffer/kill/nachladen/leer), Kopftreffer ×2
// und Liegezeit der Leichen.
import { describe, expect, it } from "vitest";
import {
  createSim,
  type InputCommand,
  type LevelData,
  type Sim,
  type SimEreignis,
} from "./index";
import { istKopftreffer } from "./ereignisse";
import {
  damageEnemy,
  ENEMY_RADIUS,
  spawnEnemy,
  zaehleLebende,
} from "./enemies";
import { gegnerDefs } from "../data/gegner";
import { sturmMp18 } from "../data/waffen";
import {
  KOPF_ZONE_M,
  KOPFTREFFER_FAKTOR,
  LEICHE_LIEGEZEIT_S,
} from "../data/treffer";

const DT = 1 / 60;
// Muss zu PLAYER_EYE / LOOK_SENSITIVITY in `src/sim/index.ts` passen.
const AUGE = 1.6;
const LOOK_SENSITIVITY = 0.0022;
const M98_COOLDOWN_TICKS = 72; // 60 / 50 Schuss/min = 1,2 s

interface CommandParts {
  look?: { dx: number; dy: number };
  fire?: boolean;
  reload?: boolean;
}

function command(parts: CommandParts = {}): InputCommand {
  return {
    move: { x: 0, y: 0 },
    look: parts.look ?? { dx: 0, dy: 0 },
    buttons: {
      fire: parts.fire ?? false,
      aim: false,
      sprint: false,
      interact: false,
      ability: false,
      jump: false,
      reload: parts.reload ?? false,
      nahkampf: false,
    },
  };
}

// Offene Ebene (Oberkante y = 0) ohne Wand — der Schuss geht frei in +Z.
const ebene: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 80, y: 1, z: 80 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};

// Ebene mit Wand bei z = 20 (Rückfang für Schüsse durch die Leiche).
const ebeneMitWand: LevelData = {
  ...ebene,
  boxes: [
    ...ebene.boxes,
    { center: { x: 0, y: 2, z: 20 }, size: { x: 80, y: 4, z: 1 } },
  ],
};

function sim(
  gegner: { defId: string; z: number }[],
  level: LevelData = ebene,
  options: { mp18?: boolean } = {},
): Sim {
  const s = createSim(1, level, {
    enemies: gegner.map((g) => ({
      defId: g.defId,
      pos: { x: 0, y: 0, z: g.z },
    })),
    ...(options.mp18 ? { weapon: sturmMp18 } : {}),
  });
  // Landen lassen (Spawn auf y = 1).
  for (let i = 0; i < 40; i += 1) s.tick(command(), DT);
  return s;
}

/**
 * Kommando, das den Blick auf Höhe `hoehe` über dem Fußpunkt des Gegners
 * richtet (Vorderfläche des Zylinders, Gegner auf der Z-Achse) und feuert.
 * Blick und Schuss passieren im selben Tick, vor der Gegnerbewegung.
 */
function zielen(s: Sim, gegnerId: number, hoehe: number): InputCommand {
  const st = s.getState();
  const g = st.enemies.find((e) => e.id === gegnerId);
  if (!g) throw new Error(`Gegner ${gegnerId} fehlt`);
  const augeY = st.player.pos.y + AUGE;
  const dz = g.pos.z - st.player.pos.z - ENEMY_RADIUS;
  const soll = Math.atan2(g.pos.y + hoehe - augeY, dz);
  return command({
    look: { dx: 0, dy: (st.player.pitch - soll) / LOOK_SENSITIVITY },
    fire: true,
  });
}

const KOPF = 1.7;
const KOERPER = 1.0;

const arten = (e: readonly SimEreignis[]) => e.map((x) => x.art);

describe("Treffer-Daten", () => {
  it("nutzt die Werte aus src/data", () => {
    expect(KOPFTREFFER_FAKTOR).toBe(2);
    expect(KOPF_ZONE_M).toBe(0.25);
    expect(LEICHE_LIEGEZEIT_S).toBe(4);
  });
});

describe("istKopftreffer", () => {
  it("trennt Kopfzone (obere 0,25 m) vom Körper", () => {
    expect(istKopftreffer(1.56, 0, 1.8)).toBe(true);
    expect(istKopftreffer(1.54, 0, 1.8)).toBe(false);
  });
});

describe("Sim-Ereignisse", () => {
  it("kopftreffer macht doppelten Schaden", () => {
    const s = sim([{ defId: "schlurfer", z: 12 }]);
    s.tick(zielen(s, 1, KOPF), DT);
    const e = s.getState().ereignisse;
    expect(arten(e)).toEqual(["schuss", "treffer", "kill"]);
    expect(e[1]).toMatchObject({
      art: "treffer",
      gegnerId: 1,
      kopf: true,
      schaden: 170,
    });
    expect(e[2]).toMatchObject({
      art: "kill",
      gegnerId: 1,
      kopf: true,
      nahkampf: false,
    });
    expect(s.getState().einsatz.einsatzSold).toBe(2);
  });

  it("körpertreffer auf Schlurfer tötet nicht", () => {
    const s = sim([{ defId: "schlurfer", z: 12 }]);
    s.tick(zielen(s, 1, KOERPER), DT);
    const st = s.getState();
    expect(arten(st.ereignisse)).toEqual(["schuss", "treffer"]);
    expect(st.ereignisse[1]).toMatchObject({
      art: "treffer",
      gegnerId: 1,
      kopf: false,
      schaden: 85,
    });
    expect(st.enemies[0]?.hp).toBe(15);
    expect(st.enemies[0]?.zustand).not.toBe("tot");
  });

  it("schuss trägt Waffe, Augpunkt, Richtung und Endpunkt", () => {
    const s = sim([{ defId: "schlurfer", z: 12 }]);
    s.tick(zielen(s, 1, KOERPER), DT);
    const st = s.getState();
    const schuss = st.ereignisse[0];
    if (schuss?.art !== "schuss") throw new Error("kein schuss");
    expect(schuss.waffe).toBe("langgewehr-m98");
    expect(schuss.pos.y).toBeCloseTo(st.player.pos.y + AUGE, 5);
    const treffer = st.ereignisse[1];
    if (treffer?.art !== "treffer") throw new Error("kein treffer");
    expect(schuss.nach).toEqual(treffer.pos);
    expect(
      Math.hypot(schuss.richtung.x, schuss.richtung.y, schuss.richtung.z),
    ).toBeCloseTo(1, 6);
  });

  it("ereignisse enthalten nur den letzten Tick", () => {
    const s = sim([]);
    expect(s.getState().ereignisse).toEqual([]);
    s.tick(command({ fire: true }), DT);
    expect(arten(s.getState().ereignisse)).toEqual(["schuss"]);
    expect(Object.isFrozen(s.getState().ereignisse)).toBe(true);
    s.tick(command(), DT);
    expect(s.getState().ereignisse).toEqual([]);
  });

  it("kill-ereignis meldet kopf=true bei Kopftreffer-Kill", () => {
    // Läufer (60 HP) per Körpertreffer: Kill, aber kein Kopf.
    const a = sim([{ defId: "laeufer", z: 14 }]);
    a.tick(zielen(a, 1, KOERPER), DT);
    const killA = a.getState().ereignisse.find((x) => x.art === "kill");
    expect(killA).toMatchObject({ art: "kill", gegnerId: 1, kopf: false });
    // Kill-Sold (HL-08): Körper 1.
    expect(a.getState().einsatz.einsatzSold).toBe(1);

    // Schlurfer per Kopftreffer: Kill mit Kopf.
    const b = sim([{ defId: "schlurfer", z: 12 }]);
    b.tick(zielen(b, 1, KOPF), DT);
    const killB = b.getState().ereignisse.find((x) => x.art === "kill");
    expect(killB).toMatchObject({ art: "kill", gegnerId: 1, kopf: true });
    // Kill-Sold (HL-08): Kopf 2.
    expect(b.getState().einsatz.einsatzSold).toBe(2);
  });

  it("brocken überlebt kopftreffer", () => {
    const s = sim([{ defId: "brocken", z: 12 }]);
    s.tick(zielen(s, 1, KOPF), DT);
    const st = s.getState();
    expect(arten(st.ereignisse)).toEqual(["schuss", "treffer"]);
    expect(st.ereignisse[1]).toMatchObject({ kopf: true, schaden: 170 });
    expect(st.enemies[0]?.hp).toBe(10);
  });

  it("tote Gegner bleiben 4 s als liegend im Zustand, zählen nicht zu den 30 lebenden", () => {
    const s = sim([{ defId: "schlurfer", z: 12 }]);
    s.tick(zielen(s, 1, KOPF), DT); // Kill-Tick: erste Liegezeit-Abbuchung
    for (let i = 0; i < 238; i += 1) s.tick(command(), DT);
    // 239 Ticks seit dem Kill (inkl. Kill-Tick): liegt noch.
    expect(s.getState().enemies).toHaveLength(1);
    expect(s.getState().enemies[0]?.zustand).toBe("tot");
    s.tick(command(), DT);
    s.tick(command(), DT);
    // 241 Ticks: weg.
    expect(s.getState().enemies).toHaveLength(0);

    // Wave-Director-Kontext: Leichen zählen nicht als lebend.
    const def = gegnerDefs.find((d) => d.id === "schlurfer");
    if (!def) throw new Error("schlurfer fehlt");
    const lebend = spawnEnemy(def, 1, { x: 0, y: 0, z: 0 });
    const leiche = spawnEnemy(def, 2, { x: 0, y: 0, z: 0 });
    damageEnemy(leiche, 999, 1);
    expect(leiche.totRest).toBe(LEICHE_LIEGEZEIT_S);
    expect(zaehleLebende([lebend, leiche])).toBe(1);
  });

  it("vollauto: leer nur einmal je flanke", () => {
    const s = sim([], ebene, { mp18: true });
    // Magazin (20) leerschießen: gehalten, 8 Ticks Cooldown je Schuss.
    let schuesse = 0;
    let leer = 0;
    for (let i = 0; i < 200; i += 1) {
      s.tick(command({ fire: true }), DT);
      const a = arten(s.getState().ereignisse);
      schuesse += a.filter((x) => x === "schuss").length;
      leer += a.filter((x) => x === "leer").length;
      if (s.getState().player.weapon!.imLauf === 0) break;
    }
    expect(schuesse).toBe(20);
    expect(leer).toBe(0);
    // Taste 30 Ticks weiter halten: genau ein `leer`.
    for (let i = 0; i < 30; i += 1) {
      s.tick(command({ fire: true }), DT);
      leer += arten(s.getState().ereignisse).filter((x) => x === "leer").length;
    }
    expect(leer).toBe(1);
    // Loslassen und neu drücken: neue Flanke, ein weiteres `leer`.
    s.tick(command(), DT);
    s.tick(command({ fire: true }), DT);
    const e = s.getState().ereignisse;
    expect(e).toContainEqual({ art: "leer", waffe: "sturm-mp-18" });
  });

  it("nachladen meldet ereignis", () => {
    const s = sim([]);
    // Volles Magazin: R tut nichts.
    s.tick(command({ reload: true }), DT);
    expect(s.getState().ereignisse).toEqual([]);
    // Ein Schuss, dann R: Nachladen startet.
    s.tick(command({ fire: true }), DT);
    s.tick(command(), DT);
    s.tick(command({ reload: true }), DT);
    expect(s.getState().ereignisse).toEqual([
      { art: "nachladen", waffe: "langgewehr-m98", dauerS: 1.6 },
    ]);
    // R weiter gehalten: läuft schon, kein zweites Ereignis.
    s.tick(command({ reload: true }), DT);
    expect(s.getState().ereignisse).toEqual([]);
  });

  it("nachladen meldet die echte dauer samt ladedrill", () => {
    const s = createSim(1, undefined, { nachladeFaktor: 0.6 });
    s.tick(command({ fire: true }), DT);
    s.tick(command(), DT);
    s.tick(command({ reload: true }), DT);
    const e = s.getState().ereignisse.find((x) => x.art === "nachladen");
    expect(e?.art === "nachladen" && e.dauerS).toBeCloseTo(0.96);
  });

  it("leiche ist kein ziel", () => {
    const s = sim(
      [
        { defId: "schlurfer", z: 8 },
        { defId: "brocken", z: 15 },
      ],
      ebeneMitWand,
    );
    s.tick(zielen(s, 1, KOPF), DT);
    expect(arten(s.getState().ereignisse)).toContain("kill");
    for (let i = 0; i < M98_COOLDOWN_TICKS + 2; i += 1) s.tick(command(), DT);
    const st = s.getState();
    const leiche = st.enemies.find((e) => e.id === 1);
    const brocken = st.enemies.find((e) => e.id === 2);
    expect(leiche?.zustand).toBe("tot");
    // Der Brocken steht noch hinter der Leiche.
    expect(brocken && leiche && brocken.pos.z > leiche.pos.z + 1).toBe(true);

    // Schuss in Körperhöhe durch die Leiche: trifft den Brocken dahinter.
    s.tick(zielen(s, 2, KOERPER), DT);
    const e = s.getState().ereignisse;
    const treffer = e.filter((x) => x.art === "treffer");
    expect(treffer).toHaveLength(1);
    expect(treffer[0]).toMatchObject({ gegnerId: 2 });
  });
});
