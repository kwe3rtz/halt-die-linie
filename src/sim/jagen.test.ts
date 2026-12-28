// HL-25: Die Toten jagen – Wahrnehmung, Jagen/Streifen im Graben,
// freies Ziehen (HL-49), Nachdrücken, Schleichen.
import { describe, expect, it } from "vitest";
import { createCollisionWorld } from "./collision";
import { spawnEnemy, updateEnemies, type EnemyEntity } from "./enemies";
import type { NavGraph } from "./sektor";
import {
  nimmtWahr,
  schrittLaerm,
  schussLaerm,
  sinnesFaktor,
  type Laerm,
  type WahrnehmungsKontext,
} from "./wahrnehmung";
import { spawnGewicht, zielNische } from "./druck";
import { createBruestung } from "./bruestung";
import { createRng } from "./rng";
import { createSim, WALK_SPEED, type InputCommand } from "./index";
import { schlurfer } from "../data/gegner";
import { sektorGreybox } from "../data/sektor";
import {
  GEDAECHTNIS_S,
  LAERM_GEHEN_M,
  LAERM_SCHLEICHEN_M,
  LAERM_SPRINT_M,
  SCHLEICH_TEMPO,
} from "../data/wahrnehmung";

const DT = 1 / 60;
const meta = sektorGreybox.meta;
const welt = createCollisionWorld(sektorGreybox);

function kontext(
  laerm: Laerm[] = [],
  streif = "front-fw",
): WahrnehmungsKontext {
  return { laerm, faktor: 1, neuesStreifZiel: () => streif };
}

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

/** Ein Toter im Graben auf dem Feuertritt der Nische 2 (x −7). */
function toterImGraben(): EnemyEntity {
  const e = spawnEnemy(schlurfer, 1, { x: -7, y: -2.5, z: 20.6 }, 1, 1);
  e.drinnen = true;
  e.zustand = "im_graben";
  return e;
}

/** Spieler im Laufgang hinter Nische 4 (x 21), weit weg. */
const FERN = { x: 21, y: -2.6, z: 18.2 };

function abstand(a: { x: number; z: number }, b: { x: number; z: number }) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

describe("Wahrnehmung (HL-25)", () => {
  it("Reichweiten aus §6: M98 40 m, P08 25 m, Sprint 8, Gehen 4, Schleichen 1", () => {
    expect(schussLaerm("langgewehr-m98")).toBe(40);
    expect(schussLaerm("pistole-p08")).toBe(25);
    expect(schrittLaerm(true, true, false)).toBe(LAERM_SPRINT_M);
    expect(schrittLaerm(true, false, false)).toBe(LAERM_GEHEN_M);
    expect(schrittLaerm(true, false, true)).toBe(LAERM_SCHLEICHEN_M);
    expect(schrittLaerm(false, true, false)).toBe(0);
    expect(sinnesFaktor(1)).toBe(1);
    expect(sinnesFaktor(6)).toBeGreaterThan(1.3);
  });

  it("sieht den Spieler vor sich in derselben Nische, nicht hinter sich", () => {
    const pos = { x: -7, y: -2.5, z: 20.6 };
    const spieler = { x: -10, y: -2.5, z: 20.6 };
    expect(nimmtWahr(pos, { x: -1, z: 0 }, spieler, welt, kontext())).toBe(
      true,
    );
    expect(nimmtWahr(pos, { x: 1, z: 0 }, spieler, welt, kontext())).toBe(
      false,
    );
  });

  it("riecht ihn ganz nah auch im Rücken", () => {
    const pos = { x: -7, y: -2.5, z: 20.6 };
    const spieler = { x: -9, y: -2.5, z: 20.6 };
    expect(nimmtWahr(pos, { x: 1, z: 0 }, spieler, welt, kontext())).toBe(true);
  });

  it("sieht nicht durch die Traverse, hört aber den Schuss", () => {
    const pos = { x: -7, y: -2.5, z: 20.6 };
    const spieler = { x: 7, y: -2.5, z: 20.6 }; // Nachbarnische hinter der Traverse
    const blick = { x: 1, z: 0 };
    expect(nimmtWahr(pos, blick, spieler, welt, kontext())).toBe(false);
    const schuss = [{ pos: spieler, radius: schussLaerm("pistole-p08") }];
    expect(nimmtWahr(pos, blick, spieler, welt, kontext(schuss))).toBe(true);
  });
});

describe("Jagen und streifen im Graben (HL-25)", () => {
  it("ohne Wahrnehmung streift er durch den Graben, statt auf den Spieler zuzulaufen", () => {
    const nav = navKontext();
    let list = [toterImGraben()];
    const start = abstand(list[0]!.pos, FERN);
    for (let t = 0; t < 6 * 60; t += 1) {
      list = updateEnemies(
        list,
        welt,
        FERN,
        true,
        () => {},
        DT,
        nav,
        undefined,
        kontext([], "front-fw"),
      );
    }
    const e = list[0]!;
    expect(e.faehrte).toBeNull();
    expect(e.zustand).toBe("im_graben");
    expect(abstand(e.pos, FERN)).toBeGreaterThan(start);
    // Er ist nach Westen zur Nische 1 gestreift (x −21).
    expect(e.pos.x).toBeLessThan(-12);
  });

  it("wer ganz außen läuft (Spur ±1), bleibt an keiner Traverse hängen", () => {
    // Von jeder Seite an der mittleren Traverse vorbei.
    for (const [spur, startX, ziel, zielX] of [
      [1, -7, "front-front", 7.8],
      [-1, 7, "front-w", -5.5],
    ] as const) {
      const nav = navKontext();
      const e = toterImGraben();
      e.pos = { x: startX, y: -2.5, z: 20.6 };
      e.spur = spur;
      let list = [e];
      let da = false;
      for (let i = 0; i < 60 * 25 && !da; i += 1) {
        list = updateEnemies(
          list,
          welt,
          { x: 0, y: -2.6, z: -100 },
          true,
          () => {},
          DT,
          nav,
          undefined,
          kontext([], ziel),
        );
        da = Math.abs(e.pos.x - zielX) < 3;
      }
      expect(da, `spur ${spur}: x ${e.pos.x}, z ${e.pos.z}`).toBe(true);
    }
  });

  it("an einer Mauerecke geht er einen Schritt zur Seite, statt ewig dagegen zu drücken (HL-50)", () => {
    // Eine Wand ragt 5 mm in seinen Weg, das Ziel liegt genau dahinter.
    const ecke = createCollisionWorld({
      boxes: [
        { center: { x: 0, y: -0.5, z: 0 }, size: { x: 60, y: 1, z: 60 } },
        { center: { x: 5, y: 1, z: 2.345 }, size: { x: 2, y: 2, z: 4 } },
      ],
      spawnPoints: [],
    });
    const e = spawnEnemy(schlurfer, 1, { x: 0, y: 0, z: 0 });
    const graph: NavGraph = {
      knoten: [
        {
          id: "ziel",
          pos: { x: 12, y: 0, z: 0 },
          zone: "niemandsland",
          engstelle: true,
        },
      ],
      kanten: [],
    };
    let list = [e];
    for (let i = 0; i < 60 * 6; i += 1) {
      list = updateEnemies(
        list,
        ecke,
        { x: 40, y: 0, z: 0 },
        false,
        () => {},
        DT,
        { graph, zielFuer: () => "ziel", reinfKnoten: "" },
      );
    }
    expect(e.pos.x).toBeGreaterThan(8);
  });

  it("verliert er die Fährte unterwegs, sieht er zuerst dort nach (HL-50)", () => {
    const nav = navKontext();
    let list = [toterImGraben()];
    const e = list[0]!;
    // Einmal gehört, weit weg im Osten; danach steht der Spieler still.
    const schuss = [{ pos: FERN, radius: schussLaerm("langgewehr-m98") }];
    for (let i = 0; i < 60 * 25; i += 1) {
      list = updateEnemies(
        list,
        welt,
        FERN,
        true,
        () => {},
        DT,
        nav,
        undefined,
        kontext(i === 0 ? schuss : [], "front-fw"),
      );
    }
    // Das Gedächtnis (5 s) reicht nicht für den Weg um drei Knicke; trotzdem
    // ist er jetzt dort und nicht beim Streif-Ziel im Westen.
    expect(abstand(e.pos, FERN)).toBeLessThan(6);
  });

  it("ein Schuss lockt ihn an: er jagt um die Traversen herum zum Spieler", () => {
    const nav = navKontext();
    let list = [toterImGraben()];
    const start = abstand(list[0]!.pos, FERN);
    const schuss = [{ pos: FERN, radius: schussLaerm("langgewehr-m98") }];
    for (let t = 0; t < 4 * 60; t += 1) {
      list = updateEnemies(
        list,
        welt,
        FERN,
        true,
        () => {},
        DT,
        nav,
        undefined,
        kontext(t === 0 ? schuss : []),
      );
    }
    const e = list[0]!;
    expect(e.faehrte).not.toBeNull();
    expect(abstand(e.pos, FERN)).toBeLessThan(start - 6);
    expect(e.festVersuche).toBe(0);
  });

  it("verliert er den Spieler, streift er nach dem Gedächtnis wieder", () => {
    const nav = navKontext();
    let list = [toterImGraben()];
    // Der Spieler hat geschossen und ist dann weit weg (hinter dem Toten,
    // außer Sicht); die Fährte bleibt an der alten Stelle.
    const schuss = [{ pos: FERN, radius: 40 }];
    for (let t = 0; t < (GEDAECHTNIS_S + 8) * 60; t += 1) {
      list = updateEnemies(
        list,
        welt,
        { x: -21, y: -2.6, z: 18.2 },
        true,
        () => {},
        DT,
        nav,
        undefined,
        kontext(t === 0 ? schuss : [], "front-e"),
      );
      // Spieler ist jetzt bei x −21 (West), der Tote läuft aber nach Osten.
      if (t === 0) {
        list[0]!.faehrte = { ...FERN };
      }
    }
    const e = list[0]!;
    expect(e.gedaechtnis).toBe(0);
  });

  it("am Spieler schlägt er zu, wenn er ihn bemerkt", () => {
    const nav = navKontext();
    let list = [toterImGraben()];
    const spieler = { x: -8, y: -2.5, z: 20.6 };
    let treffer = 0;
    for (let t = 0; t < 2 * 60; t += 1) {
      list = updateEnemies(
        list,
        welt,
        spieler,
        true,
        () => (treffer += 1),
        DT,
        nav,
        undefined,
        kontext(),
      );
    }
    expect(treffer).toBeGreaterThan(0);
  });
});

describe("Gedränge (HL-25)", () => {
  it("die hinteren drücken nach: ein Toter wird vom Nachfolger vorgeschoben", () => {
    const offen = createCollisionWorld({
      boxes: [
        { center: { x: 0, y: -0.5, z: 0 }, size: { x: 200, y: 1, z: 200 } },
      ],
      spawnPoints: [],
    });
    const spieler = { x: 50, y: 0, z: 0 };
    const lauf = (schiebt: boolean): number => {
      const vorn = spawnEnemy(schlurfer, 1, { x: 0, y: 0, z: 0 });
      const hinten = spawnEnemy(schlurfer, 2, { x: -0.5, y: 0, z: 0 });
      hinten.vel = { x: schiebt ? 3 : 0, y: 0, z: 0 };
      updateEnemies([vorn, hinten], offen, spieler, true, () => {}, DT);
      return vorn.pos.x;
    };
    expect(lauf(true)).toBeGreaterThan(lauf(false));
  });
});

describe("Freies Ziehen und Schubs beim Erscheinen (HL-49)", () => {
  const nischen = meta.nischen;
  const segmente = () => createBruestung(nischen, 1);
  const amSegment2 = { x: -7, y: -2.5, z: 21 };

  it("ein Toter wählt den Grabenteil aus seiner Lage: meist den nächsten", () => {
    const rng = createRng(7);
    const zaehler = [0, 0, 0, 0];
    // Kurz vor der Brüstung im Westen.
    const ort = { x: -21, y: 0, z: 28 };
    for (let i = 0; i < 2000; i += 1) {
      const n = zielNische(nischen, ort, rng);
      zaehler[n] = (zaehler[n] ?? 0) + 1;
    }
    expect(zaehler[0]!).toBeGreaterThan(1900);
    expect(zaehler[3]!).toBe(0);
  });

  it("von weit draußen streut die Wahl, die Nachbarn kommen auch dran", () => {
    const rng = createRng(7);
    const zaehler = [0, 0, 0, 0];
    const mitte = { x: 0, y: 0, z: 61.5 }; // mittlerer Spawnplatz
    for (let i = 0; i < 2000; i += 1) {
      const n = zielNische(nischen, mitte, rng);
      zaehler[n] = (zaehler[n] ?? 0) + 1;
    }
    expect(zaehler.every((z) => z > 0)).toBe(true);
    expect(zaehler[1]! + zaehler[2]!).toBeGreaterThan(
      zaehler[0]! + zaehler[3]!,
    );
  });

  it("gleiche Saat → gleiche Wahl; ohne Nischen −1", () => {
    const ort = { x: 0, y: 0, z: 61.5 };
    const a = createRng(3);
    const b = createRng(3);
    const wa = Array.from({ length: 50 }, () => zielNische(nischen, ort, a));
    const wb = Array.from({ length: 50 }, () => zielNische(nischen, ort, b));
    expect(wa).toEqual(wb);
    expect(zielNische([], ort, a)).toBe(-1);
  });

  it("Spawnplätze auf der unbewachten oder beschädigten Seite kommen öfter dran", () => {
    const sg = segmente();
    const mitte = { x: 0, y: 0, z: 61.5 }; // 7 m vom Spieler: bewacht
    const ost = { x: 18, y: 0, z: 61.5 }; // 25 m: unbewacht
    const gMitte = spawnGewicht(mitte, nischen, sg, amSegment2);
    const gOst = spawnGewicht(ost, nischen, sg, amSegment2);
    expect(gOst).toBeGreaterThan(gMitte);
    sg[2]!.hp = 0; // Segment bei x 7 zerstört
    expect(spawnGewicht(mitte, nischen, sg, amSegment2)).toBeGreaterThan(gOst);
  });
});

describe("Schleichen (HL-25)", () => {
  function cmd(schleichen: boolean): InputCommand {
    return {
      move: { x: 0, y: -1 },
      look: { dx: 0, dy: 0 },
      buttons: {
        fire: false,
        aim: false,
        sprint: true,
        schleichen,
        interact: false,
        ability: false,
        jump: false,
        reload: false,
        nahkampf: false,
      },
    };
  }
  const flach = {
    boxes: [{ center: { x: 0, y: -0.5, z: 0 }, size: { x: 80, y: 1, z: 80 } }],
    spawnPoints: [{ x: 0, y: 0.1, z: 0 }],
  };

  it("Schleichen ist langsam, geht vor dem Sprint und steht im Zustand", () => {
    const sim = createSim(1, flach);
    for (let i = 0; i < 30; i += 1) sim.tick(cmd(false), DT);
    const start = sim.getState().player.pos;
    for (let i = 0; i < 60; i += 1) sim.tick(cmd(true), DT);
    const s = sim.getState();
    expect(s.player.schleicht).toBe(true);
    const weg = Math.hypot(s.player.pos.x - start.x, s.player.pos.z - start.z);
    // Eine Sekunde: höchstens Schleichtempo × größter Tempo-Faktor.
    expect(weg).toBeLessThan(WALK_SPEED * SCHLEICH_TEMPO * 1.1 + 0.05);
    expect(weg).toBeGreaterThan(WALK_SPEED * SCHLEICH_TEMPO * 0.8 - 0.05);
  });
});
