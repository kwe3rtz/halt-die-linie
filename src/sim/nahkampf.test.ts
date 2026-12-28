// HL-04: Der Grabenspaten — Schlag, Wucht (Rückstoß + Betäubung), Zielwahl.
import { describe, expect, it } from "vitest";
import {
  createSim,
  type InputCommand,
  type LevelData,
  type Sim,
  type SimEreignis,
  type SimOptions,
} from "./index";
import { createCollisionWorld } from "./collision";
import {
  ENEMY_RADIUS,
  spawnEnemy,
  stosseZurueck,
  updateEnemies,
} from "./enemies";
import type { NavGraph } from "./sektor";
import { schlurfer } from "../data/gegner";
import type { NahkampfDef } from "../data/schema";
import {
  advanceNahkampf,
  createNahkampfState,
  schlage,
  waehleZiel,
} from "./nahkampf";
import {
  faeuste,
  grabendolch,
  grabenkeule,
  grabenspaten,
  NAHKAMPF_KEGEL_GRAD,
  pistoleP08,
  scharfspaten,
  WUCHT_DAUER_S,
} from "../data/waffen";
import { nahkampfDef, startAusruestung } from "./fortschritt";
import { gewicht } from "./gewicht";

const DT = 1 / 60;
const SPATEN_COOLDOWN_TICKS = 48; // 0,8 s

interface CommandParts {
  nahkampf?: boolean;
  fire?: boolean;
  wechsel?: InputCommand["wechsel"];
}

function command(parts: CommandParts = {}): InputCommand {
  return {
    wechsel: parts.wechsel ?? null,
    move: { x: 0, y: 0 },
    look: { dx: 0, dy: 0 },
    buttons: {
      fire: parts.fire ?? false,
      aim: false,
      sprint: false,
      interact: false,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: parts.nahkampf ?? false,
    },
  };
}

const SCHLAG = command({ nahkampf: true });

// Offene Ebene (Oberkante y = 0), Spieler landet bei (0, 0, 0) und blickt nach +Z.
const ebene: LevelData = {
  boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 80, y: 1, z: 80 } }],
  spawnPoints: [{ x: 0, y: 1, z: 0 }],
};

function mitWand(zVorn: number, dicke = 0.2): LevelData {
  return {
    ...ebene,
    boxes: [
      ...ebene.boxes,
      {
        center: { x: 0, y: 1.5, z: zVorn + dicke / 2 },
        size: { x: 10, y: 3, z: dicke },
      },
    ],
  };
}

/**
 * Sim mit gelandetem Spieler; die Gegner werden erst danach gesetzt (relativ
 * zum Spieler), damit sie beim Landen nicht schon anlaufen. Ab HL-43 schlägt
 * nur der Nahkampf in der Hand: Standard ist darum Taste 3 beim Landen
 * (`hand: null` lässt die Start-Hand).
 */
function sim(
  gegner: { defId: string; x?: number; z: number }[],
  level: LevelData = ebene,
  options: SimOptions = {},
  hand: InputCommand["wechsel"] = "nahkampf",
): Sim {
  const s = createSim(1, level, options);
  s.tick(command({ wechsel: hand }), DT);
  for (let i = 1; i < 40; i += 1) s.tick(command(), DT);
  const p = s.getState().player.pos;
  for (const g of gegner) {
    s.spawnEnemy(g.defId, { x: p.x + (g.x ?? 0), y: p.y, z: p.z + g.z });
  }
  return s;
}

const arten = (e: readonly SimEreignis[]) => e.map((x) => x.art);

function abstand(s: Sim, id: number): number {
  const st = s.getState();
  const g = st.enemies.find((e) => e.id === id);
  if (!g) throw new Error(`Gegner ${id} fehlt`);
  return Math.hypot(g.pos.x - st.player.pos.x, g.pos.z - st.player.pos.z);
}

describe("Grabenspaten-Daten", () => {
  it("nutzt die Werte aus src/data", () => {
    expect(grabenspaten).toMatchObject({
      id: "grabenspaten",
      schaden: 70,
      intervall: 0.8,
      reichweite: 2.2,
      wucht: { rueckstoss: 1.5, betaeubung: 0.4 },
    });
    expect(NAHKAMPF_KEGEL_GRAD).toBe(40);
    expect(WUCHT_DAUER_S).toBe(0.2);
  });
});

describe("nahkampf (rein)", () => {
  it("schlage setzt cooldown, advanceNahkampf zählt ihn ab", () => {
    const st = createNahkampfState();
    expect(schlage(st, grabenspaten, false)).toBe(false);
    expect(schlage(st, grabenspaten, true)).toBe(true);
    expect(st.cooldown).toBeCloseTo(0.8, 9);
    expect(schlage(st, grabenspaten, true)).toBe(false);
    for (let i = 0; i < SPATEN_COOLDOWN_TICKS; i += 1) advanceNahkampf(st, DT);
    expect(schlage(st, grabenspaten, true)).toBe(true);
  });

  it("waehleZiel nimmt den nächsten im Kegel mit freier Sicht", () => {
    const spieler = { x: 0, y: 0, z: 0 };
    const ziele = [
      { id: 1, pos: { x: 0, y: 0, z: 1.6 } },
      { id: 2, pos: { x: 0.3, y: 0, z: 1.0 } },
      { id: 3, pos: { x: 1.0, y: 0, z: 0 } }, // seitlich, außerhalb
      { id: 4, pos: { x: 0, y: 1.5, z: 0.5 } }, // zu hoch
    ];
    const alle = () => true;
    expect(waehleZiel(spieler, 0, ziele, grabenspaten, alle)?.id).toBe(2);
    expect(
      waehleZiel(spieler, 0, ziele, grabenspaten, (z) => z.id !== 2)?.id,
    ).toBe(1);
    // Blick nach +X (yaw = 90°): nur noch Ziel 3 im Kegel.
    expect(
      waehleZiel(spieler, Math.PI / 2, ziele, grabenspaten, alle)?.id,
    ).toBe(3);
    expect(waehleZiel(spieler, Math.PI, ziele, grabenspaten, alle)).toBeNull();
  });

  it("waehleZiel trifft über die Brüstung nach unten (Δy −0,8 m)", () => {
    const spieler = { x: 0, y: 0.8, z: 0 };
    const ziele = [{ id: 7, pos: { x: 0, y: 0, z: 1.2 } }];
    expect(waehleZiel(spieler, 0, ziele, grabenspaten, () => true)?.id).toBe(7);
  });

  it("waehleZiel trifft nicht außerhalb des Höhenbands (|Δy| 1,1 m)", () => {
    const spieler = { x: 0, y: 0, z: 0 };
    const tief = [{ id: 8, pos: { x: 0, y: -1.1, z: 1.2 } }];
    const hoch = [{ id: 9, pos: { x: 0, y: 1.1, z: 1.2 } }];
    expect(waehleZiel(spieler, 0, tief, grabenspaten, () => true)).toBeNull();
    expect(waehleZiel(spieler, 0, hoch, grabenspaten, () => true)).toBeNull();
  });
});

describe("Grabenspaten in der Sim", () => {
  it("spaten: 70 Schaden, ein Schlag pro 0,8 s, Reichweite 2,2 m (Spieltest 10.12.)", () => {
    const nah = sim([{ defId: "brocken", z: 2.1 }]);
    nah.tick(SCHLAG, DT);
    const e = nah.getState().ereignisse;
    expect(arten(e).slice(0, 2)).toEqual(["schlag", "treffer"]);
    expect(e[0]).toEqual({ art: "schlag", waffe: "grabenspaten" });
    expect(e[1]).toMatchObject({
      art: "treffer",
      gegnerId: 1,
      kopf: false,
      schaden: 70,
    });

    const fern = sim([{ defId: "brocken", z: 2.3 }]);
    fern.tick(SCHLAG, DT);
    expect(arten(fern.getState().ereignisse)).toEqual(["schlag"]);
    expect(fern.getState().enemies[0]?.hp).toBe(180);

    const leer = sim([]);
    const schlagTicks: number[] = [];
    for (let i = 0; i < 60; i += 1) {
      leer.tick(SCHLAG, DT);
      if (arten(leer.getState().ereignisse).includes("schlag")) {
        schlagTicks.push(i);
      }
    }
    expect(schlagTicks).toEqual([0, SPATEN_COOLDOWN_TICKS]);
  });

  it("wucht stößt 1,5 m zurück und betäubt 0,4 s", () => {
    const s = sim([{ defId: "brocken", z: 1.2 }]);
    const vorher = abstand(s, 1);
    const hpVorher = s.getState().player.hp;
    s.tick(SCHLAG, DT);
    const e = s.getState().ereignisse;
    expect(arten(e)).toEqual(["schlag", "treffer", "wucht"]);
    const wucht = e[2];
    if (wucht?.art !== "wucht") throw new Error("keine wucht");
    expect(wucht.gegnerId).toBe(1);
    expect(wucht.richtung.z).toBeCloseTo(1, 6);
    expect(s.getState().enemies[0]?.hp).toBe(110);
    expect(s.getState().enemies[0]?.betaeubt).toBe(true);

    // Bis 0,4 s nach dem Schlag: zurückgestoßen, steht still, schlägt nicht.
    const betaeubtTicks = 0.4 / DT; // 24, inkl. Schlag-Tick
    let mitte = 0;
    for (let i = 1; i < betaeubtTicks; i += 1) {
      s.tick(command(), DT);
      if (i === 15) mitte = abstand(s, 1); // nach dem Stoß (0,2 s)
      if (i === betaeubtTicks - 2) {
        expect(s.getState().enemies[0]?.betaeubt).toBe(true);
      }
    }
    const nachStoss = abstand(s, 1);
    expect(nachStoss - vorher).toBeGreaterThan(1.4);
    expect(nachStoss - vorher).toBeLessThan(1.6);
    expect(nachStoss).toBeCloseTo(mitte, 6); // kein eigener Antrieb
    expect(s.getState().player.hp).toBe(hpVorher);
    // 24 Ticks inkl. Schlag-Tick = 0,4 s: Betäubung vorbei.
    expect(s.getState().enemies[0]?.betaeubt).toBe(false);

    // Danach läuft er wieder an.
    for (let i = 0; i < 20; i += 1) s.tick(command(), DT);
    expect(abstand(s, 1)).toBeLessThan(nachStoss - 0.1);
  });

  it("zwei Spatenschläge töten einen Schlurfer", () => {
    const s = sim([{ defId: "schlurfer", z: 1.2 }]);
    const treffer: SimEreignis[] = [];
    let killTick = -1;
    for (let i = 0; i < 240 && killTick < 0; i += 1) {
      s.tick(SCHLAG, DT);
      const e = s.getState().ereignisse;
      treffer.push(...e.filter((x) => x.art === "treffer"));
      if (arten(e).includes("kill")) killTick = i;
    }
    expect(killTick).toBeGreaterThan(0);
    expect(treffer).toHaveLength(2);
    expect(s.getState().enemies[0]?.zustand).toBe("tot");
  });

  it("nahkampf-kill meldet nahkampf=true", () => {
    const s = sim([{ defId: "laeufer", z: 1.5 }]);
    s.tick(SCHLAG, DT);
    const st = s.getState();
    expect(arten(st.ereignisse)).toEqual(["schlag", "treffer", "kill"]);
    expect(st.ereignisse[2]).toMatchObject({
      art: "kill",
      gegnerId: 1,
      kopf: false,
      nahkampf: true,
    });
    // Kill-Sold (HL-22): Nahkampf 3.
    expect(st.einsatz.einsatzSold).toBe(3);
  });

  it("kein treffer durch eine wand", () => {
    const s = sim([{ defId: "brocken", z: 1.7 }], mitWand(0.9));
    s.tick(SCHLAG, DT);
    expect(arten(s.getState().ereignisse)).toEqual(["schlag"]);
    expect(s.getState().enemies[0]?.hp).toBe(180);
  });

  it("rückstoß schiebt nicht durch die wand", () => {
    const wandVorn = 1.2 + 0.5;
    const s = sim([{ defId: "brocken", z: 1.2 }], mitWand(wandVorn, 0.3));
    s.tick(SCHLAG, DT);
    expect(arten(s.getState().ereignisse)).toContain("wucht");
    for (let i = 0; i < 20; i += 1) {
      s.tick(command(), DT);
      const g = s.getState().enemies[0];
      if (!g) throw new Error("brocken fehlt");
      expect(g.pos.z + ENEMY_RADIUS).toBeLessThanOrEqual(wandVorn + 1e-6);
    }
  });

  it("leiche ist kein nahkampf-ziel", () => {
    const s = sim([
      { defId: "laeufer", z: 1.0 },
      { defId: "brocken", x: 0.4, z: 1.7 },
    ]);
    const treffer: SimEreignis[] = [];
    for (let i = 0; i <= SPATEN_COOLDOWN_TICKS; i += 1) {
      s.tick(SCHLAG, DT);
      treffer.push(
        ...s.getState().ereignisse.filter((x) => x.art === "treffer"),
      );
    }
    expect(s.getState().enemies.find((g) => g.id === 1)?.zustand).toBe("tot");
    expect(treffer).toHaveLength(2);
    expect(treffer[0]).toMatchObject({ gegnerId: 1 });
    expect(treffer[1]).toMatchObject({ gegnerId: 2 });
  });

  it("außerhalb des kegels kein treffer", () => {
    const s = sim([{ defId: "brocken", x: 1.5, z: 0 }]);
    s.tick(SCHLAG, DT);
    expect(arten(s.getState().ereignisse)).toEqual(["schlag"]);
    expect(s.getState().enemies[0]?.hp).toBe(180);
  });

  it("linksklick mit dem nahkampf in der hand schlägt", () => {
    const s = sim([{ defId: "brocken", z: 1.7 }]);
    s.tick(command({ fire: true }), DT);
    expect(arten(s.getState().ereignisse)).toEqual([
      "schlag",
      "treffer",
      "wucht",
    ]);
  });
});

describe("Rückstoß und Nav", () => {
  it("nach dem rückstoß plant der gegner neu und läuft weiter an", () => {
    const world = createCollisionWorld({
      boxes: [
        { center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } },
      ],
      spawnPoints: [],
    });
    const graph: NavGraph = {
      knoten: [
        { id: "a", pos: { x: 0, y: 0, z: 20 }, zone: "niemandsland" },
        { id: "b", pos: { x: 0, y: 0, z: 10 }, zone: "niemandsland" },
        { id: "front-x", pos: { x: 0, y: 0, z: 0 }, zone: "frontlinie" },
      ],
      kanten: [
        { von: "a", nach: "b", offen: true },
        { von: "b", nach: "front-x", offen: true },
      ],
    };
    const nav = {
      graph,
      zielFuer: () => "front-x",
      reinfKnoten: "",
    };
    const spieler = { x: 0, y: 0, z: -20 }; // weit weg: Wegpunkt-Folgen
    const e = spawnEnemy(schlurfer, 1, { x: 0, y: 0, z: 11 });
    // Unterwegs: Pfad a → b → front-x, b schon passiert.
    e.ziel = "front-x";
    e.pfad = ["a", "b", "front-x"];
    e.pfadIndex = 2;
    stosseZurueck(
      e,
      { x: 0, y: 0, z: 1 },
      { rueckstoss: 1.5, betaeubung: 0.4 },
    );
    let liste = [e];
    const ticks = Math.round(0.4 / DT);
    for (let i = 0; i < ticks; i += 1) {
      liste = updateEnemies(liste, world, spieler, true, () => {}, DT, nav);
    }
    expect(e.betaeubtRest).toBe(0);
    expect(e.pos.z).toBeCloseTo(12.5, 6);
    // Erster freier Tick: Pfad frisch vom nächsten Knoten (b) aus.
    liste = updateEnemies(liste, world, spieler, true, () => {}, DT, nav);
    expect(e.pfad).toEqual(["b", "front-x"]);
    const z0 = e.pos.z;
    for (let i = 0; i < 30; i += 1) {
      liste = updateEnemies(liste, world, spieler, true, () => {}, DT, nav);
    }
    expect(e.pos.z).toBeLessThan(z0 - 0.5);
  });
});

describe("Regeln Nachladen, Sprint, Schlag (Spieltest 10.12.)", () => {
  function cmd(teile: {
    fire?: boolean;
    reload?: boolean;
    sprint?: boolean;
    vor?: boolean;
    nahkampf?: boolean;
  }): InputCommand {
    const c = command({
      fire: teile.fire ?? false,
      nahkampf: teile.nahkampf ?? false,
    });
    return {
      ...c,
      move: { x: 0, y: teile.vor ? 1 : 0 },
      buttons: {
        ...c.buttons,
        reload: teile.reload ?? false,
        sprint: teile.sprint ?? false,
      },
    };
  }

  /** Ein Schuss, dann R: die Waffe lädt nach. */
  function imNachladen(s: Sim): void {
    s.tick(cmd({ fire: true }), DT);
    s.tick(cmd({}), DT);
    s.tick(cmd({ reload: true }), DT);
    expect(s.getState().player.weapon!.reloading).toBe(true);
  }

  // P08 mit Dolch (HL-23, Schalter an): der Rechtsklick sticht, aber nicht
  // beim Nachladen.
  const P08_DOLCH: SimOptions = {
    weapon: null,
    nebenwaffe: pistoleP08,
    nahkampf: grabendolch,
    pistoleMitDolch: true,
  };

  it("kein dolchstich, während die P08 nachlädt", () => {
    const s = sim([{ defId: "brocken", z: 1.2 }], ebene, P08_DOLCH, null);
    imNachladen(s);
    s.tick(SCHLAG, DT);
    expect(arten(s.getState().ereignisse)).not.toContain("schlag");
    expect(s.getState().player.weapon!.reloading).toBe(true);
  });

  it("sprinten bricht das nachladen ab", () => {
    const s = sim([], ebene, {}, null);
    imNachladen(s);
    s.tick(cmd({ sprint: true, vor: true }), DT);
    expect(s.getState().player.weapon!.reloading).toBe(false);
    // Der angefangene Streifen ist nicht fertig: Magazin bleibt bei 4.
    expect(s.getState().player.weapon!.imLauf).toBe(4);
  });

  it("sprint-taste im stand bricht nicht ab", () => {
    const s = sim([], ebene, {}, null);
    imNachladen(s);
    s.tick(cmd({ sprint: true }), DT);
    expect(s.getState().player.weapon!.reloading).toBe(true);
  });

  it("im sprint startet kein nachladen", () => {
    const s = sim([], ebene, {}, null);
    s.tick(cmd({ fire: true }), DT);
    s.tick(cmd({ sprint: true, vor: true }), DT);
    s.tick(cmd({ sprint: true, vor: true, reload: true }), DT);
    expect(s.getState().player.weapon!.reloading).toBe(false);
    expect(arten(s.getState().ereignisse)).not.toContain("nachladen");
  });

  it("nach dem abbruch geht der stich wieder", () => {
    const s = sim([{ defId: "brocken", z: 1.2 }], ebene, P08_DOLCH, null);
    imNachladen(s);
    s.tick(cmd({ sprint: true, vor: true }), DT);
    s.tick(SCHLAG, DT);
    expect(arten(s.getState().ereignisse)).toContain("schlag");
  });
});

describe("Grabendolch und Nahkampf-Option (HL-12)", () => {
  it("Dolch: 45 Schaden, ein Stich pro 0,4 s, 1,4 m, 0,3 kg", () => {
    expect(grabendolch.gewichtKg).toBe(0.3);
    const DOLCH = { nahkampf: grabendolch };

    const nah = sim([{ defId: "schlurfer", z: 1.3 }], ebene, DOLCH);
    nah.tick(SCHLAG, DT);
    const e = nah.getState().ereignisse;
    expect(arten(e)).toEqual(["schlag", "treffer"]);
    expect(e[0]).toEqual({ art: "schlag", waffe: "grabendolch" });
    expect(e[1]).toMatchObject({ art: "treffer", gegnerId: 1, schaden: 45 });
    expect(arten(e)).not.toContain("wucht");

    const fern = sim([{ defId: "schlurfer", z: 1.5 }], ebene, DOLCH);
    fern.tick(SCHLAG, DT);
    expect(arten(fern.getState().ereignisse)).toEqual(["schlag"]);

    // Gehalten: der nächste Stich nach 24 Ticks (0,4 s), nicht nach 23.
    const leer = sim([], ebene, DOLCH);
    const stichTicks: number[] = [];
    for (let i = 0; i < 30; i += 1) {
      leer.tick(SCHLAG, DT);
      if (arten(leer.getState().ereignisse).includes("schlag")) {
        stichTicks.push(i);
      }
    }
    expect(stichTicks).toEqual([0, 24]);
  });

  it("ohne option schlägt weiter der spaten", () => {
    const s = sim([{ defId: "brocken", z: 1.2 }]);
    s.tick(SCHLAG, DT);
    const e = s.getState().ereignisse;
    expect(arten(e)).toEqual(["schlag", "treffer", "wucht"]);
    expect(e[0]).toEqual({ art: "schlag", waffe: "grabenspaten" });
    expect(e[1]).toMatchObject({ art: "treffer", schaden: 70 });
  });
});

describe("Nahkampf nur über Platz 3, sonst Fäuste (HL-43)", () => {
  it("Fäuste: 15 Schaden, alle 0,6 s, 1,2 m, 0,5 m Rückstoß, kein Gewicht", () => {
    expect(faeuste).toMatchObject({
      id: "faeuste",
      name: "Fäuste",
      schaden: 15,
      intervall: 0.6,
      reichweite: 1.2,
      gewichtKg: 0,
    });
    expect(faeuste.wucht?.rueckstoss).toBe(0.5);
  });

  it("leerer nahkampf-platz → fäuste, ohne gewicht", () => {
    const leer = { ...startAusruestung(), nahkampf: null };
    expect(nahkampfDef(leer).id).toBe("faeuste");
    expect(nahkampfDef(startAusruestung()).id).toBe("grabenspaten");
    expect(gewicht(leer)).toBeCloseTo(
      gewicht(startAusruestung()) - grabenspaten.gewichtKg,
      9,
    );
  });

  it("mit dem M98 in der hand: kein schlag, weder rechtsklick noch linksklick", () => {
    const s = sim([{ defId: "brocken", z: 1.2 }], ebene, {}, null);
    expect(s.getState().player.hand).toBe("langwaffe");
    s.tick(SCHLAG, DT);
    expect(arten(s.getState().ereignisse)).toEqual([]);
    s.tick(command({ fire: true, nahkampf: true }), DT);
    const a = arten(s.getState().ereignisse);
    expect(a).toContain("schuss");
    expect(a).not.toContain("schlag");
  });

  it("mit der P08 ohne dolch: rechtsklick tut nichts", () => {
    const s = sim(
      [{ defId: "brocken", z: 1.2 }],
      ebene,
      { weapon: null, nebenwaffe: pistoleP08 },
      null,
    );
    expect(s.getState().player.hand).toBe("nebenwaffe");
    s.tick(SCHLAG, DT);
    expect(arten(s.getState().ereignisse)).toEqual([]);
  });

  it("P08 mit dolch, Schalter an: rechtsklick sticht (HL-23)", () => {
    const s = sim(
      [{ defId: "schlurfer", z: 1.2 }],
      ebene,
      {
        weapon: null,
        nebenwaffe: pistoleP08,
        nahkampf: grabendolch,
        pistoleMitDolch: true,
      },
      null,
    );
    expect(s.getState().player.hand).toBe("nebenwaffe");
    s.tick(SCHLAG, DT);
    const e = s.getState().ereignisse;
    expect(e[0]).toEqual({ art: "schlag", waffe: "grabendolch" });
    expect(e[1]).toMatchObject({ art: "treffer", schaden: 45 });
  });

  it("fäuste auf taste 3: linksklick 15 schaden, 0,5 m rückstoß, alle 0,6 s", () => {
    const FAUST = { nahkampf: faeuste };
    const s = sim([{ defId: "brocken", z: 1.1 }], ebene, FAUST);
    expect(s.getState().player.hand).toBe("nahkampf");
    const vorher = abstand(s, 1);
    s.tick(command({ fire: true }), DT);
    const e = s.getState().ereignisse;
    expect(arten(e)).toEqual(["schlag", "treffer", "wucht"]);
    expect(e[0]).toEqual({ art: "schlag", waffe: "faeuste" });
    expect(e[1]).toMatchObject({ art: "treffer", schaden: 15 });
    for (let i = 0; i < 20; i += 1) s.tick(command(), DT);
    expect(abstand(s, 1)).toBeGreaterThan(vorher + 0.4);

    // Außer Reichweite (1,3 m) ins Leere.
    const fern = sim([{ defId: "brocken", z: 1.3 }], ebene, FAUST);
    fern.tick(command({ fire: true }), DT);
    expect(arten(fern.getState().ereignisse)).toEqual(["schlag"]);

    // Gehalten: der nächste Schlag nach 36 Ticks (0,6 s).
    const leer = sim([], ebene, FAUST);
    const ticks: number[] = [];
    for (let i = 0; i < 40; i += 1) {
      leer.tick(command({ fire: true }), DT);
      if (arten(leer.getState().ereignisse).includes("schlag")) ticks.push(i);
    }
    expect(ticks).toEqual([0, 36]);
  });
});

describe("Grabenkeule und Geschärfter Spaten (HL-72)", () => {
  /** Ticks mit Schlag bei gehaltener Taste. */
  function schlagTicks(def: NahkampfDef, n: number): number[] {
    const s = sim([], ebene, { nahkampf: def });
    const ticks: number[] = [];
    for (let i = 0; i < n; i += 1) {
      s.tick(SCHLAG, DT);
      if (arten(s.getState().ereignisse).includes("schlag")) ticks.push(i);
    }
    return ticks;
  }

  it("Takt: Keule alle 1,1 s, Geschärfter Spaten alle 0,6 s", () => {
    expect(schlagTicks(grabenkeule, 70)).toEqual([0, 66]);
    expect(schlagTicks(scharfspaten, 80)).toEqual([0, 36, 72]);
  });

  it.each([grabenkeule, scharfspaten])("$name: Reichweite und Schaden", (d) => {
    const nah = sim([{ defId: "brocken", z: d.reichweite - 0.1 }], ebene, {
      nahkampf: d,
    });
    nah.tick(SCHLAG, DT);
    expect(nah.getState().enemies[0]?.hp).toBe(180 - d.schaden);
    const fern = sim([{ defId: "brocken", z: d.reichweite + 0.1 }], ebene, {
      nahkampf: d,
    });
    fern.tick(SCHLAG, DT);
    expect(arten(fern.getState().ereignisse)).toEqual(["schlag"]);
  });

  it("Keule erschlägt einen Schlurfer mit einem Schlag, der Geschärfte Spaten mit zwei", () => {
    const keule = sim([{ defId: "schlurfer", z: 1.2 }], ebene, {
      nahkampf: grabenkeule,
    });
    keule.tick(SCHLAG, DT);
    expect(arten(keule.getState().ereignisse)).toContain("kill");
    const scharf = sim([{ defId: "schlurfer", z: 1.2 }], ebene, {
      nahkampf: scharfspaten,
    });
    scharf.tick(SCHLAG, DT);
    expect(arten(scharf.getState().ereignisse)).not.toContain("kill");
    expect(scharfspaten.schaden * 2).toBeGreaterThanOrEqual(schlurfer.hp);
  });

  it("Wucht: Keule stößt weiter als der Spaten, der Geschärfte Spaten kaum", () => {
    const weg = (def: NahkampfDef): number => {
      const s = sim([{ defId: "brocken", z: 1.2 }], ebene, { nahkampf: def });
      const vorher = abstand(s, 1);
      s.tick(SCHLAG, DT);
      expect(arten(s.getState().ereignisse)).toContain("wucht");
      for (let i = 0; i < 12; i += 1) s.tick(command(), DT);
      return abstand(s, 1) - vorher;
    };
    expect(weg(grabenkeule)).toBeCloseTo(2, 0);
    expect(weg(grabenkeule)).toBeGreaterThan(weg(grabenspaten));
    expect(weg(scharfspaten)).toBeGreaterThan(0);
    expect(weg(scharfspaten)).toBeLessThan(0.7);
  });
});
