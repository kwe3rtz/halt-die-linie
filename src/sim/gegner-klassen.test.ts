// Gegner-Klassen (AP5-06): drei Gegner-Klassen (Schlurfer, Läufer, Brocken) im
// Zusammenspiel mit Waffe, Marsch-Streuung und dem echten Labyrinth. Prüft,
// dass die Klassen spürbar sind (Treffer bis zum Tod, Tempo-Bänder ohne
// Überlappung), fair bleiben (kein Einholen eines gehenden Spielers) und die
// unveränderte Nav-Logik sie trägt (alle kommen an, kein Watchdog-Eingriff).
import { describe, expect, it } from "vitest";
import { createCollisionWorld } from "./collision";
import {
  BASIS_TEMPO,
  damageEnemy,
  spawnEnemy,
  TEMPO_STREUUNG,
  updateEnemies,
  AN_BRUESTUNG_ABSTAND_M,
  type BruestungsKontext,
  type EnemyEntity,
} from "./enemies";
import { abstandZurLinie, createBruestung } from "./bruestung";
import { WALK_SPEED } from "./index";
import type { NavGraph } from "./sektor";
import { hpFaktor } from "./wave";
import type { EnemyDef } from "../data/schema";
import { schlurfer, laeufer, brocken } from "../data/gegner";
import { sektorGreybox } from "../data/sektor";
import { standardWaffe } from "../data/waffen";

const DT = 1 / 60;

describe("Gegner-Klassen — Werte im Zusammenspiel (AP5-06)", () => {
  // HL-05: die HP wachsen je Etappe (+20 %) statt je Welle (+12 %). In den
  // Etappen 1 bis 3 bleibt das Muster 2 · 1 · 3; ab Etappe 4 (Läufer 96 HP)
  // braucht auch der Läufer zwei Schuss — gewollt, die Toten werden zäher.
  it("Treffer bis zum Tod mit dem Langgewehr M98: normal 2 · schnell 1 · schwer 3 — in den Etappen 1 bis 3", () => {
    const treffer = (def: EnemyDef, etappe: number): number => {
      const e = spawnEnemy(def, 1, { x: 0, y: 0, z: 0 }, hpFaktor(etappe));
      let n = 0;
      let tot = false;
      while (!tot) {
        n += 1;
        tot = damageEnemy(e, standardWaffe.basisSchaden, n);
      }
      return n;
    };
    for (const etappe of [1, 2, 3]) {
      expect(
        [schlurfer, laeufer, brocken].map((k) => treffer(k, etappe)),
      ).toEqual([2, 1, 3]);
    }
    expect(treffer(laeufer, 4)).toBe(2);
  });

  it("Tempo-Bänder überlappen nicht — auch mit ±15 % Marsch-Streuung ist jede schwere langsamer als jede normale, jede normale langsamer als jede schnelle", () => {
    const band = (def: EnemyDef) => ({
      min: BASIS_TEMPO * def.tempo * (1 - TEMPO_STREUUNG),
      max: BASIS_TEMPO * def.tempo * (1 + TEMPO_STREUUNG),
    });
    const schwer = band(brocken);
    const normal = band(schlurfer);
    const schnell = band(laeufer);
    expect(schwer.max).toBeLessThan(normal.min);
    expect(normal.max).toBeLessThan(schnell.min);
  });

  it("fair: auch der schnellste Läufer holt einen gehenden Spieler nicht ein", () => {
    expect(BASIS_TEMPO * laeufer.tempo * (1 + TEMPO_STREUUNG)).toBeLessThan(
      WALK_SPEED,
    );
  });
});

describe("Gegner-Klassen — gemischte Welle auf dem echten Sektor (AP5-06)", () => {
  const world = createCollisionWorld(sektorGreybox);
  const graph: NavGraph = {
    knoten: sektorGreybox.meta.navGraph.knoten,
    kanten: sektorGreybox.meta.navGraph.kanten.map((k) => ({ ...k })),
  };
  // Am Südende des Grabenstummels: hinter dem Parados, außer Sicht der
  // Anmarschroute (HL-02 — ein Hinterland gibt es nicht mehr).
  const spieler = { x: 0, y: -2.5, z: 10 };

  it("17 Gegner (7 normal, 5 schnell, 5 schwer) kommen alle ohne Watchdog-Eingriff an — Marschzeit klar nach Klasse gestaffelt", () => {
    // Zusammensetzung fest statt gewürfelt und Streuung neutral (0,5/0,5):
    // der einzige Unterschied zwischen den Gegnern ist die Klasse.
    const reihe: EnemyDef[] = [];
    const muster = [
      schlurfer,
      laeufer,
      brocken,
      schlurfer,
      laeufer,
      brocken,
      schlurfer,
    ];
    for (let i = 0; i < 17; i += 1) {
      reihe.push(muster[i % muster.length] ?? schlurfer);
    }
    const punkte = sektorGreybox.meta.feindAnmarsch;
    // HL-06: je Spawnpunkt eine feste Nische (West → nische-1, Mitte →
    // nische-3, Ost → nische-4), damit nur die Klasse die Marschzeit streut.
    const { nischen } = sektorGreybox.meta;
    const nischeJePunkt = [0, 2, 3];
    const despawned: number[] = [];
    const nav = {
      graph,
      zielFuer: (e: EnemyEntity) => nischen[e.nische]?.vorKnoten ?? "",
      reinfKnoten: sektorGreybox.meta.frontLinie.reinfKnoten,
      onDespawn: (e: EnemyEntity) => despawned.push(e.id),
    };
    const bruestung: BruestungsKontext = {
      nischen,
      segmente: createBruestung(nischen, 1),
      spielerAmSegment: nischen.map(() => false),
    };
    const spawnZeit = new Map<number, number>();
    const ankunft = new Map<number, number>();
    let list: EnemyEntity[] = [];
    let naechsterSpawn = 0;
    let id = 1;
    let maxFest = 0;
    for (let tick = 0; tick < 60 * 120; tick += 1) {
      const t = tick * DT;
      if (id <= reihe.length && t >= naechsterSpawn) {
        const p = punkte[(id - 1) % punkte.length] ?? punkte[0];
        const def = reihe[id - 1] ?? schlurfer;
        if (p) {
          list.push(
            spawnEnemy(def, id, p, 1, nischeJePunkt[(id - 1) % 3] ?? 0, {
              tempo: 0.5,
              spur: 0.5,
            }),
          );
          spawnZeit.set(id, t);
        }
        id += 1;
        // Dichter Strom (0,8 s, der Takt der früheren Welle 5) als
        // Belastungsprobe — dichter als der Etappen-Takt von 2,5 s.
        naechsterSpawn = t + 0.8;
      }
      list = updateEnemies(
        list,
        world,
        spieler,
        true,
        () => undefined,
        DT,
        nav,
        bruestung,
      );
      for (const e of list) {
        // Nur der Anmarschweg zählt; angekommen = am eigenen Segment (HL-06).
        if (!ankunft.has(e.id)) maxFest = Math.max(maxFest, e.festVersuche);
        const linie = nischen[e.nische]?.angriffsLinie;
        if (
          !ankunft.has(e.id) &&
          linie &&
          abstandZurLinie(e.pos, linie) <= AN_BRUESTUNG_ABSTAND_M
        ) {
          ankunft.set(e.id, t);
        }
      }
      if (id > reihe.length && ankunft.size + despawned.length >= reihe.length)
        break;
    }
    expect(ankunft.size).toBe(17);
    expect(despawned).toEqual([]);
    // AP6-01d: kein Watchdog-Eingriff auf dem Anmarschweg.
    expect(maxFest).toBe(0);

    const marsch = (def: EnemyDef) =>
      [...ankunft.entries()]
        .filter(([k]) => reihe[k - 1] === def)
        .map(([k, a]) => a - (spawnZeit.get(k) ?? a))
        .sort((a, b) => a - b);
    const median = (xs: number[]) => xs[Math.floor(xs.length / 2)] ?? NaN;
    const schnell = marsch(laeufer);
    const normal = marsch(schlurfer);
    const schwer = marsch(brocken);
    expect(schnell).toHaveLength(5);
    expect(normal).toHaveLength(7);
    expect(schwer).toHaveLength(5);
    // Gemessen (Median): schnell ≈ 10–11 s · normal ≈ 15–17 s · schwer ≈ 22–25 s.
    expect(median(schnell)).toBeLessThan(median(normal) - 3);
    expect(median(schwer)).toBeGreaterThan(median(normal) + 4);
    // Keine Überschneidung: die langsamste schnelle ist vor der schnellsten
    // schweren da — die Klasse ist am Gang ablesbar.
    expect(schnell.at(-1) ?? Infinity).toBeLessThan(schwer[0] ?? -Infinity);
  });
});
