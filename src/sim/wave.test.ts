// Etappe mit vier Wellen (HL-05, design.md §6 „Wellen innerhalb einer
// Etappe“). Erst die acht Regeln aus dem Issue am reinen Director, dann die
// Review-Focus-Fälle (1, 2 am Director; 3, 5 über `createSim`).
import { describe, expect, it } from "vitest";
import { createRng } from "./rng";
import {
  ausstehend,
  createEtappenWellen,
  gegnerAnzahl,
  gegnerMischung,
  hpFaktor,
  updateWave,
  wellenGroessen,
  type WaveContext,
  type WaveState,
} from "./wave";
import type { SimEreignis } from "./ereignisse";
import {
  createSim,
  type InputCommand,
  type LevelData,
  type Sim,
} from "./index";
import {
  ETAPPE_AUFBAU_S,
  MAX_LEBENDE_GEGNER,
  SPAWN_ABSTAND_S,
  SPAWN_STREUUNG,
  WELLE_SPAETESTENS_S,
} from "../data/wirtschaft";

const DT = 1 / 60;

interface Spawn {
  t: number;
  defId: string;
  hpFaktor: number;
  welle: number;
}

/**
 * Kleiner Prüfstand für den reinen Director: zählt lebende Gegner selbst mit.
 * `sofortTot` = jeder Gegner fällt im Moment seines Spawns (starker Spieler).
 */
function pruefstand(
  etappe: number,
  seed = 1,
  spawnPunkte: WaveContext["spawnPunkte"] = [
    { x: 0, y: 1, z: 20 },
    { x: 4, y: 1, z: 20 },
  ],
) {
  const s: WaveState = createEtappenWellen(etappe);
  const l = {
    s,
    t: 0,
    lebend: 0,
    sofortTot: false,
    maxLebend: 0,
    spawns: [] as Spawn[],
    ereignisse: [] as { t: number; e: SimEreignis }[],
  };
  const ctx: WaveContext = {
    lebendeGegner: 0,
    spawnPunkte,
    rng: createRng(seed),
    spawn: (defId, _pos, faktor) => {
      l.spawns.push({ t: l.t, defId, hpFaktor: faktor, welle: s.welle });
      if (!l.sofortTot) l.lebend += 1;
    },
    melde: (e) => l.ereignisse.push({ t: l.t, e }),
  };
  const tick = (n = 1): void => {
    for (let i = 0; i < n; i += 1) {
      l.t += DT;
      ctx.lebendeGegner = l.lebend;
      updateWave(s, ctx, DT);
      l.maxLebend = Math.max(l.maxLebend, l.lebend);
    }
  };
  const bis = (pred: () => boolean, maxS = 600): void => {
    for (let i = 0; i < maxS * 60 && !pred(); i += 1) tick();
  };
  const starts = () => l.ereignisse.filter((x) => x.e.art === "welleStart");
  const brueche = () => l.ereignisse.filter((x) => x.e.art === "welleBricht");
  return { l, tick, bis, starts, brueche };
}

describe("Etappe — Zahlen (HL-05)", () => {
  it("gegnerAnzahl: Etappe 1 → 24, Etappe 10 → 78", () => {
    expect(gegnerAnzahl(1)).toBe(24);
    expect(gegnerAnzahl(10)).toBe(78);
    expect(gegnerAnzahl(2)).toBe(30);
  });

  it("hpFaktor: Etappe 1 → 1,0, Etappe 6 → 2,0", () => {
    expect(hpFaktor(1)).toBeCloseTo(1.0, 9);
    expect(hpFaktor(6)).toBeCloseTo(2.0, 9);
    expect(hpFaktor(2)).toBeCloseTo(1.2, 9);
  });

  it("wellenGroessen summieren sich exakt zur Gegneranzahl", () => {
    for (let n = 1; n <= 20; n += 1) {
      const g = wellenGroessen(n);
      expect(g).toHaveLength(4);
      expect(g.reduce((a, b) => a + b, 0)).toBe(gegnerAnzahl(n));
      // Anteile 15/20/30/35 % abgerundet, Rundungsrest in die letzte Welle.
      expect(g[0]).toBe(Math.floor(gegnerAnzahl(n) * 0.15 + 1e-9));
    }
    expect(wellenGroessen(1)).toEqual([3, 4, 7, 10]);
    expect(wellenGroessen(10)).toEqual([11, 15, 23, 29]);
  });
});

describe("Etappe — Wellen-Director (HL-05)", () => {
  it("ohne Spawnpunkte wird nichts verbraucht: kein Spawn, Warteschlange bleibt, kein Bruch", () => {
    const p = pruefstand(1, 1, []);
    p.tick(120 * 60);
    expect(p.l.spawns).toHaveLength(0);
    // Nach 45 s und 90 s kommen Welle 2 und 3 per Zeitgrenze dazu.
    expect(p.l.s.welle).toBe(3);
    expect(p.l.s.phase).toBe("welle");
    // Nichts verloren: die Wellen 1 bis 3 stehen komplett in der Warteschlange.
    expect(p.l.s.warteschlange.length).toBe(
      wellenGroessen(1)[0]! + wellenGroessen(1)[1]! + wellenGroessen(1)[2]!,
    );
    expect(ausstehend(p.l.s)).toBe(gegnerAnzahl(1));
    expect(p.brueche()).toHaveLength(0);
  });

  it("ausstehend + lebend zählt die ganze Etappe und steigt beim 45-s-Überlappen nie", () => {
    // Etappe 20: Welle 1 ist nach 45 s noch nicht ganz gespawnt; niemand fällt.
    const p = pruefstand(20, 3);
    const rest = () => ausstehend(p.l.s) + p.l.lebend;
    expect(rest()).toBe(gegnerAnzahl(20));
    let vorher = rest();
    for (let i = 0; i < 200 * 60; i += 1) {
      p.tick();
      expect(rest()).toBeLessThanOrEqual(vorher);
      vorher = rest();
    }
    expect(p.starts().length).toBeGreaterThanOrEqual(3);
    // Ohne Kills bleibt die Summe exakt die Gegnerzahl der Etappe.
    expect(rest()).toBe(gegnerAnzahl(20));
  });

  it("Etappe 1 spawnt nur Schlurfer; Etappe 3 keinen Brocken; Etappe 4 alle drei", () => {
    expect(gegnerMischung(1).map((a) => a.defId)).toEqual(["schlurfer"]);
    expect(gegnerMischung(3).map((a) => a.defId)).toEqual([
      "schlurfer",
      "laeufer",
    ]);
    const arten = (etappe: number): Set<string> => {
      const alle = new Set<string>();
      for (let seed = 1; seed <= 25; seed += 1) {
        const p = pruefstand(etappe, seed);
        p.l.sofortTot = true;
        p.bis(() => p.l.s.phase === "gebrochen");
        expect(p.l.spawns).toHaveLength(gegnerAnzahl(etappe));
        for (const sp of p.l.spawns) alle.add(sp.defId);
        expect(p.l.spawns.every((sp) => sp.hpFaktor === hpFaktor(etappe))).toBe(
          true,
        );
      }
      return alle;
    };
    expect([...arten(1)].sort()).toEqual(["schlurfer"]);
    expect([...arten(3)].sort()).toEqual(["laeufer", "schlurfer"]);
    expect([...arten(4)].sort()).toEqual(["brocken", "laeufer", "schlurfer"]);
  });

  it("gestaffelter Spawn in Trupps zu 1–3, Takt 2,5 s ±25 % je Toter (HL-40)", () => {
    const unten = SPAWN_ABSTAND_S * (1 - SPAWN_STREUUNG); // 1,875 s
    const oben = SPAWN_ABSTAND_S * (1 + SPAWN_STREUUNG); // 3,125 s
    const abstaende: number[] = [];
    const groessen = new Set<number>();
    for (let seed = 1; seed <= 30; seed += 1) {
      const p = pruefstand(10, seed);
      p.bis(() => p.l.s.welle === 1 && p.l.s.warteschlange.length === 0);
      const w1 = p.l.spawns.filter((sp) => sp.welle === 1);
      expect(w1).toHaveLength(wellenGroessen(10)[0]!);
      // Pfiff, dann ETAPPE_AUFBAU_S bis zum ersten Spawn.
      expect(w1[0]!.t).toBeGreaterThanOrEqual(ETAPPE_AUFBAU_S - 1e-9);
      expect(w1[0]!.t).toBeLessThan(ETAPPE_AUFBAU_S + 2 * DT);
      // Trupps = Spawns im selben Tick.
      const trupps: number[][] = [];
      for (const sp of w1) {
        const letzter = trupps.at(-1);
        if (letzter && Math.abs(letzter[0]! - sp.t) < 1e-9) letzter.push(sp.t);
        else trupps.push([sp.t]);
      }
      for (let i = 0; i < trupps.length; i += 1) {
        const n = trupps[i]!.length;
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(3);
        groessen.add(n);
        if (i > 0) {
          const vorher = trupps[i - 1]!;
          // Abstand je Toter des vorigen Trupps; Tick-Raster: höchstens ein
          // Tick später als gewürfelt.
          const a = trupps[i]![0]! - vorher[0]!;
          abstaende.push(a / vorher.length);
          expect(a).toBeGreaterThanOrEqual(unten * vorher.length - 1e-9);
          expect(a).toBeLessThanOrEqual(oben * vorher.length + DT + 1e-9);
        }
      }
    }
    // Einzelne und Trupps, und wirklich gestreut, kein Metronom.
    expect(groessen.has(1)).toBe(true);
    expect(groessen.has(3)).toBe(true);
    expect(Math.min(...abstaende)).toBeLessThan(2.1);
    expect(Math.max(...abstaende)).toBeGreaterThan(2.9);
  });

  it("nächste Welle sofort, wenn alle erschienen sind und höchstens einer lebt, spätestens 45 s nach Wellenbeginn", () => {
    // Starker Spieler: jeder fällt sofort → gleich nach dem letzten Spawn.
    const stark = pruefstand(1);
    stark.l.sofortTot = true;
    stark.bis(() => stark.starts().length >= 2);
    const letzterW1 = stark.l.spawns.filter((sp) => sp.welle === 1).at(-1)!;
    const start2 = stark.starts()[1]!;
    expect(start2.e).toEqual({ art: "welleStart", etappe: 1, welle: 2 });
    const pause = start2.t - letzterW1.t;
    expect(pause).toBeGreaterThanOrEqual(0);
    expect(pause).toBeLessThan(3 * DT);

    // Lebt noch einer (aber nur einer), beginnt Welle 2 trotzdem sofort.
    const einer = pruefstand(1);
    einer.bis(() => einer.l.spawns.length === wellenGroessen(1)[0]);
    einer.l.lebend = 1;
    einer.tick(5);
    expect(einer.starts()).toHaveLength(2);

    // Niemand fällt → die nächste Welle kommt genau 45 s nach Wellenbeginn
    // (Review Focus 2): die Wellen überlappen, die Lebenden bleiben.
    const schwach = pruefstand(1);
    schwach.bis(() => schwach.starts().length >= 2);
    const [s1, s2] = schwach.starts();
    expect(s1!.e).toEqual({ art: "welleStart", etappe: 1, welle: 1 });
    expect(s2!.t - s1!.t).toBeCloseTo(WELLE_SPAETESTENS_S, 1);
    expect(schwach.l.lebend).toBe(wellenGroessen(1)[0]);
    expect(schwach.l.s.welle).toBe(2);
    schwach.tick(30 * 60);
    expect(schwach.l.lebend).toBe(
      wellenGroessen(1)[0]! + wellenGroessen(1)[1]!,
    );
  });

  it("Rest einer Welle, die nach 45 s noch nicht ganz gespawnt ist, wandert vorn in die nächste — keiner geht verloren", () => {
    // Etappe 20: Welle 1 hat 20 Gegner, das sind im Mittel 47,5 s Anmarsch.
    const p = pruefstand(20, 3);
    p.l.sofortTot = true;
    p.bis(() => p.starts().length >= 2);
    const w1 = p.l.spawns.length;
    expect(w1).toBeLessThan(wellenGroessen(20)[0]!);
    expect(p.l.s.warteschlange.length).toBe(
      wellenGroessen(20)[0]! - w1 + wellenGroessen(20)[1]!,
    );
    p.bis(() => p.l.s.phase === "gebrochen", 2000);
    expect(p.l.spawns).toHaveLength(gegnerAnzahl(20));
  });

  it("welle bricht erst, wenn die 4. Welle komplett tot ist", () => {
    const p = pruefstand(1);
    p.bis(() => p.l.s.welle === 4 && p.l.s.warteschlange.length === 0);
    expect(p.l.spawns).toHaveLength(24);
    p.tick(60 * 60);
    expect(p.l.s.phase).toBe("welle");
    expect(p.brueche()).toHaveLength(0);
    // Bis auf einen tot → hält weiter.
    p.l.lebend = 1;
    p.tick(10 * 60);
    expect(p.l.s.phase).toBe("welle");
    expect(p.brueche()).toHaveLength(0);
    // Der letzte fällt → die Welle bricht, genau einmal.
    p.l.lebend = 0;
    p.tick();
    expect(p.l.s.phase).toBe("gebrochen");
    expect(p.brueche().map((x) => x.e)).toEqual([
      { art: "welleBricht", etappe: 1 },
    ]);
    p.tick(120 * 60);
    expect(p.l.spawns).toHaveLength(24);
    expect(p.brueche()).toHaveLength(1);
    expect(p.starts()).toHaveLength(4);
  });

  it("nie mehr als 30 lebende Gegner; Rest wird zurückgehalten", () => {
    const p = pruefstand(10);
    p.tick(300 * 60);
    expect(p.l.maxLebend).toBe(MAX_LEBENDE_GEGNER);
    expect(p.l.lebend).toBe(MAX_LEBENDE_GEGNER);
    expect(p.l.s.welle).toBe(4);
    const zurueck = p.l.s.warteschlange.length;
    expect(zurueck).toBe(gegnerAnzahl(10) - MAX_LEBENDE_GEGNER);
    // Einer fällt → genau einer rückt nach.
    p.l.lebend -= 1;
    p.tick(4 * 60);
    expect(p.l.lebend).toBe(MAX_LEBENDE_GEGNER);
    expect(p.l.s.warteschlange.length).toBe(zurueck - 1);
  });

  it("Review Focus 1: Welle 4 ist erledigt, aber ein zurückgehaltener Gegner steht noch aus → kein Bruch", () => {
    const p = pruefstand(10);
    p.tick(300 * 60); // Welle 4 läuft, 30 leben, 48 warten
    expect(p.l.s.warteschlange.length).toBeGreaterThan(0);
    // Ab jetzt fällt jeder sofort, auch alle bisher Lebenden.
    p.l.lebend = 0;
    p.l.sofortTot = true;
    let sahLeerTrotzWarteschlange = false;
    while (p.l.s.phase !== "gebrochen" && p.l.t < 2000) {
      if (p.l.s.warteschlange.length > 0) sahLeerTrotzWarteschlange = true;
      p.tick();
      if (p.l.s.warteschlange.length > 0) {
        expect(p.l.s.phase).not.toBe("gebrochen");
      }
    }
    expect(sahLeerTrotzWarteschlange).toBe(true);
    expect(p.l.s.phase).toBe("gebrochen");
    // Gebrochen erst mit dem letzten der 78.
    expect(p.l.spawns).toHaveLength(gegnerAnzahl(10));
    expect(p.brueche()).toHaveLength(1);
  });
});

// --- Sim-Ebene: Review Focus 3 und 5 -----------------------------------------

const flach: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 80, y: 1, z: 80 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
  enemySpawnPoints: [{ x: 0, y: 1, z: 30 }],
};

function leer(): InputCommand {
  return {
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: {
      fire: false,
      aim: false,
      sprint: false,
      interact: false,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: false,
    },
  };
}

/** Erledigt alle lebenden Gegner über den Testeingang (`damageEnemy`). */
function toeteAlle(sim: Sim): void {
  for (const e of sim.getState().enemies) {
    if (e.zustand !== "tot") sim._schadeGegner(e.id, 9999);
  }
}

const maxId = (sim: Sim): number =>
  Math.max(0, ...sim.getState().enemies.map((e) => e.id));

describe("Etappe in der Sim (HL-05)", () => {
  it("SimState zeigt Etappe, Welle, vier Wellen, Phase und verbleibende Gegner", () => {
    const sim = createSim(1, flach, { waves: true });
    let s = sim.getState();
    expect(s.wave).toEqual({
      etappe: 1,
      welle: 0,
      wellenAnzahl: 4,
      phase: "aufbau",
      verbleibend: 24,
      nachzuegler: 0,
    });
    expect(s.einsatz).toEqual({
      phase: "etappe",
      etappe: 1,
      einsatzSold: 0,
      etappenSold: 0,
      gehalten: 0,
      brotbeutel: [],
      atempause: null,
      uebergangRest: 0,
      linie: { gehalten: 0, gesamt: 0, sold: 0 },
    });
    for (let i = 0; i < (ETAPPE_AUFBAU_S + 0.5) * 60; i += 1)
      sim.tick(leer(), DT);
    s = sim.getState();
    expect(s.wave.welle).toBe(1);
    expect(s.wave.phase).toBe("welle");
    // Rest der ganzen Etappe: noch keiner gefallen.
    expect(s.wave.verbleibend).toBe(24);
  });

  it("verbleibend zählt in Etappe 1 von 24 auf 0 herunter, nie hinauf; manuelle Gegner zählen nicht", () => {
    const sim = createSim(2, flach, { waves: true });
    sim.spawnEnemy("schlurfer", { x: 20, y: 0, z: 30 });
    expect(sim.getState().wave.verbleibend).toBe(24);
    let vorher = 24;
    const gesehen = new Set<number>();
    for (let i = 0; i < 400 * 60; i += 1) {
      sim.tick(leer(), DT);
      const s = sim.getState();
      expect(s.wave.verbleibend).toBeLessThanOrEqual(vorher);
      vorher = s.wave.verbleibend;
      gesehen.add(vorher);
      if (s.einsatz.phase !== "etappe") break;
      toeteAlle(sim);
    }
    expect(sim.getState().einsatz.phase).toBe("stopp");
    expect(sim.getState().wave.verbleibend).toBe(0);
    // Zwischenstände gesehen (Trupps fallen ggf. zu zweit oder dritt).
    expect([...gesehen].some((v) => v > 0 && v < 24)).toBe(true);
  });

  it("SimOptions.etappe startet direkt in Etappe N, Gegner zäher", () => {
    const sim = createSim(1, flach, { waves: true, etappe: 6 });
    expect(sim.getState().wave.etappe).toBe(6);
    for (let i = 0; i < (ETAPPE_AUFBAU_S + 0.5) * 60; i += 1)
      sim.tick(leer(), DT);
    const e = sim.getState().enemies[0]!;
    const basis = { schlurfer: 100, laeufer: 60, brocken: 180 }[
      e.defId as "schlurfer"
    ];
    expect(e.maxHp).toBe(basis * 2);
  });

  it("Review Focus 3: Spieler stirbt in Welle 3 → gefallen, keine weiteren Spawns, kein Respawn", () => {
    const sim = createSim(5, flach, { waves: true });
    for (let i = 0; i < 300 * 60 && sim.getState().wave.welle < 3; i += 1) {
      sim.tick(leer(), DT);
      toeteAlle(sim);
    }
    expect(sim.getState().wave.welle).toBe(3);
    // Etwas Anmarsch ohne Abwehr, dann fällt der Mann.
    for (let i = 0; i < 3 * 60; i += 1) sim.tick(leer(), DT);
    sim.applyDamage(999);
    sim.tick(leer(), DT);
    const id = maxId(sim);
    expect(sim.getState().einsatz.phase).toBe("gefallen");
    for (let i = 0; i < 120 * 60; i += 1) {
      sim.tick(leer(), DT);
      expect(
        sim.getState().ereignisse.some((e) => e.art === "welleStart"),
      ).toBe(false);
    }
    const s = sim.getState();
    expect(maxId(sim)).toBe(id);
    expect(s.player.tot).toBe(true);
    expect(s.player.hp).toBe(0);
    expect(s.player.respawnRest).toBe(0);
    expect(s.wave.welle).toBe(3);
    expect(s.einsatz.phase).toBe("gefallen");
  });

  it("Review Focus 5: Leichen nach welleBricht stören nicht; nach dem Stopp spawnt nichts mehr", () => {
    const sim = createSim(2, flach, { waves: true });
    const brueche: SimEreignis[] = [];
    let leichenBeimBruch = 0;
    for (let i = 0; i < 400 * 60; i += 1) {
      sim.tick(leer(), DT);
      const s = sim.getState();
      brueche.push(...s.ereignisse.filter((e) => e.art === "welleBricht"));
      if (s.einsatz.phase === "stopp") {
        leichenBeimBruch = s.enemies.filter((e) => e.zustand === "tot").length;
        break;
      }
      toeteAlle(sim);
    }
    expect(sim.getState().einsatz.phase).toBe("stopp");
    expect(sim.getState().wave.phase).toBe("gebrochen");
    expect(sim.getState().wave.verbleibend).toBe(0);
    expect(brueche).toEqual([{ art: "welleBricht", etappe: 1 }]);
    expect(leichenBeimBruch).toBeGreaterThan(0);
    const id = maxId(sim);
    expect(id).toBe(24);
    for (let i = 0; i < 90 * 60; i += 1) {
      sim.tick(leer(), DT);
      const ev = sim.getState().ereignisse;
      expect(
        ev.some((e) => e.art === "welleStart" || e.art === "welleBricht"),
      ).toBe(false);
    }
    expect(sim.getState().enemies.every((e) => e.id <= id)).toBe(true);
    expect(sim.getState().einsatz.phase).toBe("stopp");
  });
});

describe("Flanken und Trupps (HL-40)", () => {
  function orte(etappe: number, seed: number) {
    const s: WaveState = createEtappenWellen(etappe);
    const pos: { x: number; z: number }[] = [];
    let lebend = 0;
    const ctx: WaveContext = {
      lebendeGegner: 0,
      spawnPunkte: [{ x: 0, y: 1, z: 60 }],
      flankenPunkte: [{ x: -26, y: 1, z: 47 }],
      rng: createRng(seed),
      spawn: (_d, p) => {
        pos.push({ x: p.x, z: p.z });
        lebend += 1;
      },
      melde: () => undefined,
    };
    for (let i = 0; i < 600 * 60 && s.phase !== "gebrochen"; i += 1) {
      ctx.lebendeGegner = lebend;
      updateWave(s, ctx, DT);
      lebend = 0; // alle fallen sofort
    }
    return pos;
  }

  it("vor Etappe 3 nie von der Flanke, ab Etappe 3 zählt sie als eigene Seite (HL-79a)", () => {
    let flanke2 = 0;
    let flanke3 = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      flanke2 += orte(2, seed).filter((p) => p.z === 47).length;
      flanke3 += orte(3, seed).filter((p) => p.z === 47).length;
    }
    expect(flanke2).toBe(0);
    expect(flanke3).toBeGreaterThan(0);
  });

  it("ein Trupp steht nebeneinander, die Gesamtzahl bleibt", () => {
    const o = orte(3, 7);
    expect(o).toHaveLength(wellenGroessen(3).reduce((a, b) => a + b, 0));
    const xs = new Set(o.filter((p) => p.z === 60).map((p) => p.x));
    expect([...xs].some((x) => Math.abs(x) > 0.5)).toBe(true);
  });
});
