import { describe, expect, it } from "vitest";
import {
  createSim,
  WALK_SPEED,
  type InputCommand,
  type LevelData,
} from "./index";
import { HAND_TEMPO, type Hand } from "../data/mann";
import { add, dirFromYawPitch, length, scale, vec3 } from "./math";
import { createRng } from "./rng";
import { sektorGreybox } from "../data/sektor";
import { ETAPPE_AUFBAU_S } from "../data/wirtschaft";
import {
  grabendolch,
  langgewehrM98,
  pistoleP08,
  tankgewehrM1918,
} from "../data/waffen";

const DT = 1 / 60;

interface CommandParts {
  move?: { x: number; y: number };
  look?: { dx: number; dy: number };
  sprint?: boolean;
  jump?: boolean;
  fire?: boolean;
  reload?: boolean;
}

function command(parts: CommandParts = {}): InputCommand {
  return {
    move: parts.move ?? { x: 0, y: 0 },
    look: parts.look ?? { dx: 0, dy: 0 },
    buttons: {
      fire: parts.fire ?? false,
      aim: false,
      sprint: parts.sprint ?? false,
      interact: false,
      ability: false,
      jump: parts.jump ?? false,
      reload: parts.reload ?? false,
      nahkampf: false,
    },
  };
}

// Kleiner Testgraben: Boden (Oberkante y = 0), eine hohe Wand bei z = 4.5..5.5.
const testWorld: LevelData = {
  boxes: [
    { center: { x: 0, y: -0.5, z: 0 }, size: { x: 40, y: 1, z: 40 } },
    { center: { x: 0, y: 2, z: 5 }, size: { x: 40, y: 4, z: 1 } },
  ],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};

function run(script: InputCommand[], seed = 1) {
  const sim = createSim(seed, testWorld);
  for (const cmd of script) {
    sim.tick(cmd, DT);
  }
  return sim;
}

/** Das `schuss`-Ereignis des letzten Ticks (HL-03), sonst `undefined`. */
function schussIm(sim: ReturnType<typeof createSim>) {
  for (const e of sim.getState().ereignisse) {
    if (e.art === "schuss") return e;
  }
  return undefined;
}

function repeat(n: number, cmd: InputCommand): InputCommand[] {
  return Array.from({ length: n }, () => cmd);
}

describe("sim state and utilities", () => {
  it("creates a deterministic PRNG from a seed", () => {
    const a = createRng(1234);
    const b = createRng(1234);
    expect([a.next(), a.range(0, 10), a.int(0, 5)]).toEqual([
      b.next(),
      b.range(0, 10),
      b.int(0, 5),
    ]);
  });

  it("provides pure math helpers for vector work", () => {
    expect(add(vec3(1, 2, 3), vec3(4, 5, 6))).toEqual({ x: 5, y: 7, z: 9 });
    expect(scale(vec3(1, 2, 3), 2)).toEqual({ x: 2, y: 4, z: 6 });
  });

  it("hands out a frozen, copy-safe state", () => {
    const sim = createSim(42, testWorld);
    const first = sim.getState();
    const second = sim.getState();

    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(() => {
      (first.player.pos as { x: number }).x = 999;
    }).toThrow();
    expect(sim.getState().player.pos.x).toBe(0);
  });

  it("uses the seed to pick a spawn point deterministically", () => {
    const level: LevelData = {
      boxes: testWorld.boxes,
      spawnPoints: [
        { x: -3, y: 1, z: 0 },
        { x: 7, y: 1, z: 0 },
      ],
    };
    const xs = [11, 11, 12, 13, 14].map(
      (seed) => createSim(seed, level).getState().player.pos.x,
    );
    expect(xs[0]).toBe(xs[1]); // gleicher Seed -> gleicher Spawn
    for (const x of xs) {
      expect([-3, 7]).toContain(x);
    }
  });
});

describe("first-person controller", () => {
  it("settles on the ground under gravity", () => {
    const p = run(repeat(60, command())).getState().player;
    expect(p.pos.y).toBeCloseTo(0, 4);
    expect(p.onGround).toBe(true);
  });

  it("walks forward and is stopped by the wall, never through it", () => {
    const p = run(repeat(240, command({ move: { x: 0, y: 1 } }))).getState()
      .player;
    expect(p.pos.z).toBeGreaterThan(3.8);
    expect(p.pos.z).toBeLessThan(4.2); // Wand-minZ 4.5 minus Radius 0.35
    expect(p.onGround).toBe(true);
  });

  it("sprint covers more ground than walking in the same time", () => {
    const walk = run(repeat(30, command({ move: { x: 0, y: -1 } }))).getState()
      .player.pos.z;
    const sprint = run(
      repeat(30, command({ move: { x: 0, y: -1 }, sprint: true })),
    ).getState().player.pos.z;
    expect(Math.abs(sprint)).toBeGreaterThan(Math.abs(walk) + 0.5);
  });

  it("turns with look.dx and then moves relative to the new yaw", () => {
    const turn = command({ look: { dx: Math.PI / 2 / 0.0022, dy: 0 } });
    const sim = run([turn, ...repeat(120, command({ move: { x: 0, y: 1 } }))]);
    const p = sim.getState().player;
    expect(p.yaw).toBeCloseTo(Math.PI / 2, 1);
    expect(p.pos.x).toBeGreaterThan(3); // yaw +90° => vorwärts zeigt nach +x
    expect(Math.abs(p.pos.z)).toBeLessThan(1);
  });

  it("clamps pitch to just under 90 degrees", () => {
    const up = run([command({ look: { dx: 0, dy: -100000 } })]).getState()
      .player;
    const down = run([command({ look: { dx: 0, dy: 100000 } })]).getState()
      .player;
    expect(up.pitch).toBeLessThan(Math.PI / 2);
    expect(up.pitch).toBeGreaterThan(1.5);
    expect(down.pitch).toBeGreaterThan(-Math.PI / 2);
    expect(down.pitch).toBeLessThan(-1.5);
  });

  it("is deterministic for a fixed seed and command sequence (golden replay)", () => {
    const script: InputCommand[] = [];
    for (let i = 0; i < 300; i += 1) {
      script.push(
        command({
          move: { x: i % 3 === 0 ? 1 : 0, y: 1 },
          look: { dx: i % 20 === 0 ? 40 : 0, dy: 0 },
          jump: i % 50 === 0,
        }),
      );
    }
    expect(run(script).getState()).toEqual(run(script).getState());
  });

  it("respawns after falling out of the world", () => {
    const sim = createSim(1, {
      boxes: [],
      spawnPoints: [{ x: 2, y: 3, z: 2 }],
    });
    for (let i = 0; i < 600; i += 1) {
      sim.tick(command(), DT);
    }
    expect(sim.getState().player.pos.y).toBeGreaterThan(-40);
  });
});

describe("first-person controller — weapon", () => {
  it("linksklick feuert einen Schuss (Repetierer: nur Flanke) und meldet ein schuss-Ereignis", () => {
    const sim = createSim(1, testWorld);
    const startAmmo = sim.getState().player.weapon!.imLauf;

    // Taste halten: erster Tick = Flanke -> ein Schuss, danach kein weiterer.
    const schussTicks: number[] = [];
    let ersterSchuss: ReturnType<typeof schussIm>;
    for (let i = 0; i < 40; i += 1) {
      sim.tick(command({ fire: true }), DT);
      const schuss = schussIm(sim);
      if (schuss) {
        schussTicks.push(sim.getState().tick);
        ersterSchuss ??= schuss;
      }
    }
    const s = sim.getState();
    expect(s.player.weapon!.imLauf).toBe(startAmmo - 1);
    expect(schussTicks).toEqual([1]);
    // die Wand bei z ~ 4.5 wird getroffen (Endpunkt vor der Reichweite)
    expect(ersterSchuss?.nach.z).toBeCloseTo(4.5, 3);
  });

  it("schuss-Ereignis trägt Ursprung, Richtung und Endpunkt konsistent zum Hitscan", () => {
    const sim = createSim(1, testWorld);
    // Nach rechts und leicht nach unten schauen, dann feuern.
    sim.tick(command({ look: { dx: 300, dy: 120 } }), DT);
    sim.tick(command({ fire: true }), DT);
    const s = sim.getState();
    const shot = schussIm(sim);
    expect(shot).toBeDefined();
    if (!shot) return;

    // Ursprung = Augpunkt (Fußpunkt + Augenhöhe 1.6).
    expect(shot.pos.x).toBeCloseTo(s.player.pos.x, 5);
    expect(shot.pos.y).toBeCloseTo(s.player.pos.y + 1.6, 5);
    expect(shot.pos.z).toBeCloseTo(s.player.pos.z, 5);

    // Richtung = dieselbe wie der Hitscan (dirFromYawPitch), normiert.
    const erwartet = dirFromYawPitch(s.player.yaw, s.player.pitch);
    expect(shot.richtung.x).toBeCloseTo(erwartet.x, 6);
    expect(shot.richtung.y).toBeCloseTo(erwartet.y, 6);
    expect(shot.richtung.z).toBeCloseTo(erwartet.z, 6);
    expect(length(shot.richtung)).toBeCloseTo(1, 6);

    // Der Endpunkt liegt um den Abfall unter der Blickrichtung.
    const delta = {
      x: shot.nach.x - shot.pos.x,
      y: shot.nach.y - shot.pos.y,
      z: shot.nach.z - shot.pos.z,
    };
    const dist =
      Math.hypot(delta.x, delta.z) / Math.hypot(erwartet.x, erwartet.z);
    expect(dist).toBeGreaterThan(0);
    expect(delta.x / dist).toBeCloseTo(shot.richtung.x, 4);
    expect(delta.y).toBeCloseTo(
      erwartet.y * dist - 0.5 * 9.81 * (dist / 420) ** 2,
      3,
    );
    expect(delta.z / dist).toBeCloseTo(shot.richtung.z, 4);
  });

  it("leert das Magazin über einzelne Klicks und lädt mit R nach", () => {
    const sim = createSim(1, testWorld);
    const def = sim.getState().player.weapon!;
    // 5 Klicks (Loslassen dazwischen für die Flanke), Cooldown auslaufen lassen.
    for (let k = 0; k < def.imLauf + 2; k += 1) {
      sim.tick(command({ fire: true }), DT);
      for (let i = 0; i < 100; i += 1) {
        sim.tick(command(), DT);
      }
    }
    expect(sim.getState().player.weapon!.imLauf).toBe(0);

    const reserveVor = sim.getState().player.weapon!.reserve;
    for (let i = 0; i < 200; i += 1) {
      sim.tick(command({ reload: true }), DT);
    }
    const w = sim.getState().player.weapon!;
    expect(w.imLauf).toBeGreaterThan(0);
    expect(w.reserve).toBeLessThan(reserveVor);
    expect(w.reloading).toBe(false);
  });

  it("nachladeFaktor 0,8 über createSim: Ladestreifen nach 1,28 s statt 1,6 s (HL-10)", () => {
    // Schützt die Verdrahtung Option → WeaponState: gleiches Skript, einmal
    // ohne und einmal mit Faktor; gezählt wird bis zum Ende des Nachladens.
    const nachladeTicks = (nachladeFaktor?: number): number => {
      const sim = createSim(
        1,
        testWorld,
        nachladeFaktor === undefined ? {} : { nachladeFaktor },
      );
      for (let k = 0; k < 7; k += 1) {
        sim.tick(command({ fire: true }), DT);
        for (let i = 0; i < 100; i += 1) sim.tick(command(), DT);
      }
      expect(sim.getState().player.weapon!.imLauf).toBe(0);
      sim.tick(command({ reload: true }), DT);
      expect(sim.getState().player.weapon!.reloading).toBe(true);
      expect(sim.getState().player.weapon?.ladeFortschritt).toBeCloseTo(0, 1);
      let ticks = 1;
      while (sim.getState().player.weapon!.reloading && ticks < 1000) {
        sim.tick(command(), DT);
        ticks += 1;
      }
      expect(sim.getState().player.weapon!.imLauf).toBe(5);
      expect(sim.getState().player.weapon?.ladeFortschritt).toBe(0);
      return ticks;
    };
    const ohne = nachladeTicks();
    const mit = nachladeTicks(0.8);
    // Start- und Abschluss-Tick kommen bei beiden gleich dazu (≈ 2 Ticks);
    // der Unterschied ist genau die gesparte Zeit: 0,32 s ≈ 19 Ticks.
    expect(Math.abs(ohne - 1.6 * 60)).toBeLessThanOrEqual(3);
    expect(Math.abs(mit - 1.28 * 60)).toBeLessThanOrEqual(3);
    expect(Math.abs(ohne - mit - 0.32 * 60)).toBeLessThanOrEqual(1);
  });

  it("kein Feuern während eines nicht abgeschlossenen Nachladens", () => {
    const sim = createSim(1, testWorld);
    for (let i = 0; i < 5; i += 1) {
      sim.tick(command({ fire: true }), DT);
      for (let j = 0; j < 100; j += 1) sim.tick(command(), DT);
    }
    expect(sim.getState().player.weapon!.imLauf).toBe(0);

    sim.tick(command({ reload: true }), DT); // Nachladen startet
    sim.tick(command({ fire: true }), DT); // bricht Ladestreifen ab, kein Schuss
    expect(schussIm(sim)).toBeUndefined();
    expect(sim.getState().player.weapon!.reloading).toBe(false);
  });

  it("kurzer klick während des repetierens schießt, sobald die waffe bereit ist", () => {
    const sim = createSim(1, testWorld);
    sim.tick(command({ fire: true }), DT); // Schuss bei Tick 1
    expect(schussIm(sim)).toBeDefined();
    const cooldownTicks = Math.round(60 / langgewehrM98.kadenz / DT); // 72
    const klickTick = 1 + cooldownTicks - 6;
    for (let t = 2; t < klickTick; t += 1) sim.tick(command(), DT);
    let tick = 0;
    sim.tick(command({ fire: true }), DT); // Klick 0,1 s vor Ende des Repetierens
    if (schussIm(sim)) tick = sim.getState().tick;
    for (let i = 0; i < 30; i += 1) {
      sim.tick(command(), DT);
      if (schussIm(sim)) tick = sim.getState().tick;
    }

    const bereitTick = 1 + cooldownTicks; // erster Tick mit abgelaufenem Cooldown
    expect(Math.abs(tick - bereitTick)).toBeLessThanOrEqual(1);
  });
});

describe("first-person controller — enemies", () => {
  const clickAndWait = (sim: ReturnType<typeof createSim>) => {
    sim.tick(command({ fire: true }), DT);
    for (let i = 0; i < 90; i += 1) sim.tick(command(), DT);
  };

  it("Gegner marschiert an und fügt in Reichweite Schaden zu", () => {
    const sim = createSim(1, testWorld, {
      enemies: [{ defId: "schlurfer", pos: { x: 0, y: 0, z: 3 } }],
    });
    expect(sim.getState().enemies.length).toBe(1);

    for (let i = 0; i < 400; i += 1) sim.tick(command(), DT);
    const s = sim.getState();
    expect(s.player.hp).toBeLessThan(s.player.maxHp);
    expect(s.enemies[0]?.zustand).toBe("angriff");
  });

  it("Raycast-Feuer tötet den Gegner, er verschwindet, Sold steigt", () => {
    const sim = createSim(1, testWorld, {
      enemies: [{ defId: "schlurfer", pos: { x: 0, y: 0, z: 4 } }],
    });
    expect(sim.getState().einsatz.einsatzSold).toBe(0);

    // langgewehr basisSchaden 85 -> 2 Treffer töten (hp 100)
    for (let k = 0; k < 4; k += 1) {
      clickAndWait(sim);
      if (sim.getState().enemies.length === 0) break;
    }

    // Leiche kurz liegen lassen
    for (let i = 0; i < 200; i += 1) sim.tick(command(), DT);
    const s = sim.getState();
    expect(s.enemies.length).toBe(0);
    expect(s.einsatz.einsatzSold).toBeGreaterThan(0);
  });

  it("mehrere Gegner werden verwaltet (kein Hardcode auf 1)", () => {
    const sim = createSim(1, testWorld, {
      enemies: [
        { defId: "schlurfer", pos: { x: -3, y: 0, z: 8 } },
        { defId: "schlurfer", pos: { x: 3, y: 0, z: 8 } },
      ],
    });
    expect(sim.getState().enemies.length).toBe(2);
    sim.spawnEnemy("schlurfer", { x: 0, y: 0, z: 10 });
    expect(sim.getState().enemies.length).toBe(3);
    sim.spawnEnemy("gibtsnicht", { x: 0, y: 0, z: 1 });
    expect(sim.getState().enemies.length).toBe(3); // unbekannt -> No-op
  });

  it("Gegner-State ist eingefroren", () => {
    const sim = createSim(1, testWorld, {
      enemies: [{ defId: "schlurfer", pos: { x: 0, y: 0, z: 6 } }],
    });
    sim.tick(command(), DT);
    const e = sim.getState().enemies[0];
    expect(() => {
      (e as { hp: number }).hp = 1;
    }).toThrow();
  });
});

describe("first-person controller — wave director", () => {
  const waveWorld: LevelData = {
    ...testWorld,
    enemySpawnPoints: [{ x: 0, y: 1, z: 20 }],
  };

  it("ohne waves: kein Director, keine Gegner", () => {
    const sim = createSim(1, waveWorld);
    for (let i = 0; i < 600; i += 1) sim.tick(command(), DT);
    const s = sim.getState();
    expect(s.enemies.length).toBe(0);
    expect(s.wave.phase).toBe("aufbau");
    expect(s.wave.welle).toBe(0);
  });

  it("mit waves: nach der Aufbauphase spawnt Welle 1", () => {
    const sim = createSim(1, waveWorld, { waves: true });
    expect(sim.getState().wave.phase).toBe("aufbau");

    // Aufbau 5 s (HL-05: 5 s bis zur ersten Welle, der Pfiff kommt mit ihr)
    for (let i = 0; i < (ETAPPE_AUFBAU_S + 0.3) * 60; i += 1)
      sim.tick(command(), DT);
    const s = sim.getState();
    expect(s.wave.phase).toBe("welle");
    expect(s.wave.welle).toBe(1);
    expect(s.enemies.length).toBeGreaterThan(0);
    expect(s.wave.verbleibend).toBe(24); // ganze Etappe 1, noch keiner gefallen
  });

  it("deterministisch: gleicher Seed -> gleicher Wellenverlauf", () => {
    const run = () => {
      const sim = createSim(7, waveWorld, { waves: true });
      for (let i = 0; i < 500; i += 1) sim.tick(command(), DT);
      const s = sim.getState();
      return {
        phase: s.wave.phase,
        welle: s.wave.welle,
        verbleibend: s.wave.verbleibend,
        gegner: s.enemies.map((e) => [e.id, e.pos.x, e.pos.z]),
      };
    };
    expect(run()).toEqual(run());
  });
});

// Golden-/Replay-Test (AUFGABEN.md-Konvention): Seed + fixe Kommandosequenz ->
// identischer End-State. Fängt sowohl Nichtdeterminismus als auch stille
// Verhaltensänderungen (Golden-Anker) ab.
describe("golden replay", () => {
  const world: LevelData = {
    ...testWorld,
    enemySpawnPoints: [{ x: 0, y: 1, z: 18 }],
  };

  function script(): InputCommand[] {
    const out: InputCommand[] = [];
    for (let i = 0; i < 360; i += 1) {
      out.push(
        command({
          move: { x: i % 4 === 0 ? -1 : 0, y: i % 3 === 0 ? 1 : 0 },
          look: { dx: i % 15 === 0 ? 30 : 0, dy: i % 25 === 0 ? -12 : 0 },
          fire: i % 7 === 0,
          reload: i % 90 === 45,
          jump: i % 120 === 30,
        }),
      );
    }
    return out;
  }

  function replay() {
    const sim = createSim(20260903, world, { waves: true });
    for (const cmd of script()) sim.tick(cmd, DT);
    return sim.getState();
  }

  it("liefert bei zwei Läufen exakt denselben State", () => {
    expect(replay()).toEqual(replay());
  });

  it("trifft den Golden-Anker (bricht bei Verhaltensänderung)", () => {
    const s = replay();
    expect(s.tick).toBe(360);
    expect(s.player.pos.x).toBeCloseTo(1.7787, 3);
    expect(s.player.pos.z).toBeCloseTo(4.149, 3);
    expect(s.player.yaw).toBeCloseTo(1.584, 3);
    expect(s.player.pitch).toBeCloseTo(0.396, 3);
    expect(s.player.hp).toBe(100);
    expect(s.player.weapon!.imLauf).toBe(0);
    expect(s.player.weapon!.reserve).toBe(45);
    expect(s.wave.phase).toBe("welle");
    expect(s.wave.welle).toBe(1);
    // AP5-04: Start-Angriffskraft 150 (vorher 60) und gestreuter Spawn-Takt.
    // AP5-06 (Neubaseline): die Klassenwahl zieht je geplantem Gegner einen
    // Wert aus dem Director-Rng, dadurch fallen Spawnpunkt- und Jitter-Würfe
    // anders — im 6-s-Fenster jetzt 3 Spawns (AP5-04: 2 → 148). Die Spieler-
    // Werte oben sind unverändert (eigene Rng-Ströme, keine Sim-Regel geändert).
    // HL-02: Start-Angriffskraft 150 → 55 (Datenwert in `src/data/einsatz.ts`)
    // — exakt −95, weiter 3 Spawns: 55 − 3 = 52. Alles andere bitgleich.
    //
    // HL-05 (Neubaseline, begründet): die Wellen sind nach design.md §6 neu
    // gebaut — Angriffskraft entfällt, 5 s Aufbau statt 3 s, Spawn-Abstand
    // 2,5 s ±25 % statt 1,4 s, Etappe 1 zieht nur Schlurfer. **Regelabhängig**
    // und deshalb BEWUSST anders: im 6-s-Fenster nur noch 1 Spawn (bei 5 s,
    // der nächste käme frühestens bei 6,875 s) statt 3, Klasse `schlurfer`,
    // `verbleibend` 24 (Rest der ganzen Etappe, keiner gefallen), Einsatz
    // `laeuft`.
    // Die **Spielerwerte** oben (Position, Blick, HP, Munition) sind
    // bitgleich — eigene Rng-Ströme, keine Spielerregel geändert.
    //
    // HL-40 (Neubaseline, begründet): Die Wellen spawnen in Trupps zu 1–3
    // (Takt 2,5 s je Toter). **Regelabhängig**: bei 5 s kommt ein Trupp aus
    // 3 Schlurfern statt einem einzelnen. Spielerwerte bitgleich.
    expect(s.wave.etappe).toBe(1);
    expect(s.wave.verbleibend).toBe(24);
    expect(s.enemies.length).toBe(3);
    expect(s.enemies.map((e) => e.defId)).toEqual([
      "schlurfer",
      "schlurfer",
      "schlurfer",
    ]);
    // HL-08: nur umbenannt, Verhalten gleich (`nachschub` → Einsatz-Sold,
    // Phase `laeuft` → `etappe`).
    expect(s.einsatz.einsatzSold).toBe(0);
    expect(s.einsatz.phase).toBe("etappe");
  });
});

// Golden-/Replay-Test mit dem Sektor-Graphen (AP4-02): fängt zusätzlich stille
// Änderungen an der Feind-Navigation ab — stabile Gegnerpositionen + Ziele.
describe("golden replay — Sektor-Nav-Graph", () => {
  function script(): InputCommand[] {
    const out: InputCommand[] = [];
    for (let i = 0; i < 600; i += 1) {
      out.push(
        command({
          move: { x: i % 5 === 0 ? 1 : 0, y: i % 3 === 0 ? -1 : 0 },
          look: { dx: i % 17 === 0 ? 25 : 0, dy: 0 },
          fire: i % 9 === 0,
          reload: i % 110 === 55,
        }),
      );
    }
    return out;
  }

  function replay() {
    const sim = createSim(40404, sektorGreybox, { waves: true });
    for (const cmd of script()) sim.tick(cmd, DT);
    return sim.getState();
  }

  it("liefert bei zwei Läufen exakt denselben State", () => {
    expect(replay()).toEqual(replay());
  });

  it("trifft den Nav-Golden-Anker", () => {
    const s = replay();
    // AP6-01d (Neubaseline, begründet): der Sektor ist im Graben-Look und im
    // geschrumpften „schlanke Front"-Grundriss NEU GEBAUT — Sohle −1,8 → −2,7,
    // Footprint x ±44 / z −60…92 → x ±32 / z −48…72, 4 statt 5 Feuernischen,
    // gewundene Verbindungsgräben, Home-Line als Bunker, 65-Knoten-Nav-Graph.
    // Damit brechen die **positionsabhängigen** Werte BEWUSST: Spielerpfad,
    // Spieler-Spawn und Feind-Anmarschpunkte liegen anders.
    //
    // Die Sim-**Regeln** sind unverändert und stehen hier unverändert im Anker:
    // Wellenkurve (welle 1), Angriffskraft-Abbau 5 Spawns (Start damals 150),
    // Klassenmischung aus dem Director-Rng, Zielknoten aller Wellengegner
    // `front-front`, Linie `"front"`, Zustand `anmarsch`, Einsatzphase.
    //
    // Gegenprobe (AP6-01b-Disziplin): Determinismus-Doppellauf (Test oben, per
    // Wegwerf-Skript zusätzlich mit `JSON.stringify` bestätigt) · voller
    // Headless-Einsatz Seed 1/2/7 → gewonnen, Wellen 5·8·11·14·17, 0 Despawns
    // (`wave-eskalation.test.ts` deckte Seed 1 ab; seit HL-05 prüft es den
    // Durchsatz der Etappen-Wellen).
    //
    // HL-02: Start-Angriffskraft 150 → 55 (Datenwert, `src/data/einsatz.ts`;
    // ohne Zermürbung ist sie reines Spawn-Budget). Der Anker sinkt dadurch
    // exakt um 95 (55 − 5 Spawns = 50) — Regel und alle übrigen Werte
    // unverändert. Home-Line geparkt → `s.home` entfällt.
    //
    // HL-02 (Neubaseline, begründet): der Sektor ist auf den kompakten
    // Grabenabschnitt zurückgebaut (Feind-Spawns hinter Erdwällen, kein
    // Hinterland). Dadurch verschieben sich nur die **positionsabhängigen**
    // Werte: Spieler z 17,3798 → 17,3631 (anderer Kollisionsgrundriss) und
    // der erste Gegner (9,518 | 56,973) → (8,621 | 57,506). Alle Regelwerte
    // (Welle, Angriffskraft, Klassenmischung, Zielknoten, Linie, Zustand,
    // Einsatzphase) stehen bitgleich wie vorher. Gegenprobe: zwei Läufe mit
    // identischem `JSON.stringify` des geprüften Ausschnitts.
    //
    // HL-05 (Neubaseline, begründet): Etappe mit vier Wellen nach design.md
    // §6 — Angriffskraft und Finale entfallen. **Regelabhängig** und BEWUSST
    // anders: 5 s Aufbau, Spawn alle 2,5 s ±25 % → im 10-s-Fenster ist
    // Welle 1 (3 Gegner, 15 % von 24) komplett gespawnt statt 5 Gegner;
    // Etappe 1 zieht nur Schlurfer; `verbleibend` 24 statt Angriffskraft 50;
    // Einsatzphase `laeuft` statt `wellen`/`offen`/Finale-Rest. Weil der
    // Director-Rng jetzt anders gezogen wird (keine Dreier-Mischung, anderer
    // Takt), liegt der erste Gegner an einem anderen Anmarschpunkt
    // (8,621 | 57,506) → (19,507 | 56,254) — **positionsabhängig** über den
    // Rng-Wurf, nicht über eine Nav-Regel. Unverändert: Spielerposition
    // (bitgleich), Linie `"front"`, Zielknoten `front-front`, Zustand
    // `anmarsch`, Frontlinie stabil. Gegenprobe: der eigene
    // Determinismus-Doppellauf auf `sektorGreybox` in diesem describe-Block
    // („liefert bei zwei Läufen exakt denselben State“, Seed 40404) ist grün.
    //
    // HL-06 (Neubaseline, begründet): Brüstung statt Breschen.
    // **Regelabhängig** und BEWUSST anders: Ziel ist der `vor-N`-Knoten der
    // gewürfelten Nische statt `front-front` (Nischen 4 · 3 · 4 → `vor-4`,
    // `vor-3`, `vor-4`, aus dem neuen eigenen Strom `nischenRng`), `nische`
    // ersetzt `abschnitt` („front“), und `s.bruestung` (vier Segmente à 300,
    // zu) ersetzt `s.front`. **Positionsabhängig**: die Sap-Wege sind weg und
    // die Brustwehr ist 1,2 statt 1,8 m dick — im 10-s-Fenster erreicht das
    // noch keinen Gegner, der erste steht weiter bei (19,507 | 56,254).
    // Spieler- und Gegnerposition sind unverändert (auf 3 bzw. 2
    // Nachkommastellen geprüft), Welle und Nachschub gleich; die übrigen
    // Rng-Ströme sind unverschoben. Gegenprobe: der Determinismus-Doppellauf
    // oben (Seed 40404) ist grün, Anker 1 (Testwelt ohne Sektor) unverändert.
    //
    // HL-50 (Neubaseline, begründet): gebrochener Graben. **Positionsabhängig**:
    // Der Spieler startet hinten in der dritten Nische (x 7,8 statt 7) und
    // läuft gegen andere Wände. Die drei Toten kommen am selben Platz mit
    // denselben Würfen heraus: Nischen, Zielknoten, Zustände, Welle, Segmente
    // und ihre Positionen sind unverändert.
    //
    // HL-68 (Neubaseline, begründet): Die mittlere Verbindung nach hinten ist
    // 2,2 m breit und beginnt bei x 1,2 (der Stummel davor bei x 1).
    // **Positionsabhängig**: Der Spieler lehnt an ihrer Westwand (1,2 + 0,35).
    // Alles andere ist unverändert.
    expect(s.tick).toBe(600);
    expect(s.player.pos.x).toBeCloseTo(1.55, 3);
    expect(s.player.pos.z).toBeCloseTo(15.0058, 3);
    expect(s.wave.welle).toBe(1);
    expect(s.wave.verbleibend).toBe(24); // ganze Etappe: 3 lebend + 21 ausstehend
    // HL-08: nur umbenannt, Verhalten gleich (`nachschub` → Einsatz-Sold,
    // Phase `laeuft` → `etappe`).
    expect(s.einsatz.einsatzSold).toBe(0);

    expect(s.enemies.length).toBe(3);
    const nach = [...s.enemies].sort((a, b) => a.id - b.id);
    // HL-25 (Neubaseline, begründet): **regelabhängig** und BEWUSST anders —
    // die Nische würfelte damals die Druck-Steuerung (Trupp-Wurf,
    // dann gewichtet nach unbewacht/Schaden) statt gleichverteilt, aus
    // demselben Strom `nischenRng`. Der Spieler steht bei x 0,7, also sind die
    // Nischen 1 und 4 (x −21 / 21) unbewacht. Nischen 2 · 1 · 1 statt 4 · 3 · 4.
    // Positionen, Welle und Segmente unverändert (im 10-s-Fenster ist noch
    // niemand im Graben, die Wahrnehmung greift erst dort).
    // HL-40: Der Trupp geht geschlossen zur Nische seines ersten (2).
    // HL-49 (begründet, Wert gleich): Die Nische wählt jetzt `zielNische`
    // aus der Lage am Spawnplatz (ein Zug aus `nischenRng` wie vorher), der
    // Spawnplatz kommt gewichtet aus `waveRng` (ebenfalls ein Zug wie vorher).
    // Bei dieser Saat fallen beide Würfe gleich aus: Index 1 (x −7) liegt
    // vom westlichen Platz nur 1,5 m weiter weg als Index 0 (x −21).
    //
    // HL-79a (Neubaseline, begründet): das Drehbuch. **Regelabhängig** und
    // BEWUSST anders: Der erste Trupp steht nach 1 s Aufbau schon im Feld
    // (z 44, Seite vom Rng), und sein erstes Ziel ist die seitlich nächste
    // Nische statt einer gewürfelten (`seitlichNaechsteNische`).
    //
    // HL-90 (Neubaseline, begründet): **Regelabhängig** und BEWUSST anders:
    // Schüsse locken auch aus der Ferne. Der zweite des Trupps ist beim Schuss
    // noch über 20 m vor seinem Grabenteil und geht zu dem am Spieler. Er
    // stutzt kurz und steht daher 0,8 m weiter hinten (z 53,05 → 53,84).
    expect(nach.map((e) => e.nische)).toEqual([3, 2, 3]);
    expect(nach.map((e) => e.zielKnoten)).toEqual(["vor-4", "vor-3", "vor-4"]);
    // HL-79a: Der erste Tote steht nach 10 s schon an der Brüstung (Start im
    // Feld bei z 44), die beiden Nachfolger des Trupps sind noch unterwegs.
    expect(nach.map((e) => e.zustand)).toEqual([
      "an_bruestung",
      "anmarsch",
      "anmarsch",
    ]);
    // Etappe 1: nur Schlurfer (HL-05).
    expect(nach.map((e) => e.defId)).toEqual([
      "schlurfer",
      "schlurfer",
      "schlurfer",
    ]);
    // HL-40 (Neubaseline, begründet): **regelabhängig** — die drei kommen
    // als ein Trupp nebeneinander am westlichen Erdwall (Wurf aus dem
    // Wellen-Strom, der jetzt die Truppgröße zieht) und schlurfen mit 60 %
    // Tempo. Sie sind 40,3 m vom Spieler, hören die Schüsse (40 m) also
    // nicht und bleiben bei „schlurfen“. Nischen, Zielknoten, Spieler, Welle
    // und Segmente unverändert. Gegenprobe: Determinismus-Doppellauf oben.
    // HL-79a: Der Trupp ist unterwegs zur Nische seiner Seite; der Erste
    // steht an der Brüstung, die anderen kommen nach.
    expect(nach[0]?.pos.x).toBeCloseTo(21.49, 1);
    expect(nach[0]?.pos.z).toBeCloseTo(27.58, 1);
    expect(nach[1]?.pos.x).toBeCloseTo(18.433, 1);
    expect(nach[1]?.pos.z).toBeCloseTo(53.84, 1);

    // HL-79a: Der erste Tote schlägt schon seit gut einer Sekunde auf das
    // Segment seiner Seite (nische-4: 20 je Sekunde).
    expect(s.bruestung.map((b) => [b.id, b.maxHp, b.offen])).toEqual([
      ["nische-1", 300, false],
      ["nische-2", 300, false],
      ["nische-3", 300, false],
      ["nische-4", 300, false],
    ]);
    // HL-90: Er stockt vorher kurz, daher 0,8 s später (279 → 295).
    expect(s.bruestung.map((b) => Math.round(b.hp))).toEqual([
      300, 300, 300, 295,
    ]);
    expect(s.einsatz.phase).toBe("etappe");
  });
});

describe("Brüstung in der Sim (HL-06)", () => {
  it("segment hat 300 Haltepunkte; ein Toter nimmt 20 pro Sekunde", () => {
    const sim = createSim(1, sektorGreybox);
    const s0 = sim.getState();
    expect(s0.bruestung.map((b) => b.id)).toEqual([
      "nische-1",
      "nische-2",
      "nische-3",
      "nische-4",
    ]);
    expect(s0.bruestung.every((b) => b.hp === 300 && b.maxHp === 300)).toBe(
      true,
    );
    expect(s0.bruestung.every((b) => !b.offen)).toBe(true);
    // Spieler steht im Laufgang (Seed 1 → x −7).
    expect(s0.player.pos.z).toBeLessThan(19.4);
    const nische = sektorGreybox.meta.nischen[2]!;
    const l = nische.angriffsLinie;
    sim.spawnEnemy(
      "schlurfer",
      { x: (l.a.x + l.b.x) / 2, y: 0.1, z: l.a.z + 0.2 },
      2,
    );
    expect(sim.getState().enemies[0]?.nische).toBe(2);
    let offenTick = -1;
    const offenEreignisse: unknown[] = [];
    for (let i = 1; i <= 17 * 60; i += 1) {
      sim.tick(command(), DT);
      const s = sim.getState();
      for (const e of s.ereignisse) {
        if (e.art === "segmentOffen") offenEreignisse.push(e);
      }
      if (offenTick < 0 && s.bruestung[2]!.offen) offenTick = i;
      if (i === 60) {
        expect(s.enemies[0]?.zustand).toBe("an_bruestung");
        expect(s.bruestung[2]!.hp).toBeCloseTo(280, 6);
      }
    }
    expect(Math.abs(offenTick - 15 * 60)).toBeLessThanOrEqual(1);
    const mitte = {
      x: (nische.bruestungsLinie.a.x + nische.bruestungsLinie.b.x) / 2,
      y: nische.bruestungsLinie.a.y,
      z: nische.bruestungsLinie.a.z,
    };
    expect(offenEreignisse).toEqual([
      { art: "segmentOffen", segment: "nische-3", pos: mitte },
    ]);
    const s = sim.getState();
    expect(s.bruestung[2]!.hp).toBe(0);
    for (const i of [0, 1, 3]) expect(s.bruestung[i]!.hp).toBe(300);
  });

  it("nische aus eigenem Rng-Strom: gleicher Seed → gleiche Nischen, alle vier kommen vor (40 Spawns)", () => {
    const nischen = (seed: number) => {
      const sim = createSim(seed, sektorGreybox);
      for (let i = 0; i < 40; i += 1) {
        sim.spawnEnemy("schlurfer", { x: 0, y: 0.2, z: 61.5 });
      }
      return sim.getState().enemies.map((e) => e.nische);
    };
    const a = nischen(11);
    expect(a).toHaveLength(40);
    expect(nischen(11)).toEqual(a);
    expect(new Set(a)).toEqual(new Set([0, 1, 2, 3]));
  });

  it("_setSegmentHp klemmt auf 0..maxHp und setzt offen", () => {
    const sim = createSim(1, sektorGreybox);
    sim._setSegmentHp(1, -5);
    expect(sim.getState().bruestung[1]).toMatchObject({ hp: 0, offen: true });
    sim._setSegmentHp(1, 999);
    expect(sim.getState().bruestung[1]).toMatchObject({
      hp: 300,
      offen: false,
    });
  });

  it("_setSegmentHp: NaN zählt als 0, ±Unendlich wird geklemmt", () => {
    const sim = createSim(1, sektorGreybox);
    sim._setSegmentHp(0, Number.NaN);
    const s = sim.getState().bruestung[0];
    expect(Number.isFinite(s?.hp)).toBe(true);
    expect(s).toMatchObject({ hp: 0, offen: true });
    sim._setSegmentHp(0, Number.POSITIVE_INFINITY);
    expect(sim.getState().bruestung[0]).toMatchObject({
      hp: 300,
      offen: false,
    });
    sim._setSegmentHp(0, Number.NEGATIVE_INFINITY);
    expect(sim.getState().bruestung[0]).toMatchObject({ hp: 0, offen: true });
  });

  it("ohne Sektor: keine Brüstung, Gegner ohne Nische", () => {
    const sim = createSim(1, testWorld);
    sim.spawnEnemy("schlurfer", { x: 0, y: 0, z: 10 });
    expect(sim.getState().bruestung).toEqual([]);
    expect(sim.getState().enemies[0]?.nische).toBe(-1);
  });
});

describe("Einsatz in der Sim (HL-08)", () => {
  it("welle bricht → stopp mit Grundsold und Atempause", () => {
    const sim = createSim(1, testWorld);
    sim.applyDamage(36);
    sim._brichWelle();
    sim.tick(command(), DT);
    const s = sim.getState();
    expect(s.einsatz.phase).toBe("stopp");
    expect(s.einsatz.einsatzSold).toBe(40);
    expect(s.einsatz.etappenSold).toBe(40);
    expect(s.einsatz.gehalten).toBe(1);
    expect(s.player.hp).toBe(94);
    expect(s.einsatz.atempause).toEqual({ vorher: 64, nachher: 94 });
  });

  it("_brichWelle tötet die Lebenden ohne Sold und ohne Ereignis", () => {
    const sim = createSim(1, testWorld, {
      waves: true,
      enemies: [{ defId: "schlurfer", pos: { x: 0, y: 0, z: 3 } }],
    });
    sim._brichWelle();
    const s = sim.getState();
    expect(s.wave.phase).toBe("gebrochen");
    expect(s.wave.welle).toBe(4);
    expect(s.wave.verbleibend).toBe(0);
    expect(s.enemies.every((e) => e.zustand === "tot")).toBe(true);
    expect(s.ereignisse).toEqual([]);
    sim.tick(command(), DT);
    expect(sim.getState().einsatz.einsatzSold).toBe(40);
  });

  it("im stopp steht die Sim still", () => {
    const sim = createSim(1, testWorld);
    sim._brichWelle();
    sim.tick(command(), DT);
    // Ein Gegner direkt neben dem Spieler: im Stopp bewegt er sich nicht und
    // schlägt nicht zu (Review Task 2).
    const sp = sim.getState().player.pos;
    sim.spawnEnemy("schlurfer", { x: sp.x + 0.8, y: sp.y, z: sp.z });
    const vorher = sim.getState();
    expect(vorher.einsatz.phase).toBe("stopp");
    expect(vorher.enemies).toHaveLength(1);
    for (let i = 0; i < 120; i += 1) {
      sim.tick(
        command({
          move: { x: 1, y: 1 },
          look: { dx: 10, dy: 3 },
          fire: i % 2 === 0,
          jump: true,
        }),
        DT,
      );
      expect(sim.getState().ereignisse).toEqual([]);
    }
    const s = sim.getState();
    expect(s.tick).toBe(vorher.tick + 120);
    expect(s.player.pos).toEqual(vorher.player.pos);
    expect(s.player.yaw).toBe(vorher.player.yaw);
    expect(s.player.weapon).toEqual(vorher.player.weapon);
    expect(s.einsatz).toEqual(vorher.einsatz);
    expect(s.player.hp).toBe(vorher.player.hp);
    expect(s.enemies).toHaveLength(1);
    expect(s.enemies[0]?.pos).toEqual(vorher.enemies[0]?.pos);
    expect(s.enemies[0]?.hp).toBe(vorher.enemies[0]?.hp);
  });

  it("feuer im stopp gehalten → nach dem vorrücken kein schuss, bis neu geklickt wird", () => {
    const sim = createSim(1, testWorld);
    sim._brichWelle();
    sim.tick(command(), DT);
    expect(sim.getState().einsatz.phase).toBe("stopp");
    // Im Stopp wird der Feuerknopf gedrückt und gehalten.
    for (let i = 0; i < 30; i += 1) sim.tick(command({ fire: true }), DT);
    sim.vorruecken();
    for (let i = 0; i < 30; i += 1) {
      sim.tick(command({ fire: true }), DT);
      expect(schussIm(sim)).toBeUndefined();
    }
    expect(sim.getState().einsatz.phase).toBe("uebergang");
    // Loslassen und neu klicken: der Klick wird nicht verschluckt.
    sim.tick(command(), DT);
    sim.tick(command({ fire: true }), DT);
    expect(schussIm(sim)).toBeDefined();
  });

  it("keine Selbstheilung während der Etappe", () => {
    const sim = createSim(1, testWorld);
    sim.applyDamage(36);
    for (let i = 0; i < 60 * 60; i += 1) sim.tick(command(), DT);
    const s = sim.getState();
    expect(s.einsatz.phase).toBe("etappe");
    expect(s.player.hp).toBe(64);
  });

  it("heimkehren: am Stopp der volle Sold, in der Etappe wirft es", () => {
    const sim = createSim(1, testWorld);
    expect(() => sim.heimkehren()).toThrow();
    sim._brichWelle();
    sim.tick(command(), DT);
    expect(sim.heimkehren()).toEqual({
      etappe: 1,
      einsatzSold: 40,
      gehalten: 1,
      brotbeutel: [],
    });
  });

  it("tod → gefallen, die Sim läuft weiter", () => {
    const sim = createSim(1, testWorld);
    sim.applyDamage(1000);
    sim.tick(command(), DT);
    expect(sim.getState().einsatz.phase).toBe("gefallen");
    sim.tick(command(), DT);
    expect(sim.getState().tick).toBe(2);
    expect(sim.heimkehren()).toEqual({
      etappe: 1,
      einsatzSold: 0,
      gehalten: 0,
      brotbeutel: [],
    });
  });
});

describe("Ausdauer, Tempo, Schutz und Spielen ohne Langwaffe (HL-11)", () => {
  // Weite Ebene ohne Wand: Sprint über 6 s braucht mehr als 40 m.
  const ebene: LevelData = {
    boxes: [
      { center: { x: 0, y: -0.5, z: 0 }, size: { x: 400, y: 1, z: 400 } },
    ],
    spawnPoints: [{ x: 0, y: 0, z: 0 }],
  };
  const ZURUECK = { x: 0, y: -1 };

  function strecke(
    sim: ReturnType<typeof createSim>,
    cmd: InputCommand,
    ticks: number,
  ): number {
    const z0 = sim.getState().player.pos.z;
    for (let i = 0; i < ticks; i += 1) sim.tick(cmd, DT);
    return Math.abs(sim.getState().player.pos.z - z0);
  }

  it("tempoFaktor 0,9: Gehen und Sprint 10 % langsamer", () => {
    for (const sprint of [false, true]) {
      const cmd = command({ move: ZURUECK, sprint });
      const normal = strecke(createSim(1, ebene), cmd, 60);
      const langsam = strecke(
        createSim(1, ebene, { tempoFaktor: 0.9 }),
        cmd,
        60,
      );
      expect(langsam).toBeCloseTo(0.9 * normal, 3);
    }
  });

  it("HL-41: Hand-Faktor — M98 ×0,92, P08 ×1,00, Nahkampf ×1,08, Wechsel wirkt sofort", () => {
    const erwartet: Record<Hand, number> = {
      langwaffe: 0.92,
      nebenwaffe: 1,
      nahkampf: 1.08,
    };
    for (const sprint of [false, true]) {
      const cmd = command({ move: ZURUECK, sprint });
      const normal = strecke(createSim(1, ebene), cmd, 60);
      for (const hand of ["langwaffe", "nebenwaffe", "nahkampf"] as const) {
        const sim = createSim(1, ebene, {
          nebenwaffe: pistoleP08,
          tempoFaktor: 0.9,
          handTempo: HAND_TEMPO,
        });
        sim.tick({ ...command(), wechsel: hand }, DT);
        expect(sim.getState().player.hand).toBe(hand);
        expect(strecke(sim, cmd, 60)).toBeCloseTo(
          0.9 * erwartet[hand] * normal,
          3,
        );
      }
    }
  });

  it("HL-41: ohne handTempo kein Hand-Faktor (Standard 1)", () => {
    const cmd = command({ move: ZURUECK });
    const normal = strecke(createSim(1, ebene), cmd, 60);
    const sim = createSim(1, ebene, { nebenwaffe: pistoleP08 });
    sim.tick({ ...command(), wechsel: "nahkampf" }, DT);
    expect(strecke(sim, cmd, 60)).toBeCloseTo(normal, 6);
  });

  it("sprint endet nach 6 s Ausdauer", () => {
    const sim = createSim(1, ebene);
    expect(sim.getState().player.ausdauer).toEqual({
      anteil: 1,
      erschoepft: false,
    });
    const cmd = command({ move: ZURUECK, sprint: true });
    strecke(sim, cmd, 419);
    const letzte = strecke(sim, cmd, 1);
    expect(letzte).toBeCloseTo(WALK_SPEED * DT, 6);
    expect(sim.getState().player.ausdauer.erschoepft).toBe(true);
  });

  it("erschöpft mit Sprinttaste: Nachladen läuft", () => {
    // Ladestreifen in 0,8 s: fertig, bevor die Ausdauer 25 % erreicht.
    const sim = createSim(1, ebene, { nachladeFaktor: 0.5 });
    sim.tick(command({ fire: true }), DT);
    for (let i = 0; i < 100; i += 1) sim.tick(command(), DT);
    expect(sim.getState().player.weapon?.imLauf).toBe(4);
    // 6,1 s sprinten: leer.
    strecke(sim, command({ move: ZURUECK, sprint: true }), 366);
    expect(sim.getState().player.ausdauer.erschoepft).toBe(true);
    const alles = command({ move: ZURUECK, sprint: true, reload: true });
    sim.tick(alles, DT);
    expect(sim.getState().player.weapon?.reloading).toBe(true);
    expect(sim.getState().ereignisse.some((e) => e.art === "nachladen")).toBe(
      true,
    );
    for (let i = 0; i < 54; i += 1) sim.tick(alles, DT);
    const w = sim.getState().player.weapon!;
    expect(w?.reloading).toBe(false);
    expect(w?.imLauf).toBe(5);
  });

  it("stahlhelm: −25 % erlittener Schaden", () => {
    const sim = createSim(1, testWorld, { erlittenFaktor: 0.75 });
    sim.applyDamage(20);
    expect(sim.getState().player.hp).toBe(85);

    const schlag = createSim(1, testWorld, {
      erlittenFaktor: 0.75,
      enemies: [{ defId: "schlurfer", pos: { x: 0, y: 0, z: 2 } }],
    });
    for (let i = 0; i < 600 && schlag.getState().player.hp === 100; i += 1) {
      schlag.tick(command(), DT);
    }
    expect(schlag.getState().player.hp).toBe(92.5);
  });

  it("ohne Langwaffe: Feuer, Nachladen und Depot sind No-ops, Spaten schlägt", () => {
    const sim = createSim(1, testWorld, { weapon: null });
    expect(sim.getState().player.weapon).toBeNull();
    for (let i = 0; i < 60; i += 1) {
      sim.tick(command({ fire: i % 2 === 0, reload: true }), DT);
      const arten = sim.getState().ereignisse.map((e) => e.art);
      expect(arten).not.toContain("schuss");
      expect(arten).not.toContain("nachladen");
      expect(arten).not.toContain("leer");
    }
    sim._setReserve(10);
    expect(sim.getState().player.weapon).toBeNull();

    // Seit HL-12 schlägt der Linksklick mit dem Nahkampf in der Hand: erst
    // den Spaten wieder bereit werden lassen.
    for (let i = 0; i < 60; i += 1) sim.tick(command(), DT);
    const schlagCmd = command();
    sim.tick(
      { ...schlagCmd, buttons: { ...schlagCmd.buttons, nahkampf: true } },
      DT,
    );
    expect(sim.getState().ereignisse.map((e) => e.art)).toContain("schlag");

    // Am Depot des Sektors: mit Waffe in Reichweite, ohne Waffe `null`.
    const depot = sektorGreybox.meta.frontLinie.depot;
    const mit = createSim(1, sektorGreybox);
    const ohne = createSim(1, sektorGreybox, { weapon: null });
    const e = command();
    for (const s of [mit, ohne]) {
      s._setSpielerPos(depot);
      s.tick({ ...e, buttons: { ...e.buttons, interact: true } }, DT);
    }
    expect(mit.getState().player.depotInReichweite).toBe("front");
    expect(ohne.getState().player.depotInReichweite).toBeNull();
    expect(ohne.getState().player.weapon).toBeNull();
  });
});

describe("Hände: Langwaffe, Nebenwaffe, Nahkampf (HL-12)", () => {
  it("start-hand: erste belegte", () => {
    const standard = createSim(1, testWorld).getState().player;
    expect(standard.hand).toBe("langwaffe");
    expect(standard.haende).toEqual([
      { hand: "langwaffe", defId: langgewehrM98.id },
      { hand: "nahkampf", defId: "grabenspaten" },
    ]);

    const sim = createSim(1, testWorld, {
      weapon: null,
      nebenwaffe: pistoleP08,
      enemies: [{ defId: "schlurfer", pos: { x: 0, y: 0, z: 4 } }],
    });
    const p = sim.getState().player;
    expect(p.hand).toBe("nebenwaffe");
    expect(p.haende).toEqual([
      { hand: "nebenwaffe", defId: pistoleP08.id },
      { hand: "nahkampf", defId: "grabenspaten" },
    ]);
    expect(p.weapon?.defId).toBe(pistoleP08.id);
    expect(p.weapon?.imLauf).toBe(8);

    // Landen, dann etwas tiefer zielen (Rumpf statt Kopf) und abdrücken.
    for (let i = 0; i < 40; i += 1) sim.tick(command(), DT);
    sim.tick(command({ look: { dx: 0, dy: 50 } }), DT);
    sim.tick(command({ fire: true }), DT);
    const e = sim.getState().ereignisse;
    expect(schussIm(sim)?.waffe).toBe("pistole-p08");
    expect(e.find((x) => x.art === "treffer")).toMatchObject({
      kopf: false,
      schaden: 34,
    });
    expect(sim.getState().player.weapon?.imLauf).toBe(7);
  });

  it("nur nahkampf: hand nahkampf, linksklick schlägt", () => {
    const sim = createSim(1, testWorld, { weapon: null });
    const p = sim.getState().player;
    expect(p.hand).toBe("nahkampf");
    expect(p.weapon).toBeNull();
    expect(p.haende).toEqual([{ hand: "nahkampf", defId: "grabenspaten" }]);

    const alle: string[] = [];
    const schlagTicks: number[] = [];
    for (let i = 0; i < 60; i += 1) {
      sim.tick(command({ fire: true, reload: true }), DT);
      const arten = sim.getState().ereignisse.map((x) => x.art);
      alle.push(...arten);
      if (arten.includes("schlag")) schlagTicks.push(i);
    }
    // Gehalten = Schlag, sobald der Spaten bereit ist (0,8 s = 48 Ticks).
    expect(schlagTicks).toEqual([0, 48]);
    expect(alle).not.toContain("schuss");
    expect(alle).not.toContain("nachladen");
    expect(alle).not.toContain("leer");
    expect(sim.getState().player.weapon).toBeNull();
    expect(sim.getState().player.hand).toBe("nahkampf");
  });

  it("nebenNachladeFaktor 0,6: P08 lädt in 0,96 s", () => {
    const sim = createSim(1, testWorld, {
      weapon: null,
      nebenwaffe: pistoleP08,
      nebenNachladeFaktor: 0.6,
    });
    sim.tick(command({ fire: true }), DT);
    sim.tick(command(), DT);
    sim.tick(command({ reload: true }), DT);
    expect(sim.getState().player.weapon?.reloading).toBe(true);
    // 0,96 s = 57,6 Ticks.
    for (let i = 0; i < 57; i += 1) sim.tick(command(), DT);
    expect(sim.getState().player.weapon?.reloading).toBe(true);
    sim.tick(command(), DT);
    expect(sim.getState().player.weapon).toMatchObject({
      reloading: false,
      imLauf: 8,
      reserve: 40,
    });
  });
});

describe("Waffenwechsel (HL-12)", () => {
  type Wechsel = NonNullable<InputCommand["wechsel"]>;
  const mitWechsel = (w: Wechsel, cmd = command()): InputCommand => ({
    ...cmd,
    wechsel: w,
  });
  const arten = (sim: ReturnType<typeof createSim>) =>
    sim.getState().ereignisse.map((e) => e.art);
  /** Landet die Sim (40 Ticks ohne Eingabe). */
  const gelandet = (sim: ReturnType<typeof createSim>) => {
    for (let i = 0; i < 40; i += 1) sim.tick(command(), DT);
    return sim;
  };
  const mitP08 = () =>
    gelandet(createSim(1, testWorld, { nebenwaffe: pistoleP08 }));

  /**
   * Wechselt in Tick 0 auf `w` und klickt (Flanke) in Tick `klick`; liefert
   * die Ticks mit Schuss bis Tick `bis`.
   */
  function schussTicks(
    sim: ReturnType<typeof createSim>,
    w: Wechsel,
    klickTicks: readonly number[],
    bis: number,
  ): number[] {
    const ticks: number[] = [];
    for (let i = 0; i <= bis; i += 1) {
      const fire = klickTicks.includes(i);
      sim.tick(
        i === 0 ? mitWechsel(w, command({ fire })) : command({ fire }),
        DT,
      );
      if (schussIm(sim)) ticks.push(i);
    }
    return ticks;
  }

  it("HL-23 (Schalter an): sofortiger Stich im Sprint beim Wechsel auf 2, danach Schuss ohne Handwechsel", () => {
    const sim = gelandet(
      createSim(1, testWorld, {
        nebenwaffe: pistoleP08,
        nahkampf: grabendolch,
        pistoleMitDolch: true,
      }),
    );
    const cmd = mitWechsel(
      "nebenwaffe",
      command({ sprint: true, move: { x: 0, y: 1 } }),
    );
    cmd.buttons.nahkampf = true;
    sim.tick(cmd, DT);
    expect(sim.getState().ereignisse).toContainEqual({
      art: "schlag",
      waffe: grabendolch.id,
      ausholenS: grabendolch.ausholenS,
    });
    expect(sim.getState().player.hand).toBe("nebenwaffe");
    gelandet(sim);
    sim.tick(command({ fire: true }), DT);
    expect(schussIm(sim)).toBeDefined();
    expect(arten(sim)).not.toContain("schlag");
  });

  it("wechsel auf die nebenwaffe: 0,3 s ziehen, vormerkung greift", () => {
    const sim = mitP08();
    sim.tick(mitWechsel("nebenwaffe"), DT);
    expect(sim.getState().ereignisse).toEqual([
      { art: "ziehen", hand: "nebenwaffe", waffe: "pistole-p08" },
    ]);
    expect(sim.getState().player.hand).toBe("nebenwaffe");
    expect(sim.getState().player.weapon?.defId).toBe(pistoleP08.id);

    // Klick in Tick 1: die Vormerkung (0,2 s) verfällt vor dem Ende des
    // Ziehens (0,3 s = 18 Ticks) — kein Schuss, auch danach nicht.
    expect(schussTicks(mitP08(), "nebenwaffe", [1], 60)).toEqual([]);
    // Klick in Tick 9: die Vormerkung trägt bis zum Ende des Ziehens.
    const spaet = schussTicks(mitP08(), "nebenwaffe", [9], 60);
    expect(spaet).toHaveLength(1);
    expect(spaet[0]).toBeGreaterThanOrEqual(17);
    expect(spaet[0]).toBeLessThanOrEqual(19);

    // Zurück auf die Langwaffe: 0,6 s ziehen (36 Ticks), Dauerklicken.
    const klicks = Array.from({ length: 40 }, (_, i) => i * 2);
    const lang = schussTicks(sim, "langwaffe", klicks, 80);
    expect(sim.getState().player.hand).toBe("langwaffe");
    expect(lang[0]).toBeGreaterThanOrEqual(36);
    expect(lang[0]).toBeLessThanOrEqual(37);
  });

  it("wechsel bricht das nachladen ab, munition bleibt je waffe", () => {
    const sim = mitP08();
    // Zwei Schuss aus dem M98 (Kadenz 50 → 1,2 s Abstand).
    sim.tick(command({ fire: true }), DT);
    for (let i = 0; i < 80; i += 1) sim.tick(command(), DT);
    sim.tick(command({ fire: true }), DT);
    sim.tick(command(), DT);
    expect(sim.getState().player.weapon?.imLauf).toBe(3);
    sim.tick(command({ reload: true }), DT);
    expect(sim.getState().player.weapon?.reloading).toBe(true);
    for (let i = 0; i < 30; i += 1) sim.tick(command(), DT);

    sim.tick(mitWechsel("nebenwaffe"), DT);
    expect(sim.getState().player.hand).toBe("nebenwaffe");
    // Ziehen abwarten, dann die P08 abfeuern.
    for (let i = 0; i < 20; i += 1) sim.tick(command(), DT);
    sim.tick(command({ fire: true }), DT);
    expect(schussIm(sim)?.waffe).toBe("pistole-p08");
    expect(sim.getState().player.weapon?.imLauf).toBe(7);

    sim.tick(mitWechsel("langwaffe"), DT);
    expect(sim.getState().player.weapon).toMatchObject({
      defId: langgewehrM98.id,
      imLauf: 3,
      reloading: false,
    });
    for (let i = 0; i < 120; i += 1) sim.tick(command(), DT);
    expect(sim.getState().player.weapon).toMatchObject({
      imLauf: 3,
      reloading: false,
    });
    // Und die P08 hat ihre eigene Munition behalten.
    sim.tick(mitWechsel("nebenwaffe"), DT);
    expect(sim.getState().player.weapon?.imLauf).toBe(7);
  });

  it("snapshot: reservePackungen und einheit je Waffe in der Hand", () => {
    const sim = mitP08();
    const w0 = sim.getState().player.weapon!;
    expect(w0.reservePackungen).toBe(9);
    expect(w0.einheit).toBe("streifen");

    // Zwei Schuss, dann nachladen: ein Streifen weniger in der Reserve.
    sim.tick(command({ fire: true }), DT);
    for (let i = 0; i < 80; i += 1) sim.tick(command(), DT);
    sim.tick(command({ fire: true }), DT);
    sim.tick(command({ reload: true }), DT);
    for (let i = 0; i < 300; i += 1) sim.tick(command(), DT);
    const w1 = sim.getState().player.weapon!;
    expect(w1.reloading).toBe(false);
    expect(w1.imLauf).toBe(langgewehrM98.magazin);
    expect(w1.reservePackungen).toBe(8);

    sim.tick(mitWechsel("nebenwaffe"), DT);
    expect(sim.getState().player.weapon?.einheit).toBe("magazin");
  });

  it("leere plätze werden übersprungen, taste für leeren platz ist ein no-op", () => {
    const sim = gelandet(createSim(1, testWorld));
    sim.tick(mitWechsel("nebenwaffe"), DT);
    expect(sim.getState().ereignisse).toEqual([]);
    expect(sim.getState().player.hand).toBe("langwaffe");
    // Kein Zieh-Block: der nächste Klick schießt sofort.
    sim.tick(command({ fire: true }), DT);
    expect(schussIm(sim)?.waffe).toBe(langgewehrM98.id);

    sim.tick(mitWechsel("weiter"), DT);
    expect(sim.getState().player.hand).toBe("nahkampf");
    expect(sim.getState().ereignisse).toEqual([
      { art: "ziehen", hand: "nahkampf", waffe: "grabenspaten" },
    ]);
    // Dieselbe Hand noch einmal: No-op.
    sim.tick(mitWechsel("nahkampf"), DT);
    expect(sim.getState().ereignisse).toEqual([]);

    const nur = gelandet(createSim(1, testWorld, { weapon: null }));
    for (const w of ["weiter", "zurueck", "langwaffe", "nebenwaffe"] as const) {
      nur.tick(mitWechsel(w), DT);
      expect(nur.getState().player.hand).toBe("nahkampf");
      expect(nur.getState().ereignisse).toEqual([]);
    }
  });

  it("wechsel im sprint geht, im tod nicht", () => {
    const sim = mitP08();
    sim.tick(
      mitWechsel(
        "nebenwaffe",
        command({ move: { x: 0, y: -1 }, sprint: true }),
      ),
      DT,
    );
    expect(sim.getState().player.hand).toBe("nebenwaffe");
    expect(arten(sim)).toContain("ziehen");

    // Auf den Nahkampf, Linksklick gehalten: Schlag frühestens nach 0,3 s.
    const schlagTicks: number[] = [];
    for (let i = 0; i < 30; i += 1) {
      const cmd = command({ fire: true });
      sim.tick(i === 0 ? mitWechsel("nahkampf", cmd) : cmd, DT);
      if (arten(sim).includes("schlag")) schlagTicks.push(i);
    }
    expect(sim.getState().player.hand).toBe("nahkampf");
    expect(schlagTicks).toEqual([18]);

    sim.applyDamage(1000);
    sim.tick(command(), DT);
    expect(sim.getState().player.tot).toBe(true);
    sim.tick(mitWechsel("langwaffe"), DT);
    expect(sim.getState().player.hand).toBe("nahkampf");
    expect(arten(sim)).not.toContain("ziehen");
  });
});

describe("HL-20: Testeingänge der Cheats", () => {
  it("_setUnverwundbar: applyDamage und Gegner richten keinen Schaden an", () => {
    const sim = createSim(1, testWorld, {
      enemies: [{ defId: "schlurfer", pos: { x: 0, y: 0, z: 2 } }],
    });
    sim._setUnverwundbar(true);
    sim.applyDamage(1000);
    expect(sim.getState().player.hp).toBe(100);
    for (let i = 0; i < 600; i += 1) sim.tick(command(), DT);
    expect(sim.getState().player.hp).toBe(100);
    expect(sim.getState().player.tot).toBe(false);

    sim._setUnverwundbar(false);
    sim.applyDamage(10);
    expect(sim.getState().player.hp).toBe(90);
  });

  it("_fuelleMunition: Magazin und Reserve jeder getragenen Schusswaffe voll", () => {
    const sim = createSim(1, testWorld, { nebenwaffe: pistoleP08 });
    for (let i = 0; i < 120; i += 1) {
      sim.tick(command({ fire: i % 2 === 0 }), DT);
    }
    sim._setReserve(1);
    const leer = sim.getState().player.weapon!;
    expect(leer.imLauf + leer.reserve).toBeLessThan(
      langgewehrM98.magazin + langgewehrM98.reserve,
    );
    sim._fuelleMunition();
    const w = sim.getState().player.weapon!;
    expect(w.imLauf).toBe(langgewehrM98.magazin);
    expect(w.reserve).toBe(langgewehrM98.reserve);
    // Auch die Nebenwaffe ist voll.
    sim.tick({ ...command(), wechsel: "nebenwaffe" }, DT);
    for (let i = 0; i < 60; i += 1) sim.tick(command(), DT);
    const n = sim.getState().player.weapon!;
    expect(n.defId).toBe(pistoleP08.id);
    expect(n.imLauf).toBe(pistoleP08.magazin);
    expect(n.reserve).toBe(pistoleP08.reserve);
  });

  it("_fuelleMunition: bricht ein laufendes Nachladen ab", () => {
    const sim = createSim(1, testWorld, {});
    for (let i = 0; i < 120; i += 1) {
      sim.tick(command({ fire: i % 2 === 0 }), DT);
    }
    sim.tick(command({ reload: true }), DT);
    expect(sim.getState().player.weapon!.reloading).toBe(true);
    sim._fuelleMunition();
    expect(sim.getState().player.weapon!.reloading).toBe(false);
  });
});

describe("Durchschlag in der Sim (HL-26)", () => {
  // Große Halle, damit Gegner vor der Wand stehen; Boden Oberkante y = 0.
  const halle: LevelData = {
    boxes: [
      { center: { x: 0, y: -0.5, z: 0 }, size: { x: 60, y: 1, z: 60 } },
      { center: { x: 0, y: 2, z: 30 }, size: { x: 60, y: 4, z: 1 } },
    ],
    spawnPoints: [{ x: 0, y: 1, z: 0 }],
  };

  /**
   * Landen, optional tiefer zielen, dann ein Schuss. dy 34 ≈ 0,075 rad: auf
   * 8–10 m Entfernung Rumpfhöhe (Augenhöhe 1,6 m), auf 12 m Kopfhöhe ohne dy.
   */
  function schussAuf(
    waffe: typeof langgewehrM98,
    gegnerZ: (number | [number, number])[],
    tiefer = 0,
  ) {
    const sim = createSim(1, halle, {
      weapon: waffe,
      enemies: gegnerZ.map((p) => ({
        defId: "schlurfer",
        pos: Array.isArray(p)
          ? { x: p[0], y: 0, z: p[1] }
          : { x: 0, y: 0, z: p },
      })),
    });
    for (let i = 0; i < 40; i += 1) sim.tick(command(), DT);
    if (tiefer !== 0) sim.tick(command({ look: { dx: 0, dy: tiefer } }), DT);
    sim.tick(command({ fire: true }), DT);
    return sim;
  }

  const treffer = (sim: ReturnType<typeof createSim>) =>
    sim.getState().ereignisse.filter((x) => x.art === "treffer");
  const kills = (sim: ReturnType<typeof createSim>) =>
    sim.getState().ereignisse.filter((x) => x.art === "kill");

  it("M98 durch den Kopf: vorne tot, der Tote dahinter mit 60 % Schaden, Sold 2 + 2", () => {
    const sim = schussAuf(langgewehrM98, [12, 14]);
    const t = treffer(sim);
    expect(t).toHaveLength(2);
    expect(t[0]).toMatchObject({ kopf: true, schaden: 170 });
    expect(t[1]).toMatchObject({ kopf: true });
    // Restkraft 100 − 40 = 60 → 60 % von 170.
    expect((t[1] as { schaden: number }).schaden).toBeCloseTo(102, 6);
    expect(kills(sim)).toHaveLength(2);
    // Kill-Sold je Toter: Kopf → 2.
    expect(sim.getState().einsatz.einsatzSold).toBe(4);
  });

  it("tote Gegner sind kein Ziel: der Schuss geht an der Leiche vorbei", () => {
    const sim = schussAuf(langgewehrM98, [12, 14]);
    // Beide liegen; nach dem Nachladen trifft der nächste Schuss niemanden.
    for (let i = 0; i < 120; i += 1) sim.tick(command(), DT);
    sim.tick(command({ fire: true }), DT);
    expect(treffer(sim)).toHaveLength(0);
  });

  it("M98 durch den Rumpf: Stopp, nur der vordere wird getroffen", () => {
    const sim = schussAuf(langgewehrM98, [8, 9], 34);
    const t = treffer(sim);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ kopf: false, schaden: 85 });
  });

  it("P08 durch den Rumpf: nur der vordere", () => {
    const sim = schussAuf(pistoleP08, [8, 9], 34);
    expect(treffer(sim)).toHaveLength(1);
  });

  it("P08 durch den Kopf: Stopp (Kopf 40 > 35 Restkraft)", () => {
    const sim = schussAuf(pistoleP08, [12, 14]);
    expect(treffer(sim)).toHaveLength(1);
  });

  it("P08 streift den vorderen seitlich (Arm): der hintere wird getroffen", () => {
    // HL-33: Ein Unterarm des Schlurfers schwingt gut 0,3 m neben der Achse
    // (der Tote läuft bis zum Schuss heran und blickt zum Schützen).
    const sim = schussAuf(pistoleP08, [[0.32, 8], 9], 34);
    const t = treffer(sim) as { schaden: number }[];
    expect(t).toHaveLength(2);
    // Arm: Restkraft 35 − 30 = 5 → 5/35 des Schadens.
    expect(t[1]?.schaden).toBeCloseTo((34 * 5) / 35, 6);
  });

  it("Tankgewehr durch zwei Rümpfe trifft den dritten Toten (300 → 180 → 60)", () => {
    const sim = schussAuf(tankgewehrM1918, [8, 9, 10], 34);
    const t = treffer(sim) as { schaden: number; kopf: boolean }[];
    expect(t).toHaveLength(3);
    expect(t.map((x) => x.kopf)).toEqual([false, false, false]);
    expect(t[0]?.schaden).toBeCloseTo(200, 6);
    expect(t[1]?.schaden).toBeCloseTo(120, 6);
    expect(t[2]?.schaden).toBeCloseTo(40, 6);
  });

  it("Treffer hinter einer Wand: die Kette endet an der Level-Geometrie", () => {
    // Gegner hinter der Wand bei z = 30 wird nie getroffen.
    const sim = schussAuf(tankgewehrM1918, [12, 33]);
    const t = treffer(sim);
    expect(t).toHaveLength(1);
  });

  it("deterministisch: gleiche Eingabe, gleiche Kette", () => {
    const a = treffer(schussAuf(tankgewehrM1918, [8, 9, 10], 34));
    const b = treffer(schussAuf(tankgewehrM1918, [8, 9, 10], 34));
    expect(a).toEqual(b);
  });
});
