// Wellen auf dem echten Sektor (AP5-04, seit HL-05 auf die Etappe umgebaut).
// Zwei Sicherheitsnetze:
//  1. Ein dichter Strom von 17 Gegnern (0,8-s-Takt, die frühere Welle 5)
//     strömt komplett durchs Labyrinth an die Front — ohne einen einzigen
//     Watchdog-Eingriff — und die Tempo-/Spur-Streuung zieht die Kette hörbar
//     auseinander (Gegenprobe ohne Streuung: enge Formation).
//  2. Eine ganze Etappe 1 (Seed 1 wie `main.ts`, idealisierter Schütze)
//     liefert die Wellen 3 · 4 · 7 · 10, nur Schlurfer, und endet `gehalten`,
//     ohne dass ein Gegner irgendwo hängen bleibt (0 Watchdog-Despawns).
import { describe, expect, it } from "vitest";
import { createCollisionWorld, sichtlinie } from "./collision";
import {
  spawnEnemy,
  updateEnemies,
  type EnemyEntity,
  type GegnerStreuung,
} from "./enemies";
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
): InputCommand {
  return {
    move: { x: 0, y: 0 },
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
   * Ankunftszeiten. „Angekommen" = im Laufgang hinter den Feuernischen
   * (z ≤ 19; AP6-01d: Nischen z 19,4…21,8, Laufgang z 17…19,4 — vorher lag der
   * Feuergraben bei z 12…30, daher 17).
   */
  function strom(anzahl: number, mitStreuung: boolean) {
    const rng = createRng(4242);
    const punkte = sektorGreybox.meta.feindAnmarsch;
    const abschnitte = ["front"];
    const nav = {
      graph,
      verloren: new Set<string>(),
      frontZiel: sektorGreybox.meta.frontLinie.zielKnoten,
      grabenZiel: sektorGreybox.meta.frontLinie.grabenZiel,
      reinfKnoten: sektorGreybox.meta.frontLinie.reinfKnoten,
      onDespawn: (e: EnemyEntity) => despawned.push(e.id),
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
        const p = punkte[rng.int(0, punkte.length - 1)] ?? punkte[0];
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
              abschnitte[rng.int(0, abschnitte.length - 1)] ?? "front",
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
      );
      for (const e of list) {
        // Watchdog-Eingriffe zählen nur **auf dem Anmarschweg**. Wer schon an
        // der Front steht, drückt danach gegen den Parados (der Weg nach hinten
        // ist zu, solange die Linie hält) und sammelt zwangsläufig Stillstand —
        // das ist das Klumpen-Thema für AP6-05, nicht der Durchsatz.
        if (!ankunft.has(e.id)) maxFest = Math.max(maxFest, e.festVersuche);
        if (!ankunft.has(e.id) && e.pos.z <= 19) ankunft.set(e.id, t);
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

  it("17 Gegner (dichter Strom) kommen alle an der Front an, ohne dass einer despawnt", () => {
    const r = strom(STROM_ANZAHL, true);
    expect(r.angekommen).toBe(17);
    expect(r.despawned).toEqual([]);
    // AP6-01d: kein einziger Watchdog-Eingriff auf dem Anmarschweg — die Kette
    // läuft durch Niemandsland, Sap-Rampen und Brustwehr-Lücken sauber durch.
    expect(r.maxFest).toBe(0);
  });

  it("die Streuung zieht die Kette weiter auseinander als ohne", () => {
    const mit = strom(STROM_ANZAHL, true);
    const ohne = strom(STROM_ANZAHL, false);
    expect(ohne.angekommen).toBe(17);
    expect(ohne.despawned).toEqual([]);
    // ±15 % Tempo + gestreute Spuren spreizen die Marschzeiten spürbar weiter
    // (gemessen ~10 s vs. ~6 s; drei Spawn-Punkte verschiedener Distanz geben
    // schon ohne Streuung eine Grundspreizung).
    expect(mit.spanne).toBeGreaterThan(ohne.spanne + 2);
  });
});

describe("Etappe 1 headless mit idealisiertem Schützen (Seed 1, HL-05)", () => {
  // Der Schütze steht am Spawn (Seed 1 wie `main.ts`), zielt auf den nächsten
  // Gegner mit Sichtlinie und feuert alle 1,6 s (Kadenz 50/min plus Zielen),
  // lädt bei leerem Magazin nach — ein kompetenter, aber unbeweglicher
  // Spieler. Kein Respawn mehr: fällt er, endet der Lauf `gefallen`.
  it("liefert die Wellen 3·4·7·10 (nur Schlurfer), kein Watchdog-Despawn, endet gehalten", () => {
    const world = createCollisionWorld(sektorGreybox);
    const sim = createSim(1, sektorGreybox, { waves: true });
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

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
      if (s.einsatz.phase !== "laeuft") break;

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
          sichtlinie(world, eye, { x: e.pos.x, y: e.pos.y + 1, z: e.pos.z })
        ) {
          ziel = e;
          zielD = d;
        }
      }
      let look = { dx: 0, dy: 0 };
      let fire = false;
      let reload = false;
      const w = s.player.weapon;
      if (w.imLauf === 0 && !w.reloading) reload = true;
      if (ziel) {
        const dx = ziel.pos.x - eye.x;
        const dy = ziel.pos.y + 1 - eye.y;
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
      sim.tick(command({ fire, reload, interact }, look), DT);
    }

    const s = sim.getState();
    expect(s.einsatz.phase).toBe("gehalten");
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
