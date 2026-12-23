// Wellen auf dem echten Sektor (AP5-04, seit HL-05 auf die Etappe umgebaut).
// Zwei Sicherheitsnetze:
//  1. Ein dichter Strom von 17 Gegnern (0,8-s-Takt, die frühere Welle 5)
//     strömt komplett durchs Niemandsland vor das eigene Brüstungs-Segment
//     (HL-06) — ohne einen einzigen
//     Watchdog-Eingriff — und die Tempo-/Spur-Streuung zieht die Kette hörbar
//     auseinander (Gegenprobe ohne Streuung: enge Formation).
//  2. Eine ganze Etappe 1 (Seed 1 wie `main.ts`, idealisierter Schütze)
//     liefert die Wellen 3 · 4 · 7 · 10, nur Schlurfer, und endet im `stopp`,
//     ohne dass ein Gegner irgendwo hängen bleibt (0 Watchdog-Despawns).
import { describe, expect, it } from "vitest";
import { createCollisionWorld, sichtlinie } from "./collision";
import {
  AN_BRUESTUNG_ABSTAND_M,
  spawnEnemy,
  updateEnemies,
  type BruestungsKontext,
  type EnemyEntity,
  type GegnerStreuung,
} from "./enemies";
import { abstandZurLinie, createBruestung } from "./bruestung";
import { createSim, type InputCommand } from "./index";
import { createRng } from "./rng";
import type { NavGraph } from "./sektor";
import { wellenGroessen } from "./wave";
import { schlurfer } from "../data/gegner";
import { sektorGreybox } from "../data/sektor";

const DT = 1 / 60;
const LOOK_SENSITIVITY = 0.0022; // wie in src/sim/index.ts

function command(
  buttons: Partial<InputCommand["buttons"]> = {},
  look = { dx: 0, dy: 0 },
  move = { x: 0, y: 0 },
): InputCommand {
  return {
    move,
    look,
    buttons: {
      fire: false,
      aim: false,
      sprint: false,
      interact: false,
      ability: false,
      jump: false,
      reload: false,
      nahkampf: false,
      ...buttons,
    },
  };
}

/** Dichter Strom wie die frühere Welle 5 (AP5-04): 17 Gegner, 0,8 s Takt. */
const STROM_ANZAHL = 17;
const STROM_TAKT_S = 0.8;

describe("Wellen-Eskalation — Labyrinth-Durchsatz einer großen Welle", () => {
  const world = createCollisionWorld(sektorGreybox);
  const graph: NavGraph = {
    knoten: sektorGreybox.meta.navGraph.knoten,
    kanten: sektorGreybox.meta.navGraph.kanten.map((k) => ({ ...k })),
  };
  // Am Südende des Grabenstummels: hinter dem Parados, außer Sicht der
  // Anmarschroute (HL-02 — ein Hinterland gibt es nicht mehr).
  const spieler = { x: 0, y: -2.5, z: 10 };

  /**
   * Lässt `anzahl` Gegner im dichten 0,8-s-Takt (±25 %) anmarschieren; liefert die
   * Ankunftszeiten. „Angekommen" = am eigenen Segment, also höchstens
   * `AN_BRUESTUNG_ABSTAND_M` vor der Angriffslinie der zugeteilten Nische
   * (HL-06; vorher: im Laufgang hinter den Feuernischen).
   */
  function strom(anzahl: number, mitStreuung: boolean, nischeJePunkt = false) {
    const rng = createRng(4242);
    const punkte = sektorGreybox.meta.feindAnmarsch;
    const { nischen } = sektorGreybox.meta;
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
    const despawned: number[] = [];
    const ankunft = new Map<number, number>();
    const spawnZeit = new Map<number, number>();
    let list: EnemyEntity[] = [];
    let naechsterSpawn = 0;
    let id = 1;
    let maxFest = 0;
    for (let tick = 0; tick < 60 * 90; tick += 1) {
      const t = tick * DT;
      if (id <= anzahl && t >= naechsterSpawn) {
        const pi = rng.int(0, punkte.length - 1);
        const p = punkte[pi] ?? punkte[0];
        const streuung: GegnerStreuung | undefined = mitStreuung
          ? { tempo: rng.next(), spur: rng.next() }
          : { tempo: 0.5, spur: 0.5 };
        if (p) {
          list.push(
            spawnEnemy(
              schlurfer,
              id,
              p,
              1,
              nischeJePunkt
                ? ([0, 2, 3][pi] ?? 0)
                : rng.int(0, nischen.length - 1),
              streuung,
            ),
          );
          spawnZeit.set(id, t);
        }
        id += 1;
        naechsterSpawn = t + STROM_TAKT_S * rng.range(0.75, 1.25);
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
        // Watchdog-Eingriffe zählen nur **auf dem Anmarschweg**.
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
      if (id > anzahl && ankunft.size + despawned.length >= anzahl) break;
    }
    // Marschzeit je Gegner (Spawn → Front): bei gleichem Weg misst ihre Spanne,
    // wie weit die Kette auseinandergezogen ist.
    const marsch = [...ankunft.entries()]
      .map(([k, a]) => a - (spawnZeit.get(k) ?? a))
      .sort((a, b) => a - b);
    return {
      angekommen: ankunft.size,
      despawned,
      maxFest,
      spanne: marsch.length > 1 ? (marsch.at(-1) ?? 0) - (marsch[0] ?? 0) : 0,
    };
  }

  it("17 Gegner (dichter Strom) kommen alle am eigenen Segment an, ohne dass einer despawnt", () => {
    const r = strom(STROM_ANZAHL, true);
    expect(r.angekommen).toBe(17);
    expect(r.despawned).toEqual([]);
    // Kein einziger Watchdog-Eingriff auf dem Anmarschweg — die Kette läuft
    // durchs Niemandsland sauber vor die Brüstung.
    expect(r.maxFest).toBe(0);
  });

  it("die Streuung zieht die Kette weiter auseinander als ohne", () => {
    // HL-06: je Spawnpunkt eine feste Nische, sonst streut das gewürfelte
    // Ziel die Marschzeit stärker als Tempo und Spur.
    const mit = strom(STROM_ANZAHL, true, true);
    const ohne = strom(STROM_ANZAHL, false, true);
    expect(ohne.angekommen).toBe(17);
    expect(ohne.despawned).toEqual([]);
    // ±15 % Tempo + gestreute Spuren spreizen die Marschzeiten spürbar weiter
    // (gemessen ~10 s vs. ~6 s; drei Spawn-Punkte verschiedener Distanz geben
    // schon ohne Streuung eine Grundspreizung).
    expect(mit.spanne).toBeGreaterThan(ohne.spanne + 2);
  });
});

describe("Etappe 1 headless mit idealisiertem Schützen (Seed 1, HL-05)", () => {
  // Der Schütze startet am Spawn (Seed 1, hinten in seiner Nische), steigt
  // im Aufbau auf den Feuertritt der Nische davor (HL-06: die Toten kommen
  // nicht mehr in den Graben, sie stehen vor der Brüstung) und bleibt dort.
  // Er zielt auf den nächsten Gegner mit Sichtlinie und feuert alle 1,6 s
  // (Kadenz 50/min plus Zielen), lädt bei leerem Magazin nach — ein
  // kompetenter, aber unbeweglicher Spieler. Kein Respawn: fällt er, endet
  // der Lauf `gefallen`.
  it("liefert die Wellen 3·4·7·10 (nur Schlurfer), kein Watchdog-Despawn, endet im Stopp", () => {
    const world = createCollisionWorld(sektorGreybox);
    const sim = createSim(1, sektorGreybox, { waves: true });
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    // Er zielt auf den Körper, den er sieht: einen Kriecher (HL-34) tiefer.
    // Er steht vor der Nische seines Startplatzes.
    const start = sim.getState().player.pos.x;
    const standZ = sektorGreybox.meta.nischen.find(
      (n) => Math.abs(n.kletterPunkt.x - start) < 1,
    )!.bruestungsLinie.a.z;
    const zielHoehe = (e: { kriecht: boolean }) => (e.kriecht ? 0.3 : 1);

    const gesehen = new Map<number, { tot: boolean; zuletzt: number }>();
    const proWelle = new Map<number, number>();
    const klassen = new Set<string>();
    let despawns = 0;
    let letzterSchuss = -99;
    let t = 0;
    for (let tick = 0; tick < 60 * 60 * 10; tick += 1) {
      const s = sim.getState();
      t = tick * DT;
      const lebend = s.enemies.filter((e) => e.zustand !== "tot");
      for (const e of s.enemies) {
        const g = gesehen.get(e.id);
        if (!g) {
          gesehen.set(e.id, { tot: e.zustand === "tot", zuletzt: tick });
          klassen.add(e.defId);
          proWelle.set(s.wave.welle, (proWelle.get(s.wave.welle) ?? 0) + 1);
        } else {
          g.tot = g.tot || e.zustand === "tot";
          g.zuletzt = tick;
        }
      }
      // Verschwunden, ohne je tot gewesen zu sein = Watchdog-Despawn.
      for (const [id, g] of gesehen) {
        if (g.zuletzt < tick && !g.tot && !s.enemies.some((e) => e.id === id)) {
          despawns += 1;
          g.tot = true;
        }
      }
      if (s.einsatz.phase !== "etappe") break;
      if (tick === 120) {
        // Auf der Feuertritt-Bank (−0,80) an der Brustwehr angekommen.
        expect(s.player.pos.y).toBeCloseTo(-0.8, 1);
        expect(s.player.pos.z).toBeGreaterThan(standZ - 0.7);
      }

      const eye = {
        x: s.player.pos.x,
        y: s.player.pos.y + 1.6,
        z: s.player.pos.z,
      };
      let ziel: (typeof lebend)[number] | undefined;
      let zielD = Infinity;
      for (const e of lebend) {
        const d = Math.hypot(e.pos.x - eye.x, e.pos.z - eye.z);
        if (
          d < zielD &&
          d < 45 &&
          sichtlinie(world, eye, {
            x: e.pos.x,
            y: e.pos.y + zielHoehe(e),
            z: e.pos.z,
          })
        ) {
          ziel = e;
          zielD = d;
        }
      }
      let look = { dx: 0, dy: 0 };
      let fire = false;
      let reload = false;
      const w = s.player.weapon!;
      if (w.imLauf === 0 && !w.reloading) reload = true;
      if (ziel) {
        const dx = ziel.pos.x - eye.x;
        const dy = ziel.pos.y + zielHoehe(ziel) - eye.y;
        const dz = ziel.pos.z - eye.z;
        const len = Math.hypot(dx, dy, dz);
        look = {
          dx: wrap(Math.atan2(dx, dz) - s.player.yaw) / LOOK_SENSITIVITY,
          dy: -(Math.asin(dy / len) - s.player.pitch) / LOOK_SENSITIVITY,
        };
        if (!w.reloading && w.imLauf > 0 && t - letzterSchuss >= 1.6) {
          fire = true;
          letzterSchuss = t;
        }
      }
      // Munition an der Kiste nachfüllen (E), falls in Reichweite.
      const interact = s.player.depotInReichweite !== null && w.reserve < 20;
      // Die ersten 1,5 s: geradeaus (Blick +z) auf den Feuertritt.
      const move = tick < 90 ? { x: 0, y: 1 } : { x: 0, y: 0 };
      sim.tick(command({ fire, reload, interact }, look, move), DT);
    }

    const s = sim.getState();
    expect(s.einsatz.phase).toBe("stopp");
    expect(s.wave.phase).toBe("gebrochen");
    expect(s.wave.verbleibend).toBe(0);
    expect(t).toBeLessThan(6 * 60); // Etappenlänge in Sekunden
    const wellen = [...proWelle.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, n]) => n);
    expect(wellen).toEqual([...wellenGroessen(1)]);
    expect(gesehen.size).toBe(24);
    expect(despawns).toBe(0);
    expect([...klassen]).toEqual([schlurfer.id]);
  });
});
